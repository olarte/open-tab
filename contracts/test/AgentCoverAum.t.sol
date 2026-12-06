// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {AgentCover} from "../src/AgentCover.sol";

contract AumUsdc is IERC20 {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) private allowances;

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function totalSupply() external pure returns (uint256) {
        return 0;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        return true;
    }

    function allowance(address owner_, address spender) external view returns (uint256) {
        return allowances[owner_][spender];
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowances[msg.sender][spender] = amount;
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        if (allowances[from][msg.sender] != type(uint256).max) {
            allowances[from][msg.sender] -= amount;
        }
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        return true;
    }
}

contract MockAumVault {
    uint256 public saved;
    address[] internal _tokens;
    uint256[] internal _amounts;
    mapping(address => uint24) public poolFee;

    function setSaved(uint256 value) external {
        saved = value;
    }

    function savedChange(address) external view returns (uint256) {
        return saved;
    }

    function addHolding(address token, uint256 amount, uint24 fee) external {
        _tokens.push(token);
        _amounts.push(amount);
        poolFee[token] = fee;
    }

    function holdingsOf(address) external view returns (address[] memory tokens, uint256[] memory amounts) {
        return (_tokens, _amounts);
    }
}

contract MockAumFactory {
    address public pool;

    function setPool(address next) external {
        pool = next;
    }

    function getPool(address, address, uint24) external view returns (address) {
        return pool;
    }
}

contract MockAumPool {
    bool public twap = true;
    int56 public cumulativeNow;
    uint160 public sqrtPriceX96 = uint160(uint256(1) << 96);

    function setTwap(bool on, int56 cumulative) external {
        twap = on;
        cumulativeNow = cumulative;
    }

    function setSpot(uint160 sqrtPrice) external {
        sqrtPriceX96 = sqrtPrice;
    }

    function observe(uint32[] calldata)
        external
        view
        returns (int56[] memory ticks, uint160[] memory perLiquidity)
    {
        require(twap, "OLD");
        ticks = new int56[](2);
        ticks[1] = cumulativeNow;
        perLiquidity = new uint160[](2);
    }

    function slot0() external view returns (uint160, int24, uint16, uint16, uint16, uint8, bool) {
        return (sqrtPriceX96, 0, 0, 0, 0, 0, true);
    }
}

contract AgentCoverAumTest is Test {
    AumUsdc internal usdc;
    AgentCover internal cover;
    MockAumVault internal vault;
    MockAumFactory internal factory;
    MockAumPool internal pool;

    address internal attester = address(0xA11);
    address internal agent = address(0xB22);
    address internal household = address(0xC33);
    address internal stock = address(0xD44);

    function setUp() public {
        usdc = new AumUsdc();
        cover = new AgentCover(address(usdc), attester);
        vault = new MockAumVault();
        factory = new MockAumFactory();
        pool = new MockAumPool();
        factory.setPool(address(pool));

        vm.startPrank(attester);
        cover.setUnderwriting(agent, 500, 40_000000, 20_000000);
        cover.setUniswapFactory(address(factory));
        cover.setAgentAccounts(agent, household, address(vault));
        vm.stopPrank();
    }

    function test_AumAddsEachCashSource() public {
        assertEq(cover.aumOf(agent), 0);

        usdc.mint(agent, 10_000000);
        usdc.mint(household, 7_000000);
        vault.setSaved(3_000000);

        assertEq(cover.aumOf(agent), 20_000000);
        (,,,,, int256 aum, uint256 total) = cover.scoreBreakdown(agent);
        assertEq(aum, 4);
        assertEq(total, 504);
    }

    function test_ScoreRisesWithAumAndThenCaps() public {
        usdc.mint(agent, 25_000000);
        assertEq(cover.scoreOf(agent), 505);

        usdc.mint(household, 15_000000);
        (,,,,, int256 aum, uint256 total) = cover.scoreBreakdown(agent);
        assertEq(cover.aumOf(agent), 40_000000);
        assertEq(aum, 58);
        assertEq(total, 558);

        usdc.mint(agent, 760_000000);
        (,,,,, aum, total) = cover.scoreBreakdown(agent);
        assertEq(cover.aumOf(agent), 800_000000);
        assertEq(aum, 200);
        assertEq(total, 700);
    }

    function test_TwapIsUsedUntilTheWindowIsMissing() public {
        vault.addHolding(stock, 1_000000, 3000);
        vm.prank(attester);
        cover.setUnderwriting(agent, 500, 100_000000, 20_000000);

        pool.setTwap(true, 0);
        pool.setSpot(uint160(uint256(1) << 97));
        assertEq(cover.aumOf(agent), 1_000000);

        pool.setTwap(true, int56(1000 * 1800));
        uint256 twapValue = cover.aumOf(agent);
        if (stock < address(usdc)) assertGt(twapValue, 1_000000);
        else assertLt(twapValue, 1_000000);

        pool.setTwap(false, 0);
        pool.setSpot(uint160(uint256(1) << 96));
        assertEq(cover.aumOf(agent), 1_000000);

        pool.setSpot(uint160(uint256(1) << 97));
        uint256 spotValue = cover.aumOf(agent);
        if (stock < address(usdc)) assertEq(spotValue, 4_000000);
        else assertEq(spotValue, 250000);
    }

    function test_OneStockCannotCountForMoreThanTheCreditLimit() public {
        vault.addHolding(stock, 1_000_000000, 3000);
        assertEq(cover.aumOf(agent), 40_000000);
        (,,,,, int256 aum,) = cover.scoreBreakdown(agent);
        assertEq(aum, 58);
    }

    function test_CollateralIsNotPartOfAum() public {
        usdc.mint(attester, 100_000000);
        vm.startPrank(attester);
        usdc.approve(address(cover), 100_000000);
        cover.depositCollateral(agent, 100_000000);
        vm.stopPrank();

        assertEq(cover.collateralOf(agent), 100_000000);
        assertEq(cover.aumOf(agent), 0);
        (,,,, int256 collateral, int256 aum, uint256 total) = cover.scoreBreakdown(agent);
        assertEq(collateral, 10);
        assertEq(aum, 0);
        assertEq(total, 510);
    }

    function test_UnlinkedAgentAndOutsider() public {
        address other = address(0xE55);
        vm.prank(attester);
        cover.setUnderwriting(other, 500, 40_000000, 20_000000);
        usdc.mint(other, 50_000000);
        assertEq(cover.aumOf(other), 0);
        assertEq(cover.scoreOf(other), 500);

        vm.prank(address(0xF66));
        vm.expectRevert(bytes("Only attester"));
        cover.setAgentAccounts(agent, household, address(vault));
    }
}
