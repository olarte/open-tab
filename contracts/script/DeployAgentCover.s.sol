// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {OpenTabPolicy} from "../src/OpenTabPolicy.sol";
import {OpenTabInsurance} from "../src/OpenTabInsurance.sol";
import {OpenTabCredit} from "../src/OpenTabCredit.sol";
import {OpenTabCheckout} from "../src/OpenTabCheckout.sol";
import {AgentCover} from "../src/AgentCover.sol";

/**
 * @title DeployAgentCover
 * @notice Deploy a fresh Open Tab stack whose agent tabs use AgentCover.
 * @dev Does not broadcast unless forge is run with --broadcast. The already
 *      deployed v3 Credit has no setAgentCover, so this script deploys new
 *      contracts. It does not read or print a private key.
 *
 * Required:
 * - PRIVATE_KEY
 * - SEPOLIA_RPC_URL (passed to forge, not read here)
 *
 * Optional:
 * - PROTOCOL_TREASURY (defaults to the deployer)
 * - AGENT_WALLET (defaults to the deployer)
 * - LOAN_DURATION_SECONDS (defaults to 7 days; minimum 60)
 * - HOUSEHOLD_ACCOUNT and HOUSEHOLD_OWNER (both set: register the household)
 * - LUCHO_ADDRESS plus LUCHO_CREDIT_LIMIT and LUCHO_MONTHLY_BUDGET
 *   (all three set: attester writes Lucho's underwriting; score defaults to 500)
 * - ETHERSCAN_API_KEY (only for --verify)
 *
 *   forge script script/DeployAgentCover.s.sol:DeployAgentCover \
 *     --rpc-url "$SEPOLIA_RPC_URL" \
 *     --broadcast \
 *     --verify
 *
 * Constructor arguments:
 * - OpenTabPolicy()
 * - OpenTabInsurance(USDC)                         legacy reserve
 * - OpenTabCredit(USDC, insurance, policy)
 * - OpenTabCheckout(USDC, policy, treasury, agentWallet)
 * - AgentCover(USDC, attester)                     attester is the deployer
 *
 * USDC is Circle's Sepolia token 0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238.
 * After construction the script calls credit.setAgentCover, cover.setLender(credit),
 * and cover.setReporter for the deployer and Checkout.
 */
contract DeployAgentCover is Script {
    address constant CIRCLE_USDC = 0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238;

    function run() public {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);
        address protocolTreasury = vm.envOr("PROTOCOL_TREASURY", deployer);
        address agentWallet = vm.envOr("AGENT_WALLET", deployer);
        uint256 loanDuration = vm.envOr("LOAN_DURATION_SECONDS", uint256(0));
        address household = vm.envOr("HOUSEHOLD_ACCOUNT", vm.envOr("HOUSEHOLD", address(0)));
        address householdOwner = vm.envOr("HOUSEHOLD_OWNER", address(0));
        address lucho = vm.envOr("LUCHO_ADDRESS", address(0));
        uint256 luchoCredit = vm.envOr("LUCHO_CREDIT_LIMIT", uint256(0));
        uint256 luchoBudget = vm.envOr("LUCHO_MONTHLY_BUDGET", uint256(0));
        uint256 luchoScore = vm.envOr("LUCHO_INITIAL_SCORE", uint256(500));

        vm.startBroadcast(deployerPrivateKey);

        console.log("========================================");
        console.log("AGENTCOVER DEPLOYMENT");
        console.log("========================================");
        console.log("Network: Sepolia (11155111)");
        console.log("Deployer / attester:", deployer);
        console.log("USDC:", CIRCLE_USDC);

        OpenTabPolicy policy = new OpenTabPolicy();
        OpenTabInsurance insurance = new OpenTabInsurance(CIRCLE_USDC);
        OpenTabCredit credit = new OpenTabCredit(CIRCLE_USDC, address(insurance), address(policy));
        OpenTabCheckout checkout = new OpenTabCheckout(CIRCLE_USDC, address(policy), protocolTreasury, agentWallet);
        AgentCover cover = new AgentCover(CIRCLE_USDC, deployer);

        policy.setCheckout(address(checkout));
        credit.setCheckout(address(checkout));
        checkout.setCredit(address(credit));
        insurance.setPayoutCaller(address(credit));

        credit.setAgentCover(address(cover));
        cover.setLender(address(credit));
        cover.setReporter(deployer, true);
        cover.setReporter(address(checkout), true);

        if (loanDuration > 0) {
            credit.setLoanDuration(loanDuration);
        }
        if (household != address(0) && householdOwner != address(0)) {
            policy.registerHousehold(household, householdOwner);
        }
        if (lucho != address(0) && luchoCredit > 0 && luchoBudget > 0) {
            cover.setUnderwriting(lucho, luchoScore, luchoCredit, luchoBudget);
        }

        vm.stopBroadcast();

        console.log("OpenTabPolicy:    ", address(policy));
        console.log("OpenTabInsurance: ", address(insurance));
        console.log("OpenTabCredit:    ", address(credit));
        console.log("OpenTabCheckout:  ", address(checkout));
        console.log("AgentCover:       ", address(cover));
        console.log("Attester:         ", cover.attester());
        console.log("Lender:           ", cover.lender());
        console.log("");
        console.log("AgentCover constructor args: USDC, attester");
        console.log(CIRCLE_USDC);
        console.log(deployer);
        console.log("The legacy reserve is still deployed. Agent tabs use AgentCover.");
        console.log("Fund the pool with AgentCover.deposit. Do not run this from the app.");
    }
}
