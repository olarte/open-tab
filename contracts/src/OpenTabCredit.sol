// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {OpenTabInsurance} from "./OpenTabInsurance.sol";
import {OpenTabPolicy} from "./OpenTabPolicy.sol";

/**
 * @title OpenTabCredit
 * @notice Simple lending pool for short-term family credit
 * @dev One active loan per family for the hackathon demo
 */
contract OpenTabCredit is Ownable {
    IERC20 public immutable usdc;
    OpenTabInsurance public immutable insurance;
    OpenTabPolicy public policy;
    
    // Loan structure
    struct Loan {
        uint256 id;
        address family;
        uint256 principal;
        uint256 insurancePremium;
        uint256 timestamp;
        uint256 dueDate;
        bool repaid;
        bool defaulted;
    }
    
    // State
    uint256 public nextLoanId = 1;
    mapping(uint256 => Loan) public loans;
    mapping(address => uint256) public activeLoanId; // family => loanId
    uint256 public poolBalance;
    
    // Demo parameters
    uint256 public constant LOAN_DURATION = 7 days; // Grace period for demo
    uint256 public constant MIN_LOAN = 1_000000; // $1
    
    // Events
    event PoolFunded(address indexed funder, uint256 amount);
    event LoanOpened(uint256 indexed loanId, address indexed family, uint256 principal, uint256 premium);
    event LoanRepaid(uint256 indexed loanId, address indexed family, uint256 amount);
    event LoanDefaulted(uint256 indexed loanId, address indexed family, uint256 principal);
    event InsuranceClaim(uint256 indexed loanId, uint256 amount, bool fullyCovered);

    constructor(address _usdc, address _insurance, address _policy) Ownable(msg.sender) {
        require(_usdc != address(0), "Invalid USDC address");
        require(_insurance != address(0), "Invalid insurance address");
        require(_policy != address(0), "Invalid policy address");
        
        usdc = IERC20(_usdc);
        insurance = OpenTabInsurance(_insurance);
        policy = OpenTabPolicy(_policy);
    }

    /**
     * @notice Update policy contract address
     */
    function setPolicy(address _policy) external onlyOwner {
        require(_policy != address(0), "Invalid policy address");
        policy = OpenTabPolicy(_policy);
    }

    /**
     * @notice Fund the lending pool
     */
    function fundPool(uint256 amount) external {
        require(amount > 0, "Amount must be positive");
        require(usdc.transferFrom(msg.sender, address(this), amount), "Transfer failed");
        
        poolBalance += amount;
        emit PoolFunded(msg.sender, amount);
    }

    // Authorized checkout contract
    address public checkout;

    /**
     * @notice Set checkout contract address (only owner)
     */
    function setCheckout(address _checkout) external onlyOwner {
        require(_checkout != address(0), "Invalid checkout address");
        checkout = _checkout;
    }

    /**
     * @notice Open a new loan (draw credit)
     * @dev Only callable by checkout contract to prevent unauthorized loan creation
     */
    function draw(address family, uint256 amount, string memory purpose) external returns (uint256 loanId) {
        require(msg.sender == checkout, "Only checkout can draw credit");
        require(family != address(0), "Invalid family address");
        require(amount >= MIN_LOAN, "Loan amount too small");
        require(activeLoanId[family] == 0, "Active loan exists");
        
        // Check credit limit
        uint256 creditLimit = policy.creditLimit();
        require(amount <= creditLimit, "Exceeds credit limit");
        
        // Check pool has funds
        require(poolBalance >= amount, "Insufficient pool balance");
        
        // Calculate insurance premium
        uint256 premium = insurance.calculatePremium(amount);
        require(premium > 0, "Invalid premium");
        
        // Create loan
        loanId = nextLoanId++;
        loans[loanId] = Loan({
            id: loanId,
            family: family,
            principal: amount,
            insurancePremium: premium,
            timestamp: block.timestamp,
            dueDate: block.timestamp + LOAN_DURATION,
            repaid: false,
            defaulted: false
        });
        
        activeLoanId[family] = loanId;
        poolBalance -= amount;
        
        // Transfer USDC to this contract first for premium collection
        // The caller (checkout) will handle the actual payment to merchant
        require(usdc.transfer(msg.sender, amount), "Loan transfer failed");
        
        // Collect insurance premium (caller must have approved this)
        // Premium is collected from the family's account separately
        
        emit LoanOpened(loanId, family, amount, premium);
        return loanId;
    }

    /**
     * @notice Collect insurance premium for a loan
     * @dev Separate call to handle premium payment
     */
    function collectPremium(uint256 loanId) external {
        Loan storage loan = loans[loanId];
        require(loan.id == loanId, "Loan does not exist");
        require(!loan.repaid && !loan.defaulted, "Loan not active");
        
        // Transfer premium from caller to this contract
        require(
            usdc.transferFrom(msg.sender, address(this), loan.insurancePremium),
            "Premium transfer failed"
        );
        
        // Approve insurance contract to collect
        require(usdc.approve(address(insurance), loan.insurancePremium), "Approval failed");
        
        // Insurance collects premium
        insurance.collectPremium(loanId, loan.family, loan.principal);
    }

    /**
     * @notice Repay a loan
     */
    function repay(uint256 loanId, uint256 amount) external {
        Loan storage loan = loans[loanId];
        require(loan.id == loanId, "Loan does not exist");
        require(!loan.repaid, "Loan already repaid");
        require(!loan.defaulted, "Loan defaulted");
        require(amount >= loan.principal, "Insufficient repayment");
        
        // Transfer repayment
        require(usdc.transferFrom(msg.sender, address(this), loan.principal), "Repayment transfer failed");
        
        // Update state
        loan.repaid = true;
        activeLoanId[loan.family] = 0;
        poolBalance += loan.principal;
        
        emit LoanRepaid(loanId, loan.family, loan.principal);
    }

    /**
     * @notice Mark a loan as defaulted (demo only - normally time-based)
     * @dev In production, this would be automated based on dueDate
     */
    function markDefault(uint256 loanId) external onlyOwner {
        Loan storage loan = loans[loanId];
        require(loan.id == loanId, "Loan does not exist");
        require(!loan.repaid, "Loan already repaid");
        require(!loan.defaulted, "Already defaulted");
        require(block.timestamp > loan.dueDate, "Loan not overdue");
        
        loan.defaulted = true;
        activeLoanId[loan.family] = 0;
        
        emit LoanDefaulted(loanId, loan.family, loan.principal);
        
        // Trigger insurance claim
        bool fullyCovered = insurance.payoutDefault(loanId, address(this), loan.principal);
        
        if (fullyCovered) {
            poolBalance += loan.principal;
        }
        
        emit InsuranceClaim(loanId, loan.principal, fullyCovered);
    }

    /**
     * @notice Get loan details
     */
    function getLoan(uint256 loanId) external view returns (Loan memory) {
        return loans[loanId];
    }

    /**
     * @notice Get active loan for a family
     */
    function getActiveLoan(address family) external view returns (uint256 loanId, Loan memory loan) {
        loanId = activeLoanId[family];
        if (loanId > 0) {
            loan = loans[loanId];
        }
        return (loanId, loan);
    }

    /**
     * @notice Check available credit for a family
     */
    function getAvailableCredit(address family) external view returns (uint256) {
        if (activeLoanId[family] != 0) {
            return 0; // Has active loan
        }
        
        uint256 creditLimit = policy.creditLimit();
        
        if (poolBalance < creditLimit) {
            return poolBalance;
        }
        
        return creditLimit;
    }

    /**
     * @notice Get pool status
     */
    function getPoolStatus() external view returns (
        uint256 balance,
        uint256 totalLoans,
        uint256 activeLoans
    ) {
        uint256 active = 0;
        for (uint256 i = 1; i < nextLoanId; i++) {
            if (!loans[i].repaid && !loans[i].defaulted) {
                active++;
            }
        }
        
        return (poolBalance, nextLoanId - 1, active);
    }
}
