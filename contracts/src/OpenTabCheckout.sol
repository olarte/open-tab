// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {OpenTabPolicy} from "./OpenTabPolicy.sol";
import {OpenTabCredit} from "./OpenTabCredit.sol";
import {IRoundUp} from "./IRoundUp.sol";

/**
 * @title OpenTabCheckout
 * @notice Payment processor with merchant registry, fee splits, and policy enforcement
 * @dev The main interface for payments - enforces caps, routes fees, and coordinates with credit
 */
contract OpenTabCheckout is Ownable {
    IERC20 public immutable usdc;
    OpenTabPolicy public policy;
    OpenTabCredit public credit;
    IRoundUp public roundUp;
    
    // Fee configuration (in basis points)
    uint256 public interchangeBps = 200; // 2% total
    uint256 public protocolFeeBps = 100; // 1.0%
    uint256 public merchantBonusBps = 70; // 0.7%
    uint256 public agentBonusBps = 30; // 0.3%
    
    // Fee collection addresses
    address public protocolTreasury;
    address public agentWallet;
    
    // Merchant registry
    struct Merchant {
        string ensName;
        address payoutAddress;
        bool registered;
        uint256 totalReceived;
        uint256 bonusEarned;
    }
    
    mapping(address => Merchant) public merchants;
    address[] public merchantList;
    mapping(bytes32 => address) public merchantByName;

    // Optional future onboarding role. The owner can always register.
    address public onboardingRole;
    
    // Payment tracking
    struct Payment {
        bytes32 orderId;
        address family;
        address merchant;
        uint256 amount;
        uint256 fees;
        uint256 loanId;
        uint256 timestamp;
        bool completed;
        bytes32 category;
        string description;
    }
    
    uint256 public nextPaymentId = 1;
    mapping(uint256 => Payment) public payments;
    mapping(bytes32 => uint256) public orderToPayment;
    
    // Events
    event MerchantRegistered(address indexed merchant, string ensName, address payoutAddress);
    event OnboardingRoleUpdated(address indexed role);
    event FeeConfigUpdated(uint256 interchangeBps, uint256 protocolBps, uint256 merchantBps, uint256 agentBps);
    event RoundUpVaultSet(address indexed vault);
    event PaymentProcessed(
        uint256 paymentId,
        bytes32 indexed orderId,
        address indexed family,
        address merchant,
        uint256 amount,
        uint256 fees,
        uint256 loanId,
        bytes32 indexed category,
        string description
    );
    event FeeSplit(
        uint256 indexed paymentId,
        uint256 protocolFee,
        uint256 merchantBonus,
        uint256 agentBonus
    );

    constructor(
        address _usdc,
        address _policy,
        address _protocolTreasury,
        address _agentWallet
    ) Ownable(msg.sender) {
        require(_usdc != address(0), "Invalid USDC address");
        require(_policy != address(0), "Invalid policy address");
        require(_protocolTreasury != address(0), "Invalid treasury");
        require(_agentWallet != address(0), "Invalid agent wallet");
        
        usdc = IERC20(_usdc);
        policy = OpenTabPolicy(_policy);
        protocolTreasury = _protocolTreasury;
        agentWallet = _agentWallet;
    }

    /**
     * @notice Set credit contract address
     */
    function setCredit(address _credit) external onlyOwner {
        require(_credit != address(0), "Invalid credit address");
        credit = OpenTabCredit(_credit);
    }

    /// @notice Round-up savings. The zero address turns it off.
    function setRoundUpVault(address vault) external onlyOwner {
        roundUp = IRoundUp(vault);
        emit RoundUpVaultSet(vault);
    }

    /**
     * @notice Update fee configuration
     */
    function setFeeConfig(
        uint256 _interchangeBps,
        uint256 _protocolBps,
        uint256 _merchantBps,
        uint256 _agentBps
    ) external onlyOwner {
        require(_interchangeBps <= 1000, "Interchange too high"); // Max 10%
        require(_protocolBps + _merchantBps + _agentBps == _interchangeBps, "Fee split mismatch");
        
        interchangeBps = _interchangeBps;
        protocolFeeBps = _protocolBps;
        merchantBonusBps = _merchantBps;
        agentBonusBps = _agentBps;
        
        emit FeeConfigUpdated(_interchangeBps, _protocolBps, _merchantBps, _agentBps);
    }

    /**
     * @notice Update treasury and agent addresses
     */
    function setFeeRecipients(address _treasury, address _agent) external onlyOwner {
        require(_treasury != address(0) && _agent != address(0), "Invalid addresses");
        protocolTreasury = _treasury;
        agentWallet = _agent;
    }

    /**
     * @notice Grant a future onboarding role. The owner can always register.
     */
    function setOnboardingRole(address role) external onlyOwner {
        onboardingRole = role;
        emit OnboardingRoleUpdated(role);
    }

    /**
     * @notice Register a merchant
     * @dev Owner or the onboarding role. Names are unique, ignoring ASCII case.
     */
    function registerMerchant(
        string memory ensName,
        address payoutAddress
    ) external returns (bool) {
        require(
            msg.sender == owner() || (onboardingRole != address(0) && msg.sender == onboardingRole),
            "Only registrar"
        );
        require(payoutAddress != address(0), "Invalid payout address");
        require(bytes(ensName).length > 0, "Name required");
        require(!merchants[payoutAddress].registered, "Already registered");

        bytes32 nameId = _nameKey(ensName);
        require(merchantByName[nameId] == address(0), "Name already registered");
        
        merchants[payoutAddress] = Merchant({
            ensName: ensName,
            payoutAddress: payoutAddress,
            registered: true,
            totalReceived: 0,
            bonusEarned: 0
        });
        merchantByName[nameId] = payoutAddress;
        
        merchantList.push(payoutAddress);
        
        emit MerchantRegistered(payoutAddress, ensName, payoutAddress);
        return true;
    }

    /**
     * @dev ASCII-lowercase key so "LaCocina" and "lacocina" cannot both register.
     */
    function _nameKey(string memory ensName) internal pure returns (bytes32) {
        bytes memory raw = bytes(ensName);
        bytes memory lower = new bytes(raw.length);
        for (uint256 i = 0; i < raw.length; i++) {
            bytes1 c = raw[i];
            if (c >= 0x41 && c <= 0x5A) {
                c = bytes1(uint8(c) + 32);
            }
            lower[i] = c;
        }
        return keccak256(lower);
    }

    /**
     * @notice Calculate fees for an amount
     */
    function calculateFees(uint256 amount) public view returns (
        uint256 totalFee,
        uint256 protocolFee,
        uint256 merchantBonus,
        uint256 agentBonus
    ) {
        // Each component rounds down. Their sum can be a unit or two under
        // (amount * interchangeBps) / 10000. That dust stays with the merchant
        // so a tiny payment never fails the exact-split check.
        protocolFee = (amount * protocolFeeBps) / 10000;
        merchantBonus = (amount * merchantBonusBps) / 10000;
        agentBonus = (amount * agentBonusBps) / 10000;
        totalFee = protocolFee + merchantBonus + agentBonus;
        
        return (totalFee, protocolFee, merchantBonus, agentBonus);
    }

    /**
     * @notice Quote an order (check policy and calculate fees)
     */
    function quote(
        address family,
        address merchant,
        uint256 amount,
        bytes32 orderId
    ) external view returns (
        bool canProceed,
        bool needsApproval,
        bool needsCredit,
        uint256 totalFee,
        string memory reason
    ) {
        // Check merchant registration
        if (!merchants[merchant].registered) {
            return (false, false, false, 0, "Merchant not registered");
        }
        
        // Check policy
        (bool policyOk, bool approval, string memory policyReason) = 
            policy.checkOrder(family, merchant, amount, orderId);
        
        if (!policyOk) {
            return (false, approval, false, 0, policyReason);
        }
        
        // Calculate fees
        (totalFee, , , ) = calculateFees(amount);
        
        // For now, assume needsCredit is determined by caller
        return (true, approval, false, totalFee, "");
    }

    /**
     * @notice Process a payment
     * @param family Family account making the payment
     * @param merchant Merchant receiving payment
     * @param amount Payment amount (before fees)
     * @param orderId Unique order identifier
     * @param useCredit Whether to draw from credit pool
     * @dev Only callable by the family account itself or its authorized agent
     */
    function pay(
        address family,
        address merchant,
        uint256 amount,
        bytes32 orderId,
        bool useCredit
    ) external returns (uint256 paymentId) {
        address actingAgent = address(0);
        if (policy.agentHousehold(msg.sender) != address(0)) {
            actingAgent = msg.sender;
            _enforceAgent(actingAgent, family, merchant, amount, bytes32(0), useCredit);
        } else {
            require(
                msg.sender == family || msg.sender == owner(),
                "Only family or authorized agent"
            );
        }
        paymentId = _collect(family, merchant, amount, orderId, useCredit, actingAgent, bytes32(0), "");
        if (actingAgent != address(0)) {
            policy.recordAgentSpend(actingAgent, amount);
        }
    }

    /**
     * @notice Pay as a named specialist. The household account, its owner, or the agent may call.
     * @dev Checkout enforces that agent's budget, merchant list, category, and credit cap.
     */
    function payAsAgent(
        address family,
        address agent,
        address merchant,
        uint256 amount,
        bytes32 orderId,
        bool useCredit,
        bytes32 category
    ) external returns (uint256 paymentId) {
        paymentId = _payAsAgent(family, agent, merchant, amount, orderId, useCredit, category, "");
    }

    /**
     * @notice Same as payAsAgent, plus an item description stored on the payment log.
     * @dev `category` is the same bytes32 the policy already enforces, for example bytes32("diapers").
     */
    function payAsAgentWithItem(
        address family,
        address agent,
        address merchant,
        uint256 amount,
        bytes32 orderId,
        bool useCredit,
        bytes32 category,
        string calldata description
    ) external returns (uint256 paymentId) {
        require(bytes(description).length <= 96, "Description too long");
        paymentId = _payAsAgent(family, agent, merchant, amount, orderId, useCredit, category, description);
    }

    function _payAsAgent(
        address family,
        address agent,
        address merchant,
        uint256 amount,
        bytes32 orderId,
        bool useCredit,
        bytes32 category,
        string memory description
    ) internal returns (uint256 paymentId) {
        require(agent != address(0), "Agent required");
        require(
            msg.sender == agent ||
                msg.sender == family ||
                msg.sender == owner() ||
                msg.sender == policy.householdOwner(family),
            "Not authorized for agent"
        );
        _enforceAgent(agent, family, merchant, amount, category, useCredit);
        paymentId = _collect(family, merchant, amount, orderId, useCredit, agent, category, description);
        policy.recordAgentSpend(agent, amount);
    }

    function _enforceAgent(
        address agent,
        address family,
        address merchant,
        uint256 amount,
        bytes32 category,
        bool useCredit
    ) internal view {
        (bool ok, string memory reason) = policy.checkAgent(agent, family, merchant, amount, category, useCredit);
        require(ok, reason);
    }

    struct Settlement {
        uint256 totalFee;
        uint256 protocolFee;
        uint256 merchantBonus;
        uint256 agentBonus;
        uint256 loanId;
    }

    function _collect(
        address family,
        address merchant,
        uint256 amount,
        bytes32 orderId,
        bool useCredit,
        address agent,
        bytes32 category,
        string memory description
    ) internal returns (uint256 paymentId) {
        require(merchants[merchant].registered, "Merchant not registered");
        (bool canProceed, bool needsApproval, string memory reason) = policy.checkOrder(family, merchant, amount, orderId);
        require(canProceed, reason);
        require(!needsApproval, "Order requires approval");

        Settlement memory settlement = _settle(family, merchant, amount, useCredit, agent);
        paymentId = nextPaymentId++;
        payments[paymentId] = Payment({
            orderId: orderId,
            family: family,
            merchant: merchant,
            amount: amount,
            fees: settlement.totalFee,
            loanId: settlement.loanId,
            timestamp: block.timestamp,
            completed: true,
            category: category,
            description: description
        });
        orderToPayment[orderId] = paymentId;
        policy.recordSpend(amount, orderId);
        _roundUp(family, agent, amount);
        emit PaymentProcessed(
            paymentId, orderId, family, merchant, amount, settlement.totalFee, settlement.loanId, category, description
        );
        emit FeeSplit(paymentId, settlement.protocolFee, settlement.merchantBonus, settlement.agentBonus);
    }

    function _settle(
        address family,
        address merchant,
        uint256 amount,
        bool useCredit,
        address agent
    ) internal returns (Settlement memory settlement) {
        (settlement.totalFee, settlement.protocolFee, settlement.merchantBonus, settlement.agentBonus) = calculateFees(amount);

        if (useCredit) {
            require(address(credit) != address(0), "Credit not configured");
            if (agent != address(0) && address(credit.agentCover()) != address(0)) {
                settlement.loanId = credit.drawForAgent(family, agent, amount, "Purchase");
                if (credit.agentCover().isReporter(address(this))) {
                    credit.agentCover().reportPayment(agent, amount);
                }
            } else {
                settlement.loanId = credit.draw(family, amount, "Purchase");
            }
        } else {
            require(usdc.transferFrom(family, address(this), amount), "Payment transfer failed");
        }

        uint256 merchantNet = amount - settlement.protocolFee - settlement.agentBonus;
        if (merchantNet > 0) {
            require(usdc.transfer(merchant, merchantNet), "Merchant payment failed");
        }
        if (settlement.protocolFee > 0) {
            require(usdc.transfer(protocolTreasury, settlement.protocolFee), "Protocol fee failed");
        }
        if (settlement.agentBonus > 0) {
            require(usdc.transfer(agentWallet, settlement.agentBonus), "Agent bonus failed");
        }
        assert(merchantNet + settlement.protocolFee + settlement.agentBonus == amount);

        merchants[merchant].totalReceived += merchantNet;
        merchants[merchant].bonusEarned += settlement.merchantBonus;
    }

    /// @dev Change comes from the household's own USDC. It is not part of the loan or the premium.
    function _roundUp(address family, address agent, uint256 amount) internal {
        if (agent == address(0) || address(roundUp) == address(0)) return;
        uint256 change = roundUp.quoteChange(family, amount);
        if (change == 0) return;
        require(usdc.transferFrom(family, address(roundUp), change), "Round-up transfer failed");
        roundUp.depositChange(family, amount, change);
    }

    /**
     * @notice Get merchant details
     */
    function getMerchant(address merchant) external view returns (Merchant memory) {
        return merchants[merchant];
    }

    /**
     * @notice Get payment details
     */
    function getPayment(uint256 paymentId) external view returns (Payment memory) {
        return payments[paymentId];
    }

    /**
     * @notice Get payment by order ID
     */
    function getPaymentByOrderId(bytes32 orderId) external view returns (uint256 paymentId, Payment memory payment) {
        paymentId = orderToPayment[orderId];
        if (paymentId > 0) {
            payment = payments[paymentId];
        }
        return (paymentId, payment);
    }

    /**
     * @notice Get list of all registered merchants
     */
    function getAllMerchants() external view returns (address[] memory) {
        return merchantList;
    }

    /**
     * @notice Get checkout statistics
     */
    function getStats() external view returns (
        uint256 totalPayments,
        uint256 totalVolume,
        uint256 totalFees
    ) {
        uint256 volume = 0;
        uint256 fees = 0;
        
        for (uint256 i = 1; i < nextPaymentId; i++) {
            if (payments[i].completed) {
                volume += payments[i].amount;
                fees += payments[i].fees;
            }
        }
        
        return (nextPaymentId - 1, volume, fees);
    }
}
