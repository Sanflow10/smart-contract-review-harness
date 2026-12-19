# Path matrix

List every path that moves funds or grants authority. For each, record the
checks that actually run **in code** on that path — not what the docs claim.
Then compare siblings: a check present on one path and absent on another that
reaches the same state change is the signal to investigate.

| Path (fn / entry point) | Who can call | Moves funds / grants authority | Checks that run in code | Same state as | Notes |
|---|---|---|---|---|---|
| `withdraw(...)` | owner, delegate | yes — ETH out | signer sig; nonce; deadline | `transfer`, `executeBatch` | |
| `transfer(...)` | owner, delegate | yes — internal balance | internal allowlist only | `withdraw` | external allowlist NOT checked here |
| `executeUserOp(...)` | via EntryPoint | yes — arbitrary call | unwrapped? re-validated? | `execute` | confirm unwrap in code + history |
| ... | | | | | |

Questions to force on every row:

- Does the restriction travel with the **asset and the actor** across paths,
  or only guard the one function where it was written?
- Do delegated and batched paths re-run the same checks?
- For signature-gated paths: does the signed digest bind chain, contract,
  recipient, amount, nonce and deadline — or only some of them?
- For scoped keys: does every entry point that can execute or escalate get
  inspected, or only `execute` / `executeBatch`?
