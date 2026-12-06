// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title IAgentCover
 * @notice What OpenTabCredit and OpenTabCheckout call on the household pool.
 */
interface IAgentCover {
    function quote(address agent, uint256 amount)
        external
        view
        returns (uint256 premium, uint256 rateBps, uint256 coverage, bool insurable);

    function cover(uint256 loanId, address agent, uint256 amount) external returns (uint256 premium);

    function releaseCoverage(uint256 loanId, bool onTime) external;

    function settleDefault(uint256 loanId, address lender) external returns (uint256 paid);

    function isReporter(address account) external view returns (bool);

    function reportPayment(address agent, uint256 volume) external;
}
