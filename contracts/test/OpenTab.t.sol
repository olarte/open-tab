// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test, console} from "forge-std/Test.sol";
import {OpenTabPolicy} from "../src/OpenTabPolicy.sol";
import {OpenTabCredit} from "../src/OpenTabCredit.sol";
import {OpenTabInsurance} from "../src/OpenTabInsurance.sol";
import {OpenTabCheckout} from "../src/OpenTabCheckout.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

// Mock USDC for testing
contract MockUSDC is IERC20 {
    mapping(address => uint256) private _balances;
    mapping(address => mapping(address => uint256)) private _allowances;
    uint256 private _totalSupply;

    function mint(address to, uint256 amount) external {
        _balances[to] += amount;
        _totalSupply += amount;
        emit Transfer(address(0), to, amount);
    }

    function totalSupply() external view override returns (uint256) {
        return _totalSupply;
    }

    function balanceOf(address account) external view override returns (uint256) {
        return _balances[account];
    }

    function transfer(address to, uint256 amount) external override returns (bool) {
        _balances[msg.sender] -= amount;
        _balances[to] += amount;
        emit Transfer(msg.sender, to, amount);
        return true;
    }

    function allowance(address owner, address spender) external view override returns (uint256) {
        return _allowances[owner][spender];
    }

    function approve(address spender, uint256 amount) external override returns (bool) {
        _allowances[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external override returns (bool) {
        if (_allowances[from][msg.sender] != type(uint256).max) {
            _allowances[from][msg.sender] -= amount;
        }
        _balances[from] -= amount;
        _balances[to] += amount;
        emit Transfer(from, to, amount);
        return true;
    }
}

contract OpenTabTest is Test {
    MockUSDC public usdc;
    OpenTabPolicy public policy;
    OpenTabInsurance public insurance;
    OpenTabCredit public credit;
    OpenTabCheckout public checkout;

    address public owner = address(1);
    address public family = address(2);
    address public merchant1 = address(3); // La Cocina - allowed
    address public merchant2 = address(4); // Diapers - allowed
    address public merchantUnknown = address(5); // Not allowed
    address public protocolTreasury = address(6);
    address public agentWallet = address(7);
    address public poolFunder = address(8);

    function setUp() public {
        vm.startPrank(owner);

        // Deploy mock USDC
        usdc = new MockUSDC();

        // Deploy contracts
        policy = new OpenTabPolicy();
        insurance = new OpenTabInsurance(address(usdc));
        credit = new OpenTabCredit(address(usdc), address(insurance), address(policy));
        checkout = new OpenTabCheckout(
            address(usdc),
            address(policy),
            protocolTreasury,
            agentWallet
        );

        // Link credit to checkout
        checkout.setCredit(address(credit));
        credit.setCheckout(address(checkout));

        // Configure policy - add allowed merchants and set checkout
        policy.setMerchantAllowed(merchant1, true);
        policy.setMerchantAllowed(merchant2, true);
        policy.setCheckout(address(checkout));

        // Register merchants in checkout
        checkout.registerMerchant("lacocina.opentab.eth", merchant1);
        checkout.registerMerchant("diapers.opentab.eth", merchant2);

        // Fund test accounts
        usdc.mint(family, 1000_000000); // $1000
        usdc.mint(poolFunder, 500_000000); // $500 for pool

        vm.stopPrank();

        // Fund insurance reserve
        vm.startPrank(poolFunder);
        usdc.approve(address(insurance), 100_000000);
        insurance.fundReserve(100_000000); // $100 reserve
        vm.stopPrank();

        // Fund credit pool
        vm.startPrank(poolFunder);
        usdc.approve(address(credit), 400_000000);
        credit.fundPool(400_000000); // $400 pool
        vm.stopPrank();

        // Credit may pay claims. The deployer stays admin for the reserve and the rate.
        vm.prank(owner);
        insurance.setPayoutCaller(address(credit));

        // Setup family approvals
        vm.startPrank(family);
        usdc.approve(address(checkout), type(uint256).max);
        usdc.approve(address(credit), type(uint256).max);
        vm.stopPrank();
    }

    function test_InitialState() public view {
        // Policy
        assertEq(policy.monthlyCap(), 200_000000);
        assertEq(policy.reviewThreshold(), 60_000000);
        assertEq(policy.creditLimit(), 40_000000);
        assertTrue(policy.allowedMerchants(merchant1));
        assertTrue(policy.allowedMerchants(merchant2));
        assertFalse(policy.allowedMerchants(merchantUnknown));

        // Insurance
        (uint256 reserve,,,) = insurance.getReserveStatus();
        assertEq(reserve, 100_000000);

        // Credit
        (uint256 poolBalance,,) = credit.getPoolStatus();
        assertEq(poolBalance, 400_000000);
    }

    function test_DirectPaymentAllowed() public {
        // Test allowed payment to merchant1
        uint256 amount = 50_000000; // $50 - under review threshold
        bytes32 orderId = keccak256("order1");

        uint256 familyBalanceBefore = usdc.balanceOf(family);
        uint256 merchantBalanceBefore = usdc.balanceOf(merchant1);

        vm.prank(family);
        uint256 paymentId = checkout.pay(family, merchant1, amount, orderId, false);

        // Check payment was recorded
        assertGt(paymentId, 0);

        // Check merchant received payment minus fees
        uint256 merchantBalanceAfter = usdc.balanceOf(merchant1);
        assertGt(merchantBalanceAfter, merchantBalanceBefore);

        // Check fees were distributed
        assertGt(usdc.balanceOf(protocolTreasury), 0);
        assertGt(usdc.balanceOf(agentWallet), 0);
    }

    function test_PaymentToUnknownMerchantReverts() public {
        uint256 amount = 20_000000;
        bytes32 orderId = keccak256("order-unknown");

        // Should revert because merchant not registered
        vm.prank(family);
        vm.expectRevert("Merchant not registered");
        checkout.pay(family, merchantUnknown, amount, orderId, false);
    }

    function test_UnauthorizedPayerReverts() public {
        uint256 amount = 20_000000;
        bytes32 orderId = keccak256("order-unauthorized");
        
        address attacker = address(0x999);

        // Should revert because caller is not family or authorized agent
        vm.prank(attacker);
        vm.expectRevert("Only family or authorized agent");
        checkout.pay(family, merchant1, amount, orderId, false);
    }

    function test_UnauthorizedCreditDrawReverts() public {
        uint256 amount = 20_000000;
        address attacker = address(0x999);

        // Should revert because only checkout can draw credit
        vm.prank(attacker);
        vm.expectRevert("Only checkout can draw credit");
        credit.draw(family, amount, "Unauthorized attempt");
    }

    function test_UnauthorizedRecordSpendReverts() public {
        uint256 amount = 20_000000;
        address attacker = address(0x999);
        bytes32 orderId = keccak256("test-order");

        // Should revert because only checkout can record spend
        vm.prank(attacker);
        vm.expectRevert("Only checkout can record spend");
        policy.recordSpend(amount, orderId);
    }

    function test_NoFundsStuckInCheckout() public {
        // Pay for something
        uint256 amount = 50_000000; // $50
        bytes32 orderId = keccak256("order-no-stuck-funds");

        uint256 checkoutBalanceBefore = usdc.balanceOf(address(checkout));

        vm.prank(family);
        checkout.pay(family, merchant1, amount, orderId, false);

        uint256 checkoutBalanceAfter = usdc.balanceOf(address(checkout));

        // Checkout should have exact same balance (no funds stuck)
        assertEq(checkoutBalanceAfter, checkoutBalanceBefore, "Funds stuck in checkout");
    }

    function test_MarkDefaultAndInsurancePayout() public {
        // Create a loan with credit
        uint256 loanAmount = 30_000000; // $30
        
        vm.prank(family);
        uint256 paymentId = checkout.pay(family, merchant1, loanAmount, keccak256("loan-default"), true);

        // Get loan ID
        (uint256 loanId,) = credit.getActiveLoan(family);
        assertGt(loanId, 0, "Loan should exist");

        // Check insurance reserve before
        (uint256 reserveBefore,,,) = insurance.getReserveStatus();
        assertGt(reserveBefore, 0, "Insurance should have premium");

        // Check pool balance before
        (uint256 poolBefore,,) = credit.getPoolStatus();

        // Fast forward past due date
        vm.warp(block.timestamp + 8 days);

        // Mark loan as defaulted
        vm.prank(owner);
        credit.markDefault(loanId);

        // Check loan is marked as defaulted
        OpenTabCredit.Loan memory loan = credit.getLoan(loanId);
        assertTrue(loan.defaulted, "Loan should be defaulted");
        assertFalse(loan.repaid, "Loan should not be repaid");

        // Check insurance paid out to pool
        (uint256 poolAfter,,) = credit.getPoolStatus();
        assertEq(poolAfter, poolBefore + loanAmount, "Pool should receive insurance payout");

        // Check family no longer has active loan
        (uint256 activeLoanId,) = credit.getActiveLoan(family);
        assertEq(activeLoanId, 0, "Family should not have active loan");
    }

    function test_PartialInsurancePayoutCreditsPool() public {
        (uint256 reserve,,,) = insurance.getReserveStatus();
        vm.prank(owner);
        insurance.withdrawReserve(owner, reserve - 5_000000);

        uint256 loanAmount = 20_000000;
        vm.prank(family);
        checkout.pay(family, merchant1, loanAmount, keccak256("partial-default"), true);

        (uint256 reserveBefore,,,) = insurance.getReserveStatus();
        assertLt(reserveBefore, loanAmount);

        (uint256 poolBefore,,) = credit.getPoolStatus();
        (uint256 loanId,) = credit.getActiveLoan(family);

        vm.warp(block.timestamp + 8 days);
        vm.prank(owner);
        credit.markDefault(loanId);

        (uint256 poolAfter,,) = credit.getPoolStatus();
        assertEq(poolAfter, poolBefore + reserveBefore, "Partial payout must enter the pool");

        (uint256 reserveAfter,,,) = insurance.getReserveStatus();
        assertEq(reserveAfter, 0);
    }

    function test_MarkDefaultBeforeDueDateReverts() public {
        // Create a loan
        uint256 loanAmount = 20_000000;
        
        vm.prank(family);
        checkout.pay(family, merchant1, loanAmount, keccak256("early-default"), true);

        (uint256 loanId,) = credit.getActiveLoan(family);

        // Try to mark default before due date
        vm.prank(owner);
        vm.expectRevert("Loan not overdue");
        credit.markDefault(loanId);
    }

    function test_InsurancePremiumIsCollected() public {
        // Check initial reserve and premiums
        (uint256 reserveBefore, uint256 premiumsBefore,,) = insurance.getReserveStatus();
        
        // Create a loan with credit
        uint256 loanAmount = 20_000000; // $20
        
        vm.prank(family);
        checkout.pay(family, merchant1, loanAmount, keccak256("premium-test"), true);

        // Check insurance received premium
        (uint256 reserveAfter, uint256 premiumsAfter,,) = insurance.getReserveStatus();
        
        uint256 expectedPremium = insurance.calculatePremium(loanAmount);
        assertEq(premiumsAfter, premiumsBefore + expectedPremium, "Premium should be collected");
        assertEq(reserveAfter, reserveBefore + expectedPremium, "Reserve should increase by premium");
    }

    function test_AdminManagesReserveSeparateFromPayout() public {
        // Credit can pay claims but cannot move the reserve or the rate.
        vm.prank(address(credit));
        vm.expectRevert("Only admin");
        insurance.setPremiumRate(100);

        vm.prank(address(credit));
        vm.expectRevert("Only admin");
        insurance.withdrawReserve(address(credit), 1_000000);

        vm.prank(family);
        vm.expectRevert("Only payout caller");
        insurance.payoutDefault(1, address(credit), 1_000000);

        vm.prank(owner);
        insurance.setPremiumRate(100);
        assertEq(insurance.premiumBps(), 100);

        uint256 ownerBefore = usdc.balanceOf(owner);
        vm.prank(owner);
        insurance.withdrawReserve(owner, 1_000000);
        assertEq(usdc.balanceOf(owner), ownerBefore + 1_000000);

        uint256 creditBefore = usdc.balanceOf(address(credit));
        vm.prank(address(credit));
        uint256 paid = insurance.payoutDefault(7, address(credit), 1_000000);
        assertEq(paid, 1_000000);
        assertEq(usdc.balanceOf(address(credit)), creditBefore + 1_000000);
    }

    function test_NonCreditPayPullsFromFamily() public {
        // Owner initiates payment on behalf of family (like Billy agent would)
        uint256 amount = 10_000000; // $10
        bytes32 orderId = keccak256("agent-initiated");

        uint256 familyBalanceBefore = usdc.balanceOf(family);
        uint256 ownerBalanceBefore = usdc.balanceOf(owner);

        // Owner (agent) calls pay, but USDC should come from family
        vm.prank(owner);
        checkout.pay(family, merchant1, amount, orderId, false);

        // Family balance should decrease, owner balance unchanged
        assertEq(usdc.balanceOf(family), familyBalanceBefore - amount, "Family should pay");
        assertEq(usdc.balanceOf(owner), ownerBalanceBefore, "Owner should not pay");
    }

    function test_OrderReplayPrevention() public {
        // Make a payment
        uint256 amount = 10_000000;
        bytes32 orderId = keccak256("replay-test");

        vm.prank(family);
        checkout.pay(family, merchant1, amount, orderId, false);

        // Try to replay the same order
        vm.prank(family);
        vm.expectRevert("Order ID already used");
        checkout.pay(family, merchant1, amount, orderId, false);
    }

    function test_ApprovalBindingAndExpiry() public {
        uint256 amount = 70_000000; // Over threshold
        bytes32 orderId = keccak256("bound-order");

        // Approve for specific family/merchant/amount
        vm.prank(owner);
        policy.approveOrder(orderId, family, merchant1, amount, block.timestamp + 1 hours);

        // Try different family - should fail
        address otherFamily = address(0x888);
        vm.startPrank(owner);
        usdc.mint(otherFamily, 100_000000);
        vm.stopPrank();
        vm.startPrank(otherFamily);
        usdc.approve(address(checkout), type(uint256).max);
        vm.expectRevert("Approval for different family");
        checkout.pay(otherFamily, merchant1, amount, orderId, false);
        vm.stopPrank();

        // Try different merchant - should fail
        vm.prank(family);
        vm.expectRevert("Approval for different merchant");
        checkout.pay(family, merchant2, amount, orderId, false);

        // Try different amount - should fail
        vm.prank(family);
        vm.expectRevert("Approval for different amount");
        checkout.pay(family, merchant1, amount + 1_000000, orderId, false);

        // Correct parameters should work
        vm.prank(family);
        uint256 paymentId = checkout.pay(family, merchant1, amount, orderId, false);
        assertGt(paymentId, 0);

        // Test expiry
        bytes32 expiredOrderId = keccak256("expired-order");
        vm.prank(owner);
        policy.approveOrder(expiredOrderId, family, merchant1, amount, block.timestamp + 100);
        
        // Warp past expiry
        vm.warp(block.timestamp + 200);
        
        vm.prank(family);
        vm.expectRevert("Approval expired");
        checkout.pay(family, merchant1, amount, expiredOrderId, false);
    }

    function test_PaymentOverMonthlyCap() public {
        // Try to pay more than monthly cap
        uint256 amount = 250_000000; // $250 - exceeds $200 cap
        bytes32 orderId = keccak256("order-over-cap");

        // Should revert due to policy check
        vm.prank(family);
        vm.expectRevert();
        checkout.pay(family, merchant1, amount, orderId, false);
    }

    function test_PaymentWithCredit() public {
        // Make a payment using credit
        uint256 amount = 30_000000; // $30
        bytes32 orderId = keccak256("order-credit");

        uint256 poolBalanceBefore = credit.poolBalance();

        vm.prank(family);
        uint256 paymentId = checkout.pay(family, merchant2, amount, orderId, true);

        assertGt(paymentId, 0);

        // Check loan was created
        (uint256 loanId,) = credit.getActiveLoan(family);
        assertGt(loanId, 0);

        // Pool balance should have decreased
        assertLt(credit.poolBalance(), poolBalanceBefore);
    }

    function test_LoanTermIsConfigurable() public {
        assertEq(credit.loanDuration(), 7 days);

        vm.prank(family);
        vm.expectRevert();
        credit.setLoanDuration(60);

        vm.prank(owner);
        vm.expectRevert("Invalid loan term");
        credit.setLoanDuration(59);

        vm.prank(owner);
        credit.setLoanDuration(60);

        vm.prank(owner);
        credit.setCheckout(address(this));

        uint256 loanId = credit.draw(family, 10_000000, "one-minute");
        assertEq(credit.getLoan(loanId).dueDate, block.timestamp + 60);

        vm.prank(owner);
        vm.expectRevert("Loan not overdue");
        credit.markDefault(loanId);

        vm.warp(block.timestamp + 61);
        vm.prank(owner);
        credit.markDefault(loanId);
        assertTrue(credit.getLoan(loanId).defaulted);

        vm.prank(owner);
        credit.setLoanDuration(7 days);
        uint256 customId = credit.drawWithTerm(family, 5_000000, "custom", 120);
        assertEq(credit.getLoan(customId).dueDate, block.timestamp + 120);
    }

    function test_LoanRepayment() public {
        // Create a loan (via checkout to pass authorization)
        uint256 loanAmount = 25_000000; // $25
        
        // Temporarily set test contract as checkout for this test
        vm.prank(owner);
        credit.setCheckout(address(this));
        
        uint256 loanId = credit.draw(family, loanAmount, "Test purchase");
        
        // Reset checkout
        vm.prank(owner);
        credit.setCheckout(address(checkout));

        // Repay loan
        vm.startPrank(family);
        usdc.approve(address(credit), loanAmount);
        credit.repay(loanId, loanAmount);
        vm.stopPrank();

        // Check loan is marked as repaid
        OpenTabCredit.Loan memory loan = credit.getLoan(loanId);
        assertTrue(loan.repaid);

        // Check family no longer has active loan
        (uint256 activeLoanId,) = credit.getActiveLoan(family);
        assertEq(activeLoanId, 0);
    }

    function test_InsurancePremiumCalculation() public view {
        uint256 loanAmount = 40_000000; // $40
        uint256 premium = insurance.calculatePremium(loanAmount);
        
        // With 50 bps (0.5%), premium should be $0.20 = 200000 (6 decimals)
        assertEq(premium, 200000); // 0.20 USDC
    }

    function test_OverThresholdNeedsApproval() public {
        // Try payment over review threshold without approval
        uint256 amount = 70_000000; // $70 - over $60 threshold
        bytes32 orderId = keccak256("order-over-threshold");

        // Should require approval
        (bool canProceed, bool needsApproval,,,) = checkout.quote(family, merchant1, amount, orderId);
        assertTrue(needsApproval);

        // Try to pay without approval - should fail
        vm.prank(family);
        vm.expectRevert("Requires approval");
        checkout.pay(family, merchant1, amount, orderId, false);

        // Approve order with expiry (1 hour from now)
        vm.prank(owner);
        policy.approveOrder(orderId, family, merchant1, amount, block.timestamp + 1 hours);

        // Now should be able to pay
        vm.prank(family);
        uint256 paymentId = checkout.pay(family, merchant1, amount, orderId, false);
        assertGt(paymentId, 0);
    }

    function test_MonthlySpendTracking() public {
        // Make multiple purchases
        uint256 amount1 = 50_000000;
        uint256 amount2 = 30_000000;
        uint256 amount3 = 40_000000;

        vm.startPrank(family);
        checkout.pay(family, merchant1, amount1, keccak256("order1"), false);
        checkout.pay(family, merchant1, amount2, keccak256("order2"), false);
        checkout.pay(family, merchant2, amount3, keccak256("order3"), false);
        vm.stopPrank();

        // Check spend was tracked
        (, , , uint256 currentSpend,,) = policy.getPolicyState();
        assertEq(currentSpend, amount1 + amount2 + amount3);

        // Try to exceed monthly cap
        uint256 amount4 = 100_000000; // Would exceed $200 cap
        vm.prank(family);
        vm.expectRevert();
        checkout.pay(family, merchant1, amount4, keccak256("order4"), false);
    }

    function test_TinyPaymentDoesNotRevertOnFeeRounding() public {
        // 100 units: interchange rounds to 2, but 0.7% and 0.3% each round to 0.
        // The old split asserted 99 == 100 and reverted.
        uint256 amount = 100;
        bytes32 orderId = keccak256("tiny-rounding");
        uint256 checkoutBefore = usdc.balanceOf(address(checkout));
        uint256 merchantBefore = usdc.balanceOf(merchant1);

        vm.prank(family);
        uint256 paymentId = checkout.pay(family, merchant1, amount, orderId, false);

        assertGt(paymentId, 0);
        assertEq(usdc.balanceOf(address(checkout)), checkoutBefore, "Dust stuck in checkout");
        assertEq(usdc.balanceOf(merchant1), merchantBefore + 99);

        // 50 units: 2% rounds to 1 while every split component rounds to 0.
        vm.prank(family);
        checkout.pay(family, merchant1, 50, keccak256("tinier-rounding"), false);
        assertEq(usdc.balanceOf(address(checkout)), checkoutBefore, "Dust stuck in checkout");
    }

    function test_FeeCalculation() public view {
        uint256 amount = 100_000000; // $100

        (uint256 totalFee, uint256 protocolFee, uint256 merchantBonus, uint256 agentBonus) =
            checkout.calculateFees(amount);

        // With 2% interchange (200 bps)
        assertEq(totalFee, 2_000000); // $2.00

        // Split: 1% protocol, 0.7% merchant, 0.3% agent
        assertEq(protocolFee, 1_000000); // $1.00
        assertEq(merchantBonus, 700000); // $0.70
        assertEq(agentBonus, 300000); // $0.30
    }

    function test_MerchantRegistrationIsRestrictedAndUnique() public {
        address shop = address(0xabc);
        address attacker = address(0x999);

        vm.prank(attacker);
        vm.expectRevert("Only registrar");
        checkout.registerMerchant("newshop.opentab.eth", shop);

        vm.prank(owner);
        checkout.registerMerchant("NewShop.opentab.eth", shop);
        assertTrue(checkout.getMerchant(shop).registered);

        vm.prank(owner);
        vm.expectRevert("Name already registered");
        checkout.registerMerchant("newshop.opentab.eth", address(0xabd));

        address onboarder = address(0x111);
        vm.prank(owner);
        checkout.setOnboardingRole(onboarder);

        vm.prank(onboarder);
        checkout.registerMerchant("other.opentab.eth", address(0xabe));
        assertTrue(checkout.getMerchant(address(0xabe)).registered);
    }

    function test_MerchantStats() public {
        uint256 amount = 50_000000;

        vm.prank(family);
        checkout.pay(family, merchant1, amount, keccak256("order1"), false);

        // Check merchant stats
        OpenTabCheckout.Merchant memory merchantInfo = checkout.getMerchant(merchant1);
        assertGt(merchantInfo.totalReceived, 0);
        assertGt(merchantInfo.bonusEarned, 0);
        assertTrue(merchantInfo.registered);
    }

    function test_QuoteFunctionality() public view {
        uint256 amount = 45_000000; // $45
        bytes32 orderId = keccak256("quote-test");

        (bool canProceed, bool needsApproval,, uint256 totalFee, string memory reason) =
            checkout.quote(family, merchant1, amount, orderId);

        assertTrue(canProceed);
        assertFalse(needsApproval); // Under threshold
        assertGt(totalFee, 0);
        assertEq(bytes(reason).length, 0);
    }

    function test_AvailableCreditCheck() public view {
        uint256 available = credit.getAvailableCredit(family);
        
        // Should be credit limit or pool balance, whichever is smaller
        uint256 creditLimit = policy.creditLimit();
        uint256 poolBalance = credit.poolBalance();
        
        uint256 expected = creditLimit < poolBalance ? creditLimit : poolBalance;
        assertEq(available, expected);
    }

    function test_HouseholdAgentsHaveTheirOwnPolicies() public {
        address householdOwner = address(0xA11);
        address diaperAgent = address(0xD1A);
        address dinnerAgent = address(0xD1B);
        bytes32 diapers = keccak256("diapers");

        vm.prank(family);
        vm.expectRevert();
        policy.registerHousehold(family, householdOwner);

        vm.prank(owner);
        policy.registerHousehold(family, householdOwner);

        address[] memory diaperShops = new address[](1);
        diaperShops[0] = merchant2;
        bytes32[] memory diaperCategories = new bytes32[](1);
        diaperCategories[0] = diapers;

        vm.prank(family);
        vm.expectRevert("Only household owner");
        policy.createAgent(
            family,
            diaperAgent,
            "Diaper Agent",
            "Restock diapers",
            40_000000,
            20_000000,
            diaperShops,
            diaperCategories
        );

        vm.prank(householdOwner);
        policy.createAgent(
            family,
            diaperAgent,
            "Diaper Agent",
            "Restock diapers",
            40_000000,
            20_000000,
            diaperShops,
            diaperCategories
        );

        address[] memory dinnerShops = new address[](1);
        dinnerShops[0] = merchant1;
        bytes32[] memory noCategories = new bytes32[](0);
        vm.prank(householdOwner);
        policy.createAgent(
            family,
            dinnerAgent,
            "Dinner Agent",
            "The usual at La Cocina",
            60_000000,
            40_000000,
            dinnerShops,
            noCategories
        );

        address[] memory agents = policy.getHouseholdAgents(family);
        assertEq(agents.length, 2);

        // A category-restricted agent cannot skip the category by calling pay().
        vm.prank(diaperAgent);
        vm.expectRevert("Category not allowed for agent");
        checkout.pay(family, merchant2, 10_000000, keccak256("diaper-nocat"), false);

        // The household account (Bloxchain) can pay as that agent with the category.
        vm.prank(family);
        uint256 diaperPayment = checkout.payAsAgent(
            family,
            diaperAgent,
            merchant2,
            10_000000,
            keccak256("diaper-ok"),
            false,
            diapers
        );
        assertGt(diaperPayment, 0);
        (,,,, uint256 diaperSpent,, bool diaperActive) = policy.getAgent(diaperAgent);
        assertEq(diaperSpent, 10_000000);
        assertTrue(diaperActive);

        vm.prank(diaperAgent);
        vm.expectRevert("Merchant not allowed for agent");
        checkout.payAsAgent(
            family,
            diaperAgent,
            merchant1,
            5_000000,
            keccak256("diaper-wrong-shop"),
            false,
            diapers
        );

        // Dinner agent has no category list, so pay() is enough.
        vm.prank(dinnerAgent);
        uint256 dinnerPayment = checkout.pay(family, merchant1, 18_000000, keccak256("dinner-ok"), false);
        assertGt(dinnerPayment, 0);

        vm.prank(diaperAgent);
        vm.expectRevert("Exceeds agent credit cap");
        checkout.payAsAgent(
            family,
            diaperAgent,
            merchant2,
            25_000000,
            keccak256("diaper-credit"),
            true,
            diapers
        );

        vm.prank(diaperAgent);
        vm.expectRevert("Exceeds agent budget");
        checkout.payAsAgent(
            family,
            diaperAgent,
            merchant2,
            35_000000,
            keccak256("diaper-budget"),
            false,
            diapers
        );

        vm.prank(family);
        vm.expectRevert("Only household owner");
        policy.revokeAgent(diaperAgent);

        vm.prank(householdOwner);
        policy.revokeAgent(diaperAgent);
        (,,,,,, bool stillActive) = policy.getAgent(diaperAgent);
        assertFalse(stillActive);

        vm.prank(family);
        vm.expectRevert("Agent not active");
        checkout.payAsAgent(
            family,
            diaperAgent,
            merchant2,
            1_000000,
            keccak256("diaper-revoked"),
            false,
            diapers
        );

        // The household itself can still pay under the household rules.
        vm.prank(family);
        uint256 familyPayment = checkout.pay(family, merchant1, 5_000000, keccak256("family-direct"), false);
        assertGt(familyPayment, 0);
    }
}
