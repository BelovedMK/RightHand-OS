# RightHand OS MVP Architecture

## High-Level System

```text
Web App
  -> API Server
  -> Agent Builder
  -> Agent Store
  -> Agent Runner
  -> Tool Layer
  -> Logs / Memory
```

## Components

### Web App

The user-facing interface:

- command input
- blueprint preview
- agent dashboard
- activity timeline
- test run screen
- permissions display

### API Server

Handles:

- create agent requests
- save blueprints
- run agents
- fetch logs
- manage tools

### Agent Builder

An LLM-powered planner that converts a natural-language request into a structured blueprint.

Input:

```text
Create an agent that checks competitor prices every Monday.
```

Output:

```text
agent name
goal
trigger
required tools
steps
approval rules
output format
missing questions
```

### Agent Runner

Executes an approved blueprint.

V1 can use a simple runner:

```text
load blueprint
run steps sequentially
call allowed tools
collect observations
generate final output
write logs
```

### Model Provider Layer

RightHand OS should not depend directly on one model provider.

The app should call an internal model interface:

```text
model.generateBlueprint(prompt)
model.reason(messages, tools)
```

Then different providers can sit behind it:

- RightHand OS managed AI
- OpenAI API key
- Anthropic API key
- OpenRouter key
- local model
- bridge mode later

See [Model Access Strategy](./model-access-strategy.md).

### Tool Layer

Tools are typed capabilities available to agents.

V1 tools:

- `web_search`
- `page_reader`
- `calendar_demo`
- `memory_write`
- `memory_read`
- `send_to_inbox`

The MVP now exposes a runtime registry at `GET /api/tools`. Each registered tool
has a stable name, display name, risk level, permissions, input schema, and
output schema. Runs persist `toolCalls` so the UI can show which tool executed,
what input it received, and which runtime version handled the call.

Later tools:

- `browser`
- `gmail`
- `calendar`
- `sheets`
- `whatsapp`
- `files`
- `payments`

### Tool Runtime

The tool runtime is the first OpenClaw-like foundation inside RightHand OS.

```text
blueprint
  -> runtime inspects goal, trigger, steps, and output
  -> registered tools create planned inputs
  -> input schemas validate the tool call
  -> tool executes
  -> output schemas validate the result
  -> run stores events, artifacts, summaries, and toolCalls
```

Current registered runtime tools:

- `page_reader`: fetches a public page with local/private network blocking
- `calendar_demo`: reads a local demo calendar, finds free slots, and drafts an invite artifact

This keeps the product from becoming "just prompting." Prompts create a plan,
but the runtime turns that plan into typed, logged, permissioned tool execution.

### Connector Registry

Connectors are capability packages. A connector owns tools, actions,
permissions, configuration state, and risk level.

```text
connector
  -> exposes tools
  -> exposes actions
  -> declares permissions
  -> declares risk
  -> reports available, locked, or not connected
```

Current connector runtime:

- `connector-runtime-v1`
- `test-runner-v1`

Current connectors:

- `public_web`: available built-in connector for `page_reader`
- `local_calendar_demo`: available demo connector for calendar drafting and demo-send
- `real_calendar`: locked future connector for Google/Outlook calendar; Phase 3 starts with a read-only sandbox
- `browser_control`: locked future connector for browser automation
- `email`: locked future connector for email read/draft/send

This is the plugin-like foundation. New capabilities should be added as
connectors first, then tools and actions should attach to those connectors.

### Connector SDK

The connector SDK defines the contract every connector must follow before it can
be trusted by the runtime.

```text
connector manifest
  -> auth state
  -> tool contracts
  -> action contracts
  -> validation result
  -> runtime availability
```

Current connector SDK runtime:

- `connector-sdk-v1`

Each connector manifest must declare:

- stable id and display name
- mode, status, risk, and configuration state
- description
- tools
- actions
- permissions
- auth type and auth state

Current SDK safety rules:

- every tool must declare input and output schemas
- every action must declare connector, risk, and approval requirement
- unavailable connectors stay locked until auth state is ready
- external writes and browser actions are approval-gated
- credential, payment, spend, and delete permissions stay blocked in the MVP runtime

V1 endpoint:

- `GET /api/runtime-kernel`
- `GET /api/runtime-events`
- `GET /api/runtime-events/stream`
- `GET /api/connector-sdk`
- `GET /api/test-runner`
- `POST /api/test-runner/run`
- `GET /api/openai-live-test`
- `POST /api/openai-live-test/run`
- `GET /api/calendar-read-sandbox`
- `GET /api/calendar-oauth-sandbox`
- `GET /api/calendar-write-sandbox`

This is the foundation for adding browser control, real calendar, email, sheets,
and future connectors without turning the platform into hardcoded one-off logic.

### Runtime Kernel

The Runtime Kernel is the controlled environment where agent work becomes
governed execution instead of plain prompting. It describes what the runtime can
do today, what remains locked, and what proof exists.

Runtime:

- `runtime-kernel-v1`

Endpoint:

- `GET /api/runtime-kernel`

Kernel layers:

- blueprint intake
- capability resolver
- tool runtime
- policy engine
- security runtime
- deployment runtime
- governance runtime
- autonomy runtime
- connector boundary
- approval gate
- execution graph
- audit and memory

Kernel loop:

```text
intent
  -> blueprint
  -> capabilities
  -> policy
  -> security
  -> package
  -> governance
  -> autonomy
  -> tools
  -> artifacts
  -> approval
  -> graph
  -> audit
```

Runtime modes are explicit:

- local demo execution: active
- live LLM blueprinting: available only with `OPENAI_API_KEY`
- read-only connector sandbox: active
- live OAuth: locked
- external writes: blocked
- browser control: locked

Local/on-prem deployment story:

- local-first alpha: active v1; app, API, fallback blueprinting, demo data, and proof run on the user's machine
- self-hosted server: planned; package API, database, connectors, and web app for customer-controlled environments
- enterprise on-prem: planned; add admin controls, policy packs, sandbox isolation, audit export, encrypted vaulting, and private model routing
- hybrid controlled cloud: future option; route low-risk work to approved cloud models while sensitive work stays local or on-prem

Enterprise control plane:

- permissions: active v1 through policy checks and approval-gated actions
- model routing: partial v1 through explicit routing policy; execution still uses the configured model or local fallback
- sandboxing: partial v1 through local demo mode, mapped sandbox boundaries, read-only connector sandboxes, locked OAuth, and blocked writes
- secret management: partial v1 through secret grant contracts, server-side-only config presence checks, and no client token exposure
- memory: active v1 through agent memory, instructions, versions, inbox, and local run history
- audit log: active v1 through governance event-type mapping, tool calls, policy checks, artifacts, approvals, execution graphs, and test proof
- admin controls: partial v1 through single-owner local governance, with future orgs, roles, policy packs, budgets, and connector ownership

Security runtime:

- runtime: `security-runtime-v1`
- endpoint: `GET /api/security-runtime`
- secret vault contract: API/server env grants today; encrypted server-side token vault later
- model router policy: blueprint, private-data reasoning, deterministic tool planning, and external-write routes
- sandbox policy: filesystem, network, browser, connector, and command boundaries
- blocked by default: external writes, browser submissions, payment actions, credential collection, delete operations, unscoped file access, and unapproved command execution
- current truth: this is not container isolation yet; it is the visible contract that prevents live connector work from becoming hidden prompt behavior

Deployment runtime:

- runtime: `deployment-runtime-v1`
- endpoint: `GET /api/deployment-runtime`
- package units: web app, API server, local data store, secret vault, worker runtime, connector runtime, and audit export
- environment contract: API host/port, optional OpenAI key, optional calendar OAuth config, future database URL, and future vault key; values are never exposed
- deployment modes: local development active, single-host self-hosted contract ready, container package planned, enterprise on-prem planned
- release gates: no secret leak, local test/build proof, external writes blocked, database migration, worker leases, and audit export
- current truth: this is a packaging contract, not a production installer or container image yet

Governance runtime:

- runtime: `governance-runtime-v1`
- endpoint: `GET /api/governance-runtime`
- audit event types: agent created, agent versioned, run executed, approval decision, and proof recorded
- admin roles: owner contract-ready; operator, auditor, and connector admin planned
- policy packs: local alpha default and read-only connector active; external write control contract-ready; enterprise on-prem planned
- retention rules: local alpha records and test proof history active; enterprise retention planned
- approval ownership: local user owner active; role-scoped and sensitive connector approval paths mapped for future teams
- current truth: this is a governance contract on top of local audit memory, not full RBAC, SSO, signed export, or enterprise retention yet

Autonomy runtime:

- runtime: `autonomy-runtime-v1`
- endpoint: `GET /api/autonomy-runtime`
- event stream: run created, tool event recorded, approval transition, and resume transition are active; live streaming bus is planned
- event ledger: `runtime-event-ledger-v1` exposes sequence ids for persisted or derived run events
- event stream transport: `runtime-event-stream-v1` exposes an SSE snapshot endpoint for local progress replay; long-lived worker push remains planned
- job leases: local request lease is active, scheduler tick lease is contract-ready, and background worker lease is planned
- retry policy: schema retry and approval resume retry are active; connector retry and worker retry are planned
- resume contracts: approval and rejected approval are active; crash resume and stream resume are planned
- current truth: this is the durable long-running-work contract on top of local run traces, sequenced event records, SSE snapshot replay, and approvals, not a production background worker, live push bus, or crash-safe checkpoint system yet

The kernel does not claim production autonomy yet. It is a strong local v1
foundation: schema validation, policy checks, locked connector auth states,
approval-gated actions, execution graph proof, persisted run history, and
automated regression checks.

### Google Calendar Read Sandbox

The first Real Connector Alpha slice is read-only calendar inspection. It
models the OAuth and data boundary without starting a live OAuth flow.

Runtime:

- `calendar-read-sandbox-v1`

Endpoint:

- `GET /api/calendar-read-sandbox`

The sandbox contract includes:

- provider: Google Calendar
- connector: `real_calendar`
- selected scope: `https://www.googleapis.com/auth/calendar.events.readonly`
- blocked write scopes: `https://www.googleapis.com/auth/calendar.events` and `https://www.googleapis.com/auth/calendar`
- requested fields: event id hash, start, end, transparency, status
- excluded fields: attendee email, description, location, conference link, private notes
- retention: availability snapshot only

The preview still uses generated local demo calendar data. No Google account is
connected, no token is stored, and no real calendar is read. Calendar writes and
send-invite actions remain blocked until a separate approval-gated phase.

### Google Calendar OAuth Sandbox

The next Real Connector Alpha slice makes the account-linking boundary visible
without starting live OAuth. It checks whether the required environment
bindings exist, but it returns only configured/missing booleans and never secret
values.

Runtime:

- `calendar-oauth-sandbox-v1`

Endpoint:

- `GET /api/calendar-oauth-sandbox`

The sandbox contract includes:

- required env bindings: `GOOGLE_CALENDAR_CLIENT_ID`, `GOOGLE_CALENDAR_CLIENT_SECRET`, `GOOGLE_CALENDAR_REDIRECT_URI`
- recommended local callback: `/api/oauth/google-calendar/callback`
- selected read-only scope inherited from the read sandbox
- consent stages from OAuth app setup through future server-side token exchange
- token boundary: no browser token storage, no sandbox token storage, encrypted server-side vault later
- safety checks proving no live OAuth redirect, no token exchange, no Google account touch, and no secret exposure

### Calendar Write Approval Contract

The current Real Connector Alpha slice shapes real event creation without
executing it. It proves the future write path needs payload preview, explicit
approval, encrypted token storage, and audit proof before the connector can call
Google Calendar.

Runtime:

- `calendar-write-sandbox-v1`

Endpoint:

- `GET /api/calendar-write-sandbox`

The write contract includes:

- current scope: read-only calendar events
- future scope: `https://www.googleapis.com/auth/calendar.events`
- event payload preview fields before execution
- approval owner and action type for `send_calendar_invite`
- token vault requirement before launch
- audit requirement for request, approval, execution, failure, and provider response proof

The contract does not create, update, delete, or send any real calendar event.
It keeps live writes blocked until OAuth consent, token vaulting, action-time
approval, and audit event storage are all implemented and tested.

This keeps Phase 3 honest: RightHand OS can show exactly how a user will connect
Google Calendar later while still keeping the current local build safe.

### Executable Test Runner

RightHand OS now has a separate executable regression layer in addition to the
readiness-oriented Test Center.

```text
run local suite
  -> validate connector/tool/action cross-references
  -> validate connector SDK manifests
  -> confirm account boundaries stay local
  -> confirm scenario capability expectations
  -> confirm roadmap state matches the active build slice
  -> persist result history for the Build Console
```

Endpoints:

- `GET /api/test-runner`
- `POST /api/test-runner/run`

The Test Center answers "what should be working right now?" The executable test
runner answers "did the current local implementation still satisfy the key
product contracts?"

### Account Connections

The account connection layer defines how real external accounts will be exposed
to connectors without connecting anything in the MVP.

```text
account provider manifest
  -> auth type
  -> requested scopes
  -> connector it unlocks
  -> approval gates
  -> setup steps
  -> safety boundary
```

Current account runtime:

- `account-runtime-v1`

Current account providers:

- Google Calendar
- Outlook Calendar
- Gmail
- Outlook Mail
- Google Sheets
- Managed Web Search

V1 endpoint:

- `GET /api/accounts`

Safety defaults:

- no real account is connected
- no OAuth flow is started
- no token is stored
- no email, calendar, or sheet data is read
- no external write can execute without action-time approval

This makes real account work visible and inspectable before the product starts
handling sensitive account access.

### Night Build Mode

Night Build Mode is the handoff contract for long-running local development
sessions. It defines what the system can safely keep building, what it must
avoid, how often it should checkpoint, and what counts as a completed slice.

```text
context snapshot
  -> ordered work queue
  -> safety limits
  -> implementation loop
  -> verification
  -> handoff summary
```

Current night-build runtime:

- `night-build-v1`

V1 endpoint:

- `GET /api/night-build`

Allowed work:

- local backend runtime contracts
- local frontend product surfaces
- docs and architecture updates
- tests, builds, API smoke checks, and browser verification
- safe local generated artifacts

Blocked work:

- real account OAuth or token storage
- external emails, messages, calendar sends, or form submissions
- payments, purchases, or spend
- destructive git or filesystem operations without explicit user request
- real browser control before a safe connector exists

Night Build Mode marks the MVP foundation complete while preserving the product
boundary: RightHand OS can keep improving the local agent OS foundation, but it
cannot silently cross into real external actions.

### AI Provider And Test Center

The validation layer makes the MVP self-report what is working, what is only
running through local fallback, and what needs an OpenAI API key before it can
be tested.

```text
health/runtime registry
  -> AI provider status
  -> test center report
  -> pass/fallback/needs-key states
  -> guided demo prompts
```

Current validation runtimes:

- `ai-provider-v1`
- `test-center-v1`
- `openai-live-test-v1`

V1 endpoints:

- `GET /api/ai-provider`
- `GET /api/openai-live-test`
- `POST /api/openai-live-test/run`
- `GET /api/test-center`

Current states:

- `passed`: the runtime feature can be verified locally
- `local_fallback`: the feature works without OpenAI but is not testing the real LLM path
- `needs_key`: OpenAI-specific generation cannot be verified until `OPENAI_API_KEY` is set
- `failed`: a required local contract is missing

The Test Center is intentionally separate from the demo UI. It gives the user a
clear answer to "what can I trust right now?" while avoiding the false signal
that production OAuth, real email, real calendar writes, or browser control are
already enabled.

The OpenAI Live Test Path is separate from status reporting. It can report key
readiness without spending API credits, and the live comparison route only calls
OpenAI when explicitly triggered. Without `OPENAI_API_KEY`, it records a
`needs_key` result and keeps the comparison on local fallback.

### Guided Demo And Scenario Library

The alpha demo layer makes RightHand OS easier to explain and prove. It provides
a small library of scenarios, each with an explicit readiness state.

```text
scenario library
  -> select scenario
  -> generate blueprint
  -> run test
  -> review graph
  -> approve action
  -> resume run
  -> show artifact
```

Current demo runtimes:

- `guided-demo-v1`
- `scenario-library-v1`

V1 endpoint:

- `GET /api/demo-guide`

Scenario states:

- `works_now`: can prove a runtime path locally
- `local_fallback`: can generate a useful blueprint without OpenAI, but does not test the real LLM path
- `needs_openai`: needs an API key for a meaningful LLM test
- `needs_connector`: needs a future connector before it can run end to end

The recommended first demo is `Book Meeting With Mani` because it exercises the
most complete current loop: prompt, blueprint, local tool runtime, approval,
resume, artifact, inbox, and execution graph.

### Product Roadmap

The roadmap layer keeps the product aligned with the long-term vision while
showing the active build phase separately from the completed MVP foundation.

```text
MVP Foundation
  -> Alpha Product
  -> Real Connector Alpha
  -> Runtime Autonomy
  -> Skill And Memory OS
  -> Personal OS
  -> Open Source Launch
  -> Public Demo Website
  -> Contributor Ecosystem
```

Current roadmap runtime:

- `product-roadmap-v1`
- `portfolio-pack-v1`
- `runtime-kernel-v1`
- `calendar-read-sandbox-v1`
- `calendar-oauth-sandbox-v1`
- `calendar-write-sandbox-v1`

V1 endpoint:

- `GET /api/product-roadmap`
- `GET /api/portfolio-pack`
- `GET /api/runtime-kernel`
- `GET /api/calendar-read-sandbox`
- `GET /api/calendar-oauth-sandbox`
- `GET /api/calendar-write-sandbox`

Current phase:

- Phase 3: Real Connector Alpha

Phase 2 milestones:

- Phase 2 roadmap layer
- Guided demo polish
- Scenario library
- MVP Test Center
- Automated test runner
- Visual agent editor
- OpenAI live test path
- Portfolio demo packaging

The roadmap is not just documentation. The app reads this contract to show
Phase 1 and Phase 2 as complete, keep Phase 3 as the primary active connector
track, and keep Runtime Autonomy visible as a parallel active track. Calendar
read-only, OAuth boundary, connector proof, and the write approval contract are
complete; token vault preparation and a disabled create-event endpoint are the
current connector unlock.

Hermes/OpenClaw research added one explicit future layer: Skill And Memory OS.
This phase covers reusable skill files, a skill registry and loader, memory
control, run learning summaries, session search, skill tests, and user-approved
skill evolution. These ideas were partly implied by long-term memory and plugin
loading, but they now have a named roadmap home.

The open-source launch phases keep GitHub packaging, screenshots, demo media,
contribution docs, security policy, issue templates, public demo URL,
website/domain, release versions, and skill/connector contribution guides
visible as product adoption work rather than forgotten polish.

The portfolio pack is the demo and interview story generated from the same
runtime contracts. It packages the product pitch, proof loop, architecture
layers, honest boundaries, demo script, and route map without making messaging
connectors part of the core instruction interface.

### Product Surface Separation

RightHand OS separates the customer-facing product from the founder/admin
development surface.

Customer-facing surfaces:

- Command Center
- Agent Builder
- saved agents
- inbox
- approvals
- connectors
- integrations
- run history
- artifacts

Build Console surfaces:

- MVP Foundation progress
- Product Roadmap
- AI Provider Status
- MVP Test Center
- Guided Demo Mode
- Scenario Library
- Portfolio Demo Pack
- runtime and connector diagnostics

The Build Console is intentionally removable. It gives the builder visibility
while the product is young, but normal customers should primarily see the
operator creation and execution experience.

### Integration Hub

The Integration Hub is the product home for Jarvis-style connected tools. It
does not connect every customer account blindly. It shows which tool families
RightHand OS can support, what each connector unlocks, and which permission level
is allowed.

It also owns the customer-facing readiness board: each connector family should
explain the customer value, current proof state, safety boundary, next unlock,
and which product surface the user should visit next. The Build Console holds
runner internals and release-gate detail; the product page only shows the
translated readiness state.

Accounts should mirror the readiness-board families that route into provider
onboarding, while Permissions should mirror the families that route into gated
approval work such as browser control or future external writes. This keeps the
customer-facing workspaces connected to the same source-of-truth readiness map
without leaking Build Console-only diagnostics into those pages.

Permission ladder:

- Not connected
- Read only
- Draft only
- Write with approval
- Autonomous allowed

Connector families:

- communication: Gmail, Outlook Mail, and optional future messaging adapters
- social: LinkedIn, X, Instagram
- knowledge: Drive, Notion, Docs, Sheets
- browser: websites without clean APIs

Telegram, WhatsApp, Instagram, and similar surfaces are adapters, not the core
way users instruct the product. The core instruction surface remains
RightHand OS's own Command experience, with mobile/desktop access later.

The runtime should always resolve the user's goal into required capabilities
before pretending an agent can act.

### Capability Resolver

The capability resolver maps a blueprint to connector needs before or during a run.

```text
blueprint
  -> inspect goal, tools, steps, approvals, and output
  -> infer needed capabilities
  -> map each capability to a connector
  -> mark each one ready now or locked
  -> store capabilityPlan on the run
```

Current capability runtime:

- `capability-runtime-v1`

Examples:

- a public URL maps to `public_web`
- search-heavy tasks map to locked `web_search`
- meeting tasks map to available `local_calendar_demo` and locked `real_calendar`
- email tasks map to locked `email`
- browser-control tasks map to locked `browser_control`
- spreadsheet tasks map to locked `sheets`

This gives the user a clear explanation of what can run now and what connector
work is needed next.

### Execution Plan Runtime

The execution plan runtime compiles each run into an inspectable graph.

```text
run state
  -> blueprint node
  -> capability nodes
  -> tool-call nodes
  -> artifact nodes
  -> approval nodes
  -> action nodes
  -> final-output node
```

Current execution plan runtime:

- `execution-plan-v1`

Every compiled plan includes:

- nodes with phase, type, status, detail, and dependency IDs
- edges showing what must happen before the next node
- a current node that explains where the run is now
- next-action guidance for the user or runtime
- summary counts for completed, ready, waiting, blocked, and locked work

This is the orchestration foundation. The UI can show a user exactly why an
agent paused, which connector is locked, which action needs approval, and what
will happen after resume.

### Permission Layer

Every tool has a risk level.

```text
read public web page: low
write local note: low
send email: medium
book meeting: medium
spend money: high
delete data: high
```

V1 should show permissions clearly even if only low-risk tools are enabled.

### Approval Queue

Risky blueprint rules become explicit approval items during a run.

```text
agent run starts
  -> runner checks approval rules
  -> "Ask before..." rules become pending approvals
  -> run moves to waiting_approval
  -> UI shows Approve / Reject actions
  -> approval decision is stored with timestamp
  -> run becomes ready_to_resume or blocked
```

V1 endpoints:

- `GET /api/approvals`
- `PATCH /api/approvals/:id/status`
- `POST /api/runs/:id/resume`

The MVP approval queue records the decision and can resume the local run state.
Later versions will execute the approved external tool call after resume.

### Runtime Policy Engine

The runtime policy engine evaluates tool calls before execution.

```text
planned tool call
  -> validate input schema
  -> check tool permissions and risk
  -> decide allowed, needs_approval, or blocked
  -> execute only allowed calls
  -> store policyChecks on the run
```

Current policy version:

- `permission-policy-v1`

Current behavior:

- low-risk public reads can execute
- local draft creation can execute
- external sends, browser control, real calendar writes, and high-risk tools wait for approval
- delete, payment, credential, and spend permissions are blocked in the MVP
- blueprint approval rules pause a run only when the current run reaches that action

### Action Queue

Artifacts are the objects an agent creates. Actions are the operations the agent
wants to perform with those objects.

```text
tool creates artifact
  -> runtime creates pending action
  -> approval attaches to that action
  -> approval granted
  -> action becomes ready
  -> resume executes ready actions
  -> action result is stored on the run
```

Current action runtime:

- `action-runtime-v1`

Current action type:

- `send_calendar_invite_demo`: local demo send for a drafted calendar invite

This separates "draft the thing" from "do the risky thing," which is essential
for trustworthy agents.

### Logs

Every run should produce an execution trace:

```text
run started
tool called
tool result received
step completed
final output generated
run completed
```

This is important for trust and portfolio storytelling.

### Artifacts

Runs can produce structured artifacts, not just text output.

Examples:

- calendar invite draft
- email reply draft
- monitoring report
- shortlist
- browser action plan

The first artifact type is `calendar_invite`. It stores attendee, date, time,
duration, location, subject, note, and status. Approval decisions update the
artifact status from draft to ready, blocked, or sent demo.

### RightHand OS Inbox

Every run creates or updates a user-facing inbox item.

```text
run pauses for approval
  -> inbox item becomes action_required
approval is granted
  -> inbox item becomes ready
run resumes and completes
  -> inbox item becomes done
approval is rejected
  -> inbox item becomes blocked
```

The inbox is the user's command-center feed. It gives each agent result a clear
title, status, summary, artifact count, read state, and link back to the run.

V1 endpoints:

- `GET /api/inbox`
- `PATCH /api/inbox/:id`

### Page Reader Tool

The MVP runner includes a first real tool path:

```text
agent blueprint contains a public URL
  -> runner detects the URL
  -> page_reader fetches the page
  -> page_reader extracts title, metadata, and readable text
  -> run trace records the observation
  -> final output includes the page summary
```

Safety defaults:

- only `http` and `https` URLs
- local/private network hostnames are blocked
- non-text content types are rejected
- fetches timeout quickly

### Calendar Demo Tool

The MVP runner includes a safe local calendar connector path:

```text
agent blueprint asks to book a meeting
  -> runner loads a local demo calendar
  -> runner reads busy blocks for tomorrow
  -> runner finds open 30-minute slots
  -> runner drafts a calendar invite
  -> approval queue pauses before send
  -> resume completes the local demo run
```

Safety defaults:

- no real Google Calendar or Outlook account is touched
- demo calendar data is generated locally
- sending an invite always requires approval
- resume records completion locally until real connectors are added

### Browser Action Planner

The MVP includes a safe browser-control foundation. It does not click, type, or
submit anything in a real browser yet. Instead, it drafts a browser action plan
as a structured artifact and pauses before any risky action.

```text
browser task blueprint
  -> browser_plan tool
  -> observe target intent
  -> draft browser action plan artifact
  -> create pending browser-plan approval action
  -> pause for approval
  -> resume records local demo completion
```

Current browser runtime:

- `browser-runtime-v1`

Current browser connector split:

- `browser_planner_demo`: available demo connector for safe local planning
- `browser_control`: locked future connector for real click/type/navigation

Current browser artifact:

- `browser_action_plan`

Current browser action:

- `approve_browser_action_plan_demo`

Safety defaults:

- no real browser page is clicked, typed into, navigated, or submitted
- browser plans are artifacts, not executions
- real browser control remains locked behind local permission and action-time approval
- typing sensitive data and submitting forms require explicit approval

## Suggested Tech Stack

Frontend:

- Next.js
- TypeScript
- Tailwind CSS
- shadcn/ui or custom components

Backend:

- Next.js route handlers for MVP
- Later separate worker service

Database:

- SQLite for local demo or Supabase Postgres for hosted MVP

LLM:

- OpenAI API
- structured JSON outputs for blueprint generation

Search/fetch:

- web search API or lightweight fetch pipeline
- use official APIs where possible

Scheduling:

- simple manual runs first
- later cron/background worker

### Scheduler Tick

The MVP includes a manual scheduler tick:

```text
POST /api/scheduler/tick
  -> find active agents
  -> run each active agent
  -> persist run records
  -> return recent traces
```

This is not a full background daemon yet. It gives the product an explicit
activation model and prepares the path to real scheduled workers.

## MVP Data Model

```text
users
agents
agent_runs
agent_run_events
run_artifacts
pending_actions
inbox_items
memories
tool_permissions
agent_versions
approvals
```

### Agent

```json
{
  "id": "agent_123",
  "name": "Daily AI News Agent",
  "goal": "Find and summarize new AI product launches",
  "blueprint": {},
  "memory": [],
  "instructions": [],
  "status": "draft | active | paused",
  "version": 1,
  "createdAt": "2026-04-24T00:00:00Z"
}
```

### Agent Version

```json
{
  "id": "version_123",
  "agentId": "agent_123",
  "version": 2,
  "changeSummary": "Prioritized remote AI product manager roles.",
  "blueprintSnapshot": {},
  "memorySnapshot": [],
  "createdAt": "2026-04-24T00:00:00Z"
}
```

## Agent Update Flow

Users should be able to re-prompt existing agents.

```text
User feedback
  -> load current agent blueprint + memory
  -> generate structured patch
  -> preview changes
  -> user approves
  -> save new version
  -> future runs use updated behavior
```

This makes agents feel like they learn from the user over time while keeping
changes inspectable and reversible.

### Run Event

```json
{
  "runId": "run_123",
  "type": "tool_call",
  "message": "Searching the web",
  "payload": {
    "tool": "web_search",
    "query": "new AI product launches today"
  }
}
```
