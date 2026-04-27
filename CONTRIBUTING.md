# Contributing to RightHand OS

Thanks for wanting to help. RightHand OS is an early alpha, so the most useful
contributions are the ones that make the agent runtime safer, clearer, and
easier to understand.

## Good First Contributions

- Improve README clarity, diagrams, examples, and setup steps.
- Add small regression tests around existing runtime contracts.
- Tighten connector manifests, approval rules, and safety copy.
- Improve local demo scenarios without adding real external side effects.
- Propose skill or connector specs before implementing large new behavior.

## Local Setup

```bash
npm install
npm run api
```

In another terminal:

```bash
npm run dev -- --port 5173
```

Before opening a pull request:

```bash
npm test
npm run build
```

## Contribution Principles

- Keep the product local-first unless a change explicitly belongs to hosted
  deployment work.
- Do not add real external writes without approval gates, audit proof, and
  clear connector boundaries.
- Do not expose secrets to the browser, prompts, logs, screenshots, or test
  output.
- Prefer small, reviewable changes over large rewrites.
- Keep customer-facing surfaces separate from the founder/build console.
- Update docs and tests when changing runtime contracts.

## Connector Contributions

Connector work should start as a manifest and sandbox contract before live
account access. A connector should clearly define:

- customer value
- required scopes
- read/write boundary
- approval gates
- token vault needs
- runtime tool schemas
- test proof
- failure and revoke behavior

## Skill Contributions

Skill work is planned but not implemented yet. A future skill should describe:

- the user intent it handles
- required tools/connectors
- approval rules
- memory rules
- examples
- tests
- how user-approved evolution works

## Pull Request Checklist

- [ ] The change is scoped and easy to review.
- [ ] `npm test` passes.
- [ ] `npm run build` passes.
- [ ] Docs are updated if product behavior changed.
- [ ] No secrets, local data, generated build output, or private files are committed.
- [ ] External actions remain blocked unless the change explicitly adds a safe approval-gated contract.
