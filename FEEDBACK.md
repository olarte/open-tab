# Sponsor notes

Drafts from building Open Tab on Ethereum Sepolia in December 2026. These are notes from one demo, not a review of the products.

## ENS

What was straightforward: once a name exists, viem resolves it on Sepolia from the universal resolver in the chain definition. We never pinned that address in the app. Subnames fit the product. `ze.opentab.eth` is the household, `billy.ze.opentab.eth` is an agent, `lacocina.opentab.eth` is a shop. Writing an ENSIP-26 `agent-context` text record is just JSON, and reading it back is a normal text read.

What took the time:

- Sepolia is ENSv2. Registering `opentab.eth` is commit-reveal, with a 60 second wait between the commit and the register.
- The resolver setters take the DNS-encoded name as bytes. They do not take a namehash. That is easy to miss if you are used to the older registry.
- `payment-preference` is a data record, not a text record. Reading it goes through `resolve(bytes, bytes)` on the universal resolver, which then calls `data(bytes32, string)`. A successful `setText` does not publish a payment preference.
- ENSIP-31 is a concatenation of ERC-7930 entries. The chain reference is the shortest big-endian form, so Sepolia (11155111, `0xaa36a7`) is three bytes, not a uint256. We checked the bytes against the published examples for USDC on mainnet, USDC on Base, and native ETH before sending the Sepolia USDC record: `0x0001000003aa36a7141c7d4b196cb0c7b01d743fbc6116a902379c7238`.
- The permissioned resolver would not accept `setAddress` or `setData` until the parent owner had the right roles. The transaction can look like a permissions problem long after the name is registered.
- `opentab.eth` itself has no text or address record. A judge who opens only the parent will see an empty profile. The records are on the subnames.
- The name fee on Sepolia is a mintable mock USDC. Payments in the app are Circle's Sepolia USDC. They are different tokens, and mixing them up is a bad hour.

## Bloxchain

What was straightforward: a BasicAccount is a good household wallet. Billy signs and holds no ETH. A broadcaster pays gas. The allow and reject story is visible on chain, because a governed call can fail inside an outer transaction that still succeeds. That is the outcome we wanted to show: the diaper restock completed, and the diaper agent paying La Cocina was rejected with "Merchant not allowed for agent".

What took the time:

- The account's gas ceiling is 100,000,000. Minting the account used about 77,000,000. Configuring it and executing a call needed an explicit outer gas limit around 90,000,000 and an inner gas limit of 10,000,000 to 30,000,000. Gas estimation only prices the outer call, so an estimated transaction comes back short and fails.
- The timelock minimum is one day. A demo cannot wait that out. We used a signed-approval meta-transaction instead of a delayed release. The product we wanted to show (a parent approves, the agent acts later) is longer than a hackathon slot.
- A function has to be registered before it can be whitelisted. Doing those in the other order fails, and the error does not say "register it first" in those words.
- A public RPC can return a stale nonce. Two transactions in the same minute need a fresh nonce read between them.
- The app has to read the inner status. A successful outer receipt is not a successful payment. The live `TransactionEvent` includes `resultHash`. An older ABI without that field does not match the logs, so the UI reports "unknown" for a transaction that clearly failed inside. The revert string is in `TxExecutionResult` as `Error(string)`, not in the outer receipt.
