# Smart Contract Review Harness

How I review Solidity/EVM code, in runnable form. Independent security
researcher focused on Solidity/EVM. This repository is method and tooling,
not a client report: no live target, no confidential finding, no third-party
code. The example contract is synthetic teaching code written for this repo.

## The question I start from

Not "does a scanner flag something", but: **can value or permission escape
through a path the design did not intend?** Classes I look for include:

- A signature that verifies but does not bind what it authorizes
  (missing chain, contract, recipient, amount, nonce, deadline, context).
- A restriction enforced on one execution path and missing on another
  that reaches the same funds or authority.
- Valuation that socializes a loss (NAV/share math pricing an exit on
  gross value without a haircut; early exiters leave whole, the
  impairment stays with whoever remains).
- Session-key or delegate scope that depends on the entry point, so
  safety rests on every other entry point unwrapping the same way.

## Run the example

```bash
npm install
npm test
```

`contracts/SignatureBindingExample.sol` contains a vulnerable vault and a
fixed vault. Both verify a real signer signature before releasing funds. In
the vulnerable version the signed digest binds only the amount, so an
authorization meant for one recipient can be presented for another, and
replayed while funds remain. In the fixed version the digest binds chain,
contract, recipient, amount, nonce and deadline, and each nonce is consumed
once; the same redirect, replay and an expired authorization all revert.
Controls included: a wrong-signer signature must not release, and the
intended release must still work exactly once.

Evidence label, stated plainly: this is a **local runtime proof of a
synthetic example**. It demonstrates a mechanism and a testing style. It is
not evidence about any deployed system.

## Method, every review

1. **Scope and known-issue gate first** — frozen commit, files in scope,
   trust model, documented limitations, prior audits, public advisories.
   Effort is not spent proving what the vendor already acknowledged.
   See `docs/scope-known-gate.md`.
2. **Path matrix** — every path that moves funds or grants authority,
   with the checks that actually run on each, read from code, not docs.
   See `docs/path-matrix-template.md`.
3. **Both sides of every claim** — the exploit path and the strongest
   counterproof, including platform/core backstops that can kill a lead
   that looks valid inside one module.
4. **Local proof with controls** for anything reported as exploitable.
   Static evidence, faithful model, runtime proof, and end-to-end exploit
   are different things and are labeled as such. A string match is not a
   PoC. See `docs/poc-controls-template.md`.
5. **Honest close** — finding, negative, known issue, out of scope, or
   unproven primitive stated explicitly. If the scoped code is clean, the
   report says clean and lists what was swept.

## What a client receives

Per finding: severity with impact in funds or permissions, root cause
with file and line, runnable local PoC with controls, concrete fix, and a
retest of the patch when included in the package.

## Limits

This is an independent security review method. It reduces risk; it does
not certify code as bug-free, and it is not a substitute for a full audit
of a large system. Local review only — no live-contract or mainnet
testing without written authorization and agreed rules.

## License

Not yet decided. See `LICENSE-NOTE.md`. Until a license is added, all
rights are reserved by the author; reading and running the example for
evaluation is fine.
