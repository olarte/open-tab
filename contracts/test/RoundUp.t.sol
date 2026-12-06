// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test, Vm} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {MockTokenizedStock} from "../src/MockTokenizedStock.sol";
import {IQuoterV2, ISwapRouter02, RoundUpVault} from "../src/RoundUpVault.sol";
import {OpenTabPolicy} from "../src/OpenTabPolicy.sol";
import {OpenTabInsurance} from "../src/OpenTabInsurance.sol";
import {OpenTabCredit} from "../src/OpenTabCredit.sol";
import {OpenTabCheckout} from "../src/OpenTabCheckout.sol";
import {AgentCover} from "../src/AgentCover.sol";

contract RoundUpUsdc is IERC20 {
    mapping(address => uint256) private balances;
    mapping(address => mapping(address => uint256)) private allowances;

    function mint(address to, uint256 amount) external {
        balances[to] += amount;
    }

    function totalSupply() external pure returns (uint256) {
        return 0;
    }

    function balanceOf(address account) external view returns (uint256) {
        return balances[account];
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        balances[msg.sender] -= amount;
        balances[to] += amount;
        return true;
    }

    function allowance(address owner_, address spender) external view returns (uint256) {
        return allowances[owner_][spender];
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowances[msg.sender][spender] = amount;
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        if (allowances[from][msg.sender] != type(uint256).max) {
            allowances[from][msg.sender] -= amount;
        }
        balances[from] -= amount;
        balances[to] += amount;
        return true;
    }
}

/// @dev Serves both the quote and the swap. Rates are stock wei out per 1 USDC unit (1e6).
contract MockUniswap {
    RoundUpUsdc public usdc;
    uint256 public quoteRate = 1e16;
    uint256 public swapRate = 1e16;

    constructor(RoundUpUsdc usdc_) {
        usdc = usdc_;
    }

    function setRates(uint256 quoteRate_, uint256 swapRate_) external {
        quoteRate = quoteRate_;
        swapRate = swapRate_;
    }

    function quoteExactInputSingle(IQuoterV2.QuoteExactInputSingleParams memory params)
        external
        view
        returns (uint256 amountOut, uint160 sqrtAfter, uint32 ticks, uint256 gasUsed)
    {
        amountOut = params.amountIn * quoteRate / 1_000000;
        sqrtAfter = 0;
        ticks = 0;
        gasUsed = 0;
    }

    function exactInputSingle(ISwapRouter02.ExactInputSingleParams calldata params) external returns (uint256 amountOut) {
        require(usdc.transferFrom(msg.sender, address(this), params.amountIn), "pull");
        amountOut = params.amountIn * swapRate / 1_000000;
        require(amountOut >= params.amountOutMinimum, "Too little received");
        require(IERC20(params.tokenOut).transfer(params.recipient, amountOut), "stock");
    }
}

contract RoundUpVaultTest is Test {
    RoundUpUsdc internal usdc;
    OpenTabPolicy internal policy;
    RoundUpVault internal vault;
    MockUniswap internal uni;
    MockTokenizedStock internal aapl;
    MockTokenizedStock internal nvda;

    address internal owner = address(0xA11);
    address internal household = address(0xB22);
    address internal keeper = address(0xC33);
    address internal outsider = address(0xD44);
    address internal checkout = address(0xE55);

    function setUp() public {
        vm.startPrank(owner);
        usdc = new RoundUpUsdc();
        policy = new OpenTabPolicy();
        uni = new MockUniswap(usdc);
        vault = new RoundUpVault(address(usdc), address(policy), address(uni), address(uni), keeper);
        aapl = new MockTokenizedStock("TESTNET MOCK Apple", "oAAPL", 18, 1000);
        nvda = new MockTokenizedStock("TESTNET MOCK Nvidia", "oNVDA", 18, 1000);
        policy.registerHousehold(household, owner);
        vault.setCheckout(checkout);
        vault.allowStock(address(aapl), 3000);
        vault.allowStock(address(nvda), 3000);
        aapl.transfer(address(uni), 100e18);
        nvda.transfer(address(uni), 100e18);
        vm.stopPrank();
    }

    function test_NameSaysTestnetMock() public view {
        assertEq(aapl.name(), "TESTNET MOCK Apple");
        assertEq(aapl.symbol(), "oAAPL");
        assertEq(aapl.decimals(), 18);
        assertEq(aapl.balanceOf(owner) + aapl.balanceOf(address(uni)), 1000e18);
    }

    function test_RoundUpMathCapsTheChange() public {
        assertEq(vault.quoteChange(household, 400000), 0);

        vm.prank(owner);
        vault.setRoundUp(household, true, 1_000000, 1_000000);
        assertEq(vault.quoteChange(household, 400000), 600000);
        assertEq(vault.quoteChange(household, 1_000000), 0);
        assertEq(vault.quoteChange(household, 1_500000), 500000);

        vm.prank(household);
        vault.setRoundUp(household, true, 1_000000, 200000);
        assertEq(vault.quoteChange(household, 400000), 200000);

        vm.prank(outsider);
        vm.expectRevert(RoundUpVault.OnlyHousehold.selector);
        vault.setRoundUp(household, false, 1, 1);
    }

    function test_PortfolioWeightsMustSumToFullAllocation() public {
        vm.startPrank(owner);
        address[] memory tokens = new address[](2);
        tokens[0] = address(aapl);
        tokens[1] = address(nvda);
        uint16[] memory weights = new uint16[](2);
        weights[0] = 7000;
        weights[1] = 3000;
        vault.setPortfolio(household, tokens, weights);
        (address[] memory stored, uint16[] memory storedWeights) = vault.portfolioOf(household);
        assertEq(stored[0], address(aapl));
        assertEq(storedWeights[0], 7000);
        assertEq(storedWeights[1], 3000);

        weights[1] = 2000;
        vm.expectRevert(RoundUpVault.BadPortfolio.selector);
        vault.setPortfolio(household, tokens, weights);
        vm.stopPrank();

        vm.prank(outsider);
        vm.expectRevert(RoundUpVault.OnlyHousehold.selector);
        vault.setPortfolio(household, tokens, weights);
    }

    function test_DcaSplitsByWeightAndWithdrawalReturnsTokens() public {
        _optAndPortfolio();
        _save(1_000000);

        vm.prank(keeper);
        uint256 spent = vault.dca(household, 100);
        assertEq(spent, 1_000000);
        assertEq(vault.savedChange(household), 0);
        assertEq(vault.totalDca(household), 1_000000);
        assertEq(vault.holdings(household, address(aapl)), 700000 * 1e16 / 1_000000);
        assertEq(vault.holdings(household, address(nvda)), 300000 * 1e16 / 1_000000);

        (address[] memory tokens, uint256[] memory amounts) = vault.holdingsOf(household);
        assertEq(tokens.length, 2);
        assertEq(amounts[0], vault.holdings(household, address(aapl)));

        vm.prank(owner);
        vault.withdrawHolding(household, address(aapl), household, amounts[0]);
        assertEq(aapl.balanceOf(household), amounts[0]);
        assertEq(vault.holdings(household, address(aapl)), 0);
    }

    function test_SlippageGuardRevertsWhenTheSwapUndershootsTheQuote() public {
        _optAndPortfolio();
        _save(1_000000);
        uni.setRates(1e16, 1e15);

        vm.prank(keeper);
        vm.expectRevert(bytes("Too little received"));
        vault.dca(household, 100);

        vm.prank(outsider);
        vm.expectRevert(RoundUpVault.OnlyKeeper.selector);
        vault.dca(household, 100);

        vm.prank(keeper);
        vm.expectRevert(RoundUpVault.Slippage.selector);
        vault.dca(household, 5001);
    }

    function test_OwnerCanWithdrawUnspentChange() public {
        _optAndPortfolio();
        _save(500000);
        uint256 before = usdc.balanceOf(household);

        vm.prank(household);
        vault.withdrawChange(household, household, 500000);
        assertEq(vault.savedChange(household), 0);
        assertEq(usdc.balanceOf(household), before + 500000);
    }

    function _optAndPortfolio() internal {
        vm.startPrank(owner);
        vault.setRoundUp(household, true, 1_000000, 1_000000);
        address[] memory tokens = new address[](2);
        tokens[0] = address(aapl);
        tokens[1] = address(nvda);
        uint16[] memory weights = new uint16[](2);
        weights[0] = 7000;
        weights[1] = 3000;
        vault.setPortfolio(household, tokens, weights);
        vm.stopPrank();
    }

    function _save(uint256 change) internal {
        vm.prank(owner);
        vault.setRoundUp(household, true, change + 1, change);
        usdc.mint(checkout, change);
        vm.startPrank(checkout);
        usdc.transfer(address(vault), change);
        vault.depositChange(household, 1, change);
        vm.stopPrank();
    }
}

contract RoundUpCheckoutTest is Test {
    RoundUpUsdc internal usdc;
    OpenTabPolicy internal policy;
    OpenTabInsurance internal insurance;
    OpenTabCredit internal credit;
    OpenTabCheckout internal checkout;
    AgentCover internal cover;
    RoundUpVault internal vault;

    address internal owner = address(0xA11);
    address internal family = address(0xB22);
    address internal agent = address(0xD44);
    address internal merchant = address(0xE55);
    address internal funder = address(0xF66);

    function setUp() public {
        vm.startPrank(owner);
        usdc = new RoundUpUsdc();
        policy = new OpenTabPolicy();
        insurance = new OpenTabInsurance(address(usdc));
        credit = new OpenTabCredit(address(usdc), address(insurance), address(policy));
        checkout = new OpenTabCheckout(address(usdc), address(policy), owner, owner);
        cover = new AgentCover(address(usdc), owner);
        vault = new RoundUpVault(address(usdc), address(policy), owner, owner, owner);

        policy.setCheckout(address(checkout));
        policy.setMerchantAllowed(merchant, true);
        policy.registerHousehold(family, owner);
        address[] memory shops = new address[](1);
        shops[0] = merchant;
        bytes32[] memory categories = new bytes32[](0);
        policy.createAgent(family, agent, "Lucho", "Household agent", 100_000000, 40_000000, shops, categories);

        checkout.setCredit(address(credit));
        checkout.setRoundUpVault(address(vault));
        checkout.registerMerchant("diapershop.opentab.eth", merchant);
        credit.setCheckout(address(checkout));
        credit.setAgentCover(address(cover));
        insurance.setPayoutCaller(address(credit));
        cover.setLender(address(credit));
        cover.setReporter(address(checkout), true);
        cover.setUnderwriting(agent, 500, 40_000000, 20_000000);
        cover.setHousehold(funder, true);
        vault.setCheckout(address(checkout));
        vault.setRoundUp(family, true, 1_000000, 1_000000);
        vm.stopPrank();

        usdc.mint(funder, 500_000000);
        usdc.mint(family, 20_000000);

        vm.startPrank(funder);
        usdc.approve(address(credit), 100_000000);
        credit.fundPool(100_000000);
        usdc.approve(address(cover), 50_000000);
        cover.deposit(50_000000);
        usdc.approve(address(insurance), 20_000000);
        insurance.fundReserve(20_000000);
        vm.stopPrank();

        vm.startPrank(family);
        usdc.approve(address(credit), type(uint256).max);
        usdc.approve(address(checkout), type(uint256).max);
        vm.stopPrank();
    }

    function test_AgentPaymentRoundsUpWithoutChangingTheCoveredTab() public {
        uint256 familyBefore = usdc.balanceOf(family);

        vm.prank(agent);
        uint256 paymentId = checkout.payAsAgentWithItem(
            family, agent, merchant, 1_400000, keccak256("diapers"), true, bytes32("diapers"), "size 4"
        );

        OpenTabCheckout.Payment memory payment = checkout.getPayment(paymentId);
        assertEq(payment.category, bytes32("diapers"));
        assertEq(payment.description, "size 4");
        assertEq(payment.amount, 1_400000);

        (uint256 loanId, OpenTabCredit.Loan memory loan) = credit.getActiveLoan(family);
        assertEq(loan.principal, 1_400000);
        assertEq(loan.coveredAgent, agent);
        (,,, bool open) = cover.covers(loanId);
        assertTrue(open);
        assertEq(cover.paymentVolume(agent), 1_400000);
        assertEq(vault.savedChange(family), 600000);
        assertEq(usdc.balanceOf(address(vault)), 600000);

        (,,,, uint256 spent,,,,,) = policy.agentPolicies(agent);
        assertEq(spent, 1_400000);

        assertEq(familyBefore - usdc.balanceOf(family), loan.insurancePremium + 600000);
    }

    function test_PaymentLogCarriesTheCategory() public {
        vm.recordLogs();
        vm.prank(agent);
        checkout.payAsAgent(family, agent, merchant, 1_000000, keccak256("groceries"), true, bytes32("groceries"));

        Vm.Log[] memory entries = vm.getRecordedLogs();
        bytes32 topic = keccak256("PaymentProcessed(uint256,bytes32,address,address,uint256,uint256,uint256,bytes32,string)");
        bytes32 categoryTopic = bytes32("groceries");
        bool found;
        for (uint256 i; i < entries.length; i++) {
            if (entries[i].emitter != address(checkout) || entries[i].topics[0] != topic) continue;
            assertEq(entries[i].topics[3], categoryTopic);
            found = true;
        }
        assertTrue(found);
        assertEq(vault.savedChange(family), 0);
    }
}

contract RoundUpForkTest is Test {
    address constant ROUTER = 0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E;
    address constant QUOTER = 0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3;
    address constant POSITION_MANAGER = 0x1238536071E1c677A632429e3655c799b22cDA52;
    uint24 constant FEE = 3000;
    int24 constant TICK_LOWER = -887220;
    int24 constant TICK_UPPER = 887220;

    function test_DcaOnASepoliaUniswapPool() public {
        string memory url = vm.envOr("SEPOLIA_RPC_URL", string(""));
        if (bytes(url).length == 0) {
            vm.skip(true);
            return;
        }
        vm.createSelectFork(url);

        MockTokenizedStock usdc = new MockTokenizedStock("TESTNET MOCK USDC", "oUSDC", 6, 100);
        MockTokenizedStock aapl = new MockTokenizedStock("TESTNET MOCK Apple", "oAAPL", 18, 100);
        _seedPool(usdc, aapl, 346_000000, 1_500000);

        OpenTabPolicy policy = new OpenTabPolicy();
        RoundUpVault vault = new RoundUpVault(address(usdc), address(policy), ROUTER, QUOTER, address(this));
        address household = address(0xB22);
        policy.registerHousehold(household, address(this));
        vault.setCheckout(address(this));
        vault.allowStock(address(aapl), FEE);
        vault.setRoundUp(household, true, 1_000000, 1_000000);

        address[] memory tokens = new address[](1);
        tokens[0] = address(aapl);
        uint16[] memory weights = new uint16[](1);
        weights[0] = 10_000;
        vault.setPortfolio(household, tokens, weights);

        uint256 change = 200000;
        usdc.transfer(address(vault), change);
        vault.depositChange(household, 800000, change);
        uint256 spent = vault.dca(household, 500);
        assertEq(spent, change);
        assertGt(vault.holdings(household, address(aapl)), 0);
        assertEq(vault.totalDca(household), change);
    }

    function _seedPool(MockTokenizedStock usdc, MockTokenizedStock stock, uint256 priceUsdc, uint256 usdcAmount) internal {
        address token0 = address(usdc) < address(stock) ? address(usdc) : address(stock);
        address token1 = token0 == address(usdc) ? address(stock) : address(usdc);
        uint256 stockAmount = usdcAmount * 1e18 / priceUsdc;
        uint160 sqrtPrice = token0 == address(usdc)
            ? _encodePriceSqrt(1e18, priceUsdc)
            : _encodePriceSqrt(priceUsdc, 1e18);

        (bool created,) = POSITION_MANAGER.call(
            abi.encodeWithSignature(
                "createAndInitializePoolIfNecessary(address,address,uint24,uint160)",
                token0,
                token1,
                FEE,
                sqrtPrice
            )
        );
        require(created, "pool");

        usdc.approve(POSITION_MANAGER, usdcAmount);
        stock.approve(POSITION_MANAGER, stockAmount);
        uint256 amount0 = token0 == address(usdc) ? usdcAmount : stockAmount;
        uint256 amount1 = token0 == address(usdc) ? stockAmount : usdcAmount;
        MintParams memory params = MintParams({
            token0: token0,
            token1: token1,
            fee: FEE,
            tickLower: TICK_LOWER,
            tickUpper: TICK_UPPER,
            amount0Desired: amount0,
            amount1Desired: amount1,
            amount0Min: 0,
            amount1Min: 0,
            recipient: address(this),
            deadline: block.timestamp + 1 hours
        });
        (bool minted,) = POSITION_MANAGER.call(
            abi.encodeWithSignature(
                "mint((address,address,uint24,int24,int24,uint256,uint256,uint256,uint256,address,uint256))",
                params
            )
        );
        require(minted, "mint");
    }

    struct MintParams {
        address token0;
        address token1;
        uint24 fee;
        int24 tickLower;
        int24 tickUpper;
        uint256 amount0Desired;
        uint256 amount1Desired;
        uint256 amount0Min;
        uint256 amount1Min;
        address recipient;
        uint256 deadline;
    }

    function _encodePriceSqrt(uint256 reserve1, uint256 reserve0) internal pure returns (uint160) {
        return uint160(_sqrt((reserve1 * (uint256(1) << 192)) / reserve0));
    }

    function _sqrt(uint256 x) internal pure returns (uint256 y) {
        if (x == 0) return 0;
        uint256 z = (x + 1) / 2;
        y = x;
        while (z < y) {
            y = z;
            z = (x / z + z) / 2;
        }
    }
}
