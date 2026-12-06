// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {OpenTabPolicy} from "../src/OpenTabPolicy.sol";
import {OpenTabInsurance} from "../src/OpenTabInsurance.sol";
import {OpenTabCredit} from "../src/OpenTabCredit.sol";
import {OpenTabCheckout} from "../src/OpenTabCheckout.sol";
import {AgentCover} from "../src/AgentCover.sol";
import {RoundUpVault} from "../src/RoundUpVault.sol";
import {MockTokenizedStock} from "../src/MockTokenizedStock.sol";

/**
 * @title DeployAgentCover
 * @notice Deploy a fresh Open Tab stack: Policy, legacy Insurance, Credit,
 *         Checkout, AgentCover, RoundUpVault, and four TESTNET MOCK stocks.
 * @dev Does not broadcast unless forge is run with --broadcast. Does not add
 *      Uniswap liquidity and does not move USDC. Pool seeding is
 *      script/DeployStockPools.s.sol. The script does not read or print a key.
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
 * - HOUSEHOLD_ACCOUNT together with those Lucho vars also links his wallet to
 *   the household and RoundUpVault for the AUM score
 * - LUCHO_INITIAL_SCORE (defaults to 500)
 * - ROUNDUP_KEEPER (defaults to the deployer)
 * - STOCK_SUPPLY (whole tokens minted to the deployer; defaults to 1000)
 * - ETHERSCAN_API_KEY (only for --verify)
 *
 *   forge script script/DeployAgentCover.s.sol:DeployAgentCover \
 *     --rpc-url "$SEPOLIA_RPC_URL" \
 *     --broadcast \
 *     --verify
 *
 * Constructor arguments:
 * - OpenTabPolicy()
 * - OpenTabInsurance(USDC)
 * - OpenTabCredit(USDC, insurance, policy)
 * - OpenTabCheckout(USDC, policy, treasury, agentWallet)
 * - AgentCover(USDC, attester)                         attester is the deployer
 * - RoundUpVault(USDC, policy, SWAP_ROUTER_02, QUOTER_V2, keeper)
 * - MockTokenizedStock(name, symbol, 18, wholeSupply)  once per stock
 *
 * USDC is Circle's Sepolia token 0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238.
 * Uniswap addresses are the Sepolia column of
 * https://developers.uniswap.org/docs/protocols/v3/deployments/v3-ethereum-deployments
 *
 * Gas is the only ETH this script spends. It does not deposit USDC.
 * After it mines, export STOCK_AAPL, STOCK_NVDA, STOCK_TSLA, and STOCK_SPY
 * into the pool script. The pool script spends about 6 USDC.
 */
contract DeployAgentCover is Script {
    address constant CIRCLE_USDC = 0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238;
    address constant SWAP_ROUTER_02 = 0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E;
    address constant QUOTER_V2 = 0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3;
    address constant UNISWAP_V3_FACTORY = 0x0227628f3F023bb0B980b67D528571c95c6DaC1c;
    uint24 constant POOL_FEE = 3000;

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
        address keeper = vm.envOr("ROUNDUP_KEEPER", deployer);
        uint256 stockSupply = vm.envOr("STOCK_SUPPLY", uint256(1000));

        vm.startBroadcast(deployerPrivateKey);

        console.log("========================================");
        console.log("OPEN TAB STACK");
        console.log("========================================");
        console.log("Network: Sepolia (11155111)");
        console.log("Deployer / attester:", deployer);
        console.log("USDC:", CIRCLE_USDC);

        OpenTabPolicy policy = new OpenTabPolicy();
        OpenTabInsurance insurance = new OpenTabInsurance(CIRCLE_USDC);
        OpenTabCredit credit = new OpenTabCredit(CIRCLE_USDC, address(insurance), address(policy));
        OpenTabCheckout checkout = new OpenTabCheckout(CIRCLE_USDC, address(policy), protocolTreasury, agentWallet);
        AgentCover cover = new AgentCover(CIRCLE_USDC, deployer);
        RoundUpVault roundUp = new RoundUpVault(CIRCLE_USDC, address(policy), SWAP_ROUTER_02, QUOTER_V2, keeper);

        MockTokenizedStock aapl = new MockTokenizedStock("TESTNET MOCK Apple", "oAAPL", 18, stockSupply);
        MockTokenizedStock nvda = new MockTokenizedStock("TESTNET MOCK Nvidia", "oNVDA", 18, stockSupply);
        MockTokenizedStock tsla = new MockTokenizedStock("TESTNET MOCK Tesla", "oTSLA", 18, stockSupply);
        MockTokenizedStock spy = new MockTokenizedStock("TESTNET MOCK S&P 500", "oSPY", 18, stockSupply);

        policy.setCheckout(address(checkout));
        credit.setCheckout(address(checkout));
        checkout.setCredit(address(credit));
        checkout.setRoundUpVault(address(roundUp));
        insurance.setPayoutCaller(address(credit));

        credit.setAgentCover(address(cover));
        cover.setLender(address(credit));
        cover.setReporter(deployer, true);
        cover.setReporter(address(checkout), true);

        roundUp.setCheckout(address(checkout));
        roundUp.allowStock(address(aapl), POOL_FEE);
        roundUp.allowStock(address(nvda), POOL_FEE);
        roundUp.allowStock(address(tsla), POOL_FEE);
        roundUp.allowStock(address(spy), POOL_FEE);

        if (loanDuration > 0) {
            credit.setLoanDuration(loanDuration);
        }
        if (household != address(0) && householdOwner != address(0)) {
            policy.registerHousehold(household, householdOwner);
            if (householdOwner == deployer) {
                address[] memory tokens = new address[](4);
                tokens[0] = address(aapl);
                tokens[1] = address(nvda);
                tokens[2] = address(tsla);
                tokens[3] = address(spy);
                uint16[] memory weights = new uint16[](4);
                weights[0] = 2500;
                weights[1] = 2500;
                weights[2] = 2500;
                weights[3] = 2500;
                roundUp.setPortfolio(household, tokens, weights);
                roundUp.setRoundUp(household, true, 1_000000, 1_000000);
            }
        }
        cover.setUniswapFactory(UNISWAP_V3_FACTORY);
        if (household != address(0)) {
            cover.setHousehold(household, true);
        }
        if (lucho != address(0) && luchoCredit > 0 && luchoBudget > 0) {
            cover.setUnderwriting(lucho, luchoScore, luchoCredit, luchoBudget);
            if (household != address(0)) {
                cover.setAgentAccounts(lucho, household, address(roundUp));
            }
        }

        vm.stopBroadcast();

        console.log("OpenTabPolicy:    ", address(policy));
        console.log("OpenTabInsurance: ", address(insurance));
        console.log("OpenTabCredit:    ", address(credit));
        console.log("OpenTabCheckout:  ", address(checkout));
        console.log("AgentCover:       ", address(cover));
        console.log("RoundUpVault:     ", address(roundUp));
        console.log("oAAPL:            ", address(aapl));
        console.log("oNVDA:            ", address(nvda));
        console.log("oTSLA:            ", address(tsla));
        console.log("oSPY:             ", address(spy));
        console.log("SwapRouter02:     ", SWAP_ROUTER_02);
        console.log("QuoterV2:         ", QUOTER_V2);
        console.log("Keeper:           ", keeper);
        console.log("RoundUpVault constructor: USDC, policy, router, quoter, keeper");
        console.log("This script spends gas only. Seed the pools next.");
        console.log("Export STOCK_AAPL STOCK_NVDA STOCK_TSLA STOCK_SPY for DeployStockPools.");
    }
}
