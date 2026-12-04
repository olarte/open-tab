// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title MockTokenizedStock
 * @notice TESTNET MOCK. This is not Apple, Nvidia, Tesla, SPY, or any other security.
 * @dev Nothing here is redeemable for a share. The deploy script mints the whole
 *      supply to the deployer so a Sepolia Uniswap pool can be seeded. Decimals
 *      are 18 for the stock tokens and may be 6 when a test needs a USDC stand-in.
 */
contract MockTokenizedStock is ERC20 {
    uint8 private immutable _customDecimals;

    constructor(string memory name_, string memory symbol_, uint8 decimals_, uint256 wholeTokens)
        ERC20(name_, symbol_)
    {
        require(decimals_ == 6 || decimals_ == 18, "Decimals");
        require(wholeTokens > 0, "Supply");
        _customDecimals = decimals_;
        _mint(msg.sender, wholeTokens * (10 ** uint256(decimals_)));
    }

    function decimals() public view override returns (uint8) {
        return _customDecimals;
    }
}
