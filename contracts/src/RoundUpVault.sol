// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {OpenTabPolicy} from "./OpenTabPolicy.sol";
import {IRoundUp} from "./IRoundUp.sol";

interface ISwapRouter02 {
    struct ExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        uint24 fee;
        address recipient;
        uint256 amountIn;
        uint256 amountOutMinimum;
        uint160 sqrtPriceLimitX96;
    }

    function exactInputSingle(ExactInputSingleParams calldata params) external payable returns (uint256 amountOut);
}

interface IQuoterV2 {
    struct QuoteExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        uint256 amountIn;
        uint24 fee;
        uint160 sqrtPriceLimitX96;
    }

    function quoteExactInputSingle(QuoteExactInputSingleParams memory params)
        external
        returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate);
}

/**
 * @title RoundUpVault
 * @notice Holds a household's round-up USDC and swaps it into a token basket.
 * @dev Testnet prototype. The stock tokens are TESTNET MOCK contracts, not securities.
 *      Swaps go through Uniswap v3 SwapRouter02. Sepolia addresses, from
 *      https://developers.uniswap.org/docs/protocols/v3/deployments/v3-ethereum-deployments
 *      - SwapRouter02: 0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E
 *      - QuoterV2: 0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3
 *      The vault asks QuoterV2 for an expected output and refuses a swap below
 *      `quote * (10000 - slippageBps) / 10000`.
 */
contract RoundUpVault is Ownable, IRoundUp {
    uint256 public constant BPS = 10_000;
    uint256 public constant MAX_SLIPPAGE_BPS = 5_000;
    uint256 public constant MAX_TOKENS = 8;

    IERC20 public immutable usdc;
    OpenTabPolicy public immutable policy;
    ISwapRouter02 public immutable router;
    address public immutable quoter;

    address public keeper;
    address public checkout;
    uint256 public usdcAccounted;

    struct RoundUpConfig {
        bool optedIn;
        uint256 unit;
        uint256 maxChange;
    }

    mapping(address => RoundUpConfig) public roundUpOf;
    mapping(address => uint256) public savedChange;
    mapping(address => uint256) public totalDca;
    mapping(address => mapping(address => uint16)) public weightBps;
    mapping(address => mapping(address => uint256)) public holdings;
    mapping(address => uint24) public poolFee;
    mapping(address => bool) public allowedStock;

    mapping(address => address[]) private _portfolio;
    mapping(address => address[]) private _held;
    mapping(address => mapping(address => bool)) private _isHeld;

    event KeeperSet(address indexed keeper);
    event CheckoutSet(address indexed checkout);
    event StockAllowed(address indexed token, uint24 fee);
    event RoundUpConfigured(address indexed household, bool optedIn, uint256 unit, uint256 maxChange);
    event RoundUp(address indexed household, uint256 payment, uint256 change, uint256 saved);
    event PortfolioSet(address indexed household, address[] tokens, uint16[] weights);
    event Dca(address indexed household, uint256 usdcIn, uint256 savedLeft);
    event ChangeWithdrawn(address indexed household, address indexed to, uint256 amount);
    event HoldingWithdrawn(address indexed household, address indexed token, address indexed to, uint256 amount);

    error OnlyKeeper();
    error OnlyCheckout();
    error OnlyHousehold();
    error BadPortfolio();
    error Slippage();
    error QuoteFailed();

    modifier onlyKeeper() {
        if (msg.sender != keeper) revert OnlyKeeper();
        _;
    }

    constructor(address usdc_, address policy_, address router_, address quoter_, address keeper_) Ownable(msg.sender) {
        require(usdc_ != address(0) && policy_ != address(0) && router_ != address(0) && quoter_ != address(0), "Address");
        require(keeper_ != address(0), "Keeper");
        usdc = IERC20(usdc_);
        policy = OpenTabPolicy(policy_);
        router = ISwapRouter02(router_);
        quoter = quoter_;
        keeper = keeper_;
    }

    function setKeeper(address next) external onlyOwner {
        require(next != address(0), "Keeper");
        keeper = next;
        emit KeeperSet(next);
    }

    function setCheckout(address next) external onlyOwner {
        require(next != address(0), "Checkout");
        checkout = next;
        emit CheckoutSet(next);
    }

    /// @notice Permit a mock stock and the Uniswap fee tier of its USDC pool.
    function allowStock(address token, uint24 fee) external onlyOwner {
        require(token != address(0) && fee > 0, "Bad stock");
        allowedStock[token] = true;
        poolFee[token] = fee;
        emit StockAllowed(token, fee);
    }

    /**
     * @notice Opt in or out. `unit` is the round-up step (1 USDC is 1_000000).
     *         `maxChange` caps the USDC taken from a single payment.
     */
    function setRoundUp(address household, bool optedIn, uint256 unit, uint256 maxChange) external {
        _onlyHousehold(household);
        if (optedIn) {
            require(unit > 0 && maxChange > 0, "Round-up config");
        }
        roundUpOf[household] = RoundUpConfig({optedIn: optedIn, unit: unit, maxChange: maxChange});
        emit RoundUpConfigured(household, optedIn, unit, maxChange);
    }

    /// @inheritdoc IRoundUp
    function quoteChange(address household, uint256 payment) public view returns (uint256 change) {
        RoundUpConfig memory config = roundUpOf[household];
        if (!config.optedIn || config.unit == 0 || payment == 0) return 0;
        uint256 remainder = payment % config.unit;
        if (remainder == 0) return 0;
        change = config.unit - remainder;
        if (change > config.maxChange) change = config.maxChange;
    }

    /// @inheritdoc IRoundUp
    function depositChange(address household, uint256 payment, uint256 change) external {
        if (msg.sender != checkout) revert OnlyCheckout();
        require(change > 0 && change == quoteChange(household, payment), "Unexpected change");
        require(usdc.balanceOf(address(this)) >= usdcAccounted + change, "Change not received");
        usdcAccounted += change;
        savedChange[household] += change;
        emit RoundUp(household, payment, change, savedChange[household]);
    }

    /**
     * @notice Replace the household basket. Weights are bps and must sum to 10000.
     * @dev Only tokens the owner has allowed can be included. Each token once.
     */
    function setPortfolio(address household, address[] calldata tokens, uint16[] calldata weights) external {
        _onlyHousehold(household);
        uint256 count = tokens.length;
        if (count == 0 || count > MAX_TOKENS || count != weights.length) revert BadPortfolio();

        address[] storage current = _portfolio[household];
        for (uint256 i; i < current.length; i++) {
            weightBps[household][current[i]] = 0;
        }
        delete _portfolio[household];

        uint256 sum;
        for (uint256 i; i < count; i++) {
            address token = tokens[i];
            if (!allowedStock[token] || weights[i] == 0 || weightBps[household][token] != 0) revert BadPortfolio();
            weightBps[household][token] = weights[i];
            _portfolio[household].push(token);
            sum += weights[i];
        }
        if (sum != BPS) revert BadPortfolio();
        emit PortfolioSet(household, tokens, weights);
    }

    function portfolioOf(address household) external view returns (address[] memory tokens, uint16[] memory weights) {
        tokens = _portfolio[household];
        weights = new uint16[](tokens.length);
        for (uint256 i; i < tokens.length; i++) {
            weights[i] = weightBps[household][tokens[i]];
        }
    }

    function holdingsOf(address household) external view returns (address[] memory tokens, uint256[] memory amounts) {
        tokens = _held[household];
        amounts = new uint256[](tokens.length);
        for (uint256 i; i < tokens.length; i++) {
            amounts[i] = holdings[household][tokens[i]];
        }
    }

    /**
     * @notice Swap the household's saved USDC into its basket.
     * @param slippageBps Maximum shortfall versus the QuoterV2 quote. Capped at 50%.
     */
    function dca(address household, uint256 slippageBps) external onlyKeeper returns (uint256 spent) {
        if (slippageBps > MAX_SLIPPAGE_BPS) revert Slippage();
        uint256 budget = savedChange[household];
        require(budget > 0, "Nothing saved");
        address[] memory tokens = _portfolio[household];
        require(tokens.length > 0, "No portfolio");

        uint256 remaining = budget;
        for (uint256 i; i < tokens.length; i++) {
            address token = tokens[i];
            uint256 amountIn = i + 1 == tokens.length ? remaining : budget * weightBps[household][token] / BPS;
            if (amountIn == 0) continue;
            uint256 minOut = _minOut(token, amountIn, slippageBps);
            require(usdc.approve(address(router), 0), "Approve reset failed");
            require(usdc.approve(address(router), amountIn), "Approve failed");
            uint256 out = router.exactInputSingle(
                ISwapRouter02.ExactInputSingleParams({
                    tokenIn: address(usdc),
                    tokenOut: token,
                    fee: poolFee[token],
                    recipient: address(this),
                    amountIn: amountIn,
                    amountOutMinimum: minOut,
                    sqrtPriceLimitX96: 0
                })
            );
            require(usdc.approve(address(router), 0), "Approve clear failed");
            holdings[household][token] += out;
            if (!_isHeld[household][token]) {
                _isHeld[household][token] = true;
                _held[household].push(token);
            }
            remaining -= amountIn;
            spent += amountIn;
        }

        savedChange[household] = remaining;
        usdcAccounted -= spent;
        totalDca[household] += spent;
        emit Dca(household, spent, remaining);
    }

    function withdrawChange(address household, address to, uint256 amount) external {
        _onlyHousehold(household);
        require(to != address(0) && amount > 0, "Amount");
        savedChange[household] -= amount;
        usdcAccounted -= amount;
        require(usdc.transfer(to, amount), "USDC transfer failed");
        emit ChangeWithdrawn(household, to, amount);
    }

    function withdrawHolding(address household, address token, address to, uint256 amount) external {
        _onlyHousehold(household);
        require(to != address(0) && amount > 0, "Amount");
        holdings[household][token] -= amount;
        require(IERC20(token).transfer(to, amount), "Stock transfer failed");
        emit HoldingWithdrawn(household, token, to, amount);
    }

    function _minOut(address token, uint256 amountIn, uint256 slippageBps) internal returns (uint256 minOut) {
        // QuoterV2 calls pool.swap and catches the revert, then returns. A staticcall
        // forbids that inner swap, so this has to be an ordinary call.
        (bool ok, bytes memory data) = quoter.call(
            abi.encodeWithSelector(
                IQuoterV2.quoteExactInputSingle.selector,
                IQuoterV2.QuoteExactInputSingleParams({
                    tokenIn: address(usdc),
                    tokenOut: token,
                    amountIn: amountIn,
                    fee: poolFee[token],
                    sqrtPriceLimitX96: 0
                })
            )
        );
        if (!ok || data.length < 128) revert QuoteFailed();
        (uint256 quoted,,,) = abi.decode(data, (uint256, uint160, uint32, uint256));
        minOut = quoted * (BPS - slippageBps) / BPS;
        require(minOut > 0, "Min out is zero");
    }

    function _onlyHousehold(address household) internal view {
        if (msg.sender != household && msg.sender != policy.householdOwner(household)) revert OnlyHousehold();
    }
}
