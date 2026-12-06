// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {AgentCover} from "../src/AgentCover.sol";
import {OpenTabPolicy} from "../src/OpenTabPolicy.sol";
import {OpenTabInsurance} from "../src/OpenTabInsurance.sol";
import {OpenTabCredit} from "../src/OpenTabCredit.sol";
import {OpenTabCheckout} from "../src/OpenTabCheckout.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

contract CoverUsdc is IERC20 {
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

    function allowance(address owner, address spender) external view returns (uint256) {
        return allowances[owner][spender];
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

contract AgentCoverTest is Test {
    CoverUsdc internal usdc;
    AgentCover internal cover;

    address internal attester = address(0xA11);
    address internal lender = address(0xB22);
    address internal reporter = address(0xC33);
    address internal agent = address(0xD44);
    address internal underwriter = address(0xE55);
    address internal outsider = address(0xF66);

    uint256 internal constant CREDIT = 40_000000;
    uint256 internal constant BUDGET = 20_000000;

    function setUp() public {
        usdc = new CoverUsdc();
        cover = new AgentCover(address(usdc), attester);
        vm.startPrank(attester);
        cover.setLender(lender);
        cover.setReporter(reporter, true);
        cover.setUnderwriting(agent, 500, CREDIT, BUDGET);
        cover.setHousehold(underwriter, true);
        vm.stopPrank();

        usdc.mint(underwriter, 1_000_000000);
        usdc.mint(lender, 1_000_000000);
        usdc.mint(outsider, 100_000000);
    }

    function test_InitialScoreSetsPremiumAndCoverageCap() public {
        assertEq(cover.scoreOf(agent), 500);
        assertEq(cover.premiumBpsOf(agent), 100);
        // 40 * 500 / 1000 = 20. Never above the credit limit.
        assertEq(cover.maxCoverageOf(agent), 20_000000);

        _deposit(30_000000);
        (uint256 premium, uint256 rate, uint256 coverage, bool insurable) = cover.quote(agent, 10_000000);
        assertTrue(insurable);
        assertEq(rate, 100);
        assertEq(coverage, 10_000000);
        assertEq(premium, 100000); // $10 * 1% = $0.10

        (,, uint256 tooMuch, bool over) = cover.quote(agent, 21_000000);
        assertFalse(over);
        assertEq(tooMuch, 0);
    }

    function test_HistoryFundingAndCollateralMoveTheScore() public {
        vm.startPrank(reporter);
        for (uint256 i = 0; i < 10; i++) {
            cover.reportPayment(agent, 100_000000);
        }
        vm.stopPrank();
        // +10 payments and +10 for $1,000 of volume.
        assertEq(cover.scoreOf(agent), 520);

        vm.prank(reporter);
        cover.reportFunding(agent, BUDGET);
        // Full month: +100 for the ratio and +10 for one on-time month.
        assertEq(cover.scoreOf(agent), 630);
        assertEq(cover.premiumBpsOf(agent), 50);
        assertEq(cover.monthsFundedOnTime(agent), 1);

        vm.startPrank(outsider);
        usdc.approve(address(cover), 100_000000);
        cover.depositCollateral(agent, 100_000000);
        vm.stopPrank();
        // +10 for $100 of collateral.
        assertEq(cover.scoreOf(agent), 640);
    }

    function test_PartialFundingLowersTheScore() public {
        vm.prank(reporter);
        cover.reportFunding(agent, BUDGET / 2);
        assertEq(cover.monthsSeen(agent), 1);
        assertEq(cover.monthsFundedOnTime(agent), 0);
        // Half the budget is 0% on time: -100.
        assertEq(cover.scoreOf(agent), 400);
        assertEq(cover.premiumBpsOf(agent), 100);
    }

    function test_OnTimeLoansLowerThePremiumAndDefaultsCutTheAgentOff() public {
        _deposit(100_000000);
        for (uint256 id = 1; id <= 5; id++) {
            _open(id, 1_000000);
            vm.prank(lender);
            cover.releaseCoverage(id, true);
        }
        // 5 * 20 = +100, score 600, the 50 bps tier.
        assertEq(cover.scoreOf(agent), 600);
        assertEq(cover.premiumBpsOf(agent), 50);

        address weak = address(0xD45);
        vm.prank(attester);
        cover.setUnderwriting(weak, 300, CREDIT, BUDGET);
        (uint256 premium,,,) = cover.quote(weak, 1_000000);
        vm.startPrank(lender);
        usdc.approve(address(cover), premium);
        cover.cover(6, weak, 1_000000);
        vm.stopPrank();
        vm.expectEmit(true, false, false, true);
        emit AgentCover.AgentUninsurable(weak, 100);
        vm.prank(lender);
        cover.settleDefault(6, lender);
        assertEq(cover.scoreOf(weak), 100);
        assertEq(cover.premiumBpsOf(weak), 0);
        (,,, bool insurable) = cover.quote(weak, 1_000000);
        assertFalse(insurable);
    }

    function test_PremiumIncreasesShareValueAndLockedFundsStay() public {
        _deposit(100_000000);
        _open(1, 10_000000);

        assertEq(cover.totalPremiums(), 100000);
        assertEq(cover.totalAssets(), 100_000000 + 100000);
        assertEq(cover.activeCoverage(), 10_000000);

        vm.prank(underwriter);
        vm.expectRevert("Liquidity locked");
        cover.withdraw(100_000000);

        vm.prank(lender);
        cover.releaseCoverage(1, true);
        assertEq(cover.activeCoverage(), 0);
        assertEq(cover.repaidOnTime(agent), 1);

        vm.prank(underwriter);
        uint256 out = cover.withdraw(100_000000);
        assertEq(out, 100_000000 + 100000);
        assertEq(usdc.balanceOf(underwriter), 1_000_000000 - 100_000000 + out);
    }

    function test_LateRepaymentIsRecorded() public {
        _deposit(20_000000);
        _open(1, 1_000000);
        vm.prank(lender);
        cover.releaseCoverage(1, false);
        assertEq(cover.repaidLate(agent), 1);
        assertEq(cover.scoreOf(agent), 485);
    }

    function test_DefaultSlashesCollateralBeforeThePool() public {
        vm.prank(attester);
        cover.setUnderwriting(agent, 1000, 50_000000, BUDGET);
        _deposit(100_000000);

        vm.startPrank(outsider);
        usdc.approve(address(cover), 30_000000);
        cover.depositCollateral(agent, 30_000000);
        vm.stopPrank();

        _open(1, 50_000000);
        uint256 lenderBefore = usdc.balanceOf(lender);
        uint256 assetsBefore = cover.totalAssets();

        vm.prank(lender);
        uint256 paid = cover.settleDefault(1, lender);

        assertEq(paid, 50_000000);
        assertEq(cover.collateralOf(agent), 0);
        assertEq(usdc.balanceOf(lender), lenderBefore + 50_000000);
        // Pool pays the $20 the collateral did not cover.
        assertEq(cover.totalPayouts(), 20_000000);
        assertEq(cover.totalAssets(), assetsBefore - 20_000000);
        assertEq(cover.activeCoverage(), 0);
        assertEq(cover.defaults(agent), 1);
    }

    function test_UninsurableAgentIsRejected() public {
        vm.prank(attester);
        cover.setUnderwriting(agent, 100, CREDIT, BUDGET);
        (,,, bool insurable) = cover.quote(agent, 1_000000);
        assertFalse(insurable);

        _deposit(50_000000);
        vm.startPrank(lender);
        usdc.approve(address(cover), 1_000000);
        vm.expectRevert("Uninsurable");
        cover.cover(1, agent, 1_000000);
        vm.stopPrank();
    }

    function test_AccessControl() public {
        vm.prank(outsider);
        vm.expectRevert("Only attester");
        cover.setUnderwriting(agent, 500, CREDIT, BUDGET);

        vm.prank(outsider);
        vm.expectRevert("Only reporter");
        cover.reportPayment(agent, 1_000000);

        vm.prank(outsider);
        vm.expectRevert("Only reporter");
        cover.reportFunding(agent, 1_000000);

        vm.prank(outsider);
        vm.expectRevert("Only lender");
        cover.cover(1, agent, 1_000000);

        vm.prank(outsider);
        vm.expectRevert("Only lender");
        cover.settleDefault(1, lender);

        vm.prank(outsider);
        vm.expectRevert("Only attester");
        cover.withdrawCollateral(agent, outsider, 1);

        vm.prank(reporter);
        vm.expectRevert("Only lender");
        cover.releaseCoverage(1, true);
    }

    function test_CollateralStaysWhileCoverIsOpen() public {
        vm.startPrank(outsider);
        usdc.approve(address(cover), 5_000000);
        cover.depositCollateral(agent, 5_000000);
        vm.stopPrank();

        _deposit(30_000000);
        _open(1, 1_000000);

        vm.prank(attester);
        vm.expectRevert("Coverage is open");
        cover.withdrawCollateral(agent, outsider, 1_000000);

        vm.prank(lender);
        cover.releaseCoverage(1, true);
        vm.prank(attester);
        cover.withdrawCollateral(agent, outsider, 5_000000);
        assertEq(cover.collateralOf(agent), 0);
    }

    function test_OutsiderDepositReverts() public {
        vm.startPrank(outsider);
        usdc.approve(address(cover), 1_000000);
        vm.expectRevert(abi.encodeWithSelector(AgentCover.NotHousehold.selector, outsider));
        cover.deposit(1_000000);
        vm.stopPrank();
        assertEq(cover.totalAssets(), 0);
    }

    function test_HouseholdDepositEarnsPremium() public {
        _deposit(10_000000);
        _open(1, 1_000000);
        vm.prank(lender);
        cover.releaseCoverage(1, true);

        uint256 shares = cover.sharesOf(underwriter);
        vm.prank(underwriter);
        uint256 out = cover.withdraw(shares);
        // Score 500 is 100 bps, so a $1 tab adds $0.01 to the pool.
        assertEq(out, 10_000000 + 10000);
    }

    function test_DeregisteredHouseholdCanStillWithdraw() public {
        _deposit(10_000000);
        vm.prank(attester);
        cover.setHousehold(underwriter, false);
        assertFalse(cover.isHousehold(underwriter));

        vm.prank(underwriter);
        uint256 out = cover.withdraw(10_000000);
        assertEq(out, 10_000000);
        assertEq(cover.sharesOf(underwriter), 0);

        vm.startPrank(underwriter);
        usdc.approve(address(cover), 1_000000);
        vm.expectRevert(abi.encodeWithSelector(AgentCover.NotHousehold.selector, underwriter));
        cover.deposit(1_000000);
        vm.stopPrank();
    }

    function test_DepositForAnotherAccountRequiresBothHouseholds() public {
        address peer = address(0x1111);
        vm.prank(attester);
        cover.setHousehold(peer, true);

        vm.startPrank(outsider);
        usdc.approve(address(cover), 1_000000);
        vm.expectRevert(abi.encodeWithSelector(AgentCover.NotHousehold.selector, outsider));
        cover.deposit(1_000000, peer);
        vm.stopPrank();

        vm.startPrank(underwriter);
        usdc.approve(address(cover), 1_000000);
        vm.expectRevert(abi.encodeWithSelector(AgentCover.NotHousehold.selector, outsider));
        cover.deposit(1_000000, outsider);
        vm.stopPrank();

        vm.startPrank(underwriter);
        cover.deposit(1_000000, peer);
        vm.stopPrank();
        assertEq(cover.sharesOf(peer), 1_000000);
        assertEq(cover.sharesOf(underwriter), 0);
    }

    function test_SetAgentAccountsRegistersTheHousehold() public {
        address home = address(0x2222);
        vm.prank(attester);
        cover.setAgentAccounts(agent, home, address(0));
        assertTrue(cover.isHousehold(home));
    }

    function _deposit(uint256 amount) internal {
        vm.startPrank(underwriter);
        usdc.approve(address(cover), amount);
        cover.deposit(amount);
        vm.stopPrank();
    }

    function _open(uint256 loanId, uint256 amount) internal {
        (uint256 premium,,,) = cover.quote(agent, amount);
        vm.startPrank(lender);
        usdc.approve(address(cover), premium);
        cover.cover(loanId, agent, amount);
        vm.stopPrank();
    }
}

contract AgentCoverCreditTest is Test {
    CoverUsdc internal usdc;
    OpenTabPolicy internal policy;
    OpenTabInsurance internal insurance;
    OpenTabCredit internal credit;
    OpenTabCheckout internal checkout;
    AgentCover internal cover;

    address internal owner = address(0xA11);
    address internal family = address(0xB22);
    address internal agent = address(0xD44);
    address internal merchant = address(0xE55);
    address internal funder = address(0xF66);

    function setUp() public {
        vm.startPrank(owner);
        usdc = new CoverUsdc();
        policy = new OpenTabPolicy();
        insurance = new OpenTabInsurance(address(usdc));
        credit = new OpenTabCredit(address(usdc), address(insurance), address(policy));
        checkout = new OpenTabCheckout(address(usdc), address(policy), owner, owner);
        cover = new AgentCover(address(usdc), owner);

        policy.setCheckout(address(checkout));
        policy.setMerchantAllowed(merchant, true);
        policy.registerHousehold(family, owner);
        address[] memory shops = new address[](1);
        shops[0] = merchant;
        bytes32[] memory categories = new bytes32[](0);
        policy.createAgent(family, agent, "Lucho", "Household agent", 100_000000, 40_000000, shops, categories);

        checkout.setCredit(address(credit));
        checkout.registerMerchant("diapershop.opentab.eth", merchant);
        credit.setCheckout(address(checkout));
        credit.setAgentCover(address(cover));
        insurance.setPayoutCaller(address(credit));
        cover.setLender(address(credit));
        cover.setReporter(address(checkout), true);
        cover.setUnderwriting(agent, 500, 40_000000, 20_000000);
        cover.setHousehold(funder, true);
        vm.stopPrank();

        usdc.mint(funder, 500_000000);
        usdc.mint(family, 50_000000);

        vm.startPrank(funder);
        usdc.approve(address(credit), 100_000000);
        credit.fundPool(100_000000);
        usdc.approve(address(cover), 50_000000);
        cover.deposit(50_000000);
        usdc.approve(address(insurance), 20_000000);
        insurance.fundReserve(20_000000);
        vm.stopPrank();

        vm.prank(family);
        usdc.approve(address(credit), type(uint256).max);
    }

    function test_AgentTabUsesThePoolAndLegacyDrawDoesNot() public {
        (uint256 premiumsBefore,,,) = insurance.getReserveStatus();

        vm.prank(agent);
        checkout.payAsAgent(family, agent, merchant, 10_000000, keccak256("tab"), true, bytes32(0));

        (uint256 loanId, OpenTabCredit.Loan memory loan) = credit.getActiveLoan(family);
        assertEq(loan.coveredAgent, agent);
        assertEq(loan.insurancePremium, 100000);
        (,,, bool open) = cover.covers(loanId);
        assertTrue(open);
        assertEq(cover.paymentCount(agent), 1);
        assertEq(cover.totalPremiums(), 100000);

        (uint256 premiumsAfter,,,) = insurance.getReserveStatus();
        assertEq(premiumsAfter, premiumsBefore);

        vm.prank(family);
        credit.repay(loanId, 10_000000);
        (,,, bool stillOpen) = cover.covers(loanId);
        assertFalse(stillOpen);
        assertEq(cover.repaidOnTime(agent), 1);
        assertEq(cover.activeCoverage(), 0);

        vm.prank(owner);
        credit.setCheckout(address(this));
        uint256 legacyId = credit.draw(family, 5_000000, "legacy");
        assertEq(credit.getLoan(legacyId).coveredAgent, address(0));
        (uint256 premiumsLegacy,,,) = insurance.getReserveStatus();
        assertGt(premiumsLegacy, premiumsBefore);
    }

    function test_AgentDefaultPaysCollateralThenThePool() public {
        vm.startPrank(funder);
        usdc.approve(address(cover), 4_000000);
        cover.depositCollateral(agent, 4_000000);
        vm.stopPrank();

        vm.prank(agent);
        checkout.payAsAgent(family, agent, merchant, 10_000000, keccak256("default-tab"), true, bytes32(0));
        (uint256 loanId,) = credit.getActiveLoan(family);

        uint256 poolBefore = credit.poolBalance();
        vm.warp(block.timestamp + 8 days);
        vm.prank(owner);
        credit.markDefault(loanId);

        assertTrue(credit.getLoan(loanId).defaulted);
        assertEq(cover.collateralOf(agent), 0);
        assertEq(cover.totalPayouts(), 6_000000);
        assertEq(credit.poolBalance(), poolBefore + 10_000000);
    }
}
