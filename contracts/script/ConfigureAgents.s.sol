// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {OpenTabPolicy} from "../src/OpenTabPolicy.sol";

/**
 * @title ConfigureAgents
 * @notice Create the demo household agents. The PRIVATE_KEY must be the household owner.
 *
 * Required: PRIVATE_KEY, POLICY_ADDRESS, HOUSEHOLD_ACCOUNT, HOUSEHOLD_OWNER
 * Optional agent addresses (skipped when unset):
 *   LUCHO_ADDRESS, BILLY_ADDRESS, DIAPER_AGENT_ADDRESS, DINNER_AGENT_ADDRESS
 *   MERCHANT_LACOCINA_ADDRESS, MERCHANT_DIAPERS_ADDRESS
 *
 *   forge script script/ConfigureAgents.s.sol:ConfigureAgents \
 *     --rpc-url "$SEPOLIA_RPC_URL" --broadcast
 */
contract ConfigureAgents is Script {
    function run() public {
        uint256 privateKey = vm.envUint("PRIVATE_KEY");
        OpenTabPolicy policy = OpenTabPolicy(vm.envAddress("POLICY_ADDRESS"));
        address household = vm.envAddress("HOUSEHOLD_ACCOUNT");
        address householdOwner = vm.envAddress("HOUSEHOLD_OWNER");
        address lacocina = vm.envOr("MERCHANT_LACOCINA_ADDRESS", address(0));
        address diaperShop = vm.envOr("MERCHANT_DIAPERS_ADDRESS", address(0));

        vm.startBroadcast(privateKey);

        if (policy.householdOwner(household) == address(0)) {
            policy.registerHousehold(household, householdOwner);
            console.log("Registered household", household);
        }

        address[] memory both = new address[](2);
        both[0] = lacocina;
        both[1] = diaperShop;
        bytes32[] memory noCategory = new bytes32[](0);

        _create(policy, household, "LUCHO_ADDRESS", "Lucho", "Household agent for CasaOlarte", 200_000000, 40_000000, _present(both), noCategory);
        _create(policy, household, "BILLY_ADDRESS", "Billy", "Coordinate the household", 200_000000, 40_000000, _present(both), noCategory);

        address[] memory diaperMerchants = new address[](1);
        diaperMerchants[0] = diaperShop;
        bytes32[] memory diaperCategory = new bytes32[](1);
        diaperCategory[0] = keccak256("diapers");
        _create(
            policy,
            household,
            "DIAPER_AGENT_ADDRESS",
            "Diaper Agent",
            "Restock diapers from allowed shops",
            40_000000,
            20_000000,
            _present(diaperMerchants),
            diaperCategory
        );

        address[] memory dinnerMerchants = new address[](1);
        dinnerMerchants[0] = lacocina;
        bytes32[] memory dinnerCategory = new bytes32[](1);
        dinnerCategory[0] = keccak256("dinner");
        _create(
            policy,
            household,
            "DINNER_AGENT_ADDRESS",
            "Dinner Agent",
            "Open the usual tab at allowed restaurants",
            60_000000,
            40_000000,
            _present(dinnerMerchants),
            dinnerCategory
        );

        vm.stopBroadcast();
    }

    function _present(address[] memory merchants) internal pure returns (address[] memory) {
        uint256 count = 0;
        for (uint256 i = 0; i < merchants.length; i++) {
            if (merchants[i] != address(0)) count++;
        }
        address[] memory filtered = new address[](count);
        uint256 index = 0;
        for (uint256 i = 0; i < merchants.length; i++) {
            if (merchants[i] != address(0)) filtered[index++] = merchants[i];
        }
        return filtered;
    }

    function _create(
        OpenTabPolicy policy,
        address household,
        string memory envName,
        string memory name,
        string memory goal,
        uint256 budget,
        uint256 creditCap,
        address[] memory merchants,
        bytes32[] memory categories
    ) internal {
        address agent = vm.envOr(envName, address(0));
        if (agent == address(0)) {
            console.log("Skipping", name);
            return;
        }
        if (policy.agentHousehold(agent) != address(0)) {
            console.log("Agent exists", name, agent);
            return;
        }
        policy.createAgent(household, agent, name, goal, budget, creditCap, merchants, categories);
        console.log("Created", name, agent);
    }
}
