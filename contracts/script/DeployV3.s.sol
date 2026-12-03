// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {OpenTabPolicy} from "../src/OpenTabPolicy.sol";
import {OpenTabInsurance} from "../src/OpenTabInsurance.sol";
import {OpenTabCredit} from "../src/OpenTabCredit.sol";
import {OpenTabCheckout} from "../src/OpenTabCheckout.sol";

/**
 * @title DeployV3
 * @notice Deploy and wire Open Tab v3 on Sepolia. Does not broadcast unless the caller passes --broadcast.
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
 *   HOUSEHOLD is still accepted when HOUSEHOLD_ACCOUNT is unset
 * - ETHERSCAN_API_KEY (only for --verify)
 *
 *   forge script script/DeployV3.s.sol:DeployV3 \
 *     --rpc-url "$SEPOLIA_RPC_URL" \
 *     --broadcast \
 *     --verify
 */
contract DeployV3 is Script {
    address constant CIRCLE_USDC = 0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238;

    function run() public {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);
        address protocolTreasury = vm.envOr("PROTOCOL_TREASURY", deployer);
        address agentWallet = vm.envOr("AGENT_WALLET", deployer);
        uint256 loanDuration = vm.envOr("LOAN_DURATION_SECONDS", uint256(0));
        address household = vm.envOr("HOUSEHOLD_ACCOUNT", vm.envOr("HOUSEHOLD", address(0)));
        address householdOwner = vm.envOr("HOUSEHOLD_OWNER", address(0));

        vm.startBroadcast(deployerPrivateKey);

        console.log("========================================");
        console.log("OPEN TAB V3 DEPLOYMENT");
        console.log("========================================");
        console.log("Network: Sepolia (11155111)");
        console.log("Deployer:", deployer);
        console.log("USDC:", CIRCLE_USDC);
        console.log("");

        OpenTabPolicy policy = new OpenTabPolicy();
        console.log("OpenTabPolicy:   ", address(policy));

        OpenTabInsurance insurance = new OpenTabInsurance(CIRCLE_USDC);
        console.log("OpenTabInsurance:", address(insurance));

        OpenTabCredit credit = new OpenTabCredit(
            CIRCLE_USDC,
            address(insurance),
            address(policy)
        );
        console.log("OpenTabCredit:   ", address(credit));

        OpenTabCheckout checkout = new OpenTabCheckout(
            CIRCLE_USDC,
            address(policy),
            protocolTreasury,
            agentWallet
        );
        console.log("OpenTabCheckout: ", address(checkout));
        console.log("");
        console.log("Wiring...");

        policy.setCheckout(address(checkout));
        credit.setCheckout(address(checkout));
        checkout.setCredit(address(credit));

        // Credit may pay claims. The deployer stays admin of the reserve and the rate.
        insurance.setPayoutCaller(address(credit));

        if (loanDuration > 0) {
            credit.setLoanDuration(loanDuration);
            console.log("Loan duration (seconds):", loanDuration);
        }

        if (household != address(0) && householdOwner != address(0)) {
            policy.registerHousehold(household, householdOwner);
            console.log("Household:        ", household);
            console.log("Household owner:  ", householdOwner);
        }

        vm.stopBroadcast();

        console.log("");
        console.log("========================================");
        console.log("DEPLOYMENT COMPLETE - V3");
        console.log("========================================");
        console.log("OpenTabPolicy:    ", address(policy));
        console.log("OpenTabInsurance: ", address(insurance));
        console.log("OpenTabCredit:    ", address(credit));
        console.log("OpenTabCheckout:  ", address(checkout));
        console.log("USDC:             ", CIRCLE_USDC);
        console.log("Protocol Treasury:", protocolTreasury);
        console.log("Agent Wallet:     ", agentWallet);
        console.log("Insurance admin:  ", insurance.admin());
        console.log("Payout caller:    ", insurance.payoutCaller());
        console.log("Loan duration:    ", credit.loanDuration());
        console.log("");
        console.log("Record these addresses in DEPLOYMENTS.md and app/.env.");
        console.log("Do not transfer insurance ownership to Credit.");
        console.log("========================================");
    }
}
