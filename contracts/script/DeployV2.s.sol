// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {OpenTabPolicy} from "../src/OpenTabPolicy.sol";
import {OpenTabInsurance} from "../src/OpenTabInsurance.sol";
import {OpenTabCredit} from "../src/OpenTabCredit.sol";
import {OpenTabCheckout} from "../src/OpenTabCheckout.sol";

/**
 * @title DeployV2
 * @notice Deployment script for Open Tab v2 contracts on Sepolia
 * @dev Run with: forge script script/DeployV2.s.sol:DeployV2 --rpc-url $SEPOLIA_RPC_URL --broadcast --verify
 * 
 * Required environment variables:
 * - PRIVATE_KEY: Deployer private key
 * - SEPOLIA_RPC_URL: Sepolia RPC endpoint
 * - ETHERSCAN_API_KEY: For contract verification
 */
contract DeployV2 is Script {
    // Sepolia USDC address
    address constant CIRCLE_USDC = 0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238;
    
    // Will be set from deployer
    address deployer;
    address protocolTreasury;
    address agentWallet;

    function setUp() public {
        uint256 privateKey = vm.envUint("PRIVATE_KEY");
        deployer = vm.addr(privateKey);
        
        // For demo, use deployer as treasury and agent wallet
        // In production, these would be separate addresses
        protocolTreasury = deployer;
        agentWallet = deployer;
    }

    function run() public {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        
        vm.startBroadcast(deployerPrivateKey);

        console.log("========================================");
        console.log("OPEN TAB V2 DEPLOYMENT");
        console.log("========================================");
        console.log("Network: Sepolia (11155111)");
        console.log("Deployer:", deployer);
        console.log("USDC:", CIRCLE_USDC);
        console.log("");

        // 1. Deploy Policy
        console.log("1/4 Deploying OpenTabPolicy...");
        OpenTabPolicy policy = new OpenTabPolicy();
        console.log("   Address:", address(policy));

        // 2. Deploy Insurance
        console.log("2/4 Deploying OpenTabInsurance...");
        OpenTabInsurance insurance = new OpenTabInsurance(CIRCLE_USDC);
        console.log("   Address:", address(insurance));

        // 3. Deploy Credit
        console.log("3/4 Deploying OpenTabCredit...");
        OpenTabCredit credit = new OpenTabCredit(
            CIRCLE_USDC,
            address(insurance),
            address(policy)
        );
        console.log("   Address:", address(credit));

        // 4. Deploy Checkout
        console.log("4/4 Deploying OpenTabCheckout...");
        OpenTabCheckout checkout = new OpenTabCheckout(
            CIRCLE_USDC,
            address(policy),
            protocolTreasury,
            agentWallet
        );
        console.log("   Address:", address(checkout));

        console.log("");
        console.log("Wiring contracts...");
        
        // Wire contracts together
        console.log("- Setting checkout on policy");
        policy.setCheckout(address(checkout));
        
        console.log("- Setting checkout on credit");
        credit.setCheckout(address(checkout));
        
        console.log("- Setting credit on checkout");
        checkout.setCredit(address(credit));
        
        console.log("- Transferring insurance ownership to credit");
        insurance.transferOwnership(address(credit));

        vm.stopBroadcast();

        // Print deployment summary
        console.log("");
        console.log("========================================");
        console.log("DEPLOYMENT COMPLETE - V2");
        console.log("========================================");
        console.log("");
        console.log("Contract Addresses:");
        console.log("-------------------");
        console.log("OpenTabPolicy:    ", address(policy));
        console.log("OpenTabInsurance: ", address(insurance));
        console.log("OpenTabCredit:    ", address(credit));
        console.log("OpenTabCheckout:  ", address(checkout));
        console.log("");
        console.log("Configuration:");
        console.log("--------------");
        console.log("USDC:              ", CIRCLE_USDC);
        console.log("Protocol Treasury: ", protocolTreasury);
        console.log("Agent Wallet:      ", agentWallet);
        console.log("Insurance Owner:   ", address(credit), "(Credit contract)");
        console.log("");
        console.log("Policy Defaults:");
        console.log("----------------");
        console.log("Monthly Cap:        $200");
        console.log("Review Threshold:   $60");
        console.log("Credit Limit:       $40");
        console.log("");
        console.log("Fee Defaults:");
        console.log("-------------");
        console.log("Interchange:        2.0%");
        console.log("Protocol Fee:       1.0%");
        console.log("Merchant Bonus:     0.7%");
        console.log("Agent Bonus:        0.3%");
        console.log("");
        console.log("Insurance:");
        console.log("----------");
        console.log("Premium Rate:       0.5%");
        console.log("Grace Period:       7 days");
        console.log("");
        console.log("Next Steps:");
        console.log("-----------");
        console.log("1. Update app/.env with these addresses");
        console.log("2. Configure merchant allowlist in Policy");
        console.log("3. Fund Credit pool");
        console.log("4. Fund Insurance reserve");
        console.log("5. Register merchants in Checkout");
        console.log("========================================");
    }
}
