// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IAgentCover} from "./IAgentCover.sol";
import {AumOracle} from "./AumOracle.sol";

/**
 * @title AgentCover
 * @notice Peer-to-peer cover for an AI agent's short loans.
 * @dev This is a testnet prototype, not a regulated insurance policy.
 *
 * Only a registered household can deposit. Households are BasicAccount-style
 * smart accounts. `deposit` pulls USDC from the caller and mints the shares to
 * that same account, which is how a BasicAccount calls this contract. A second
 * form, `deposit(assets, receiver)`, still pulls USDC from the caller and mints
 * to `receiver`; both addresses must be registered households. Premiums stay in
 * the pool, so a share is worth more after premiums and less after a payout.
 * Withdrawal stays open to whoever already holds shares, including a household
 * the attester later removes. USDC that backs an open loan stays put.
 *
 * The handler's collateral sits beside the pool. On a default it is paid to the
 * lender first. The pool pays whatever loss is left, up to the cash it holds.
 *
 * # Score
 *
 * The score is an integer from 0 to 1000. It starts at the attester's initial
 * score and then adds the history below. The result is clamped to that range.
 *
 * - Payments: +1 per payment (max +100) and +1 per $100 of volume (max +100).
 * - Loans: +20 per repayment on time (max +200), -15 per late repayment (max -150),
 *   -200 per default (max -600).
 * - Funding: how fully the household tops up the agent's wallet against the
 *   monthly budget. This is not loan repayment. With no reported month the
 *   adjustment is 0. Otherwise
 *   `((monthsOnTime / monthsSeen) - 50%) * 200`, plus +10 per on-time month (max +50).
 *   A month counts as on time when the reported top-up for that 30-day period
 *   reaches the budget.
 * - Collateral: +1 per $10 deposited for the agent (max +150). Collateral is the
 *   only balance this contract can seize. AUM is not collateral.
 * - AUM: +1 per $5 of assets under management (max +150). If AUM is at least
 *   the credit limit, add another +50. AUM is the agent's USDC, the linked
 *   household's USDC, RoundUpVault savings, and stock holdings priced from a
 *   30-minute Uniswap TWAP (spot if the window is missing). Each stock counts
 *   for at most the credit limit.
 *
 * # Price and cover
 *
 * - 800 to 1000: 25 bps. 600 to 799: 50 bps. 400 to 599: 100 bps. 250 to 399: 200 bps.
 * - Below 250 the agent is uninsurable and `cover` reverts.
 * - Max cover is `creditLimit * score / 1000`, so it never exceeds the credit limit.
 * - A loan must fit under that cap, and the pool must be able to back it.
 * - A non-zero loan pays at least 1 unit of USDC when the bps round to zero.
 */
contract AgentCover is IAgentCover {
    uint256 public constant MIN_SCORE = 250;
    uint256 public constant MAX_SCORE = 1000;
    uint256 public constant MONTH = 30 days;
    uint256 internal constant USDC_UNIT = 1_000000;

    IERC20 public immutable usdc;

    address public attester;
    address public lender;
    mapping(address => bool) public isReporter;

    struct Profile {
        uint256 initialScore;
        uint256 creditLimit;
        uint256 monthlyBudget;
        bool exists;
    }

    struct Cover {
        address agent;
        uint256 amount;
        uint256 premium;
        bool active;
    }

    mapping(address => Profile) public profiles;
    mapping(address => uint256) public paymentCount;
    mapping(address => uint256) public paymentVolume;
    mapping(address => uint256) public loansTaken;
    mapping(address => uint256) public repaidOnTime;
    mapping(address => uint256) public repaidLate;
    mapping(address => uint256) public defaults;
    mapping(address => mapping(uint256 => uint256)) public fundedInMonth;
    mapping(address => mapping(uint256 => bool)) public monthCountedOnTime;
    mapping(address => uint256) public monthsSeen;
    mapping(address => uint256) public monthsFundedOnTime;
    mapping(address => uint256) public collateralOf;
    mapping(address => uint256) public activeCoverOf;

    struct AgentAccounts {
        address household;
        address vault;
    }

    mapping(address => AgentAccounts) public agentAccounts;
    address public uniswapFactory;

    mapping(uint256 => Cover) public covers;

    uint256 public totalShares;
    uint256 public totalAssets;
    uint256 public activeCoverage;
    uint256 public totalPremiums;
    uint256 public totalPayouts;
    mapping(address => uint256) public sharesOf;
    /// @notice Attester-managed pool peers. A household BasicAccount is registered, not its owner EOA.
    mapping(address => bool) public isHousehold;

    error NotHousehold(address account);

    event AttesterSet(address indexed attester);
    event HouseholdSet(address indexed household, bool allowed);
    event LenderSet(address indexed lender);
    event ReporterSet(address indexed reporter, bool allowed);
    event UnderwritingSet(address indexed agent, uint256 initialScore, uint256 creditLimit, uint256 monthlyBudget);
    event AgentAccountsSet(address indexed agent, address indexed household, address vault);
    event UniswapFactorySet(address indexed factory);
    event PaymentReported(address indexed agent, uint256 volume, uint256 count);
    event FundingReported(address indexed agent, uint256 month, uint256 amount, bool onTime);
    event CollateralDeposited(address indexed agent, address indexed from, uint256 amount);
    event CollateralWithdrawn(address indexed agent, address indexed to, uint256 amount);
    event Deposited(address indexed underwriter, uint256 assets, uint256 shares);
    event Withdrawn(address indexed underwriter, uint256 assets, uint256 shares);
    event Covered(uint256 indexed loanId, address indexed agent, uint256 amount, uint256 premium, uint256 rateBps);
    event CoverageReleased(uint256 indexed loanId, address indexed agent, bool onTime);
    event DefaultSettled(
        uint256 indexed loanId,
        address indexed agent,
        uint256 loss,
        uint256 collateralSlashed,
        uint256 poolPaid
    );
    event AgentUninsurable(address indexed agent, uint256 score);

    modifier onlyAttester() {
        require(msg.sender == attester, "Only attester");
        _;
    }

    modifier onlyLender() {
        require(msg.sender == lender, "Only lender");
        _;
    }

    modifier onlyReporter() {
        require(isReporter[msg.sender], "Only reporter");
        _;
    }

    constructor(address usdc_, address attester_) {
        require(usdc_ != address(0), "Invalid USDC");
        require(attester_ != address(0), "Invalid attester");
        usdc = IERC20(usdc_);
        attester = attester_;
        emit AttesterSet(attester_);
    }

    function setAttester(address next) external onlyAttester {
        require(next != address(0), "Invalid attester");
        attester = next;
        emit AttesterSet(next);
    }

    function setLender(address next) external onlyAttester {
        require(next != address(0), "Invalid lender");
        lender = next;
        emit LenderSet(next);
    }

    function setReporter(address reporter, bool allowed) external onlyAttester {
        require(reporter != address(0), "Invalid reporter");
        isReporter[reporter] = allowed;
        emit ReporterSet(reporter, allowed);
    }

    /**
     * @notice Attester sets the handler's starting score, credit limit, and monthly budget.
     * @dev History, funding, and collateral are kept. The budget is the wallet top-up target.
     */
    function setUnderwriting(
        address agent,
        uint256 initialScore,
        uint256 creditLimit,
        uint256 monthlyBudget
    ) external onlyAttester {
        require(agent != address(0), "Invalid agent");
        require(initialScore <= MAX_SCORE, "Score too high");
        require(creditLimit > 0, "Credit limit required");
        require(monthlyBudget > 0, "Budget required");
        profiles[agent] = Profile({
            initialScore: initialScore,
            creditLimit: creditLimit,
            monthlyBudget: monthlyBudget,
            exists: true
        });
        emit UnderwritingSet(agent, initialScore, creditLimit, monthlyBudget);
    }

    /**
     * @notice Allow or remove a household as a pool peer.
     * @dev The address is the household account that will call `deposit`, not the owner's EOA.
     *      Removing a household does not take away shares it already holds.
     */
    function setHousehold(address household, bool allowed) external onlyAttester {
        require(household != address(0), "Invalid household");
        isHousehold[household] = allowed;
        emit HouseholdSet(household, allowed);
    }

    /**
     * @notice Link the household account and RoundUpVault used to measure AUM.
     * @dev The agent address itself is the agent wallet. Passing the zero vault
     *      counts cash only. Does not reset score history. The household account
     *      is registered as a pool peer so it can deposit.
     */
    function setAgentAccounts(address agent, address household, address vault) external onlyAttester {
        require(profiles[agent].exists, "Unknown agent");
        require(household != address(0), "Household required");
        agentAccounts[agent] = AgentAccounts({household: household, vault: vault});
        emit AgentAccountsSet(agent, household, vault);
        if (!isHousehold[household]) {
            isHousehold[household] = true;
            emit HouseholdSet(household, true);
        }
    }

    /// @notice Uniswap v3 factory used to price vault stock holdings.
    function setUniswapFactory(address factory) external onlyAttester {
        require(factory != address(0), "Factory required");
        uniswapFactory = factory;
        emit UniswapFactorySet(factory);
    }

    /// @notice A reporter records one payment and its USDC volume.
    function reportPayment(address agent, uint256 volume) external onlyReporter {
        require(profiles[agent].exists, "Unknown agent");
        require(volume > 0, "Volume required");
        paymentCount[agent] += 1;
        paymentVolume[agent] += volume;
        emit PaymentReported(agent, volume, paymentCount[agent]);
    }

    /**
     * @notice A reporter records USDC the household added to the agent's wallet.
     * @dev Amounts in the same 30-day period add up. The month is on time once the
     *      total reaches the monthly budget. This is funding, not a loan repayment.
     */
    function reportFunding(address agent, uint256 amount) external onlyReporter {
        Profile storage profile = profiles[agent];
        require(profile.exists, "Unknown agent");
        require(amount > 0, "Amount required");
        uint256 month = block.timestamp / MONTH;
        if (fundedInMonth[agent][month] == 0) {
            monthsSeen[agent] += 1;
        }
        fundedInMonth[agent][month] += amount;
        bool onTime = fundedInMonth[agent][month] >= profile.monthlyBudget;
        if (onTime && !monthCountedOnTime[agent][month]) {
            monthCountedOnTime[agent][month] = true;
            monthsFundedOnTime[agent] += 1;
        }
        emit FundingReported(agent, month, amount, onTime);
    }

    function depositCollateral(address agent, uint256 amount) external {
        require(profiles[agent].exists, "Unknown agent");
        require(amount > 0, "Amount required");
        require(usdc.transferFrom(msg.sender, address(this), amount), "Collateral transfer failed");
        collateralOf[agent] += amount;
        emit CollateralDeposited(agent, msg.sender, amount);
    }

    function withdrawCollateral(address agent, address to, uint256 amount) external onlyAttester {
        require(to != address(0), "Invalid recipient");
        require(activeCoverOf[agent] == 0, "Coverage is open");
        collateralOf[agent] -= amount;
        require(usdc.transfer(to, amount), "Collateral transfer failed");
        emit CollateralWithdrawn(agent, to, amount);
    }

    /**
     * @notice Deposit USDC and take the shares on this same account.
     * @dev A household BasicAccount is the caller, so `msg.sender` is both the
     *      payer and the share receiver. That account must be registered.
     */
    function deposit(uint256 assets) external returns (uint256 shares) {
        return deposit(assets, msg.sender);
    }

    /**
     * @notice Pull USDC from the caller and mint shares to `receiver`.
     * @dev Both must be registered households. The live app has no deposit router:
     *      the household account calls `deposit(uint256)` itself.
     */
    function deposit(uint256 assets, address receiver) public returns (uint256 shares) {
        if (!isHousehold[msg.sender]) revert NotHousehold(msg.sender);
        if (!isHousehold[receiver]) revert NotHousehold(receiver);
        require(assets > 0, "Amount required");
        if (totalAssets == 0) {
            totalShares = 0;
            shares = assets;
        } else {
            shares = assets * totalShares / totalAssets;
        }
        require(shares > 0, "Zero shares");
        require(usdc.transferFrom(msg.sender, address(this), assets), "Deposit failed");
        totalAssets += assets;
        totalShares += shares;
        sharesOf[receiver] += shares;
        emit Deposited(receiver, assets, shares);
    }

    /// @notice Pay unlocked USDC to the share holder. Registration is not required.
    function withdraw(uint256 shares) external returns (uint256 assetsOut) {
        require(shares > 0 && shares <= sharesOf[msg.sender], "Bad shares");
        require(totalShares > 0 && totalAssets > 0, "Empty pool");
        assetsOut = shares * totalAssets / totalShares;
        uint256 unlocked = _unlocked();
        require(assetsOut > 0 && assetsOut <= unlocked, "Liquidity locked");
        sharesOf[msg.sender] -= shares;
        totalShares -= shares;
        totalAssets -= assetsOut;
        require(usdc.transfer(msg.sender, assetsOut), "Withdraw failed");
        emit Withdrawn(msg.sender, assetsOut, shares);
    }

    function quote(address agent, uint256 amount)
        public
        view
        returns (uint256 premium, uint256 rateBps, uint256 coverage, bool insurable)
    {
        uint256 score = scoreOf(agent);
        uint256 maxCover = maxCoverageOf(agent);
        rateBps = _rate(score);
        bool scoreOk = score >= MIN_SCORE && profiles[agent].exists;
        bool fits = amount > 0 && amount <= maxCover;
        premium = _premium(amount, rateBps);
        bool backed = totalAssets + premium >= activeCoverage + amount;
        insurable = scoreOk && fits && backed && premium > 0;
        coverage = insurable ? amount : 0;
        if (!insurable) {
            premium = 0;
        }
    }

    function cover(uint256 loanId, address agent, uint256 amount) external onlyLender returns (uint256 premium) {
        require(loanId != 0, "Invalid loan");
        require(!covers[loanId].active && covers[loanId].agent == address(0), "Cover exists");
        uint256 coverage;
        bool insurable;
        (premium,, coverage, insurable) = quote(agent, amount);
        require(insurable && coverage == amount, "Uninsurable");
        require(usdc.transferFrom(msg.sender, address(this), premium), "Premium transfer failed");
        totalAssets += premium;
        totalPremiums += premium;
        activeCoverage += amount;
        activeCoverOf[agent] += amount;
        loansTaken[agent] += 1;
        covers[loanId] = Cover({agent: agent, amount: amount, premium: premium, active: true});
        emit Covered(loanId, agent, amount, premium, _rate(scoreOf(agent)));
    }

    function releaseCoverage(uint256 loanId, bool onTime) external onlyLender {
        Cover storage row = covers[loanId];
        require(row.active, "No active cover");
        row.active = false;
        activeCoverage -= row.amount;
        activeCoverOf[row.agent] -= row.amount;
        if (onTime) {
            repaidOnTime[row.agent] += 1;
        } else {
            repaidLate[row.agent] += 1;
        }
        emit CoverageReleased(loanId, row.agent, onTime);
    }

    function settleDefault(uint256 loanId, address lender_) external onlyLender returns (uint256 paid) {
        require(lender_ != address(0), "Invalid lender");
        Cover storage row = covers[loanId];
        require(row.active, "No active cover");
        row.active = false;
        address agent = row.agent;
        uint256 loss = row.amount;
        activeCoverage -= loss;
        activeCoverOf[agent] -= loss;
        defaults[agent] += 1;

        uint256 slashed = collateralOf[agent] < loss ? collateralOf[agent] : loss;
        if (slashed > 0) {
            collateralOf[agent] -= slashed;
            require(usdc.transfer(lender_, slashed), "Collateral payout failed");
        }

        uint256 rest = loss - slashed;
        uint256 poolPaid = rest < totalAssets ? rest : totalAssets;
        if (poolPaid > 0) {
            totalAssets -= poolPaid;
            totalPayouts += poolPaid;
            require(usdc.transfer(lender_, poolPaid), "Pool payout failed");
        }
        paid = slashed + poolPaid;
        emit DefaultSettled(loanId, agent, loss, slashed, poolPaid);

        uint256 score = scoreOf(agent);
        if (score < MIN_SCORE) {
            emit AgentUninsurable(agent, score);
        }
    }

    function scoreOf(address agent) public view returns (uint256) {
        (,,,,,, uint256 total) = scoreBreakdown(agent);
        return total;
    }

    /**
     * @notice USDC value of the agent's wallet, the household wallet, vault savings, and capped stocks.
     * @dev Zero until the attester links a household. This balance is not slashable.
     */
    function aumOf(address agent) public view returns (uint256) {
        if (!profiles[agent].exists) return 0;
        AgentAccounts memory link = agentAccounts[agent];
        if (link.household == address(0)) return 0;
        return AumOracle.total(
            address(usdc),
            agent,
            link.household,
            link.vault,
            uniswapFactory,
            profiles[agent].creditLimit
        );
    }

    /**
     * @notice Each score input, plus the clamped total.
     * @dev `aum` includes the +50 bonus when assets cover the credit limit.
     */
    function scoreBreakdown(address agent)
        public
        view
        returns (
            int256 initial,
            int256 payments,
            int256 loans,
            int256 funding,
            int256 collateral,
            int256 aum,
            uint256 total
        )
    {
        Profile storage profile = profiles[agent];
        if (!profile.exists) return (0, 0, 0, 0, 0, 0, 0);

        initial = int256(profile.initialScore);
        payments = int256(_cap(paymentCount[agent], 100) + _cap(paymentVolume[agent] / (100 * USDC_UNIT), 100));
        loans = int256(_cap(repaidOnTime[agent] * 20, 200));
        loans -= int256(_cap(repaidLate[agent] * 15, 150));
        loans -= int256(_cap(defaults[agent] * 200, 600));
        if (monthsSeen[agent] > 0) {
            int256 ratioBps = int256(monthsFundedOnTime[agent] * 10000 / monthsSeen[agent]);
            funding = (ratioBps - 5000) * 200 / 10000;
            funding += int256(_cap(monthsFundedOnTime[agent] * 10, 50));
        }
        collateral = int256(_cap(collateralOf[agent] / (10 * USDC_UNIT), 150));
        uint256 assets = aumOf(agent);
        aum = int256(_cap(assets / (5 * USDC_UNIT), 150));
        if (assets >= profile.creditLimit) aum += 50;
        total = _clamp(initial + payments + loans + funding + collateral + aum);
    }

    function premiumBpsOf(address agent) external view returns (uint256) {
        return _rate(scoreOf(agent));
    }

    function maxCoverageOf(address agent) public view returns (uint256) {
        Profile storage profile = profiles[agent];
        if (!profile.exists) return 0;
        return profile.creditLimit * scoreOf(agent) / MAX_SCORE;
    }

    function unlockedAssets() external view returns (uint256) {
        return _unlocked();
    }

    function poolView()
        external
        view
        returns (
            uint256 assets,
            uint256 shares,
            uint256 locked,
            uint256 unlocked,
            uint256 premiums,
            uint256 payouts
        )
    {
        return (totalAssets, totalShares, activeCoverage, _unlocked(), totalPremiums, totalPayouts);
    }

    function _rate(uint256 score) internal pure returns (uint256) {
        if (score >= 800) return 25;
        if (score >= 600) return 50;
        if (score >= 400) return 100;
        if (score >= MIN_SCORE) return 200;
        return 0;
    }

    function _premium(uint256 amount, uint256 rateBps) internal pure returns (uint256) {
        if (amount == 0 || rateBps == 0) return 0;
        uint256 premium = amount * rateBps / 10000;
        return premium == 0 ? 1 : premium;
    }

    function _unlocked() internal view returns (uint256) {
        if (totalAssets <= activeCoverage) return 0;
        return totalAssets - activeCoverage;
    }

    function _cap(uint256 value, uint256 max) internal pure returns (uint256) {
        return value > max ? max : value;
    }

    function _clamp(int256 value) internal pure returns (uint256) {
        if (value <= 0) return 0;
        if (value >= int256(MAX_SCORE)) return MAX_SCORE;
        return uint256(value);
    }
}
