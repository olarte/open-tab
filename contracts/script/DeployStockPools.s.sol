// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title DeployStockPools
 * @notice Create four USDC/stock pools on Sepolia Uniswap v3 and add thin liquidity.
 * @dev Run only after DeployAgentCover. The deployer must already hold the mock
 *      stock tokens (the first script mints them) and about 6 Circle USDC.
 *      Does not broadcast unless forge is run with --broadcast.
 *      Does not read or print a key.
 *
 * Prices below are the Dec 4, 2026 prints rounded to the dollar:
 * AAPL 346, NVDA 139, TSLA 411, SPY 730. Override them with PRICE_* env vars.
 * Each number is USDC base units (6 decimals) for one whole stock token.
 *
 * Required:
 * - PRIVATE_KEY
 * - SEPOLIA_RPC_URL (passed to forge, not read here)
 * - STOCK_AAPL, STOCK_NVDA, STOCK_TSLA, STOCK_SPY
 *
 * Optional:
 * - USDC_PER_POOL (defaults to 1_500000, so four pools use 6 USDC)
 * - POOL_FEE (defaults to 3000)
 * - PRICE_AAPL, PRICE_NVDA, PRICE_TSLA, PRICE_SPY
 * - ETHERSCAN_API_KEY (only for --verify; these calls do not deploy a contract to verify)
 *
 * Uniswap Sepolia, from
 * https://developers.uniswap.org/docs/protocols/v3/deployments/v3-ethereum-deployments
 * - Factory: 0x0227628f3F023bb0B980b67D528571c95c6DaC1c
 * - NonfungiblePositionManager: 0x1238536071E1c677A632429e3655c799b22cDA52
 * - SwapRouter02: 0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E
 * - QuoterV2: 0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3
 *
 *   forge script script/DeployStockPools.s.sol:DeployStockPools \
 *     --rpc-url "$SEPOLIA_RPC_URL" \
 *     --broadcast
 *
 * ETH spent: gas only. USDC spent: USDC_PER_POOL times four (default 6 USDC),
 * plus a few thousandths of each mock stock, which the deployer already holds.
 * The position is full-range, so a round-up swap on this thin book moves the
 * price. The keeper should pass slippage up to the vault's 50% cap.
 */
contract DeployStockPools is Script {
    address constant CIRCLE_USDC = 0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238;
    address constant POSITION_MANAGER = 0x1238536071E1c677A632429e3655c799b22cDA52;
    int24 constant TICK_LOWER = -887220;
    int24 constant TICK_UPPER = 887220;

    struct MintParams {
        address token0;
        address token1;
        uint24 fee;
        int24 tickLower;
        int24 tickUpper;
        uint256 amount0Desired;
        uint256 amount1Desired;
        uint256 amount0Min;
        uint256 amount1Min;
        address recipient;
        uint256 deadline;
    }

    function run() public {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);
        uint256 usdcPerPool = vm.envOr("USDC_PER_POOL", uint256(1_500000));
        uint24 fee = uint24(vm.envOr("POOL_FEE", uint256(3000)));
        require(usdcPerPool > 0 && usdcPerPool <= 2_000000, "USDC per pool");

        vm.startBroadcast(deployerPrivateKey);

        console.log("========================================");
        console.log("MOCK STOCK POOLS");
        console.log("========================================");
        console.log("Deployer:", deployer);
        console.log("USDC per pool:", usdcPerPool);
        console.log("Position manager:", POSITION_MANAGER);

        _seed(deployer, "oAAPL", vm.envAddress("STOCK_AAPL"), vm.envOr("PRICE_AAPL", uint256(346_000000)), usdcPerPool, fee);
        _seed(deployer, "oNVDA", vm.envAddress("STOCK_NVDA"), vm.envOr("PRICE_NVDA", uint256(139_000000)), usdcPerPool, fee);
        _seed(deployer, "oTSLA", vm.envAddress("STOCK_TSLA"), vm.envOr("PRICE_TSLA", uint256(411_000000)), usdcPerPool, fee);
        _seed(deployer, "oSPY", vm.envAddress("STOCK_SPY"), vm.envOr("PRICE_SPY", uint256(730_000000)), usdcPerPool, fee);

        vm.stopBroadcast();

        console.log("Pools seeded. Total USDC budget:", usdcPerPool * 4);
        console.log("No ETH was added to the pools.");
    }

    function _seed(
        address recipient,
        string memory label,
        address stock,
        uint256 priceUsdc,
        uint256 usdcAmount,
        uint24 fee
    ) internal {
        require(stock != address(0) && priceUsdc > 0, label);
        address token0 = CIRCLE_USDC < stock ? CIRCLE_USDC : stock;
        address token1 = token0 == CIRCLE_USDC ? stock : CIRCLE_USDC;
        uint256 stockAmount = usdcAmount * 1e18 / priceUsdc;
        require(stockAmount > 0, "Stock amount");
        uint160 sqrtPrice = token0 == CIRCLE_USDC
            ? _encodePriceSqrt(1e18, priceUsdc)
            : _encodePriceSqrt(priceUsdc, 1e18);

        require(IERC20(CIRCLE_USDC).approve(POSITION_MANAGER, usdcAmount), "USDC approve");
        require(IERC20(stock).approve(POSITION_MANAGER, stockAmount), "Stock approve");

        (bool created,) = POSITION_MANAGER.call(
            abi.encodeWithSignature(
                "createAndInitializePoolIfNecessary(address,address,uint24,uint160)",
                token0,
                token1,
                fee,
                sqrtPrice
            )
        );
        require(created, "pool");

        uint256 amount0 = token0 == CIRCLE_USDC ? usdcAmount : stockAmount;
        uint256 amount1 = token0 == CIRCLE_USDC ? stockAmount : usdcAmount;
        (bool minted,) = POSITION_MANAGER.call(
            abi.encodeWithSignature(
                "mint((address,address,uint24,int24,int24,uint256,uint256,uint256,uint256,address,uint256))",
                MintParams({
                    token0: token0,
                    token1: token1,
                    fee: fee,
                    tickLower: TICK_LOWER,
                    tickUpper: TICK_UPPER,
                    amount0Desired: amount0,
                    amount1Desired: amount1,
                    amount0Min: 0,
                    amount1Min: 0,
                    recipient: recipient,
                    deadline: block.timestamp + 1 hours
                })
            )
        );
        require(minted, "mint");
        console.log(label, stock);
        console.log("  price USDC raw / token", priceUsdc);
        console.log("  stock raw deposited", stockAmount);
    }

    function _encodePriceSqrt(uint256 reserve1, uint256 reserve0) internal pure returns (uint160) {
        return uint160(_sqrt((reserve1 * (uint256(1) << 192)) / reserve0));
    }

    function _sqrt(uint256 x) internal pure returns (uint256 y) {
        if (x == 0) return 0;
        uint256 z = (x + 1) / 2;
        y = x;
        while (z < y) {
            y = z;
            z = (x / z + z) / 2;
        }
    }
}
