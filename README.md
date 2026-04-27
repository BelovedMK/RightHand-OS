# RightHand

RightHand is an open-source, local-first AI agent runtime for creating
safe agents that use tools, remember context, ask approval, and run real
workflows.

It is not trying to be another chatbot. The goal is a personal AI runtime where
you describe the work, RightHand turns it into an agent blueprint, checks the
available tools, pauses risky actions for approval, runs the safe parts, and
leaves proof you can inspect.

Current status: alpha foundation. The app runs locally, uses deterministic
fallbacks without an API key, and blocks real external writes until connector
vaulting, approval, and audit controls are ready.

## Quick Start

```bash
git clone https://github.com/BelovedMK/RightHand-OS.git
cd RightHand-OS
npm install
```

Run the API server:

```bash
npm run api
```

In a second terminal, run the web app:

```bash
npm run dev -- --port 5173
```

Open:

```text
http://localhost:5173
```

Run checks:

```bash
npm test
npm run build
```

Optional live LLM generation:

```bash
cp .env.example .env
# Add OPENAI_API_KEY in .env or your shell when you want live blueprint generation.
```

Without `OPENAI_API_KEY`, RightHand uses a local deterministic fallback so
the alpha remains usable.

## Why RightHand?

- Chatbots answer questions. RightHand turns intent into an agent blueprint,
  runtime plan, approval queue, action log, and result.
- Coding agents focus on repos, terminals, tests, and pull-request style work.
  RightHand is aiming at the wider personal/work operating layer around
  tools, connectors, memory, permissions, and background tasks.
- Workflow builders make users wire nodes manually. RightHand starts from
  natural language and creates the governed agent structure for the user.
- Agent frameworks are powerful but often raw. RightHand puts product
  surfaces around the runtime: Command, Agents, Inbox, Timeline, Permissions,
  Integrations, Accounts, and Build Console.

## Architecture

```mermaid
flowchart LR
  User["User intent"] --> Command["Command workspace"]
  Command --> Builder["Agent builder"]
  Builder --> Blueprint["Agent blueprint"]
  Blueprint --> Runtime["Governed runtime"]
  Runtime --> Policy["Policy checks"]
  Runtime --> Tools["Typed tools"]
  Runtime --> Connectors["Connector registry"]
  Runtime --> Memory["Memory and notes"]
  Policy --> Approval["Approval queue"]
  Tools --> Artifacts["Artifacts and actions"]
  Connectors --> Accounts["Account boundaries"]
  Approval --> Resume["Resume or block"]
  Artifacts --> Inbox["Inbox"]
  Runtime --> Timeline["Timeline and audit proof"]
  Timeline --> Build["Build Console proof"]
```

## Roadmap Checklist

- [x] Prompt-to-blueprint agent builder
- [x] Local deterministic fallback when no model key is configured
- [x] Tool registry with input/output schemas
- [x] Runtime policy checks and approval queue
- [x] Action artifacts separated from execution
- [x] Agents, Inbox, Timeline, Permissions, Integrations, Accounts, and Build Console surfaces
- [x] Test Center and executable local regression runner
- [x] Runtime kernel, security runtime, governance runtime, deployment runtime, and autonomy runtime contracts
- [x] GitHub repo, MIT license, and first open-source roadmap
- [x] Open-source README hero, quick start, why section, architecture diagram, and roadmap checklist
- [x] Contributor guide, security policy, and GitHub issue templates
- [ ] Token vault preparation and disabled create-event endpoint
- [ ] Real connector alpha beyond local/OAuth sandboxes
- [ ] Skill and Memory Layer
- [ ] Public demo URL and screenshots
- [ ] Contributor ecosystem for skills and connectors

## Contributing and Security

- Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.
- Read [SECURITY.md](SECURITY.md) before reporting vulnerabilities or sharing logs.
- Use GitHub issue templates for bugs, feature requests, connector ideas, and skill ideas.
- Recommended GitHub topics: `ai-agents`, `agent-runtime`, `local-first`,
  `personal-ai`, `llm`, `tool-use`, `automation`, `workflow-automation`,
  `react`, and `typescript`.

## Core Product Loop

```text
Describe an agent
  -> generate an executable blueprint
  -> map work to connectors
  -> resolve capability gaps
  -> approve tools and permissions
  -> run a test
  -> check runtime policy
  -> execute typed runtime tools
  -> compile an execution graph
  -> draft browser/action artifacts when needed
  -> preserve account and safety boundaries
  -> expose night-build handoff rules
  -> report test readiness
  -> guide demo scenarios
  -> track product roadmap phases
  -> queue approved actions
  -> pause and resume risky actions
  -> activate the agent
  -> review logs and results
```

## V1 Promise

Create AI agents that work like your right hand.

Example prompts:

- Book a meeting with Mani tomorrow.
- Create an agent that checks AI product launches every morning and sends me a summary.
- Create an agent that finds relevant product manager jobs every weekday.
- Create an agent that monitors competitor websites and alerts me when pricing changes.
- Create an agent that prepares interview notes from a company website and recent news.
- Create an agent that summarizes important emails once a day.

## V1 Product Surface

- Command
  - Agent Builder
  - latest proof
  - inbox
  - saved drafts
  - starter scenarios
  - product-surface shortcuts
  - focused next-route cards for Integrations, Accounts, and Permissions
- Agents workspace
- Timeline / run proof
- Permissions workspace
- Integration Hub
- Accounts workspace

## Founder / Build Console

- Build Progress
- Product Roadmap
- AI Provider Status
- MVP Test Center
- Guided Demo Mode
- Scenario Library
- Portfolio Demo Pack
- Connector SDK
- Account Connections
- Night Build Mode

The Build Console is an internal founder/admin surface. It keeps development
status, demo proof, runtime diagnostics, and roadmap visibility available
without making the customer-facing product feel like a project dashboard.
It can be hidden or removed for normal users later.
- Capability Plan
- Execution Plan
- Blueprint Preview
- Tool Permissions
- Tool Runtime
- Runtime Policy Checks
- Approval Queue
- Action Queue
- Test Run
- Run Artifacts
- My Agents
- Activity Timeline
- Memory / Notes

## First Tool Set

- Web search
- Browser/page fetch
- Browser action planner
- Account connection manifests
- Local calendar demo
- Google Calendar read-only sandbox
- Google Calendar OAuth sandbox
- Calendar write approval contract
- Connector registry
- Connector SDK with manifest validation
- Capability resolver
- Browser runtime with safe action-plan artifacts
- Night Build Mode handoff contract
- AI provider readiness checks
- MVP Test Center report
- Guided demo scenario library
- Product roadmap phase tracker
- Tool registry with input/output schemas
- Runtime permission policy
- Pending action runtime
- Scheduled runs
- Notes/memory
- Email summaries later
- Approval-gated Google/Outlook calendar writes later

## Local Development

Run the API server:

```bash
npm run api
```

Run the web app:

```bash
npm run dev -- --port 5173
```

Run the local regression suite:

```bash
npm test
```

The web app proxies `/api/*` requests to `http://localhost:8787`.

To use live LLM blueprint generation, copy `.env.example` values into your shell
or local environment and set `OPENAI_API_KEY`. Without a key, the API uses a
local deterministic fallback so the prototype remains usable.

Live OpenAI testing is explicit. The app can show readiness without spending API
credits, and `/api/openai-live-test/run` only makes a live request when the UI
explicitly triggers it and the API key is configured.

The API persists MVP data in `data/righthand-db.json`:

- saved agent blueprints
- connector manifests
- connector SDK validation results
- capability plans
- test run records
- run event traces
- run artifacts
- browser action plans
- account connection manifests
- night-build checkpoints and safety limits
- Runtime Kernel contract
- AI provider status
- MVP Test Center results
- guided demo and scenario library contracts
- product roadmap phases and milestones
- portfolio/demo pack narrative
- Google Calendar read-only sandbox contract
- Google Calendar OAuth sandbox boundary
- Calendar write approval contract
- runtime tool calls
- runtime policy checks
- execution plans
- pending action records
- approval queue items
- inbox items

Run the local automated checks:

```bash
npm test
```

Run the production build smoke check:

```bash
npm run build
```

The server exports its runtime contracts for tests, so the automated suite can
verify the executable test runner and connector readiness without needing to
bind a local port inside restricted environments.

## Local Verification

- `GET /api/test-center` reports static readiness and fallback status.
- `GET /api/test-runner` returns the latest executable local regression run plus pass-rate and regression deltas versus the previous run.
- `POST /api/test-runner/run` executes the in-process contract checks plus the real local release gates (`npm test` and `npm run build`) and stores the result.
- `POST /api/test-runner/run` also accepts scoped proof runs such as `full`, `product`, `command`, `agents`, `inbox`, `timeline`, `integrations`, `permissions`, and `accounts`, so every customer-facing page can refresh the proof it owns without pretending it is the internal Build Console.
- Build Console now lets you inspect the executable runner as a workspace: select prior proof runs, filter checks by area/status, compare the latest proof against historical runs, inspect customer-surface proof coverage, spot regressions and recoveries, and see release-gate results from the real local `npm test` / `npm run build` commands without mixing that internal tooling into customer pages.
- The executable runner now also exposes explicit proof lanes for `full`, `product`, `integrations`, and `accounts`, so each customer-facing workspace can point to the scoped proof it owns while a full green run still satisfies narrower lanes until a more specific run exists.
- The executable runner now proves customer-facing routes separately from Build Console so sidebar pages like `#/integrations`, `#/accounts`, and `#/permissions` stay honest product surfaces instead of console fragments.
- The runner now also records dedicated customer-workspace proof for `#/agents`, `#/inbox`, and `#/timeline`, so saved-agent editing, inbox state transitions, and run-ledger timeline proof are validated as product behavior rather than only inferred from lower-level runtime contracts.
- Command, Agents, Inbox, and Timeline now each own a first-class scoped proof lane, so those pages can trigger local validation directly instead of routing basic proof refreshes through Build Console.
- Command now also exposes route-aware product cards so connector, account, and approval work opens the exact customer-facing workspace hash instead of dropping users onto generic top-level pages.
- Integration Hub and Accounts can now trigger their own scoped local proof runs from the product pages while still reading the same stored runner history and keeping deeper diagnostics inside Build Console.
- Permissions can now trigger its own scoped proof lane, so approval routing and governed workspace contracts can be refreshed from the customer-facing safety surface instead of only from Build Console.
- The Integration Hub page now includes customer-facing connector journeys, staged-provider counts, and latest proof totals while Build Console stays the internal founder surface.
- Integration Hub and Accounts now surface concise proof-source cards, including release-gate status, so connector/account readiness stays visible on product pages while detailed runner internals remain in Build Console.
- Integration Hub now adds a connector readiness board for each family, mapping customer value, safety boundary, next unlock, proof status, and the next product surface to use without exposing Build Console internals.
- Integration Hub now adds readiness paths for each connector family so the unlock sequence, mapped proof sources, and customer-facing destination workspace stay explicit.
- Integration Hub now also surfaces step-by-step readiness paths for each connector family, linking unlock stages to customer routes and proof checks.
- Integration Hub now also ships a connector-by-connector readiness catalog so each connector carries its auth state, proof lane, next route, and next unlock on a real product page.
- Accounts now mirrors the account-focused connector routes so provider onboarding follows the same customer-facing readiness plan shown in Integration Hub.
- Accounts now also shows the connector queue that still needs staged provider onboarding, keeping connector contracts and provider setup aligned.
- Permissions now surfaces connector approval lanes and staged provider gates so browser/control-style unlocks live on a real product page instead of only in runner internals.
- Integration Hub now also includes a route-readiness map that ties connector families to the next customer-facing workspace, route hash, and latest proof coverage without exposing Build Console-only diagnostics on the product page itself.
- Integration Hub readiness paths now name the exact proof lane to run for each connector family, so connector unlock work stays tied to customer-facing pages instead of generic internal automation.
- `GET /api/openai-live-test` reports key readiness, safety rules, and latest live-test proof.
- `POST /api/openai-live-test/run` runs the explicit OpenAI comparison path or returns `needs_key` without an external call.
- `GET /api/runtime-kernel` returns the governed runtime layers, execution loop, safety guardrails, runtime modes, security/deployment/governance/autonomy runtimes, enterprise control-plane map, local/on-prem deployment story, proof state, and next upgrades.
- `GET /api/security-runtime` returns the secret grant contract, model routing policy, sandbox boundaries, and blocked-by-default actions without exposing secret values.
- `GET /api/deployment-runtime` returns the self-hosting packaging contract: package units, environment bindings, deployment modes, release gates, and next packaging steps.
- `GET /api/governance-runtime` returns the audit/admin contract: audit event types, admin roles, policy packs, retention rules, approval ownership, and export gaps.
- `GET /api/autonomy-runtime` returns the long-running execution contract: event stream, job leases, retry policies, queue states, resume contracts, and next autonomy steps.
- `GET /api/runtime-events` returns the sequenced runtime event ledger that will become the source for live streaming, checkpoints, and crash resume.
- `GET /api/runtime-events/stream` returns a local Server-Sent Events snapshot from the runtime ledger so streaming transport can be tested without a production worker.
- `GET /api/integration-hub` returns connector-family readiness, staged provider counts, customer-facing readiness board cards, checklist state, and latest proof status for the customer-facing Integration Hub page.
- `GET /api/account-hub` returns staged provider families, onboarding readiness, safety checklist items, and next actions for the customer-facing Accounts page.
- `GET /api/portfolio-pack` returns the demo/interview package that explains the product, proof loop, architecture layers, boundaries, and next phase.
- `GET /api/calendar-read-sandbox` returns the Google Calendar read-only connector plan, least-privilege scope, local availability preview, and blocked write boundary.
- `GET /api/calendar-oauth-sandbox` returns Google Calendar OAuth config readiness, consent stages, token boundaries, and no-live-OAuth safety checks without exposing secret values.
- `GET /api/calendar-write-sandbox` returns the approval-gated calendar write contract: payload preview, future write scope, token-vault prerequisite, and audit requirements without creating a real event.
- `npm test` runs the exported local API contract suite, including provider-to-connector unlock alignment checks.

The app now keeps sidebar surfaces on URL hashes such as `#/integrations` and `#/build`
so customer-facing product pages stay directly linkable while the internal Build Console
remains its own route.
Customer-facing workspaces now include a dedicated `#/inbox` surface for agent output,
follow-up, and proof handoff without mixing it into the internal console.
Provider onboarding now also has a dedicated `#/accounts` route so staged real-service
setup remains customer-facing without leaking the internal build dashboard into the flow.

## Build Philosophy

Start with the smallest real agent platform:

- The runtime kernel governs every agent run, not just the prompt.
- Local-first is the current deployment truth; self-hosted, enterprise on-prem, and hybrid controlled-cloud deployments are roadmap paths.
- Enterprise controls are explicit: permissions, model routing, sandboxing, secret management, memory, audit logs, and admin controls are marked as active, partial, or planned.
- Security Runtime makes the control plane concrete: secret grants, model routes, sandbox boundaries, and blocked-by-default actions are visible before live connectors are enabled.
- Deployment Runtime keeps the local/on-prem story honest by separating package-ready, contract-ready, alpha-only, and planned deployment work.
- Governance Runtime keeps enterprise control honest by separating local audit memory from future RBAC, policy packs, retention, and audit export.
- Autonomy Runtime keeps long-running work honest by separating persisted traces and approval resume from future streaming workers, leases, retries, and checkpoints.
- Runtime Event Ledger gives local run events sequence ids so later streaming and resume work has a durable source of truth.
- Runtime Event Stream proves the Server-Sent Events transport as a snapshot before claiming long-lived worker push.
- A user can create many different agents.
- Each agent has a structured blueprint.
- Capabilities are grouped into explicit connectors.
- Connectors follow an SDK contract before new tools/actions become runtime-ready.
- Real-account providers show scopes, approval gates, and token boundaries before OAuth is enabled.
- OAuth sandbox contracts report config presence without redirecting, exchanging codes, storing tokens, or exposing secrets.
- Night Build Mode can continue local foundational work while keeping external actions blocked.
- Test Center separates passed runtime checks from local fallback and missing API-key checks.
- Scenario Library makes demo flows explicit: works now, local fallback, needs OpenAI, or needs connector.
- Roadmap phases keep MVP Foundation, Alpha Product, Real Connector Alpha, Runtime Autonomy, and Personal Operating Layer visible.
- Build Console keeps founder/development visibility separate from the customer-facing Command Center.
- Integration Hub defines the path to Jarvis-style capability through connected tools and permission levels.
- Capability gaps are visible before pretending an agent can run.
- Every action is logged.
- Risky actions require approval.
- Tools are explicit and permissioned.
- Tool calls are validated through runtime schemas.
- Policy checks explain why a tool is allowed, paused, or blocked.
- Runtime modes clearly separate local demo, live LLM, read-only sandbox, live OAuth, external writes, and browser control.
- Security runtime clearly separates server-side secrets, model routing policy, sandbox boundaries, and blocked external effects.
- Deployment modes clearly separate local alpha, self-hosted server, enterprise on-prem, and hybrid controlled cloud.
- Deployment packaging clearly separates web app, API server, storage, secret vault, worker runtime, connector runtime, and audit export readiness.
- Governance clearly separates audit event types, owner/admin roles, policy packs, retention rules, and approval ownership.
- Autonomy clearly separates event streams, job leases, retry policies, queue states, and resume contracts.
- Runtime events are sequenced before live streaming exists, so progress visibility can mature without inventing a separate proof model later.
- Runtime streaming starts as a local replay snapshot; long-lived push waits for workers and leases.
- The control plane avoids false polish by showing what is already active v1, what is partial v1, and what belongs in the future roadmap.
- Execution plans show the graph connecting capabilities, tools, artifacts, approvals, actions, and output.
- Artifacts and actions are separate, so approval gates execution instead of drafting.
- The user can understand what the agent is doing.

## Current Scope Guardrail

The current foundation is complete for one clear target: a working personal
agent runtime MVP. The product proves agent creation, runtime execution,
permissioned actions, inspectable results, safe account boundaries, a
night-build handoff mode, built-in MVP readiness checks, and guided demo
scenarios before expanding into marketplace, billing, team administration, or
real account writes.

## Product Roadmap

- Phase 1: MVP Foundation - complete
- Phase 2: Alpha Product - complete
- Phase 3: Real Connector Alpha - active, 64% complete
- Phase 4: Runtime Autonomy - active in parallel with a streaming contract
- Phase 5: Skill And Memory Layer - future
- Phase 6: Personal Operating Layer - future
- Phase 7: Open Source Launch - active, 80% complete
- Phase 8: Public Demo Website - future
- Phase 9: Contributor Ecosystem - future

The active Phase 3 focus is a safe real-connector alpha. Read-only calendar
inspection, OAuth boundary modeling, connector proof, and the calendar write
approval contract are complete; the current unlock is token vault preparation
plus a disabled create-event endpoint that refuses requests until approval,
token grant, and payload hash are present.

Hermes/OpenClaw roadmap insight: RightHand needs an explicit Skill And Memory
layer before the broader Personal Operating Layer phase. This future layer will add skill
files, skill loading, user-editable memory, run learning summaries, session
search, skill tests, and user-approved skill evolution.

Open-source launch roadmap:

- README hero that explains RightHand in five seconds.
- Simple quick start for local setup: install, run API, run web app, run tests.
- "Why RightHand?" positioning against chatbots, coding agents, and workflow builders.
- Architecture diagram showing command, runtime, connectors, approvals, memory, audit, and UI surfaces.
- Roadmap checklist that separates active alpha work from future claims.
- Screenshots from the local app.
- Short GIF or video demo of prompt-to-agent-to-proof.
- `CONTRIBUTING.md` for contributors.
- `SECURITY.md` for vulnerability reporting and safe disclosure.
- GitHub issue templates for bugs, feature requests, connector ideas, and skill ideas.
- GitHub topics/tags such as `ai-agents`, `agent-runtime`, `local-first`, `personal-ai`, `tool-use`, and `workflow-automation`.
- Cleaner docs structure for architecture, runtime, connectors, skills, deployment, and roadmap.
- Public demo URL once deployment is ready.
- GitHub repo website field pointing to the public demo.
- Product website or domain after the demo is stable.
- Release versions after the alpha has repeatable install and upgrade steps.
- Contributor guide for building new skills and connectors.

Latest local alpha upgrades:

- Agents now include a visual editor that saves structured changes as new agent versions.
- Runtime Kernel now exposes the governed execution environment: layers, loop, modes, safety guardrails, proof, and next runtime upgrades.
- Security Runtime now maps secret grants, model routing, sandbox boundaries, and blocked-by-default actions without exposing secret values.
- Deployment Runtime now maps the self-hosted/on-prem packaging path without claiming production packaging is already finished.
- Governance Runtime now maps audit/admin policy without pretending enterprise RBAC or audit export is finished.
- Autonomy Runtime now maps durable event traces, lease contracts, retry policy, and resume checkpoints without pretending production workers are finished.
- Runtime Event Ledger now exposes ordered runtime events as the foundation for future event streaming and checkpointed resume.
- Runtime Event Stream now exposes an SSE snapshot endpoint as the safe first transport before live worker push.
- Local / On-Prem Story now makes the category positioning explicit: local-first active today, self-hosted and enterprise on-prem planned.
- Enterprise Control Plane now maps permissions, model routing, sandboxing, secrets, memory, audit logs, and admin controls into active, partial, and planned states.
- Integration Hub now shows connector-family readiness, staged rollout logic, and local connector proof before OAuth.
- Google Calendar OAuth Sandbox now shows env readiness, consent stages, server-only token boundaries, and locked write scopes without touching Google.
- Calendar Write Approval Contract now shows how real event creation will be blocked behind approval, token vaulting, payload preview, and audit proof.
- Executable Test Runner now exposes trend, green streak, coverage, and failure focus for faster regression triage.
- Inbox is now a first-class product workspace for agent results, action requests, and proof handoff.
- OpenAI Live Test Path now separates readiness from real API spend and compares live blueprints against local fallback when a key is available.
- Portfolio Demo Pack now gives a demo/interview-ready narrative with proof loop, architecture story, boundaries, and route map.
