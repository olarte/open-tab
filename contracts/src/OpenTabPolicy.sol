// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title OpenTabPolicy
 * @notice Manages family spending rules, caps, and merchant allowlists
 * @dev Dollar amounts are in USDC with 6 decimals (e.g., 200_000000 = $200)
 */
contract OpenTabPolicy is Ownable {
    // Policy limits (in USDC, 6 decimals)
    uint256 public monthlyCap = 200_000000; // $200
    uint256 public reviewThreshold = 60_000000; // $60
    uint256 public creditLimit = 40_000000; // $40
    
    // Authorized checkout contract
    address public checkout;

    // Monthly spend tracking
    uint256 public currentPeriodId;
    uint256 public currentPeriodSpend;
    uint256 public periodStartTime;
    
    // Merchant allowlist
    mapping(address => bool) public allowedMerchants;
    address[] public merchantList;
    
    // Order approval tracking with binding and expiry
    struct OrderApproval {
        address family;
        address merchant;
        uint256 amount;
        uint256 expiry;
        bool used;
    }
    
    mapping(bytes32 => OrderApproval) public orderApprovals;
    mapping(bytes32 => bool) public usedOrderIds;
    
    // Events
    event LimitsUpdated(uint256 monthlyCap, uint256 reviewThreshold, uint256 creditLimit);
    event MerchantAllowed(address indexed merchant, bool allowed);
    event OrderApproved(bytes32 indexed orderId, address merchant, uint256 amount);
    event SpendRecorded(uint256 periodId, uint256 amount, uint256 totalSpend);
    event PeriodReset(uint256 newPeriodId, uint256 timestamp);

    constructor() Ownable(msg.sender) {
        periodStartTime = block.timestamp;
        currentPeriodId = 1;
    }

    /**
     * @notice Update spending limits
     */
    function setLimits(
        uint256 _monthlyCap,
        uint256 _reviewThreshold,
        uint256 _creditLimit
    ) external onlyOwner {
        require(_monthlyCap > 0, "Monthly cap must be positive");
        require(_reviewThreshold <= _monthlyCap, "Review threshold too high");
        require(_creditLimit <= _monthlyCap, "Credit limit too high");
        
        monthlyCap = _monthlyCap;
        reviewThreshold = _reviewThreshold;
        creditLimit = _creditLimit;
        
        emit LimitsUpdated(_monthlyCap, _reviewThreshold, _creditLimit);
    }

    /**
     * @notice Add or remove a merchant from the allowlist
     */
    function setMerchantAllowed(address merchant, bool allowed) external onlyOwner {
        require(merchant != address(0), "Invalid merchant address");
        
        bool wasAllowed = allowedMerchants[merchant];
        allowedMerchants[merchant] = allowed;
        
        if (allowed && !wasAllowed) {
            merchantList.push(merchant);
        }
        
        emit MerchantAllowed(merchant, allowed);
    }

    /**
     * @notice Approve a specific order with binding and expiry
     * @param orderId Unique order identifier
     * @param family Family account for this order
     * @param merchant Merchant for this order
     * @param amount Exact amount for this order
     * @param expiry Timestamp when approval expires
     */
    function approveOrder(
        bytes32 orderId,
        address family,
        address merchant,
        uint256 amount,
        uint256 expiry
    ) external onlyOwner {
        require(allowedMerchants[merchant], "Merchant not allowed");
        require(expiry > block.timestamp, "Expiry must be in future");
        require(!usedOrderIds[orderId], "Order ID already used");
        
        orderApprovals[orderId] = OrderApproval({
            family: family,
            merchant: merchant,
            amount: amount,
            expiry: expiry,
            used: false
        });
        
        emit OrderApproved(orderId, merchant, amount);
    }
    
    /**
     * @notice Mark an order as used (called by checkout after payment)
     */
    function markOrderUsed(bytes32 orderId) external {
        require(msg.sender == checkout, "Only checkout can mark used");
        require(orderApprovals[orderId].family != address(0), "Order not approved");
        require(!orderApprovals[orderId].used, "Order already used");
        
        orderApprovals[orderId].used = true;
        usedOrderIds[orderId] = true;
    }

    /**
     * @notice Check if an order needs review
     */
    function needsReview(uint256 amount) public view returns (bool) {
        return amount > reviewThreshold;
    }

    /**
     * @notice Check if an order is within policy limits
     * @dev Called by checkout before payment
     */
    function checkOrder(
        address family,
        address merchant,
        uint256 amount,
        bytes32 orderId
    ) external view returns (bool canProceed, bool needsApproval, string memory reason) {
        // Check if merchant is allowed
        if (!allowedMerchants[merchant]) {
            return (false, false, "Merchant not allowed");
        }

        // Reset period if needed
        if (block.timestamp >= periodStartTime + 30 days) {
            // Period needs reset, treat as new period with zero spend
            uint256 projectedSpend = amount;
            if (projectedSpend > monthlyCap) {
                return (false, false, "Exceeds monthly cap");
            }
        } else {
            // Check against current period spend
            if (currentPeriodSpend + amount > monthlyCap) {
                return (false, false, "Exceeds monthly cap");
            }
        }

        // Check if needs review
        if (amount > reviewThreshold) {
            OrderApproval memory approval = orderApprovals[orderId];
            
            if (approval.family == address(0)) {
                // Not approved at all
                return (false, true, "Requires approval");
            }
            
            // Verify approval binding
            if (approval.family != family) {
                return (false, false, "Approval for different family");
            }
            if (approval.merchant != merchant) {
                return (false, false, "Approval for different merchant");
            }
            if (approval.amount != amount) {
                return (false, false, "Approval for different amount");
            }
            if (approval.expiry < block.timestamp) {
                return (false, false, "Approval expired");
            }
            if (approval.used) {
                return (false, false, "Order already paid");
            }
        }
        
        // Check for replay/double-pay
        if (usedOrderIds[orderId]) {
            return (false, false, "Order ID already used");
        }

        return (true, false, "");
    }

    /**
     * @notice Set checkout contract address (only owner)
     */
    function setCheckout(address _checkout) external onlyOwner {
        require(_checkout != address(0), "Invalid checkout address");
        checkout = _checkout;
    }

    /**
     * @notice Record a completed purchase
     * @dev Only callable by checkout to prevent spend manipulation
     */
    function recordSpend(uint256 amount, bytes32 orderId) external {
        require(msg.sender == checkout, "Only checkout can record spend");
        
        // Mark order as used to prevent replay
        if (usedOrderIds[orderId]) {
            revert("Order already used");
        }
        usedOrderIds[orderId] = true;
        
        // Also mark approval as used if it exists
        if (orderApprovals[orderId].family != address(0)) {
            orderApprovals[orderId].used = true;
        }
        // Reset period if 30 days have passed
        if (block.timestamp >= periodStartTime + 30 days) {
            currentPeriodId++;
            currentPeriodSpend = 0;
            periodStartTime = block.timestamp;
            emit PeriodReset(currentPeriodId, block.timestamp);
        }

        currentPeriodSpend += amount;
        emit SpendRecorded(currentPeriodId, amount, currentPeriodSpend);
    }

    /**
     * @notice Get remaining budget for current period
     */
    function getRemainingBudget() external view returns (uint256) {
        if (block.timestamp >= periodStartTime + 30 days) {
            return monthlyCap;
        }
        if (currentPeriodSpend >= monthlyCap) {
            return 0;
        }
        return monthlyCap - currentPeriodSpend;
    }

    /**
     * @notice Get list of all allowed merchants
     */
    function getAllowedMerchants() external view returns (address[] memory) {
        uint256 count = 0;
        for (uint256 i = 0; i < merchantList.length; i++) {
            if (allowedMerchants[merchantList[i]]) {
                count++;
            }
        }
        
        address[] memory allowed = new address[](count);
        uint256 index = 0;
        for (uint256 i = 0; i < merchantList.length; i++) {
            if (allowedMerchants[merchantList[i]]) {
                allowed[index] = merchantList[i];
                index++;
            }
        }
        
        return allowed;
    }

    /**
     * @notice Get current policy state
     */
    function getPolicyState() external view returns (
        uint256 _monthlyCap,
        uint256 _reviewThreshold,
        uint256 _creditLimit,
        uint256 _currentSpend,
        uint256 _periodId,
        uint256 _periodStart
    ) {
        return (
            monthlyCap,
            reviewThreshold,
            creditLimit,
            currentPeriodSpend,
            currentPeriodId,
            periodStartTime
        );
    }

    // --- Per-agent policies. The household owner creates and revokes agents. ---

    struct AgentPolicy {
        address household;
        string name;
        string goal;
        uint256 monthlyBudget;
        uint256 spent;
        uint256 periodStart;
        uint256 creditCap;
        bool active;
        uint256 merchantCount;
        uint256 categoryCount;
    }

    mapping(address => AgentPolicy) public agentPolicies;
    mapping(address => address[]) private householdAgentList;
    mapping(address => mapping(address => bool)) public agentMerchantAllowed;
    mapping(address => mapping(bytes32 => bool)) public agentCategoryAllowed;
    mapping(address => address) public householdOwner;

    event HouseholdRegistered(address indexed household, address indexed owner);
    event AgentCreated(
        address indexed household,
        address indexed agent,
        string name,
        string goal,
        uint256 monthlyBudget,
        uint256 creditCap
    );
    event AgentRevoked(address indexed household, address indexed agent);
    event AgentSpendRecorded(address indexed agent, uint256 amount, uint256 totalSpent);

    /**
     * @notice Bind a household account to the owner who may create its agents
     */
    function registerHousehold(address household, address owner_) external onlyOwner {
        require(household != address(0) && owner_ != address(0), "Invalid household");
        householdOwner[household] = owner_;
        emit HouseholdRegistered(household, owner_);
    }

    function agentHousehold(address agent) external view returns (address) {
        return agentPolicies[agent].household;
    }

    function isActiveAgent(address agent) external view returns (bool) {
        return agentPolicies[agent].active;
    }

    /**
     * @notice Create a specialist agent. Only the household owner.
     * @param allowedCategories Empty means no category restriction. A non-empty list is enforced.
     */
    function createAgent(
        address household,
        address agent,
        string calldata name,
        string calldata goal,
        uint256 monthlyBudget,
        uint256 creditCap,
        address[] calldata merchants,
        bytes32[] calldata allowedCategories
    ) external {
        require(msg.sender == householdOwner[household], "Only household owner");
        require(agent != address(0), "Invalid agent");
        require(agentPolicies[agent].household == address(0), "Agent already exists");
        require(bytes(name).length > 0, "Name required");
        require(monthlyBudget > 0, "Budget required");

        agentPolicies[agent] = AgentPolicy({
            household: household,
            name: name,
            goal: goal,
            monthlyBudget: monthlyBudget,
            spent: 0,
            periodStart: block.timestamp,
            creditCap: creditCap,
            active: true,
            merchantCount: merchants.length,
            categoryCount: allowedCategories.length
        });

        for (uint256 i = 0; i < merchants.length; i++) {
            require(merchants[i] != address(0), "Invalid merchant");
            agentMerchantAllowed[agent][merchants[i]] = true;
        }
        for (uint256 i = 0; i < allowedCategories.length; i++) {
            agentCategoryAllowed[agent][allowedCategories[i]] = true;
        }

        householdAgentList[household].push(agent);
        emit AgentCreated(household, agent, name, goal, monthlyBudget, creditCap);
    }

    function revokeAgent(address agent) external {
        AgentPolicy storage agentPolicy = agentPolicies[agent];
        require(agentPolicy.household != address(0), "Unknown agent");
        require(msg.sender == householdOwner[agentPolicy.household], "Only household owner");
        require(agentPolicy.active, "Agent already revoked");
        agentPolicy.active = false;
        emit AgentRevoked(agentPolicy.household, agent);
    }

    /**
     * @notice Check an agent's own budget, merchant list, category list, and credit cap
     */
    function checkAgent(
        address agent,
        address household,
        address merchant,
        uint256 amount,
        bytes32 category,
        bool useCredit
    ) external view returns (bool ok, string memory reason) {
        AgentPolicy storage agentPolicy = agentPolicies[agent];
        if (agentPolicy.household == address(0) || !agentPolicy.active) {
            return (false, "Agent not active");
        }
        if (agentPolicy.household != household) {
            return (false, "Agent not in household");
        }
        if (!agentMerchantAllowed[agent][merchant]) {
            return (false, "Merchant not allowed for agent");
        }
        if (agentPolicy.categoryCount > 0 && !agentCategoryAllowed[agent][category]) {
            return (false, "Category not allowed for agent");
        }
        uint256 spentNow = block.timestamp >= agentPolicy.periodStart + 30 days ? 0 : agentPolicy.spent;
        if (spentNow + amount > agentPolicy.monthlyBudget) {
            return (false, "Exceeds agent budget");
        }
        if (useCredit && amount > agentPolicy.creditCap) {
            return (false, "Exceeds agent credit cap");
        }
        return (true, "");
    }

    function recordAgentSpend(address agent, uint256 amount) external {
        require(msg.sender == checkout, "Only checkout can record spend");
        AgentPolicy storage agentPolicy = agentPolicies[agent];
        require(agentPolicy.active, "Agent not active");
        if (block.timestamp >= agentPolicy.periodStart + 30 days) {
            agentPolicy.periodStart = block.timestamp;
            agentPolicy.spent = 0;
        }
        agentPolicy.spent += amount;
        emit AgentSpendRecorded(agent, amount, agentPolicy.spent);
    }

    function getHouseholdAgents(address household) external view returns (address[] memory) {
        return householdAgentList[household];
    }

    function getAgent(address agent) external view returns (
        address household,
        string memory name,
        string memory goal,
        uint256 monthlyBudget,
        uint256 spent,
        uint256 creditCap,
        bool active
    ) {
        AgentPolicy storage agentPolicy = agentPolicies[agent];
        uint256 spentNow = block.timestamp >= agentPolicy.periodStart + 30 days ? 0 : agentPolicy.spent;
        return (
            agentPolicy.household,
            agentPolicy.name,
            agentPolicy.goal,
            agentPolicy.monthlyBudget,
            spentNow,
            agentPolicy.creditCap,
            agentPolicy.active
        );
    }
}
