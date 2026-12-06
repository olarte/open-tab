// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {AgentCover} from "../src/AgentCover.sol";
import {OpenTabCredit} from "../src/OpenTabCredit.sol";

/**
 * @title RedeployAgentCover
 * @notice Deploy a replacement AgentCover and point the existing Credit at it.
 * @dev OpenTabCredit.setAgentCover is onlyOwner and can be called again. The
 *      zero address is rejected, so the pointer cannot be cleared. Checkout
 *      reads credit.agentCover() and does not store its own copy, so Checkout
 *      stays. The broadcaster must be the Credit owner.
 *
 *      Shares on the previous pool stay there. This pool starts empty. A
 *      household deposits only after it is registered.
 *
 *      The script does not read or print a key and does not move USDC.
 *
 * Required:
 * - PRIVATE_KEY            Credit owner. Stays in the environment.
 * - CREDIT_ADDRESS         Existing OpenTabCredit.
 * - CHECKOUT_ADDRESS       Existing Checkout, registered as a reporter.
 *
 * Optional:
 * - HOUSEHOLD_ACCOUNT      Registered as a pool peer.
 * - LUCHO_ADDRESS plus LUCHO_CREDIT_LIMIT and LUCHO_MONTHLY_BUDGET
 * - LUCHO_INITIAL_SCORE    Defaults to 500.
 * - ROUNDUP_VAULT_ADDRESS  Linked for AUM when Lucho and the household are set.
 * - SEPOLIA_RPC_URL        Passed to forge, not read here.
 * - ETHERSCAN_API_KEY      Only for --verify.
 *
 *   forge script script/RedeployAgentCover.s.sol:RedeployAgentCover \
 *     --rpc-url "$SEPOLIA_RPC_URL" \
 *     --broadcast \
 *     --verify
 *
 * After it mines, set NEXT_PUBLIC_AGENT_COVER_ADDRESS to the logged AgentCover.
 */
contract RedeployAgentCover is Script {
    address constant CIRCLE_USDC = 0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238;
    address constant UNISWAP_V3_FACTORY = 0x0227628f3F023bb0B980b67D528571c95c6DaC1c;

    function run() public {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);
        OpenTabCredit credit = OpenTabCredit(vm.envAddress("CREDIT_ADDRESS"));
        address checkout = vm.envAddress("CHECKOUT_ADDRESS");
        address household = vm.envOr("HOUSEHOLD_ACCOUNT", vm.envOr("HOUSEHOLD", address(0)));
        address lucho = vm.envOr("LUCHO_ADDRESS", address(0));
        uint256 luchoCredit = vm.envOr("LUCHO_CREDIT_LIMIT", uint256(0));
        uint256 luchoBudget = vm.envOr("LUCHO_MONTHLY_BUDGET", uint256(0));
        uint256 luchoScore = vm.envOr("LUCHO_INITIAL_SCORE", uint256(500));
        address vault = vm.envOr("ROUNDUP_VAULT_ADDRESS", address(0));

        vm.startBroadcast(deployerPrivateKey);

        AgentCover cover = new AgentCover(CIRCLE_USDC, deployer);
        credit.setAgentCover(address(cover));
        cover.setLender(address(credit));
        cover.setReporter(deployer, true);
        cover.setReporter(checkout, true);
        cover.setUniswapFactory(UNISWAP_V3_FACTORY);
        if (household != address(0)) {
            cover.setHousehold(household, true);
        }
        if (lucho != address(0) && luchoCredit > 0 && luchoBudget > 0) {
            cover.setUnderwriting(lucho, luchoScore, luchoCredit, luchoBudget);
            if (household != address(0)) {
                cover.setAgentAccounts(lucho, household, vault);
            }
        }

        vm.stopBroadcast();

        console.log("AgentCover:", address(cover));
        console.log("Credit:    ", address(credit));
        console.log("Checkout:  ", checkout);
        console.log("Previous pool shares stay on the old AgentCover. This pool is empty.");
        console.log("Set NEXT_PUBLIC_AGENT_COVER_ADDRESS to the new AgentCover.");
    }
}
