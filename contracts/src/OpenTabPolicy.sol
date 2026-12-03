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
    
    // Order approval tracking
    mapping(bytes32 => bool) public approvedOrders;
    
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
     * @notice Approve a specific order (for over-threshold purchases)
     */
    function approveOrder(bytes32 orderId, address merchant, uint256 amount) external onlyOwner {
        require(allowedMerchants[merchant], "Merchant not allowed");
        approvedOrders[orderId] = true;
        emit OrderApproved(orderId, merchant, amount);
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
            if (!approvedOrders[orderId]) {
                return (false, true, "Requires approval");
            }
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
    function recordSpend(uint256 amount) external {
        require(msg.sender == checkout, "Only checkout can record spend");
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
