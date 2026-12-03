// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title OpenTabInsurance
 * @notice Flash micro-insurance reserve for short-term loans
 * @dev Collects premiums and pays out on defaults. This is a prototype, not a regulated insurance product.
 */
contract OpenTabInsurance is Ownable {
    IERC20 public immutable usdc;
    
    // Premium rate in basis points (default 50 bps = 0.5%)
    uint256 public premiumBps = 50;

    // Deployer admin: reserve withdrawal and the premium rate.
    // Kept separate from payoutCaller so transferring payout rights to Credit
    // does not lock the reserve or the rate.
    address public admin;

    // Credit (or another pool) may call payoutDefault. It cannot withdraw or set the rate.
    address public payoutCaller;
    
    // Reserve tracking
    uint256 public totalReserve;
    uint256 public totalPremiumsCollected;
    uint256 public totalPayouts;
    
    // Events
    event PremiumCollected(uint256 indexed loanId, address indexed family, uint256 amount);
    event DefaultPayout(uint256 indexed loanId, address indexed creditPool, uint256 amount);
    event PremiumRateUpdated(uint256 newBps);
    event ReserveFunded(address indexed funder, uint256 amount);
    event ReserveWithdrawn(address indexed recipient, uint256 amount);
    event AdminUpdated(address indexed admin);
    event PayoutCallerUpdated(address indexed payoutCaller);

    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin");
        _;
    }

    constructor(address _usdc) Ownable(msg.sender) {
        require(_usdc != address(0), "Invalid USDC address");
        usdc = IERC20(_usdc);
        admin = msg.sender;
        emit AdminUpdated(msg.sender);
    }

    /**
     * @notice Hand the admin role to a new address
     * @dev Admin manages the reserve and the premium rate. It is not the payout role.
     */
    function setAdmin(address newAdmin) external onlyAdmin {
        require(newAdmin != address(0), "Invalid admin");
        admin = newAdmin;
        emit AdminUpdated(newAdmin);
    }

    /**
     * @notice Allow a contract (OpenTabCredit) to pay claims
     * @dev Does not grant withdraw or rate changes.
     */
    function setPayoutCaller(address caller) external onlyAdmin {
        require(caller != address(0), "Invalid payout caller");
        payoutCaller = caller;
        emit PayoutCallerUpdated(caller);
    }

    /**
     * @notice Update the premium rate
     */
    function setPremiumRate(uint256 newBps) external onlyAdmin {
        require(newBps <= 300, "Premium rate too high"); // Max 3%
        premiumBps = newBps;
        emit PremiumRateUpdated(newBps);
    }

    /**
     * @notice Calculate premium for a loan amount
     */
    function calculatePremium(uint256 loanAmount) public view returns (uint256) {
        return (loanAmount * premiumBps) / 10000;
    }

    /**
     * @notice Collect premium when a loan is opened
     * @dev Called by OpenTabCredit when drawing a loan
     */
    function collectPremium(uint256 loanId, address family, uint256 loanAmount) external returns (uint256 premium) {
        premium = calculatePremium(loanAmount);
        require(premium > 0, "Premium must be positive");
        
        // Transfer premium from caller (should be credit contract)
        require(usdc.transferFrom(msg.sender, address(this), premium), "Premium transfer failed");
        
        totalReserve += premium;
        totalPremiumsCollected += premium;
        
        emit PremiumCollected(loanId, family, premium);
        return premium;
    }

    /**
     * @notice Pay out insurance on a defaulted loan
     * @dev Called when a loan defaults and insurance coverage is triggered
     */
    function payoutDefault(uint256 loanId, address creditPool, uint256 amount) external returns (bool paid) {
        require(msg.sender == payoutCaller, "Only payout caller");
        if (amount > totalReserve) {
            // Insufficient reserve - partial or no payout
            if (totalReserve > 0) {
                uint256 partialAmount = totalReserve;
                totalReserve = 0;
                totalPayouts += partialAmount;
                require(usdc.transfer(creditPool, partialAmount), "Payout transfer failed");
                emit DefaultPayout(loanId, creditPool, partialAmount);
                return false; // Partial payout
            }
            return false; // No payout possible
        }
        
        // Full payout
        totalReserve -= amount;
        totalPayouts += amount;
        require(usdc.transfer(creditPool, amount), "Payout transfer failed");
        emit DefaultPayout(loanId, creditPool, amount);
        return true;
    }

    /**
     * @notice Fund the insurance reserve
     * @dev Anyone can contribute to the reserve
     */
    function fundReserve(uint256 amount) external {
        require(amount > 0, "Amount must be positive");
        require(usdc.transferFrom(msg.sender, address(this), amount), "Transfer failed");
        
        totalReserve += amount;
        emit ReserveFunded(msg.sender, amount);
    }

    /**
     * @notice Withdraw from reserve (emergency only)
     */
    function withdrawReserve(address recipient, uint256 amount) external onlyAdmin {
        require(amount <= totalReserve, "Insufficient reserve");
        require(recipient != address(0), "Invalid recipient");
        
        totalReserve -= amount;
        require(usdc.transfer(recipient, amount), "Transfer failed");
        emit ReserveWithdrawn(recipient, amount);
    }

    /**
     * @notice Get reserve status
     */
    function getReserveStatus() external view returns (
        uint256 reserve,
        uint256 premiumsCollected,
        uint256 payouts,
        uint256 premiumRate
    ) {
        return (totalReserve, totalPremiumsCollected, totalPayouts, premiumBps);
    }

    /**
     * @notice Check if reserve can cover an amount
     */
    function canCover(uint256 amount) external view returns (bool) {
        return totalReserve >= amount;
    }
}
