// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

interface IAumVault {
    function savedChange(address household) external view returns (uint256);
    function holdingsOf(address household) external view returns (address[] memory tokens, uint256[] memory amounts);
    function poolFee(address token) external view returns (uint24);
}

interface IAumFactory {
    function getPool(address tokenA, address tokenB, uint24 fee) external view returns (address pool);
}

interface IAumPool {
    function observe(uint32[] calldata secondsAgos)
        external
        view
        returns (int56[] memory tickCumulatives, uint160[] memory secondsPerLiquidityCumulativeX128s);

    function slot0()
        external
        view
        returns (
            uint160 sqrtPriceX96,
            int24 tick,
            uint16 observationIndex,
            uint16 observationCardinality,
            uint16 observationCardinalityNext,
            uint8 feeProtocol,
            bool unlocked
        );
}

/**
 * @title AumOracle
 * @notice Values a household's cash and mock-stock basket in USDC.
 * @dev Stock prices come from a Uniswap v3 pool. A 30-minute `observe` window
 *      is preferred. If that window is missing, the spot `slot0` price is used.
 *      Each token is then capped so one pool cannot dominate the total.
 */
library AumOracle {
    uint32 internal constant TWAP_WINDOW = 30 minutes;
    uint256 private constant Q128 = uint256(1) << 128;
    uint256 private constant Q192 = uint256(1) << 192;

    function total(
        address usdc,
        address agent,
        address household,
        address vault,
        address factory,
        uint256 perTokenCap
    ) internal view returns (uint256 sum) {
        sum = IERC20(usdc).balanceOf(agent);
        if (household != address(0) && household != agent) {
            sum += IERC20(usdc).balanceOf(household);
        }
        if (vault == address(0) || household == address(0)) return sum;

        sum += IAumVault(vault).savedChange(household);
        (address[] memory tokens, uint256[] memory amounts) = IAumVault(vault).holdingsOf(household);
        uint256 n = tokens.length;
        if (n > 16) n = 16;
        for (uint256 i; i < n; i++) {
            sum += tokenToUsdc(factory, vault, usdc, tokens[i], amounts[i], perTokenCap);
        }
    }

    /// @notice USDC value of `amount` of `token`, capped at `perTokenCap`.
    function tokenToUsdc(
        address factory,
        address vault,
        address usdc,
        address token,
        uint256 amount,
        uint256 perTokenCap
    ) internal view returns (uint256) {
        if (amount == 0 || perTokenCap == 0 || factory == address(0) || token == address(0)) return 0;
        uint24 fee = IAumVault(vault).poolFee(token);
        if (fee == 0) return 0;
        address pool = IAumFactory(factory).getPool(usdc, token, fee);
        if (pool == address(0)) return 0;
        uint256 quoted = _quote(pool, amount, token, usdc);
        return quoted > perTokenCap ? perTokenCap : quoted;
    }

    function _quote(address pool, uint256 baseAmount, address baseToken, address quoteToken) private view returns (uint256) {
        uint160 sqrtPriceX96 = _sqrtPrice(pool);
        if (sqrtPriceX96 == 0 || baseAmount == 0) return 0;
        bool baseIsToken0 = baseToken < quoteToken;
        if (sqrtPriceX96 <= type(uint128).max) {
            uint256 ratioX192 = uint256(sqrtPriceX96) * sqrtPriceX96;
            return baseIsToken0
                ? Math.mulDiv(ratioX192, baseAmount, Q192)
                : Math.mulDiv(Q192, baseAmount, ratioX192);
        }
        uint256 ratioX128 = Math.mulDiv(sqrtPriceX96, sqrtPriceX96, 1 << 64);
        return baseIsToken0
            ? Math.mulDiv(ratioX128, baseAmount, Q128)
            : Math.mulDiv(Q128, baseAmount, ratioX128);
    }

    function _sqrtPrice(address pool) private view returns (uint160) {
        uint32[] memory secondsAgos = new uint32[](2);
        secondsAgos[0] = TWAP_WINDOW;
        secondsAgos[1] = 0;
        try IAumPool(pool).observe(secondsAgos) returns (int56[] memory cumulatives, uint160[] memory) {
            if (cumulatives.length >= 2) {
                return _sqrtPriceFromTick(_meanTick(cumulatives[1] - cumulatives[0], TWAP_WINDOW));
            }
        } catch {}
        (uint160 spot,,,,,,) = IAumPool(pool).slot0();
        return spot;
    }

    function _meanTick(int56 delta, uint32 window) private pure returns (int24 tick) {
        int56 span = int56(uint56(window));
        tick = int24(delta / span);
        if (delta < 0 && delta % span != 0) tick--;
    }

    /// @dev sqrt(1.0001^tick) as a Q96 number. Tick 0 is exactly 2^96.
    function _sqrtPriceFromTick(int24 tick) private pure returns (uint160) {
        uint256 absTick = tick < 0 ? uint256(uint24(-tick)) : uint256(uint24(tick));
        uint256 priceQ128 = _pow10001(absTick);
        uint256 sqrtQ64 = _sqrt(priceQ128);
        uint256 sqrtX96 = sqrtQ64 << 32;
        if (tick < 0) {
            if (sqrtX96 == 0) return 0;
            sqrtX96 = Q192 / sqrtX96;
        }
        if (sqrtX96 > type(uint160).max) return type(uint160).max;
        return uint160(sqrtX96);
    }

    function _pow10001(uint256 n) private pure returns (uint256 result) {
        result = Q128;
        if (n == 0) return result;
        uint256 base = Math.mulDiv(Q128, 10001, 10000);
        while (n > 0) {
            if (n & 1 == 1) result = Math.mulDiv(result, base, Q128);
            base = Math.mulDiv(base, base, Q128);
            n >>= 1;
        }
    }

    function _sqrt(uint256 x) private pure returns (uint256 y) {
        if (x == 0) return 0;
        uint256 z = (x + 1) / 2;
        y = x;
        while (z < y) {
            y = z;
            z = (x / z + z) / 2;
        }
    }
}
