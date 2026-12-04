// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title IRoundUp
 * @notice What Checkout calls when an agent payment opts into round-up savings.
 */
interface IRoundUp {
    /// @notice USDC change for this payment. Zero when the household is not opted in.
    function quoteChange(address household, uint256 payment) external view returns (uint256 change);

    /// @notice Credit `change` after Checkout has already transferred that USDC in.
    function depositChange(address household, uint256 payment, uint256 change) external;
}
