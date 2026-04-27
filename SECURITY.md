# Security Policy

RightHand OS is an early local-first alpha. Security matters because the product
is designed to become an agent runtime that can eventually connect to user
tools, accounts, files, memory, and approvals.

## Supported Versions

Right now, only the `main` branch is supported. Tagged releases will be added
after the install and upgrade path is repeatable.

## Reporting a Vulnerability

Please do not open a public issue for a vulnerability that exposes secrets,
private data, account access, or a way to bypass approval gates.

Use GitHub private vulnerability reporting if it is enabled for the repository,
or contact the maintainer privately through GitHub.

When reporting, include:

- affected area
- steps to reproduce
- expected behavior
- actual behavior
- whether secrets, private data, account access, or external actions are involved
- suggested fix, if you have one

## Current Alpha Security Boundaries

- Real external writes are blocked by default.
- Live OAuth and token storage are not enabled by default.
- The browser should not receive raw secrets.
- Prompts should not receive raw secrets.
- Approval-gated actions should pause before sensitive or external behavior.
- Local runtime data under `data/` is ignored by Git.
- `.env` files are ignored by Git.

## Security Roadmap

- token vault preparation
- model routing policy
- sandbox policy
- audit export
- connector revoke behavior
- role-scoped admin controls
- signed release artifacts
- public demo hardening

## Out of Scope for Public Issues

Do not post API keys, passwords, OAuth codes, cookies, private files, or personal
data in issues, pull requests, screenshots, or logs.
