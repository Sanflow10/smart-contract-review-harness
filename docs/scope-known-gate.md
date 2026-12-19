# Scope and known-issue gate

Run before spending effort on any lead. The goal is to not prove what the
vendor already acknowledged, and to not report what is out of scope.

- [ ] **Frozen commit** recorded (hash), and the review reads that commit only.
- [ ] **Files in scope** listed explicitly. A finding that lives in an
      out-of-scope file is not a finding here, however real.
- [ ] **Trust model** read: which actors are trusted by design (operator,
      governance, guard, delegate), and against which actors a control is
      meant to hold. An "escape" by a trusted actor is not a bug; an escape
      by an actor the control exists to constrain is.
- [ ] **Documented limitations** collected: NatSpec notes, README caveats,
      "known issues", fork-gated or disabled fixes. A documented limitation
      is a known issue until proven otherwise.
- [ ] **Prior audits** read for the same area. A patched CVE or a resolved
      finding in the exact path usually means the obvious escape is closed.
- [ ] **Public advisories / changelog** checked for the same root cause.

A lead that is real but out of scope, acknowledged, or already fixed is
closed as such — not written up as a new finding.
