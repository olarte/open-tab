# Open Tab Deployments

## Version 1 (v1) - Initial Deployment

**Network:** Ethereum Sepolia (Chain ID: 11155111)  
**Deployed:** December 3, 2026  
**Status:** ⚠️ Bugs found, v2 in progress

### Contract Addresses

| Contract | Address | Etherscan |
|----------|---------|-----------|
| OpenTabPolicy | `0x0291151604915f72c87d33836FB393C0714F438b` | [View](https://sepolia.etherscan.io/address/0x0291151604915f72c87d33836FB393C0714F438b) |
| OpenTabInsurance | `0xDc56E33Cd138e53667aBc40243aEE991625496ab` | [View](https://sepolia.etherscan.io/address/0xDc56E33Cd138e53667aBc40243aEE991625496ab) |
| OpenTabCredit | `0xA1D5fE1E853EdE78356C1Ba56736fE72186be732` | [View](https://sepolia.etherscan.io/address/0xA1D5fE1E853EdE78356C1Ba56736fE72186be732) |
| OpenTabCheckout | `0x8abbd1d823fdd069281951db3E14828FBF2E5587` | [View](https://sepolia.etherscan.io/address/0x8abbd1d823fdd069281951db3E14828FBF2E5587) |

### Bloxchain BasicAccount

| Component | Address | Link |
|-----------|---------|------|
| BasicAccount | `0x99454470b56B3d17eC5386cd0eD71822e516C584` | [View](https://sepolia.etherscan.io/address/0x99454470b56B3d17eC5386cd0eD71822e516C584) |
| Factory | `0xd0B7fb73518a6F02A06213c909EcB9F410C48Da8` | [View](https://sepolia.etherscan.io/address/0xd0B7fb73518a6F02A06213c909EcB9F410C48Da8) |
| Owner | `0x96eE81eE8e9d5760c903F0D0448365943d5509ad` | Deployer wallet |
| Mint Tx | `0xfdf1d5b6670411830a1ee04a0acf191c54966f100f548f367aa8922460a1cac8` | [View](https://sepolia.etherscan.io/tx/0xfdf1d5b6670411830a1ee04a0acf191c54966f100f548f367aa8922460a1cac8) |

**Configuration:**
- Time lock: 1 day
- Roles/Whitelists: Not configured yet
- Gas used: ~100M (Glamsterdam gas rules on Sepolia)

### Test Transactions

#### ✅ Successful Transactions

| Description | Tx Hash | Link |
|-------------|---------|------|
| Allowed $5 credit payment | `0xfd5ca090919a8620effa5c0f1f1836e17eb2681ba3e7369054c0348c87a766fb` | [View](https://sepolia.etherscan.io/tx/0xfd5ca090919a8620effa5c0f1f1836e17eb2681ba3e7369054c0348c87a766fb) |
| Insurance premium collection | `0x75f30325f063689d41f1c9be7b70ed5358a95de0207fe7ff55cb609654e00df5` | [View](https://sepolia.etherscan.io/tx/0x75f30325f063689d41f1c9be7b70ed5358a95de0207fe7ff55cb609654e00df5) |
| Loan repayment | `0xbfae82833897dbfaae369ec7ee06c40a2a4072d44a4a6c6742b4f670d22bdc0b` | [View](https://sepolia.etherscan.io/tx/0xbfae82833897dbfaae369ec7ee06c40a2a4072d44a4a6c6742b4f670d22bdc0b) |

#### ❌ Rejected Transactions (Prize Requirements)

| Description | Tx Hash | Link |
|-------------|---------|------|
| Non-allowlisted merchant | `0xc6c656ce919297289f7c8288b39eb8f6f73c51a3e42d84b49ed158b332e20e97` | [View](https://sepolia.etherscan.io/tx/0xc6c656ce919297289f7c8288b39eb8f6f73c51a3e42d84b49ed158b332e20e97) |
| Over monthly cap | `0xf285a7a02a3bf98df696eb53610986fc8442ff28f1e2492206b7b23b111ccc7c` | [View](https://sepolia.etherscan.io/tx/0xf285a7a02a3bf98df696eb53610986fc8442ff28f1e2492206b7b23b111ccc7c) |

### Configuration Notes

- Credit contract is the owner of Insurance contract
- No merchant allowlist configured yet
- No FAMILY_AGENT role set up yet

### Bugs Found in v1

1. ❌ `Checkout.pay` has no caller restriction - anyone can charge any family
2. ❌ `Credit.draw` has no caller restriction - anyone can open loans for any family
3. ❌ `Policy.recordSpend` is callable by anyone
4. ❌ Fee accounting double-counts: family pays amount+fee, merchant receives amount-fee, 0.1 USDC stuck in Checkout
5. ❌ Insurance premium collection requires separate `collectPremium` call

**Status:** Bugs fixed in v2, pending deployment

---

## Version 2 (v2) - Bug Fixes

**Network:** Ethereum Sepolia (Chain ID: 11155111)  
**Deployed:** December 3, 2026  
**Status:** ✅ Deployed and Tested

### Contract Addresses

| Contract | Address | Etherscan |
|----------|---------|-----------|
| OpenTabPolicy | `0x2B39E3B42B56076f733A37B693F286dE8F701F7e` | [View](https://sepolia.etherscan.io/address/0x2B39E3B42B56076f733A37B693F286dE8F701F7e) |
| OpenTabInsurance | `0xa27c5a9A778790216Dc18634187250ff5a61950f` | [View](https://sepolia.etherscan.io/address/0xa27c5a9A778790216Dc18634187250ff5a61950f) |
| OpenTabCredit | `0x6319132fd364F49262d05fa67cb0B3254921f9Af` | [View](https://sepolia.etherscan.io/address/0x6319132fd364F49262d05fa67cb0B3254921f9Af) |
| OpenTabCheckout | `0x90006Fb7218a883944D87aA3464478AC34379e1F` | [View](https://sepolia.etherscan.io/address/0x90006Fb7218a883944D87aA3464478AC34379e1F) |

### Bloxchain BasicAccount Configuration

| Component | Address | Link | Notes |
|-----------|---------|------|-------|
| BasicAccount | `0x99454470b56B3d17eC5386cd0eD71822e516C584` | [View](https://sepolia.etherscan.io/address/0x99454470b56B3d17eC5386cd0eD71822e516C584) | Same as v1 |
| Billy Agent | `0xE9e2...dDb7` | - | FAMILY_AGENT role |

**Configuration:**
- SDK: @bloxchain/sdk 2.0.2
- Functions registered: `pay`, `approve` (USDC)
- Whitelisted: Checkout, USDC
- Configured via signed meta-transactions

### Test Transactions

#### ✅ Successful Transactions

| Description | Tx Hash | Link |
|-------------|---------|------|
| Allowed payment ($1 credit, Billy-signed) | `0x07c3a92421f1d24520214f439bc5b4d7aa7964c0f0e0ab5a8d5f76c9012e5366` | [View](https://sepolia.etherscan.io/tx/0x07c3a92421f1d24520214f439bc5b4d7aa7964c0f0e0ab5a8d5f76c9012e5366) |
| Owner payment | `0xccc02a360dab105918b244851b4858451bf8e1c509153da2a3c58cbf231798de` | [View](https://sepolia.etherscan.io/tx/0xccc02a360dab105918b244851b4858451bf8e1c509153da2a3c58cbf231798de) |
| Family payment | `0x196d728a41f54c9f2a8422acd57d009adc1d4d313b587c0fdc398daf43eecbde` | [View](https://sepolia.etherscan.io/tx/0x196d728a41f54c9f2a8422acd57d009adc1d4d313b587c0fdc398daf43eecbde) |
| Loan repayment | `0xa415ad007b35eda4872599fb877bd560be731dced2c20c6a0c23e1991f2dd7aa` | [View](https://sepolia.etherscan.io/tx/0xa415ad007b35eda4872599fb877bd560be731dced2c20c6a0c23e1991f2dd7aa) |

#### ❌ Rejected Transactions (Prize Requirements)

| Description | Tx Hash | Link | Rejection Type |
|-------------|---------|------|----------------|
| Bloxchain rejected (TargetNotWhitelisted) | `0xc3df509c91458dd0ac5a8c28fd54dc79c9db80d461b1b42ec494c6dea8482eba` | [View](https://sepolia.etherscan.io/tx/0xc3df509c91458dd0ac5a8c28fd54dc79c9db80d461b1b42ec494c6dea8482eba) | Bloxchain guard |
| Open Tab rejected (inner call) | `0x5babf6fdd6e442be1a2425538f71f4ca0ef6673d6a2b9784d13dc618b26622c0` | [View](https://sepolia.etherscan.io/tx/0x5babf6fdd6e442be1a2425538f71f4ca0ef6673d6a2b9784d13dc618b26622c0) | Policy check (outer tx succeeds) |
| v2 reject | `0x6e2081f5...` | - | Various policy violations |
| v2 reject | `0x5c1beb6e...` | - | Various policy violations |
| v2 reject | `0xdca18fab...` | - | Various policy violations |
| v2 reject | `0x8e516a9c...` | - | Various policy violations |
| v2 reject | `0xba9be2c8...` | - | Various policy violations |

**Note:** Inner-call failures show as successful outer transactions. UI must read events/status to detect rejection.

### Fixes Applied in v2

1. ✅ Restrict `Checkout.pay` to authorized callers
2. ✅ Restrict `Credit.draw` to Checkout only
3. ✅ Restrict `Policy.recordSpend` to Checkout only
4. ✅ Fix fee accounting to prevent stuck funds
5. ✅ Auto-collect insurance premium in `Credit.draw`
6. ✅ Add `markDefault` and insurance payout tests

---

## Version 3 (v3) - Deployed on Sepolia

**Status:** Live. Deployed from commit `a0dad1d`. Chain 11155111. USDC `0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238`.

The deployer stayed the insurance admin. Credit is only the payout caller. Ownership of Insurance was not transferred.

### Current demo

The app shows one household and one agent.

| Name | ENS |
|------|-----|
| CasaOlarte | `casaolarte.opentab.eth` |
| Lucho | `lucho.casaolarte.opentab.eth` |

Lucho is [0xe2e75fF834e4a93A50452e4fa6531fe050aB73Eb](https://sepolia.etherscan.io/address/0xe2e75fF834e4a93A50452e4fa6531fe050aB73Eb). `casaolarte.opentab.eth` resolves to the BasicAccount [0x99454470b56B3d17eC5386cd0eD71822e516C584](https://sepolia.etherscan.io/address/0x99454470b56B3d17eC5386cd0eD71822e516C584). `lucho.casaolarte.opentab.eth` resolves to Lucho. Both names carry an ENSIP-26 `agent-context` record. Shops stay `lacocina.opentab.eth` and `diapershop.opentab.eth`. The unlisted shop used so a payment can revert is `0x8B4951C71FbED7FA0d70A0e7fCbCCdC4B90195fd`.

Lucho pays by calling Checkout `payAsAgent` from his own wallet. He pays the gas. Checkout pulls USDC from the BasicAccount, which approved Checkout for 4.5 USDC and Credit for 5 USDC. The BasicAccount agent role no longer includes `pay`.

### Prize evidence

**Policy.** Lucho was created in [0x3d2e2238b8f168d1a4508cd5488e75c29802977ac89418a67e77f46e8939ffaf](https://sepolia.etherscan.io/tx/0x3d2e2238b8f168d1a4508cd5488e75c29802977ac89418a67e77f46e8939ffaf). Budget $200, credit cap $40, merchants La Cocina and the diaper shop. The earlier agents were revoked: [Billy](https://sepolia.etherscan.io/tx/0x47e841f5433abac0884ab7532e2f5b1ac3a5c693ad2f1e7a4df8cac8e53fbd38), [diaper agent](https://sepolia.etherscan.io/tx/0x0277fe73cda5e190b898b0735304ec22e59636088640b5ec15f8b865a28515ee), [dinner agent](https://sepolia.etherscan.io/tx/0xada328d1d7b2d761e544b085d3ca06dccef2089b43a4e3a73303f531d9313edf).

**Bloxchain.** The account role now holds Lucho and no longer has `pay`: [0x016de5131519fe1618712f74543aaa85172d140bea4c46fc94bcef5c0aea8f6b](https://sepolia.etherscan.io/tx/0x016de5131519fe1618712f74543aaa85172d140bea4c46fc94bcef5c0aea8f6b). The account approved Checkout in [0x6518df8d12e780d60b6f5b4fc742324d4d5b2b104a4ca0cf32218f7e06b1955b](https://sepolia.etherscan.io/tx/0x6518df8d12e780d60b6f5b4fc742324d4d5b2b104a4ca0cf32218f7e06b1955b) and Credit in [0x85ab798bb83ab8c31ad5582fa34b5f940355c5a5a14d022eab35e4f1183fbc54](https://sepolia.etherscan.io/tx/0x85ab798bb83ab8c31ad5582fa34b5f940355c5a5a14d022eab35e4f1183fbc54).

**ENS.** [casaolarte.opentab.eth](https://sepolia.app.ens.domains/casaolarte.opentab.eth) and [lucho.casaolarte.opentab.eth](https://sepolia.app.ens.domains/lucho.casaolarte.opentab.eth). Register household [0xe2b88e22916f033f8eac5d0d28d21faf5623cd7a43b0baad1fa19f4acdd7aa45](https://sepolia.etherscan.io/tx/0xe2b88e22916f033f8eac5d0d28d21faf5623cd7a43b0baad1fa19f4acdd7aa45), publish [0xa77f1e0d7f9877030c0ba367770d33de61c6b9e7cd2d6dcead46cb0341a08d2c](https://sepolia.etherscan.io/tx/0xa77f1e0d7f9877030c0ba367770d33de61c6b9e7cd2d6dcead46cb0341a08d2c), subregistry [0x4df164c58371c271f4304c3965dd6063bbcb642e7a8f28a0994e34ba994a7c04](https://sepolia.etherscan.io/tx/0x4df164c58371c271f4304c3965dd6063bbcb642e7a8f28a0994e34ba994a7c04), point [0x30aab1baf3862a1c9740d779cc9bccd84decafde2fb228954fe9a8f4580c4f85](https://sepolia.etherscan.io/tx/0x30aab1baf3862a1c9740d779cc9bccd84decafde2fb228954fe9a8f4580c4f85), register Lucho [0xda8574075b7d4c634e551963a4f1726462703cb4c69bcee48ed34053ff03dc0d](https://sepolia.etherscan.io/tx/0xda8574075b7d4c634e551963a4f1726462703cb4c69bcee48ed34053ff03dc0d), publish Lucho [0x1170be5e70f4aafcbc81f9af1cb93305a7dd315c03b07be205722328e71fc87f](https://sepolia.etherscan.io/tx/0x1170be5e70f4aafcbc81f9af1cb93305a7dd315c03b07be205722328e71fc87f). The richer `agent-context` on both names is [0xcdfebe3d5f07b88d4fbfb082dd62c29aacafb6f5cd89542e7ed04bde4988e1bc](https://sepolia.etherscan.io/tx/0xcdfebe3d5f07b88d4fbfb082dd62c29aacafb6f5cd89542e7ed04bde4988e1bc). A first try with a 3M gas limit reverted: [0x9d61869d11975d93a792dec8a60ebf0891cd968be60e13c4d897eb6ca1b1f3c2](https://sepolia.etherscan.io/tx/0x9d61869d11975d93a792dec8a60ebf0891cd968be60e13c4d897eb6ca1b1f3c2).

**Payments.** Allowed, Lucho-signed meta-transaction for $0.25 at the diaper shop: [0xffd9edd7f94f264addbf68a86b40f03ebb1401fefcdac38696aa4c960765b841](https://sepolia.etherscan.io/tx/0xffd9edd7f94f264addbf68a86b40f03ebb1401fefcdac38696aa4c960765b841). The same payment sent directly as `payAsAgent` from Lucho's wallet: [0x891ebd8d1545dfbe6267e4fe7deabe79d2aec948170e015ef87b8d3a018d208f](https://sepolia.etherscan.io/tx/0x891ebd8d1545dfbe6267e4fe7deabe79d2aec948170e015ef87b8d3a018d208f). Rejected unlisted shop through the account: [0xa1f3cdfb3025f3771039b7e7ae34e5e5a03501e5802ae2a96141d7717ec15c92](https://sepolia.etherscan.io/tx/0xa1f3cdfb3025f3771039b7e7ae34e5e5a03501e5802ae2a96141d7717ec15c92). The same rejection sent directly, reason "Merchant not allowed for agent": [0xe558c280f7d75f4a44b43b8d4aa98885b2a579049ea0d9c4f1574385960a4e79](https://sepolia.etherscan.io/tx/0xe558c280f7d75f4a44b43b8d4aa98885b2a579049ea0d9c4f1574385960a4e79).

Funding: [0.01 ETH to Lucho](https://sepolia.etherscan.io/tx/0x85ff71b088d351f599d7f8bc8116a2b07bf4478b8e31e69d984db56942c98979), [0.4 USDC to Lucho](https://sepolia.etherscan.io/tx/0x60e440affac1a1f3fd3d10d0cbbef220adaad46fd0be8bd41355800950d3c7a7), [2.5 USDC to the BasicAccount](https://sepolia.etherscan.io/tx/0xd2df5f5004567727220885a623494026734a0d4c573334d405f025a17249337e), [0.005 ETH to the broadcaster](https://sepolia.etherscan.io/tx/0x9e473611864fca3fcd13beb867faa221a142f011e6f4ab2bbf9431e881ba8ad7).

The contracts below are this same v3 deployment. Everything after the historical heading is the earlier Ze household.

### Contracts

| Contract | Address | Deployment tx |
|----------|---------|---------------|
| OpenTabPolicy | [0x1118f04020049efA549908eb5D1E8419e533Ca4d](https://sepolia.etherscan.io/address/0x1118f04020049efA549908eb5D1E8419e533Ca4d) | [0x13681296d9e057d14efd5f9e367d114df102de9f8a30290c83fdbf611283a76f](https://sepolia.etherscan.io/tx/0x13681296d9e057d14efd5f9e367d114df102de9f8a30290c83fdbf611283a76f) |
| OpenTabInsurance | [0x5aAfF5265f618aaA080a879b877cD9328BAedC07](https://sepolia.etherscan.io/address/0x5aAfF5265f618aaA080a879b877cD9328BAedC07) | [0xfe5aefdd87e1ff631cb1df0bb13f04771d80bea4e9ec92e18d106d03b23a1ccb](https://sepolia.etherscan.io/tx/0xfe5aefdd87e1ff631cb1df0bb13f04771d80bea4e9ec92e18d106d03b23a1ccb) |
| OpenTabCredit | [0x2bA2B8354607dD1c673462de81975f461cb97f16](https://sepolia.etherscan.io/address/0x2bA2B8354607dD1c673462de81975f461cb97f16) | [0x5d8bf01567be94fbfb11e92f8cf8c226e9ce3dc85e34b7278033bec011e631f4](https://sepolia.etherscan.io/tx/0x5d8bf01567be94fbfb11e92f8cf8c226e9ce3dc85e34b7278033bec011e631f4) |
| OpenTabCheckout | [0xe795aF34FFD60190Fa3920f7ec37B3FB2Fc27a89](https://sepolia.etherscan.io/address/0xe795aF34FFD60190Fa3920f7ec37B3FB2Fc27a89) | [0x07cd6f6558bc16c37371e37c3e4a82cdbce9746734821b9cf8599193928e5549](https://sepolia.etherscan.io/tx/0x07cd6f6558bc16c37371e37c3e4a82cdbce9746734821b9cf8599193928e5549) |

Household account (Bloxchain BasicAccount): [0x99454470b56B3d17eC5386cd0eD71822e516C584](https://sepolia.etherscan.io/address/0x99454470b56B3d17eC5386cd0eD71822e516C584). Owner: [0x96eE81eE8e9d5760c903F0D0448365943d5509ad](https://sepolia.etherscan.io/address/0x96eE81eE8e9d5760c903F0D0448365943d5509ad). Registered in [0xdbc41dcf2abfc2ed6aad53e9aa15ae34a00e73a62dce0177beda3f5f110b6f21](https://sepolia.etherscan.io/tx/0xdbc41dcf2abfc2ed6aad53e9aa15ae34a00e73a62dce0177beda3f5f110b6f21).

Wiring: [setCheckout on Policy](https://sepolia.etherscan.io/tx/0xac1a5537a96e25d6570f2f6fb1dc87010b8cf3956dd022d9cb1db0e5810de542), [setCheckout on Credit](https://sepolia.etherscan.io/tx/0xeb0b3def46e4257469faf8281c9931ae8f92e9098bbb3a2254ddaa4f25ed8f46), [setCredit](https://sepolia.etherscan.io/tx/0x6a10cadf3a4f5bd4bb8283be8f6eb5d20ab17526cc2a7de76e3a7987b5e75d38), [setPayoutCaller](https://sepolia.etherscan.io/tx/0xdcc6fb52251c005c306e327ec3cea5470ca0db1f2d25696c2dfb8512ff1aa182).

That deploy read the env var `HOUSEHOLD`. The script now reads `HOUSEHOLD_ACCOUNT` and falls back to `HOUSEHOLD`.

### Historical agents (Ze household)

| Agent | Address | Budget | Credit cap | Allowed | Create tx |
|-------|---------|--------|------------|---------|-----------|
| Billy | [0xE9e23CcCdEb75CcCe6De8BA14e6594a593F5dDb7](https://sepolia.etherscan.io/address/0xE9e23CcCdEb75CcCe6De8BA14e6594a593F5dDb7) | $200 | $40 | La Cocina and the diaper shop | [0xf33a50ab81b7f8c640328676fc227787b3b4ba70ac00428490f4cea64528f0ac](https://sepolia.etherscan.io/tx/0xf33a50ab81b7f8c640328676fc227787b3b4ba70ac00428490f4cea64528f0ac) |
| Diaper agent | [0xB7ed20f9CfebAe246892238b763d10B2CC1C6aAB](https://sepolia.etherscan.io/address/0xB7ed20f9CfebAe246892238b763d10B2CC1C6aAB) | $40 | $20 | Diaper shop, category `diapers` | [0x4230085927f8e958b85f32db4a08e2c5bddb8dd8ea65bd6c361611a8a4b9de26](https://sepolia.etherscan.io/tx/0x4230085927f8e958b85f32db4a08e2c5bddb8dd8ea65bd6c361611a8a4b9de26) |
| Dinner agent | [0x3886f41a53666c9Cd905DD156B4Fd48Ed8366cCC](https://sepolia.etherscan.io/address/0x3886f41a53666c9Cd905DD156B4Fd48Ed8366cCC) | $60 | $40 | La Cocina, category `dinner` | [0x0c682353b17a5c73ab476a63ef483798ffa2d7ca4649be7ce62b9b7793b6f116](https://sepolia.etherscan.io/tx/0x0c682353b17a5c73ab476a63ef483798ffa2d7ca4649be7ce62b9b7793b6f116) |

Merchants: La Cocina [0xE6d65EF97203d46d2ca95446344A036C7969AD31](https://sepolia.etherscan.io/address/0xE6d65EF97203d46d2ca95446344A036C7969AD31) (allow [0x5c68dfb862c791505cdbeee042c5c26f05959bd0390d21e87fbb7349dac8b5ce](https://sepolia.etherscan.io/tx/0x5c68dfb862c791505cdbeee042c5c26f05959bd0390d21e87fbb7349dac8b5ce), register [0x3e85ddcfb799ec2102bef87a8b87eb4764306528e555675432abddae2c223d79](https://sepolia.etherscan.io/tx/0x3e85ddcfb799ec2102bef87a8b87eb4764306528e555675432abddae2c223d79)). Diaper shop [0xbFcE497d5EA09639473c162315cec41Eae441b3D](https://sepolia.etherscan.io/address/0xbFcE497d5EA09639473c162315cec41Eae441b3D) (allow [0xe0d273852198969184ebef2517b472db6aecaade1cdac180976bfddbb1ea2c59](https://sepolia.etherscan.io/tx/0xe0d273852198969184ebef2517b472db6aecaade1cdac180976bfddbb1ea2c59), register [0x7868d3b95b26024f8088e2ffda0b186b92ef2107b34f41c3483e3f8a8cee09e7](https://sepolia.etherscan.io/tx/0x7868d3b95b26024f8088e2ffda0b186b92ef2107b34f41c3483e3f8a8cee09e7)).

### Historical ENS names

Resolver: [0x6f8634802B6F84bb700e19F560E945F99607b00C](https://sepolia.etherscan.io/address/0x6f8634802B6F84bb700e19F560E945F99607b00C). Parent registration: [0x3a7b0717f850495b3130a937253aa5f3bdecf4c2bd4a29b78b8874653668f107](https://sepolia.etherscan.io/tx/0x3a7b0717f850495b3130a937253aa5f3bdecf4c2bd4a29b78b8874653668f107). `opentab.eth` has no text or address records. The subnames do.

| Name | What it is | App |
|------|------------|-----|
| ze.opentab.eth | Household, the BasicAccount. agent-context for the coordinator | [ze.opentab.eth](https://sepolia.app.ens.domains/ze.opentab.eth) |
| billy.ze.opentab.eth | Billy. ENSIP-26 agent-context | [billy.ze.opentab.eth](https://sepolia.app.ens.domains/billy.ze.opentab.eth) |
| diapers.ze.opentab.eth | Diaper agent. ENSIP-26 agent-context | [diapers.ze.opentab.eth](https://sepolia.app.ens.domains/diapers.ze.opentab.eth) |
| dinner.ze.opentab.eth | Dinner agent. ENSIP-26 agent-context | [dinner.ze.opentab.eth](https://sepolia.app.ens.domains/dinner.ze.opentab.eth) |
| lacocina.opentab.eth | La Cocina. ENSIP-31 payment preference, USDC on Sepolia | [lacocina.opentab.eth](https://sepolia.app.ens.domains/lacocina.opentab.eth) |
| diapershop.opentab.eth | Diaper shop. ENSIP-31 payment preference, USDC on Sepolia | [diapershop.opentab.eth](https://sepolia.app.ens.domains/diapershop.opentab.eth) |

Publish transactions: [ze](https://sepolia.etherscan.io/tx/0xe23ddd11af4859a31f673a23870d6ac164fead2360b79224dc53b4d9b999add2), [lacocina](https://sepolia.etherscan.io/tx/0xba6139e93372e1f4a8a183d75a0ef1beb2a152a0d03fe654c9576e278c4a2fb1), [diapershop](https://sepolia.etherscan.io/tx/0xaacd6d7f04db1982902df041bca92c7aad912854e54c10ca20bc7bbd6c3faf9b). Payment-preference bytes: `0x0001000003aa36a7141c7d4b196cb0c7b01d743fbc6116a902379c7238`.

### Historical demo transactions

| What happened | Transaction | Result |
|---------------|-------------|--------|
| Diaper agent paid the diaper shop $0.50 from the BasicAccount | [0xcc294134c6a34650ca5d841ade1788964698fa99f95478ea74e53474c154b0cc](https://sepolia.etherscan.io/tx/0xcc294134c6a34650ca5d841ade1788964698fa99f95478ea74e53474c154b0cc) | Inner call completed. Shop received 0.4935 USDC |
| Diaper agent tried to pay La Cocina | [0x156d5b6c4317e37c340873607decd966950f4deedbebac17c6d474bfc2425984](https://sepolia.etherscan.io/tx/0x156d5b6c4317e37c340873607decd966950f4deedbebac17c6d474bfc2425984) | Outer transaction succeeded. Inner call failed: "Merchant not allowed for agent" |
| Same rejection, sent directly | [0xc8d59004059141fdf7028efbcd2ec5fc24598e6dbc1cf695cc067c18b71f79be](https://sepolia.etherscan.io/tx/0xc8d59004059141fdf7028efbcd2ec5fc24598e6dbc1cf695cc067c18b71f79be) | Transaction reverted |
| $1 on credit, loan 1, premium 0.005 USDC | [0xdd9232dac60c475fef223ebc0e06b8f2a4fb86c0886d0145ffcbb06031202a6e](https://sepolia.etherscan.io/tx/0xdd9232dac60c475fef223ebc0e06b8f2a4fb86c0886d0145ffcbb06031202a6e) | Pool 12 to 11 |
| BasicAccount repaid loan 1 | [0xe31cc3a7188d78f367e5eb8f8659376990e8df7016b2602f4c5b3dd357ba55e3](https://sepolia.etherscan.io/tx/0xe31cc3a7188d78f367e5eb8f8659376990e8df7016b2602f4c5b3dd357ba55e3) | Pool back to 12 |
| Loan 2, due in 60 seconds | [0xbb8f0f1c525a7f650005232652c8fd2f0708d27856ada943b5396e7aa84d503a](https://sepolia.etherscan.io/tx/0xbb8f0f1c525a7f650005232652c8fd2f0708d27856ada943b5396e7aa84d503a) | Inner call completed |
| markDefault too early | [0x9ddeab4d00b6d533fdae2dbfb97db858a00747bddf784ed88133975e8d9c63dd](https://sepolia.etherscan.io/tx/0x9ddeab4d00b6d533fdae2dbfb97db858a00747bddf784ed88133975e8d9c63dd) | Reverted "Loan not overdue" |
| Default covered | [0xf891369fdb43f7734eb438f5858faf6815b33670e9bb0aede52656b6be76ad13](https://sepolia.etherscan.io/tx/0xf891369fdb43f7734eb438f5858faf6815b33670e9bb0aede52656b6be76ad13) | Insurance paid 1 USDC into the pool. Reserve 3.01 to 2.01 |

End state of that run: credit pool 12 USDC, insurance reserve 2.01 USDC, BasicAccount 0.105 USDC.

### Historical prize evidence

**ENS, live resolution.** The app resolves these names through viem. None of the merchant or agent payout addresses are pinned in the UI.

- Household: [ze.opentab.eth](https://sepolia.app.ens.domains/ze.opentab.eth) resolves to the BasicAccount.
- Agents: [billy.ze.opentab.eth](https://sepolia.app.ens.domains/billy.ze.opentab.eth), [diapers.ze.opentab.eth](https://sepolia.app.ens.domains/diapers.ze.opentab.eth), [dinner.ze.opentab.eth](https://sepolia.app.ens.domains/dinner.ze.opentab.eth).
- Merchants: [lacocina.opentab.eth](https://sepolia.app.ens.domains/lacocina.opentab.eth), [diapershop.opentab.eth](https://sepolia.app.ens.domains/diapershop.opentab.eth).

**ENS, ENSIP-26 agent-context.** The household and the three agent names carry an `agent-context` text record (owner, household, purpose, limits, Checkout). Published in [0xe23ddd11af4859a31f673a23870d6ac164fead2360b79224dc53b4d9b999add2](https://sepolia.etherscan.io/tx/0xe23ddd11af4859a31f673a23870d6ac164fead2360b79224dc53b4d9b999add2). Read it on [billy.ze.opentab.eth](https://sepolia.app.ens.domains/billy.ze.opentab.eth).

**ENS, ENSIP-31 payment preference.** Both shops publish `payment-preference` as ERC-7930 bytes for Circle USDC on Sepolia (`0x0001000003aa36a7141c7d4b196cb0c7b01d743fbc6116a902379c7238`). [lacocina](https://sepolia.etherscan.io/tx/0xba6139e93372e1f4a8a183d75a0ef1beb2a152a0d03fe654c9576e278c4a2fb1), [diapershop](https://sepolia.etherscan.io/tx/0xaacd6d7f04db1982902df041bca92c7aad912854e54c10ca20bc7bbd6c3faf9b). Open [lacocina.opentab.eth](https://sepolia.app.ens.domains/lacocina.opentab.eth).

**Bloxchain, allowed execution on the BasicAccount.** [0xcc294134c6a34650ca5d841ade1788964698fa99f95478ea74e53474c154b0cc](https://sepolia.etherscan.io/tx/0xcc294134c6a34650ca5d841ade1788964698fa99f95478ea74e53474c154b0cc). Billy signed, the broadcaster submitted, the inner `payAsAgent` completed.

**Bloxchain, rejected execution on the BasicAccount.** [0x156d5b6c4317e37c340873607decd966950f4deedbebac17c6d474bfc2425984](https://sepolia.etherscan.io/tx/0x156d5b6c4317e37c340873607decd966950f4deedbebac17c6d474bfc2425984). The outer transaction succeeded and the inner call failed with "Merchant not allowed for agent". The same account also rejected a direct call in [0xc8d59004059141fdf7028efbcd2ec5fc24598e6dbc1cf695cc067c18b71f79be](https://sepolia.etherscan.io/tx/0xc8d59004059141fdf7028efbcd2ec5fc24598e6dbc1cf695cc067c18b71f79be).
