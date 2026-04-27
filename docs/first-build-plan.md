# RightHand OS First Build Plan

## Goal

Build a working MVP that proves:

```text
Prompt -> Blueprint -> Test Run -> Logs
```

The fixed MVP scope is now:

```text
Prompt
  -> executable blueprint
  -> capability plan
  -> typed tool runtime
  -> policy checks
  -> approval queue
  -> action queue
  -> execution graph
  -> inbox/result history
```

Out of scope until the runtime foundation is stable:

- marketplace
- billing
- team admin
- mobile app
- real account writes before connector safety is designed
- broad use-case expansion without a connector/runtime reason

## Phase 1: Product Skeleton

Deliverables:

- Next.js app
- Command Center screen
- Agent Builder input
- static sample blueprint view
- My Agents list
- Activity Timeline mock

Success:

The app visually communicates the product in under 30 seconds.

## Phase 2: Real Blueprint Generation

Deliverables:

- API route for generating agent blueprints
- structured JSON schema
- validation
- fallback/error states
- save generated agents

Success:

User can type a new agent idea and receive a structured blueprint.

Status:

- API route exists: `/api/generate-agent-blueprint`
- OpenAI path exists when `OPENAI_API_KEY` is set
- local fallback exists when no key is set

## Phase 3: Simple Agent Runner

Deliverables:

- manual test run button
- runner executes blueprint steps
- web search/fetch or mocked tool first
- logs each step
- final result panel

Success:

User can run an agent and see the trace of what happened.

Status:

- API route exists: `/api/runs`
- runs are persisted in `data/righthand-os-db.json`
- UI shows the returned run trace
- runner can fetch and summarize public URLs with the MVP page reader
- UI shows recent persisted runs

## Phase 4: Persistence

Deliverables:

- database setup
- save agents
- save runs
- save run events
- reload dashboard state

Success:

The product feels like a real tool, not a single-page demo.

Status:

- API route exists: `/api/agents`
- saved agent blueprints are persisted in `data/righthand-os-db.json`
- UI loads saved drafts from the backend registry

## Phase 5: Polish and Portfolio Demo

Deliverables:

- premium UI
- examples/templates
- demo data
- README
- architecture diagram
- short product narrative

Success:

The product can be shown in an interview as a serious AI agent platform MVP.

## Phase 6: Agent Evolution

Deliverables:

- selected agent refinement prompt
- update endpoint for existing agents
- memory/instruction updates
- version history
- visible changelog

Success:

User can re-prompt an existing agent and see the agent update instead of creating a new one.

Status:

- API route exists: `/api/agents/:id/updates`
- API route exists: `/api/agents/:id/versions`
- backend persists memory, instructions, and version snapshots
- UI has Refine Agent, Memory, and Versions panels

## Phase 7: Agent Lifecycle

Deliverables:

- active / paused / draft states
- activate and pause controls
- active-agent count
- manual scheduler tick

Success:

User can activate an agent and run all active agents from the command center.

Status:

- API route exists: `PATCH /api/agents/:id/status`
- API route exists: `POST /api/scheduler/tick`
- UI has Activate, Pause, and Run Active controls

## Phase 8: Approval Queue

Deliverables:

- approval items created from risky blueprint rules
- approval queue in the right rail
- approve and reject controls
- persisted approval decisions

Success:

User can see when an agent is waiting for human permission before a risky action.

Status:

- API route exists: `GET /api/approvals`
- API route exists: `PATCH /api/approvals/:id/status`
- manual runs and scheduler runs create pending approval items from `Ask before...` rules
- runs with pending approvals move to `waiting_approval`
- resolved approvals move runs to `ready_to_resume` or `blocked`
- UI shows pending, approved, and rejected approval states

## Phase 9: Resume After Approval

Deliverables:

- resume endpoint for approved runs
- output action for `ready_to_resume` runs
- completion trace after resume

Success:

User can complete the local approval loop: run pauses, user approves, run resumes, final state is recorded.

Status:

- API route exists: `POST /api/runs/:id/resume`
- UI shows a Resume Run action for `ready_to_resume` runs
- resumed runs complete locally without calling external services

## Phase 10: Local Calendar Connector

Deliverables:

- meeting-booking blueprint template
- local demo calendar reader
- free-slot finder
- draft invite trace
- approval pause before send

Success:

User can type "Book a meeting with Mani tomorrow" and see the full agent flow:
read calendar, find free slots, draft invite, ask approval, resume, log result.

Status:

- local generator creates `Meeting Booker Agent`
- runner creates Calendar connector, Read calendar, Find free slots, and Draft invite events
- approval queue pauses before sending the invite
- resume completes the local demo without touching a real calendar account

## Phase 11: Run Artifacts

Deliverables:

- structured artifacts attached to runs
- calendar invite draft artifact
- artifact status updates after approval/rejection/resume
- artifacts panel in the UI

Success:

User can see the concrete object the agent produced, not only the log of how it was produced.

Status:

- runs can include `artifacts`
- Meeting Booker Agent creates a `calendar_invite` artifact
- artifact status changes through `draft`, `ready`, `blocked`, and `sent_demo`
- UI shows artifact fields and status

## Phase 12: RightHand OS Inbox

Deliverables:

- persisted inbox items for agent runs
- action-required, ready, blocked, and done statuses
- unread/read state
- inbox panel in the command center
- click-to-load related run trace

Success:

User can see what every agent needs or completed without digging through raw logs.

Status:

- API route exists: `GET /api/inbox`
- API route exists: `PATCH /api/inbox/:id`
- run creation, approval resolution, rejection, and resume update inbox state
- UI shows RightHand OS Inbox and loads run details when an item is selected

## Phase 13: Tool Runtime Registry

Deliverables:

- central tool registry
- input and output schemas for each tool
- validation before and after execution
- persisted `toolCalls` on every run
- runtime registry endpoint
- UI panel showing registered tools and last-run tool calls

Success:

RightHand OS starts behaving like a real agent OS: prompts produce blueprints, but
registered tools execute typed work with permissions, schemas, logs, and artifacts.

Status:

- API route exists: `GET /api/tools`
- runtime version exists: `tool-runtime-v1`
- registered tools include `page_reader` and `calendar_demo`
- runs persist `toolCalls` and `toolRuntimeVersion`
- UI shows Tool Runtime, tool risk levels, permissions, and last-run tool inputs

## Phase 14: Runtime Policy Engine

Deliverables:

- pre-execution policy checks for every planned tool call
- decisions: allowed, needs approval, or blocked
- persisted `policyChecks` on every run
- policy runtime version
- approval creation based on reached actions, not only static safety text
- UI panel showing policy decisions for the latest run

Success:

RightHand OS can explain why a tool was allowed, paused, or blocked before it runs.
This is a core trust layer for a real agent OS.

Status:

- policy version exists: `permission-policy-v1`
- runtime checks tool risk and permission names
- allowed tool calls execute normally
- future high-risk/write tools can be paused or blocked by policy
- page-reading runs no longer pause only because generic future approval rules exist
- meeting-booking runs still pause when the invite draft reaches the send-approval step

## Phase 15: Action Queue

Deliverables:

- pending actions created from run artifacts
- action status lifecycle
- approvals reference the action they unblock
- resume executes ready actions
- action runtime version
- UI panel showing queued, ready, blocked, and completed actions

Success:

RightHand OS can separate "the agent drafted something" from "the agent is about
to do something with it." This is the core bridge between safe planning and real
execution.

Status:

- action version exists: `action-runtime-v1`
- `calendar_invite` artifacts create `send_calendar_invite_demo` actions
- pending actions move through `draft`, `waiting_approval`, `ready`, `blocked`, and `completed_demo`
- approval records store `actionId` and `actionType` when tied to a pending action
- resume executes ready actions and stores the local demo result
- UI shows an Action Queue panel for the latest run

## Phase 16: Connector Registry

Deliverables:

- connector registry endpoint
- connector runtime version
- built-in and future connector manifests
- connector ownership for tools and actions
- UI panel showing available and locked connectors

Success:

RightHand OS looks and behaves like an extensible agent OS. Capabilities are not
just hardcoded functions; they belong to connector packages with permissions,
risk, tools, actions, and configuration state.

Status:

- API route exists: `GET /api/connectors`
- connector version exists: `connector-runtime-v1`
- available connectors: `public_web`, `local_calendar_demo`
- locked future connectors: `real_calendar`, `browser_control`, `email`
- tools expose their owning connector
- pending actions expose their owning connector
- UI shows connector status, mode, tool count, action count, and configuration state

## Phase 17: Capability Resolver

Deliverables:

- capability resolver runtime version
- capability plan attached to runs
- endpoint to resolve blueprint capabilities
- connector needs classified as ready or locked
- UI panel showing available and locked needs

Success:

RightHand OS can tell the user which parts of an agent can run today and which
future connectors are required. This keeps the platform honest while still
showing the full ambition of the agent.

Status:

- API route exists: `POST /api/capabilities/resolve`
- runtime version exists: `capability-runtime-v1`
- runs persist `capabilityPlan`
- direct public page work maps to `public_web`
- meeting work maps to available `local_calendar_demo` and locked `real_calendar`
- search, email, browser-control, and sheet work map to locked future connectors
- UI shows a Capability Plan panel

## Phase 18: Execution Plan Runtime

Deliverables:

- execution graph compiler for every run
- nodes for blueprint, capabilities, tool calls, artifacts, approvals, actions, and final output
- dependency edges between runtime nodes
- current node and next-action guidance
- phase and status summary counts
- UI panel showing the compiled execution plan

Success:

RightHand OS can explain the live shape of an agent run. The product no longer
only shows a log after work happens; it shows the operating graph that connects
planning, tools, approvals, actions, and output.

Status:

- runtime version exists: `execution-plan-v1`
- runs persist `executionPlan` and `executionPlanRuntimeVersion`
- plans recompile when a run is created, approved/rejected, and resumed
- graph nodes include dependencies and runtime status
- UI shows current node, next action, phase counts, and per-node dependency hints

## Phase 19: Connector SDK

Deliverables:

- connector SDK runtime version
- manifest contract for connector packages
- auth state model for built-in, demo, OAuth, provider-key, and local-permission connectors
- action contract registry
- connector manifest validation
- SDK endpoint
- UI panel showing SDK readiness, planned work, auth state, lifecycle, and action contracts

Success:

RightHand OS can add future capabilities through a stable connector contract
instead of adding each feature as one-off runtime code. This is the required
foundation before browser control, real calendar, email, and sheets.

Status:

- API route exists: `GET /api/connector-sdk`
- runtime version exists: `connector-sdk-v1`
- connectors declare auth type and auth state
- connector manifests are validated against required SDK fields
- available connectors must have implemented tools/actions and ready auth
- future connectors can stay locked while showing planned tools/actions
- UI shows Connector SDK contract, lifecycle, manifest readiness, and action contracts

## Phase 20: Browser Control Foundation

Deliverables:

- browser runtime version
- safe browser planner connector
- browser action plan tool
- browser action plan artifact
- pending approval action for browser plans
- approval/resume lifecycle for browser plans
- browser connector split between safe demo planning and locked real control
- UI support through tool runtime, artifacts, action queue, inbox, execution graph, connectors, and SDK panels

Success:

RightHand OS can explain how browser control will work without taking unsafe
control too early. It can create a browser action plan, show risk, pause for
approval, and record local completion while real click/type/submit execution
stays locked.

Status:

- runtime version exists: `browser-runtime-v1`
- available connector exists: `browser_planner_demo`
- locked connector remains: `browser_control`
- registered tool exists: `browser_plan`
- artifact type exists: `browser_action_plan`
- action type exists: `approve_browser_action_plan_demo`
- browser plans create approval-gated pending actions
- resume records local demo completion without controlling a real browser

## Phase 21: Real Accounts Foundation

Deliverables:

- account runtime version
- account provider manifests
- OAuth/provider-key auth model
- requested scopes per provider
- connector unlock mapping
- approval gates per provider
- setup steps and safety boundary
- account readiness endpoint
- UI panel showing account connection readiness

Success:

RightHand OS can explain what real account access would require before touching
any real account. Calendar, email, sheets, and search providers are visible as
manifests with scopes, risks, approval gates, and connector unlocks.

Status:

- API route exists: `GET /api/accounts`
- runtime version exists: `account-runtime-v1`
- providers include Google Calendar, Outlook Calendar, Gmail, Outlook Mail, Google Sheets, and Managed Web Search
- providers show scopes, permissions, data access, setup steps, and approval gates
- MVP stores no tokens and starts no OAuth
- UI shows Account Connections and the no-real-account safety boundary

## Phase 22: Night Build Mode / MVP Foundation Complete

Deliverables:

- night-build runtime version
- safe long-running work contract
- checkpoint checklist
- allowed and blocked work lists
- completion criteria
- readiness endpoint
- UI panel showing Night Build Mode boundaries
- build progress reaches 100% for the MVP foundation

Success:

RightHand OS can explain how future long-running development should continue
without silently crossing into external sends, OAuth, payments, destructive
operations, or real browser control.

Status:

- API route exists: `GET /api/night-build`
- runtime version exists: `night-build-v1`
- UI shows Night Build Mode readiness and checkpoint rules
- progress indicator shows MVP foundation complete
- external actions remain blocked by default

## Phase 23: MVP Test Center And AI Provider Status

Deliverables:

- AI provider runtime version
- OpenAI connected/local fallback status
- model and setup visibility
- test-center runtime version
- pass/fallback/needs-key test states
- guided prompt-loading buttons for key demo flows
- checkup action that refreshes runtime readiness

Success:

RightHand OS can tell the user what is actually testable now. Runtime features
can pass locally, while OpenAI-specific generation is marked as needing an API
key until `OPENAI_API_KEY` is connected.

Status:

- API route exists: `GET /api/ai-provider`
- API route exists: `GET /api/test-center`
- runtime versions exist: `ai-provider-v1` and `test-center-v1`
- UI shows AI Provider Status
- UI shows MVP Test Center with passed, fallback, needs-key, and failed counts
- calendar and browser safety test buttons load the right demo prompts
- OpenAI generation honestly reports `needs_key` when no API key is connected

## Phase 24: Guided Demo Mode And Scenario Library

Deliverables:

- guided demo runtime version
- scenario library runtime version
- demo guide endpoint
- scenario readiness states
- recommended alpha demo scenario
- scenario cards with load/generate actions
- guided progress checklist
- next demo action button

Success:

RightHand OS can be demoed in a clear two-minute path. A user can choose a
scenario, generate the agent, run it, review the graph, approve the queued
action, resume the run, and show the artifact. Other scenarios honestly show
whether they work now, use local fallback, or require future connectors.

Status:

- API route exists: `GET /api/demo-guide`
- runtime versions exist: `guided-demo-v1` and `scenario-library-v1`
- UI shows Guided Demo Mode
- UI shows Scenario Library
- scenarios include calendar, browser safety, research, competitor, interview, and email examples
- recommended scenario is Book Meeting With Mani
- scenario states show `works_now`, `local_fallback`, and `needs_connector`

## Phase 25: Phase 2 Roadmap Layer

Deliverables:

- product roadmap runtime version
- roadmap endpoint
- visible Phase 1 complete state
- visible Phase 2 active progress
- long-range roadmap phases
- Phase 2 milestone list
- computed progress from milestone status

Success:

RightHand OS no longer has only MVP progress. The product shows a completed
Phase 1 foundation and a new active Phase 2 Alpha Product layer, with future
phases visible so the work keeps moving toward the larger Personal OS vision.

Status:

- API route exists: `GET /api/product-roadmap`
- runtime version exists: `product-roadmap-v1`
- UI shows Phase 2 Roadmap
- Phase 1 shows MVP Foundation complete
- Phase 2 shows Alpha Product as active
- future phases include Real Connector Alpha, Runtime Autonomy, and Personal OS

## Phase 26: Build Console Surface Separation

Deliverables:

- real left-sidebar Build Console entry
- context-aware topbar copy
- founder/development status moved out of the default product surface
- Build Console note explaining that the surface is internal/removable
- product docs updated to separate customer-facing UI from governance UI

Success:

RightHand OS no longer opens as a development dashboard. The default product
surface starts with the agent builder, while MVP progress, roadmap, test center,
demo mode, and scenario library live behind the Build Console navigation item.

Status:

- sidebar can switch between Command, Agents, Timeline, Permissions, Integrations, and Build Console
- Build Console shows MVP Foundation, Phase 2 Roadmap, AI Provider Status, MVP Test Center, Guided Demo Mode, and Scenario Library
- Command surface keeps the user focused on creating and running agents

## Phase 27: Real Sidebar Surfaces And Integration Hub

Deliverables:

- Agents surface for saved agents, selected agent state, refinement, memory, and versions
- Timeline surface for recent runs, execution plans, artifacts, and outputs
- Permissions surface for approval queue, current agent rules, action queue, and account boundaries
- Integration Hub surface for connector vision, permission ladder, current connectors, and capability matching
- sidebar navigation that changes the actual content, not only the header text

Success:

The app now behaves more like an operating system. Each sidebar item owns a
real workspace, and the Jarvis-style connected-tools vision has a visible home
instead of being only a future idea.

Status:

- Agents page exists
- Timeline page exists
- Permissions page exists
- Integration Hub page exists
- Command and Build Console remain separated

## Phase 28: OpenAI Live Test Path

Deliverables:

- OpenAI live-test runtime contract
- readiness endpoint that does not spend API credits
- explicit live-run endpoint for one blueprint comparison
- Build Console card for API key readiness, schema contract, fallback baseline, and live comparison
- tests proving the no-key path does not make an external API call

Success:

RightHand OS can explain exactly what is needed before testing real OpenAI
generation. Without an API key it remains usable and honest. With an API key,
the user can explicitly run one live comparison against the local fallback
blueprint.

Status:

- API route exists: `GET /api/openai-live-test`
- API route exists: `POST /api/openai-live-test/run`
- runtime version exists: `openai-live-test-v1`
- UI shows OpenAI Live Test Path in Build Console
- no-key path records `needs_key` without making a live API call

## Phase 29: Portfolio Demo Pack And Phase 3 Handoff

Deliverables:

- portfolio-pack runtime contract
- demo/interview narrative generated from product proof
- proof loop, architecture story, demo script, boundaries, and route map
- roadmap transition from Alpha Product to Real Connector Alpha
- messaging channels documented as optional adapters, not the core instruction interface

Success:

RightHand OS can now be explained as a portfolio-ready alpha, not just a local
build. The app shows the story, proof, and honest limits in Build Console, while
the roadmap moves into real connector work starting with read-only calendar
inspection.

Status:

- API route exists: `GET /api/portfolio-pack`
- runtime version exists: `portfolio-pack-v1`
- Alpha Product is complete
- Real Connector Alpha is active
- Google Calendar read-only and OAuth sandbox boundaries are complete
- current next build is token vault preparation plus a disabled create-event endpoint
- tests cover roadmap and portfolio-pack contracts

## Phase 30: Google Calendar Read-Only Sandbox

Deliverables:

- `calendar-read-sandbox-v1` runtime contract
- `GET /api/calendar-read-sandbox`
- Google Calendar provider narrowed to a read-only events scope
- Integration Hub card for least-privilege scope, blocked write scopes, data retention, busy blocks, free slots, and setup checklist
- automated test proving no external account is touched and no write action is enabled

Success:

RightHand OS now has the first concrete Real Connector Alpha foundation without
starting a live OAuth flow. The product can show exactly how a real calendar
connector will read availability safely before any event creation or invite
send exists.

Status:

- selected scope is `https://www.googleapis.com/auth/calendar.events.readonly`
- write scopes are blocked
- availability preview uses generated local calendar data
- no Google account is connected or read
- tests cover the sandbox contract and executable runner proof

## Phase 31: Google Calendar OAuth Sandbox Boundary

Deliverables:

- `calendar-oauth-sandbox-v1` runtime contract
- `GET /api/calendar-oauth-sandbox`
- env readiness checks for Google Calendar OAuth client ID, client secret, and redirect URI
- Integration Hub card for consent stages, selected scope, secret boundary, token boundary, and locked write scopes
- automated test proving no live OAuth redirect starts, no token is stored, no Google account is touched, and no secret values are exposed

Success:

RightHand OS can now show the exact safe account-linking path before real OAuth is
implemented. The product can prove what is configured, what is missing, and what
will happen next without crossing into a live Google account flow.

Status:

- only configured/missing booleans are returned for OAuth env bindings
- selected scope stays `https://www.googleapis.com/auth/calendar.events.readonly`
- consent stages are modeled from OAuth app setup to future encrypted token storage
- no live OAuth request, code exchange, token storage, or external account access happens
- Test Center and executable runner cover the OAuth sandbox safety contract

## Phase 31.5: Roadmap Progress Honesty

Deliverables:

- Real Connector Alpha marks calendar read, OAuth boundary, and connector proof as complete
- approval-gated calendar write becomes the current connector unlock before its contract is implemented
- Product Roadmap copy replaces stale Phase 2 wording
- active parallel tracks show Runtime Autonomy progress separately from connector progress
- tests cover active phases and the corrected next build

Success:

The Build Console no longer makes foundational runtime work look stalled. The
roadmap shows that connector safety has moved forward while still being honest
that real calendar writes require token vaulting, approval proof, and audit
boundaries before launch.

## Phase 31.6: Calendar Write Approval Contract

Deliverables:

- `calendar-write-sandbox-v1` runtime contract
- `GET /api/calendar-write-sandbox`
- Integration Hub surface for payload preview, current read-only scope, future write scope, approval gate, token-vault prerequisite, and blocked-until list
- executable proof check for the approval-gated write contract
- docs explaining that no real Google Calendar write is executed

Success:

RightHand OS now has the next Real Connector Alpha boundary after OAuth sandboxing:
it can show exactly how event creation will be approved and audited before the
real connector exists. The contract keeps live writes blocked until encrypted
token storage, write-scope consent, payload hash approval, and audit proof are
implemented.

Status:

- approval-gated calendar write contract is complete
- current Real Connector Alpha unlock is token vault preparation plus a disabled create-event endpoint
- no real Google Calendar event is created, updated, deleted, or sent

## Phase 32: Runtime Kernel Visibility

Deliverables:

- `runtime-kernel-v1` contract
- `GET /api/runtime-kernel`
- Build Console surface for runtime layers, kernel loop, runtime modes, safety guardrails, proof checks, and next upgrades
- Enterprise Control Plane map for permissions, model routing, sandboxing, secrets, memory, audit logs, and admin controls
- Test Center and executable runner checks for Kernel readiness
- docs explaining that RightHand OS is a governed runtime, not only prompts

Success:

RightHand OS can now explain how agents actually run inside a controlled
environment: blueprint intake, capability resolution, policy, tools, artifacts,
approvals, graph proof, and audit memory. This makes the product direction
clearer and gives future advanced runtime work a concrete home.

Status:

- runtime layers are visible
- local demo, live LLM, read-only sandbox, live OAuth, external write, and browser-control modes are explicit
- local-first alpha, self-hosted server, enterprise on-prem, and hybrid controlled-cloud deployment modes are explicit
- unsafe external write paths remain blocked
- runtime proof is connected to executable automation
- enterprise controls are classified honestly as active v1, partial v1, or planned
- next upgrades include event streaming, job leases, encrypted token vaulting, connector probes, budgets, retries, and rate limits

## Phase 33: Enterprise Control Plane Roadmap

Deliverables:

- control-plane status map inside `runtime-kernel-v1`
- explicit classification for permission, model routing, sandboxing, secret management, memory, audit log, and admin control
- Build Console surface showing current state and next build for each enterprise capability
- tests proving the map does not pretend planned controls are already complete

Success:

RightHand OS can now speak honestly to the enterprise direction. It is not a
complete enterprise platform yet, but the runtime foundation has a visible path
for the controls enterprises expect around agent systems.

Status:

- permissions, memory, and audit log are active v1
- sandboxing and secret management are partial v1
- model routing is partial v1 through a visible routing policy
- admin controls are planned
- next runtime upgrades include provider registry, stronger sandboxes, encrypted token vault, policy templates, and admin governance

## Phase 34: Local And On-Prem Deployment Story

Deliverables:

- deployment story inside `runtime-kernel-v1`
- Build Console panel for local-first, self-hosted, enterprise on-prem, and hybrid controlled-cloud modes
- tests proving local-first is active while self-hosted/on-prem remain planned
- docs explaining why the product belongs in the local/enterprise agent OS category

Success:

RightHand OS can now explain its category clearly: it is not trying to beat Codex
as a coding agent. It is building toward a local-first agent operating layer
that can coordinate models, tools, memory, permissions, and proof near the
user's or company's data.

Status:

- local-first alpha is active v1
- self-hosted server is planned
- enterprise on-prem is planned
- hybrid controlled cloud is a future option
- roadmap includes configurable database, containerized deployment, encrypted token vault, audit export, admin/RBAC, and policy packs

## Phase 35: Security Runtime Contract

Deliverables:

- `security-runtime-v1` contract inside `runtime-kernel-v1`
- `GET /api/security-runtime`
- Build Console panel for secret vault, model router, and sandbox policy
- tests proving zero browser/prompt secret exposure, blocked external writes, private-data routing, and no general shell tool
- docs explaining the difference between current policy boundaries and future container/on-prem isolation

Success:

RightHand OS now has a visible security layer before live connectors. It does not
pretend to have production-grade isolation yet, but it makes the real contract
clear: secrets are grants, model routing is policy, and sandboxing is an
explicit boundary that can be hardened later.

Status:

- secret grants are mapped with no browser or prompt exposure
- model routing policy covers blueprinting, private-data reasoning, tool planning, and external effects
- sandbox boundaries cover filesystem, network, browser, connector, and command access
- external writes, browser submissions, credential collection, deletes, unscoped file access, and command execution are blocked by default
- next step is encrypted token vaulting plus per-run filesystem/network/browser isolation

## Phase 36: Deployment Packaging Contract

Deliverables:

- `deployment-runtime-v1` contract inside `runtime-kernel-v1`
- `GET /api/deployment-runtime`
- Build Console panel for package units, deployment modes, environment bindings, release gates, and next packaging steps
- tests proving self-hosting package boundaries exist without exposing env values or enabling external writes
- docs explaining what is package-ready, contract-ready, alpha-only, and still planned

Success:

RightHand OS can now explain how the local alpha becomes a self-hosted or on-prem
product without pretending the installer is finished. The packaging path is
visible: web app, API server, data store, secret vault, worker runtime,
connector runtime, and audit export.

Status:

- web app and API server are package-ready
- secret vault and connector runtime are contract-ready
- local JSON data store is alpha-only
- worker runtime and audit export are planned
- single-host self-hosted mode is contract-ready
- container and enterprise on-prem packages are planned
- no secret values are exposed through deployment environment contracts

## Phase 37: Governance Runtime Contract

Deliverables:

- `governance-runtime-v1` contract inside `runtime-kernel-v1`
- `GET /api/governance-runtime`
- Build Console panel for audit model, admin model, policy packs, retention, and approval ownership
- tests proving local owner governance, active policy packs, approval ownership, and honest audit-export boundaries
- docs explaining what is active local governance versus future RBAC, audit export, SSO, and enterprise retention

Success:

RightHand OS now has an explicit governance layer. The alpha can say what it logs,
who owns approvals locally, which policy packs are active, what retention means
today, and which enterprise controls remain future work.

Status:

- audit event types are mapped for agents, versions, runs, approvals, and proof
- owner role is contract-ready; operator, auditor, and connector admin roles are planned
- local alpha and read-only connector policy packs are active
- external write policy is contract-ready before live writes are enabled
- local retention rules are active; enterprise retention and signed export are planned
- approval ownership is local-user active, with role-scoped and connector-admin paths mapped

## Phase 38: Autonomy Runtime Contract

Deliverables:

- `autonomy-runtime-v1` contract inside `runtime-kernel-v1`
- `GET /api/autonomy-runtime`
- `GET /api/runtime-events`
- `GET /api/runtime-events/stream`
- Build Console panel for event streams, job leases, retry policy, queue states, resume contracts, and next autonomy steps
- Test Center and executable runner checks for long-running-work boundaries
- docs explaining what is durable local runtime behavior versus future production background workers

Success:

RightHand OS now has a real autonomy layer to explain how agents can keep work
alive safely. It maps events, leases, retries, queues, and resumes without
pretending the alpha already has distributed workers, live streaming, or
crash-safe checkpoint recovery.

Status:

- local run traces, tool events, approval transitions, and resume transitions are active
- runtime events expose sequence ids through `runtime-event-ledger-v1`
- runtime events can replay through the local `runtime-event-stream-v1` SSE snapshot endpoint
- scheduler job lease is contract-ready; background worker lease remains planned
- schema retry and approval resume retry are active; connector and worker retries are planned
- approval and rejected-approval resume contracts are active
- crash resume, stream resume, sequence ids, dead-letter states, and production worker ownership remain next autonomy work

## Phase 39: Skill And Memory OS Roadmap

Deliverables:

- product roadmap phase for Skill And Memory OS
- explicit future milestones for skill files, skill registry, skill loader, memory control, run learning summaries, session search, skill tests, and user-approved skill evolution
- docs noting that Hermes/OpenClaw-style skills are a required future layer, not a forgotten runtime assumption

Success:

RightHand OS now has a named roadmap home for the biggest Hermes insight: the
agent OS should become more useful over time by turning repeated work into
reusable skills and governed memory. This is roadmap-only for now; no skill
runtime is implemented in this pause window.

## Phase 40: Open Source Launch Roadmap

Why:

RightHand OS is now on GitHub, but an open-source project does not become
understandable just because the source code is public. OpenClaw-style adoption
needs trust, clarity, installability, demo proof, contribution paths, and a
simple story that a visitor can understand in a few seconds.

Deliverables:

- stronger README hero that explains RightHand OS in five seconds
- simple quick start covering `npm install`, `npm run api`, `npm run dev`, `npm test`, and `npm run build`
- "Why RightHand OS?" section comparing the product with chatbots, coding agents, and workflow builders
- architecture diagram showing command, runtime, connectors, approvals, memory, audit, and UI surfaces
- roadmap checklist that separates active alpha work from future claims
- screenshots from the local app
- short GIF or video demo showing prompt to agent, proof, approval, and result
- `CONTRIBUTING.md`
- `SECURITY.md`
- GitHub issue templates for bug reports, feature requests, connector ideas, and skill ideas
- GitHub topics/tags: `ai-agents`, `agent-runtime`, `local-first`, `personal-ai`, `llm`, `tool-use`, `automation`, and `workflow-automation`
- cleaner docs structure for architecture, runtime, connectors, skills, deployment, and roadmap
- public demo URL after deployment is ready
- GitHub repository website field pointing to the public demo
- product website or domain after the demo is stable
- release versions after install and upgrade steps are repeatable
- contributor guide for building new skills and connectors

Execution order:

1. GitHub trust layer: README hero, quick start, why section, license clarity, and roadmap checklist.
2. Visual proof layer: screenshots, GIF/video demo, and architecture diagram.
3. Contributor safety layer: `CONTRIBUTING.md`, `SECURITY.md`, issue templates, and good-first contribution labels.
4. Public demo layer: deploy the app, publish a demo URL, and connect it to the GitHub repo website field.
5. Ecosystem layer: skill and connector contribution guide, examples, tests, and release tags.

Success:

RightHand OS becomes easy for a stranger to understand, run, trust, and
contribute to. The GitHub repo should feel like a real open-source product
home, not just a code dump.

Status:

- GitHub repo exists
- MIT license exists
- README exists
- README hero, quick start, why section, architecture diagram, and roadmap checklist are complete
- `CONTRIBUTING.md`, `SECURITY.md`, and GitHub issue templates are complete
- recommended GitHub topics are documented in README; repo settings still need to be applied in GitHub
- tests and build are passing locally
- screenshots, GIF/video, public demo URL, domain, release tags, and deeper skill/connector ecosystem docs are planned

## First Demo Script

Prompt:

```text
Create an agent that finds new AI product launches every morning and gives me a concise summary.
```

RightHand OS generates:

- name: Daily AI Launch Monitor
- trigger: every morning
- tools: web search, web fetch, memory
- steps: search, open sources, extract, rank, summarize
- approval: no approval needed for public research

User clicks:

```text
Run test
```

The app shows:

```text
1. Searching web
2. Reading sources
3. Extracting launches
4. Ranking items
5. Creating summary
```

Then final output appears in the inbox.
