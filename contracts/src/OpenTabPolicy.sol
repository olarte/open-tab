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
}
