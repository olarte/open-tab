// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {OpenTabPolicy} from "../src/OpenTabPolicy.sol";
import {OpenTabInsurance} from "../src/OpenTabInsurance.sol";
import {OpenTabCredit} from "../src/OpenTabCredit.sol";
import {OpenTabCheckout} from "../src/OpenTabCheckout.sol";

/**
 * @title Deploy
 * @notice Deployment script for Open Tab contracts on Sepolia
 * @dev Run with: forge script script/Deploy.s.sol:Deploy --rpc-url sepolia --broadcast --verify
 */
contract Deploy is Script {
    // Sepolia USDC addresses
    address constant CIRCLE_USDC = 0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238;
    
    // Deployment addresses (will be set from env or deployer)
    address protocolTreasury;
    address agentWallet;
    address deployer;

    function setUp() public {
        deployer = vm.envAddress("OPEN_TAB_DEPLOYER_ADDRESS");
        
        // For demo, use deployer as treasury and agent wallet
        // In production, these would be separate addresses
        protocolTreasury = deployer;
        agentWallet = deployer;
    }

    function run() public {
        uint256 deployerPrivateKey = vm.envUint("OPEN_TAB_DEPLOYER_PRIVATE_KEY");
        
        vm.startBroadcast(deployerPrivateKey);

        console.log("Deploying Open Tab contracts to Sepolia...");
        console.log("Deployer:", deployer);
        console.log("USDC:", CIRCLE_USDC);

        // Deploy Policy
        console.log("\n1. Deploying OpenTabPolicy...");
        OpenTabPolicy policy = new OpenTabPolicy();
        console.log("   OpenTabPolicy deployed at:", address(policy));

        // Deploy Insurance
        console.log("\n2. Deploying OpenTabInsurance...");
        OpenTabInsurance insurance = new OpenTabInsurance(CIRCLE_USDC);
        console.log("   OpenTabInsurance deployed at:", address(insurance));

        // Deploy Credit
        console.log("\n3. Deploying OpenTabCredit...");
        OpenTabCredit credit = new OpenTabCredit(
            CIRCLE_USDC,
            address(insurance),
            address(policy)
        );
        console.log("   OpenTabCredit deployed at:", address(credit));

        // Deploy Checkout
        console.log("\n4. Deploying OpenTabCheckout...");
        OpenTabCheckout checkout = new OpenTabCheckout(
            CIRCLE_USDC,
            address(policy),
            protocolTreasury,
            agentWallet
        );
        console.log("   OpenTabCheckout deployed at:", address(checkout));

        // Link credit to checkout
        console.log("\n5. Linking contracts...");
        checkout.setCredit(address(credit));
        console.log("   Credit linked to Checkout");

        vm.stopBroadcast();

        // Print deployment summary
        console.log("\n========================================");
        console.log("DEPLOYMENT SUMMARY");
        console.log("========================================");
        console.log("Network: Sepolia (11155111)");
        console.log("Deployer:", deployer);
        console.log("USDC:", CIRCLE_USDC);
        console.log("\nContracts:");
        console.log("  OpenTabPolicy:", address(policy));
        console.log("  OpenTabInsurance:", address(insurance));
        console.log("  OpenTabCredit:", address(credit));
        console.log("  OpenTabCheckout:", address(checkout));
        console.log("\nConfiguration:");
        console.log("  Protocol Treasury:", protocolTreasury);
        console.log("  Agent Wallet:", agentWallet);
        console.log("\nPolicy Defaults:");
        console.log("  Monthly Cap: $200");
        console.log("  Review Threshold: $60");
        console.log("  Credit Limit: $40");
        console.log("\nFee Defaults:");
        console.log("  Interchange: 2.0%");
        console.log("  Protocol: 1.0%");
        console.log("  Merchant Bonus: 0.7%");
        console.log("  Agent Bonus: 0.3%");
        console.log("\nInsurance:");
        console.log("  Premium Rate: 0.5%");
        console.log("========================================");
    }
}
