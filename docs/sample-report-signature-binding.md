# Sample assessment report: signature-gated vault

**Target:** `contracts/SignatureBindingExample.sol` (`VulnerableVault`, `FixedVault`)
**Type:** synthetic teaching code. This is not client work and not a live system.
**Purpose:** show the report format I deliver: ranked findings, each with file, line, severity, evidence label, impact and fix.

## 1. Scope and method

- In scope: both contracts in `contracts/SignatureBindingExample.sol` (100 lines).
- Out of scope: deployment scripts, off-chain signer service, front end (none exist in this example).
- Method: build a path matrix of every function that moves ETH or checks authority, read what each path enforces in the code, then check the signed digest against the six fields it should bind (chain id, contract, recipient, amount, nonce, deadline).
- Evidence labels used below: **Static** = read from code, no execution. **Local test** = a Hardhat test in `test/signature-binding.test.js` exercises the path with controls.

## 2. Summary

| ID | Title | Severity | Where | Evidence |
|---|---|---|---|---|
| F-01 | Signature does not bind the recipient | High | `VulnerableVault.withdraw`, line 26 | Static + local test |
| F-02 | No nonce or deadline: signature is replayable | High | `VulnerableVault.withdraw`, lines 25-32 | Static + local test |
| F-03 | No chain id or contract in the digest | Medium | `VulnerableVault.withdraw`, line 26 | Static |
| F-04 | Operator can be `address(0)`, which makes every call pass | Low | constructors, lines 19-21 and 62-64 | Static |
| F-05 | Operator is immutable: no rotation or revocation | Informational | lines 14 and 54 | Static |

Result for `FixedVault`: F-01 to F-03 do not apply (details in section 4). F-04 and F-05 apply to both contracts.

## 3. Path matrix

| Path | Who can call | Moves funds | Checks that run in code |
|---|---|---|---|
| `VulnerableVault.withdraw(amount, recipient, sig)` | anyone | yes, ETH out | recovered signer equals operator, over `amount` only (line 26 to 28) |
| `FixedVault.withdraw(amount, recipient, nonce, deadline, sig)` | anyone | yes, ETH out | deadline (75), nonce unused (76), recovered signer equals operator over six fields (78 to 80), nonce marked spent before the transfer (82) |
| `receive()` | anyone | funds in only | none needed |

The two `withdraw` paths reach the same state change (ETH leaves the vault). The signal that pointed to the bugs: `FixedVault` enforces deadline, nonce and a six-field digest, and `VulnerableVault` enforces none of them.

## 4. Findings

### F-01 Signature does not bind the recipient (High)

- **Where:** `contracts/SignatureBindingExample.sol`, line 26 (`keccak256(abi.encode(amount))`), used at lines 27 to 28.
- **What happens:** the operator signs over `amount` only. The `recipient` argument at line 25 is chosen by whoever submits the transaction.
- **Impact:** anyone who sees a valid signature (mempool, logs, a shared message) can submit it with their own address as `recipient` and receive the funds the operator meant for someone else.
- **Evidence:** Static. Local test: `redirects a signature to an unintended recipient`. Control: `control: a non-operator signature does not release` (a wrong-signer signature reverts with `BadSignature`).
- **Fix:** include `recipient` in the signed digest, as `FixedVault` does at line 78. With that change, the same redirect reverts with `BadSignature` (local test `rejects a redirect to another recipient`).

### F-02 No nonce or deadline: signature is replayable (High)

- **Where:** `VulnerableVault.withdraw`, lines 25 to 32. There is no storage of used authorizations and no time bound.
- **What happens:** nothing marks a signature as spent, and nothing makes it expire.
- **Impact:** one signature authorizes the same payout again and again until the vault is empty, and it stays valid forever.
- **Evidence:** Static. Local test: `replays the same signature while funds remain`.
- **Fix:** add a `nonce` and a `deadline` to the digest, check `block.timestamp <= deadline`, and record the nonce as used before sending ETH. `FixedVault` does this at lines 75, 76 and 82. The control `control: the intended release works exactly once` shows the honest path still works and then reverts with `NonceUsed`; `rejects an expired authorization` covers the deadline.

### F-03 No chain id or contract in the digest (Medium)

- **Where:** `VulnerableVault.withdraw`, line 26.
- **What happens:** the digest has no domain separation. The same `amount` signed for this vault is also a valid authorization for any other vault that uses the same scheme and the same operator key, on any chain.
- **Impact:** conditional. It needs the operator key to be reused across deployments or chains, which is common for testnet and mainnet pairs and for forks. Under that condition, one signature drains several vaults.
- **Evidence:** Static only. No local test covers it, so it is rated Medium and not High.
- **Fix:** bind `block.chainid` and `address(this)` (or use EIP-712 with a domain separator). `FixedVault` does this at line 78.

### F-04 Operator can be `address(0)` (Low)

- **Where:** constructors, `VulnerableVault` lines 19 to 21 and `FixedVault` lines 62 to 64. The recovery helper returns `address(0)` for a wrong-length signature (`_recover`, lines 35 and 89) and `ecrecover` returns `address(0)` for an invalid one.
- **What happens:** if a vault is deployed with `operator = address(0)` (a typo or an uninitialized variable in a script), a malformed signature "matches" the operator.
- **Impact:** every `withdraw` passes. Requires a deployment mistake, so Low.
- **Fix:** `require(_operator != address(0))` in the constructor, and revert when the recovered address is zero.

### F-05 Operator is immutable (Informational)

- **Where:** line 14 and line 54 (`address public immutable operator`).
- **What happens:** the signing key cannot be rotated or revoked.
- **Impact:** if the key leaks, the only response is to redeploy and migrate funds. Not exploitable by itself.
- **Fix (design choice):** a rotation function behind a timelock or a multisig, or an emergency pause.

## 5. Closed items (reported as clean)

- **Reentrancy in `FixedVault.withdraw`:** the nonce is marked spent (line 82) before the external call (line 84), so a re-entering recipient cannot reuse the authorization. No finding.
- **Signature malleability in `FixedVault`:** `_recover` does not check the `s` range or `v`. A malleated signature is a different byte string for the same digest, but replay protection keys on the nonce, not on the signature hash, so it gives nothing. No finding. It would matter if the nonce scheme changed to hash the signature.
- **Integer overflow:** Solidity ^0.8.20 reverts on overflow. No arithmetic beyond the comparison at line 75.

## 6. Limits of this review

- The example is small and synthetic. A real review also covers the signer service, key custody, deployment configuration and upgrade paths, none of which exist here.
- The local tests in the repo cover F-01 and F-02 and the fixed paths. F-03 to F-05 are code-read findings. Run `npm install && npx hardhat test` to reproduce the test results.
