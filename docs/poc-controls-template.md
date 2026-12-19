# PoC with controls

An exploit path only counts once the controls around it also behave. A test
that only shows "the bad thing succeeds" proves little; it has to show the
bad thing succeeds *where the design says it should fail*, and that unrelated
actors and the intended flow behave as expected.

## Controls to include

- **Restricted/direct action fails** where the design says it fails.
- **Unrelated actor fails everywhere** (a stranger cannot extract).
- **Intended flow still works** — and, where relevant, works *exactly once*.
- Only after those pass does a **successful alternate path** count as a bypass.
- If a control also succeeds, the model is wrong — say so and stop.

## Evidence labels (do not blur these)

| Label | What it means |
|---|---|
| **Static evidence** | Read from code; no execution. A string match is not a PoC. |
| **Faithful model** | A local stand-in that reproduces the mechanism; proves the conditional, not the live system. |
| **Runtime proof (local)** | The real code runs locally and the behavior is observed with controls. |
| **End-to-end exploit** | Demonstrated against the actual target under authorization. Rare and gated. |

State the label explicitly in every report. Over-labeling a faithful model as
an end-to-end exploit is the fastest way to lose a triager's trust.

## Honest close

Every item closes as one of: **finding**, **negative** (with what was swept),
**known issue**, **out of scope**, or **unproven primitive**. Clean code is
reported as clean.
