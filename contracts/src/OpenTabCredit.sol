// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {OpenTabInsurance} from "./OpenTabInsurance.sol";
import {OpenTabPolicy} from "./OpenTabPolicy.sol";
import {IAgentCover} from "./IAgentCover.sol";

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
        address coveredAgent;
    }
    
    // State
    uint256 public nextLoanId = 1;
    mapping(uint256 => Loan) public loans;
    mapping(address => uint256) public activeLoanId; // family => loanId
    uint256 public poolBalance;
    
    // Demo parameters. Admin can shorten the term (minimum 1 minute) for a testnet default.
    uint256 public loanDuration = 7 days;
    uint256 public constant MIN_LOAN_DURATION = 60;
    uint256 public constant MAX_LOAN_DURATION = 90 days;
    uint256 public constant MIN_LOAN = 1_000000; // $1
    
    // Events
    event PoolFunded(address indexed funder, uint256 amount);
    event LoanOpened(uint256 indexed loanId, address indexed family, uint256 principal, uint256 premium);
    event LoanRepaid(uint256 indexed loanId, address indexed family, uint256 amount);
    event LoanDefaulted(uint256 indexed loanId, address indexed family, uint256 principal);
    event InsuranceClaim(uint256 indexed loanId, uint256 amount, bool fullyCovered);
    event LoanDurationUpdated(uint256 duration);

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

    // Optional household pool. Unset keeps the legacy reserve path used by current tests.
    IAgentCover public agentCover;

    /**
     * @notice Set checkout contract address (only owner)
     */
    function setCheckout(address _checkout) external onlyOwner {
        require(_checkout != address(0), "Invalid checkout address");
        checkout = _checkout;
    }

    /**
     * @notice Point agent tabs at an AgentCover pool. The owner may call this again to replace the pool.
     * @dev The zero address is rejected, so the pointer cannot be cleared. Checkout reads this pointer.
     *      draw and drawWithTerm keep using the legacy reserve.
     */
    function setAgentCover(address cover) external onlyOwner {
        require(cover != address(0), "Invalid cover");
        agentCover = IAgentCover(cover);
    }

    /**
     * @notice Set the default loan term. Minimum is 60 seconds so a testnet demo can default quickly.
     */
    function setLoanDuration(uint256 duration) external onlyOwner {
        require(duration >= MIN_LOAN_DURATION && duration <= MAX_LOAN_DURATION, "Invalid loan term");
        loanDuration = duration;
        emit LoanDurationUpdated(duration);
    }

    /**
     * @notice Open a new loan (draw credit) using the admin-set term
     * @dev Only callable by checkout contract to prevent unauthorized loan creation
     */
    function draw(address family, uint256 amount, string memory purpose) external returns (uint256 loanId) {
        return _draw(family, amount, purpose, loanDuration, address(0));
    }

    /**
     * @notice Open a tab for one agent and buy cover from AgentCover.
     * @dev Checkout calls this when the household pool is set. The premium still comes from the family.
     */
    function drawForAgent(
        address family,
        address agent,
        uint256 amount,
        string memory purpose
    ) external returns (uint256 loanId) {
        require(address(agentCover) != address(0), "AgentCover not set");
        require(agent != address(0), "Agent required");
        return _draw(family, amount, purpose, loanDuration, agent);
    }

    /**
     * @notice Open a loan with an explicit term. Zero is not accepted; pass the default via draw.
     */
    function drawWithTerm(
        address family,
        uint256 amount,
        string memory purpose,
        uint256 duration
    ) external returns (uint256 loanId) {
        require(duration >= MIN_LOAN_DURATION && duration <= MAX_LOAN_DURATION, "Invalid loan term");
        return _draw(family, amount, purpose, duration, address(0));
    }

    function _draw(
        address family,
        uint256 amount,
        string memory,
        uint256 duration,
        address agent
    ) internal returns (uint256 loanId) {
        require(msg.sender == checkout, "Only checkout can draw credit");
        require(family != address(0), "Invalid family address");
        require(amount >= MIN_LOAN, "Loan amount too small");
        require(activeLoanId[family] == 0, "Active loan exists");
        
        // Check credit limit
        uint256 creditLimit = policy.creditLimit();
        require(amount <= creditLimit, "Exceeds credit limit");
        
        // Check pool has funds
        require(poolBalance >= amount, "Insufficient pool balance");
        
        uint256 premium;
        if (agent != address(0)) {
            bool insurable;
            (premium,,, insurable) = agentCover.quote(agent, amount);
            require(insurable, "Uninsurable");
        } else {
            premium = insurance.calculatePremium(amount);
            require(premium > 0, "Invalid premium");
        }
        
        // Create loan
        loanId = nextLoanId++;
        loans[loanId] = Loan({
            id: loanId,
            family: family,
            principal: amount,
            insurancePremium: premium,
            timestamp: block.timestamp,
            dueDate: block.timestamp + duration,
            repaid: false,
            defaulted: false,
            coveredAgent: agent
        });
        
        activeLoanId[family] = loanId;
        poolBalance -= amount;
        
        // Transfer loan amount to caller (checkout)
        require(usdc.transfer(msg.sender, amount), "Loan transfer failed");
        
        // Auto-collect insurance premium from family
        // Family (or checkout on behalf) must have approved this contract
        require(
            usdc.transferFrom(family, address(this), premium),
            "Premium transfer failed"
        );
        
        if (agent != address(0)) {
            require(usdc.approve(address(agentCover), premium), "Premium approval failed");
            agentCover.cover(loanId, agent, amount);
        } else {
            require(usdc.approve(address(insurance), premium), "Premium approval failed");
            insurance.collectPremium(loanId, family, amount);
        }
        
        emit LoanOpened(loanId, family, amount, premium);
        return loanId;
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
        if (loan.coveredAgent != address(0)) {
            agentCover.releaseCoverage(loanId, block.timestamp <= loan.dueDate);
        }
        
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
        
        uint256 paid;
        if (loan.coveredAgent != address(0)) {
            paid = agentCover.settleDefault(loanId, address(this));
        } else {
            paid = insurance.payoutDefault(loanId, address(this), loan.principal);
        }
        poolBalance += paid;

        emit InsuranceClaim(loanId, paid, paid == loan.principal);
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
