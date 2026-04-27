import assert from "node:assert/strict";
import test from "node:test";

process.env.RIGHTHAND_DISABLE_LISTEN = "1";

const serverModule = await import("../server/index.mjs");

test("health contract exposes runtime versions without binding a port", () => {
  const body = serverModule.publicHealthStatus();

  assert.equal(body.ok, true);
  assert.equal(body.runtimeKernelVersion, "runtime-kernel-v1");
  assert.equal(body.testRunnerRuntimeVersion, "test-runner-v1");
  assert.equal(body.testCenterRuntimeVersion, "test-center-v1");
  assert.equal(body.openAiLiveTestRuntimeVersion, "openai-live-test-v1");
  assert.equal(body.portfolioPackRuntimeVersion, "portfolio-pack-v1");
  assert.equal(body.calendarReadSandboxRuntimeVersion, "calendar-read-sandbox-v1");
  assert.equal(body.calendarOAuthSandboxRuntimeVersion, "calendar-oauth-sandbox-v1");
  assert.equal(body.calendarWriteSandboxRuntimeVersion, "calendar-write-sandbox-v1");
  assert.equal(body.securityRuntimeVersion, "security-runtime-v1");
  assert.equal(body.deploymentRuntimeVersion, "deployment-runtime-v1");
  assert.equal(body.governanceRuntimeVersion, "governance-runtime-v1");
  assert.equal(body.autonomyRuntimeVersion, "autonomy-runtime-v1");
  assert.equal(body.runtimeEventLedgerVersion, "runtime-event-ledger-v1");
  assert.equal(body.runtimeEventStreamVersion, "runtime-event-stream-v1");
});

test("runtime kernel exposes governed execution layers and safety modes", () => {
  const kernel = serverModule.publicRuntimeKernel({
    agents: [],
    runs: [],
    versions: [],
    approvals: [],
    inbox: [],
    accountConnections: [],
    testRuns: [],
    openAiLiveTests: [],
  });

  assert.equal(kernel.runtimeKernelVersion, "runtime-kernel-v1");
  assert.equal(kernel.status, "governed_runtime_active");
  assert.ok(kernel.layers.some((layer) => layer.id === "tool_runtime" && layer.status === "active"));
  assert.ok(kernel.layers.some((layer) => layer.id === "policy_engine" && layer.status === "active"));
  assert.ok(kernel.layers.some((layer) => layer.id === "execution_graph" && layer.status === "active"));
  assert.ok(kernel.guardrails.every((guardrail) => guardrail.status !== "blocked"));
  assert.ok(kernel.modes.some((mode) => mode.id === "external_write" && mode.status === "blocked"));
  assert.ok(kernel.controlPlane.some((control) => control.id === "permissions" && control.status === "active_v1"));
  assert.ok(kernel.controlPlane.some((control) => control.id === "model_routing" && control.status === "partial_v1"));
  assert.ok(kernel.controlPlane.some((control) => control.id === "secret_management" && control.status === "partial_v1"));
  assert.ok(kernel.controlPlane.some((control) => control.id === "admin_controls" && control.status === "partial_v1"));
  assert.equal(kernel.summary.controlPlaneActive, 3);
  assert.equal(kernel.summary.controlPlanePartial, 4);
  assert.equal(kernel.summary.controlPlanePlanned, 0);
  assert.ok(kernel.deploymentStory.modes.some((mode) => mode.id === "local_first_alpha" && mode.status === "active_v1"));
  assert.ok(kernel.deploymentStory.modes.some((mode) => mode.id === "self_hosted_server" && mode.status === "planned"));
  assert.ok(kernel.deploymentStory.modes.some((mode) => mode.id === "enterprise_on_prem" && mode.status === "planned"));
  assert.equal(kernel.summary.deploymentActive, 1);
  assert.equal(kernel.summary.deploymentPlanned, 2);
  assert.equal(kernel.securityRuntime.securityRuntimeVersion, "security-runtime-v1");
  assert.equal(kernel.securityRuntime.summary.browserExposedSecrets, 0);
  assert.equal(kernel.securityRuntime.summary.promptExposedSecrets, 0);
  assert.ok(kernel.securityRuntime.modelRouter.routes.some((route) => route.id === "private_data_reasoning"));
  assert.ok(kernel.securityRuntime.sandboxPolicy.blockedByDefault.includes("external writes"));
  assert.equal(kernel.summary.securityControls, 13);
  assert.equal(kernel.deploymentRuntime.deploymentRuntimeVersion, "deployment-runtime-v1");
  assert.ok(kernel.deploymentRuntime.deploymentModes.some((mode) => mode.id === "single_host" && mode.status === "contract_ready"));
  assert.ok(kernel.deploymentRuntime.releaseGates.some((gate) => gate.id === "no_secret_leak" && gate.status === "ready"));
  assert.equal(kernel.summary.packageUnits, 7);
  assert.equal(kernel.summary.readyPackageUnits, 4);
  assert.equal(kernel.governanceRuntime.governanceRuntimeVersion, "governance-runtime-v1");
  assert.ok(kernel.governanceRuntime.policy.packs.some((pack) => pack.id === "local_alpha_default" && pack.status === "active_v1"));
  assert.ok(kernel.governanceRuntime.policy.approvalOwnership.some((owner) => owner.id === "local_user_owner" && owner.status === "active_v1"));
  assert.equal(kernel.summary.auditEventTypes, 5);
  assert.equal(kernel.summary.policyPacks, 4);
  assert.equal(kernel.summary.adminRoles, 4);
  assert.equal(kernel.autonomyRuntime.autonomyRuntimeVersion, "autonomy-runtime-v1");
  assert.ok(kernel.autonomyRuntime.eventStream.events.some((event) => event.id === "resume_transition" && event.status === "active_v1"));
  assert.ok(kernel.autonomyRuntime.leases.policies.some((lease) => lease.id === "scheduler_tick_lease" && lease.status === "contract_ready"));
  assert.equal(kernel.runtimeEventStreamVersion, "runtime-event-stream-v1");
  assert.equal(kernel.summary.eventTypes, 6);
  assert.equal(kernel.summary.activeEventTypes, 5);
  assert.equal(kernel.summary.sequencedEvents, 0);
  assert.equal(kernel.summary.latestEventSequence, 0);
  assert.equal(kernel.summary.activeStreamTransports, 2);
  assert.equal(kernel.summary.jobLeasePolicies, 3);
  assert.equal(kernel.summary.resumeContracts, 4);
  assert.ok(kernel.kernelLoop.some((step) => step.id === "approval"));
  assert.equal(kernel.summary.activeLayers, kernel.summary.layers);
});

test("security runtime contract keeps secrets out of browser and prompts", () => {
  const runtime = serverModule.publicSecurityRuntime();

  assert.equal(runtime.securityRuntimeVersion, "security-runtime-v1");
  assert.equal(runtime.status, "security_contract_active");
  assert.equal(runtime.summary.browserExposedSecrets, 0);
  assert.equal(runtime.summary.promptExposedSecrets, 0);
  assert.equal(runtime.secretVault.grants.every((grant) => grant.exposedToBrowser === false), true);
  assert.equal(runtime.secretVault.grants.every((grant) => grant.exposedToPrompt === false), true);
  assert.ok(runtime.modelRouter.routes.some((route) => route.id === "browser_or_external_write" && route.approvalRequired));
  assert.ok(runtime.sandboxPolicy.boundaries.some((boundary) => boundary.id === "command" && boundary.status === "no_shell_tool_exposed"));
});

test("deployment runtime contract maps self-hosting without exposing env values", () => {
  const runtime = serverModule.publicDeploymentRuntime();

  assert.equal(runtime.deploymentRuntimeVersion, "deployment-runtime-v1");
  assert.equal(runtime.status, "deployment_contract_active");
  assert.equal(runtime.environmentContract.every((binding) => binding.valueExposed === false), true);
  assert.ok(runtime.packageUnits.some((unit) => unit.id === "api_server" && unit.status === "package_ready"));
  assert.ok(runtime.packageUnits.some((unit) => unit.id === "secret_vault" && unit.status === "contract_ready"));
  assert.ok(runtime.deploymentModes.some((mode) => mode.id === "single_host" && mode.status === "contract_ready"));
  assert.ok(runtime.releaseGates.some((gate) => gate.id === "external_writes_blocked" && gate.status === "ready"));
  assert.equal(runtime.summary.readyPackageUnits, 4);
  assert.equal(runtime.summary.readyReleaseGates, 3);
});

test("governance runtime contract maps audit and admin policy honestly", () => {
  const runtime = serverModule.publicGovernanceRuntime({
    agents: [],
    runs: [],
    versions: [],
    approvals: [],
    testRuns: [],
  });

  assert.equal(runtime.governanceRuntimeVersion, "governance-runtime-v1");
  assert.equal(runtime.status, "governance_contract_active");
  assert.ok(runtime.audit.eventTypes.some((event) => event.id === "run_executed"));
  assert.ok(runtime.admin.roles.some((role) => role.id === "owner" && role.status === "contract_ready"));
  assert.ok(runtime.policy.packs.some((pack) => pack.id === "read_only_connector" && pack.status === "active_v1"));
  assert.ok(runtime.policy.approvalOwnership.some((owner) => owner.id === "local_user_owner" && owner.status === "active_v1"));
  assert.equal(runtime.summary.exportReadyTypes, 0);
  assert.equal(runtime.summary.activePolicyPacks, 2);
});

test("autonomy runtime contract maps events, leases, retries, and resumes", () => {
  const runtime = serverModule.publicAutonomyRuntime({
    runs: [
      {
        status: "ready_to_resume",
        id: "run_1",
        agentName: "Meeting Booker Agent",
        startedAt: "2026-04-25T10:00:00.000Z",
        events: [{ label: "Draft invite", detail: "Ready", icon: "write" }],
        pendingActions: [{ status: "ready" }],
      },
    ],
  });

  assert.equal(runtime.autonomyRuntimeVersion, "autonomy-runtime-v1");
  assert.equal(runtime.status, "autonomy_contract_active");
  assert.ok(runtime.eventStream.events.some((event) => event.id === "run_created" && event.status === "active_v1"));
  assert.ok(runtime.eventStream.events.some((event) => event.id === "sse_snapshot_stream" && event.status === "active_v1"));
  assert.ok(runtime.eventStream.events.some((event) => event.id === "live_streaming_bus" && event.status === "planned"));
  assert.ok(runtime.leases.policies.some((lease) => lease.id === "scheduler_tick_lease" && lease.status === "contract_ready"));
  assert.ok(runtime.retries.policies.some((retry) => retry.id === "approval_resume_retry" && retry.status === "active_v1"));
  assert.ok(runtime.resumes.contracts.some((contract) => contract.id === "approval_resume" && contract.status === "active_v1"));
  assert.equal(runtime.eventLedger.runtimeEventLedgerVersion, "runtime-event-ledger-v1");
  assert.equal(runtime.eventLedger.status, "derived_sequence_active");
  assert.equal(runtime.eventLedger.latestSequence, 1);
  assert.equal(runtime.eventLedger.events[0].sequence, 1);
  assert.equal(runtime.eventStreamContract.runtimeEventStreamVersion, "runtime-event-stream-v1");
  assert.equal(runtime.eventStreamContract.status, "sse_snapshot_active");
  assert.equal(runtime.eventStreamContract.snapshotEvent.event, "runtime_snapshot");
  assert.equal(runtime.summary.activeStreamTransports, 2);
  assert.equal(runtime.summary.activeRuns, 1);
  assert.equal(runtime.summary.persistedEvents, 1);
  assert.equal(runtime.summary.sequencedEvents, 1);
});

test("runtime event stream exposes an SSE snapshot contract", () => {
  const stream = serverModule.publicRuntimeEventStream({
    runtimeEvents: [
      {
        id: "runtime_event_run_1_1",
        sequence: 1,
        runId: "run_1",
        eventIndex: 0,
        eventType: "run_created",
        label: "Run started",
        detail: "Loaded agent.",
        durable: true,
      },
    ],
  });

  assert.equal(stream.runtimeEventStreamVersion, "runtime-event-stream-v1");
  assert.equal(stream.status, "sse_snapshot_active");
  assert.equal(stream.endpoint, "/api/runtime-events/stream");
  assert.equal(stream.snapshotEvent.id, "1");
  assert.equal(stream.snapshotEvent.data.latestSequence, 1);
  assert.equal(stream.events.some((event) => event.id === "live_worker_push" && event.status === "planned"), true);
});

test("runtime event ledger exposes stable sequence records", () => {
  const ledger = serverModule.publicRuntimeEventLedger({
    runtimeEvents: [
      {
        id: "runtime_event_run_1_1",
        sequence: 1,
        runId: "run_1",
        eventIndex: 0,
        eventType: "run_created",
        label: "Run started",
        detail: "Loaded agent.",
        durable: true,
      },
      {
        id: "runtime_event_run_1_2",
        sequence: 2,
        runId: "run_1",
        eventIndex: 1,
        eventType: "tool_event_recorded",
        label: "Read calendar",
        detail: "Found busy blocks.",
        durable: true,
      },
    ],
  });

  assert.equal(ledger.runtimeEventLedgerVersion, "runtime-event-ledger-v1");
  assert.equal(ledger.status, "persisted_sequence_active");
  assert.equal(ledger.latestSequence, 2);
  assert.equal(ledger.nextSequence, 3);
  assert.equal(ledger.summary.persistedEvents, 2);
  assert.equal(ledger.events[0].sequence, 2);
});

test("test runner exposes customer-facing surface coverage separately from build console", () => {
  const runner = serverModule.publicTestRunner({
    testRuns: [
      {
        id: "testrun_1",
        startedAt: "2026-04-26T10:00:00.000Z",
        completedAt: "2026-04-26T10:00:05.000Z",
        summary: { total: 6, passed: 5, failed: 1 },
        results: [
          {
            area: "Product Surfaces",
            id: "command_workspace_foundation",
            label: "Command Workspace Foundation",
            status: "passed",
            detail: "ok",
            evidence: "ok",
            durationMs: 1,
          },
          {
            area: "Core Runtime",
            id: "api_health",
            label: "API Health",
            status: "passed",
            detail: "ok",
            evidence: "ok",
            durationMs: 1,
          },
          {
            area: "Agent Builder",
            id: "blueprint_generation",
            label: "Blueprint Generation",
            status: "passed",
            detail: "ok",
            evidence: "ok",
            durationMs: 1,
          },
          {
            area: "Core Runtime",
            id: "runtime_kernel",
            label: "Runtime Kernel",
            status: "passed",
            detail: "ok",
            evidence: "ok",
            durationMs: 1,
          },
          {
            area: "Integration Hub",
            id: "integration_hub_foundation",
            label: "Integration Hub Foundation",
            status: "failed",
            detail: "missing",
            evidence: "missing",
            durationMs: 1,
          },
          {
            area: "Account Safety",
            id: "account_hub_foundation",
            label: "Account Hub Foundation",
            status: "passed",
            detail: "ok",
            evidence: "ok",
            durationMs: 1,
          },
        ],
      },
    ],
  });

  assert.equal(runner.productSeparation.status, "preserved");
  assert.deepEqual(runner.productSeparation.internalSurfaces, ["build"]);
  assert.ok(runner.productSeparation.customerFacingSurfaces.includes("integrations"));
  assert.equal(runner.connectorCoverage.summary.ready, 0);
  assert.equal(runner.connectorCoverage.summary.partial > 0, true);
  assert.equal(runner.connectorCoverage.summary.blocked > 0, true);
  assert.equal(runner.scopeCoverage.summary.green, 0);
  assert.equal(runner.scopeCoverage.summary.needsAttention > 0, true);
  assert.equal(runner.scopeCoverage.summary.notRun, 0);
  assert.equal(runner.surfaceCoverage.summary.ready > 0, true);
  assert.equal(runner.surfaceCoverage.summary.partial, 0);
  assert.equal(runner.surfaceCoverage.summary.blocked, 0);
  assert.equal(runner.surfaceCoverage.summary.notRun > 0, true);
  assert.equal(runner.surfaceCoverage.surfaces.some((surface) => surface.id === "command" && surface.status === "ready"), true);
  assert.equal(runner.routeCoverage.summary.integrations > 0, true);
  assert.equal(runner.routeCoverage.summary.accounts > 0, true);
  assert.equal(runner.routeCoverage.summary.permissions > 0, true);
  assert.ok(
    runner.routeCoverage.routes.some(
      (route) =>
        route.surface === "integrations" &&
        route.id === "calendar" &&
        route.route === "#/integrations/calendar" &&
        route.recommendedProofScope === "integrations",
    ),
  );
  assert.ok(
    runner.routeCoverage.routes.some(
      (route) =>
        route.surface === "accounts" &&
        route.id === "calendar" &&
        route.route === "#/accounts/calendar" &&
        route.proofCheckIds.includes("account_workspace_focus"),
    ),
  );
  assert.ok(
    runner.routeCoverage.routes.some(
      (route) =>
        route.surface === "permissions" &&
        route.id === "browser" &&
        route.route === "#/permissions/browser" &&
        route.proofCheckIds.includes("approval_workspace_focus"),
    ),
  );
  assert.ok(
    runner.surfaceCoverage.surfaces.some(
      (surface) =>
        surface.id === "command" &&
        surface.proofCheckIds.includes("command_workspace_foundation") &&
        surface.proofCheckLabels.includes("Command Workspace Foundation") &&
        surface.recommendedAction.includes("Build Console"),
    ),
  );
  assert.equal(
    runner.surfaceCoverage.surfaces.some((surface) => surface.id === "integrations" && surface.status === "not_run"),
    true,
  );
  assert.equal(
    runner.surfaceCoverage.surfaces.some((surface) => surface.id === "accounts" && surface.status === "not_run"),
    true,
  );
  assert.equal(
    runner.connectorCoverage.families.some((family) => family.id === "calendar" && family.status === "partial"),
    true,
  );
  const agentsSurface = runner.surfaceCoverage.surfaces.find((surface) => surface.id === "agents");
  assert.ok(agentsSurface);
  assert.ok(agentsSurface.proofChecks.some((check) => check.id === "agents_workspace_foundation"));
  const inboxSurface = runner.surfaceCoverage.surfaces.find((surface) => surface.id === "inbox");
  assert.ok(inboxSurface);
  assert.ok(inboxSurface.proofChecks.some((check) => check.id === "inbox_workspace_foundation"));
  const timelineSurface = runner.surfaceCoverage.surfaces.find((surface) => surface.id === "timeline");
  assert.ok(timelineSurface);
  assert.ok(timelineSurface.proofChecks.some((check) => check.id === "timeline_workspace_foundation"));
  const permissionsSurface = runner.surfaceCoverage.surfaces.find((surface) => surface.id === "permissions");
  assert.ok(permissionsSurface);
  assert.ok(permissionsSurface.proofChecks.some((check) => check.id === "approval_workspace_routes"));
  assert.ok(permissionsSurface.proofChecks.some((check) => check.id === "approval_workspace_focus"));
  const integrationScope = runner.scopeCoverage.scopes.find((scope) => scope.id === "integrations");
  assert.ok(integrationScope);
  assert.equal(integrationScope.status, "needs_attention");
  assert.equal(integrationScope.recommendedSurface, "integrations");
  assert.ok(integrationScope.ownedSurfaceIds.includes("integrations"));
  assert.ok(integrationScope.ownedConnectorFamilyIds.includes("calendar"));
  const permissionsScope = runner.scopeCoverage.scopes.find((scope) => scope.id === "permissions");
  assert.ok(permissionsScope);
  assert.equal(permissionsScope.recommendedSurface, "permissions");
  assert.ok(permissionsScope.ownedSurfaceIds.includes("permissions"));
  assert.ok(permissionsScope.ownedConnectorFamilyIds.includes("browser"));
  const commandScope = runner.scopeCoverage.scopes.find((scope) => scope.id === "command");
  assert.ok(commandScope);
  assert.equal(commandScope.recommendedSurface, "command");
  assert.ok(commandScope.ownedSurfaceIds.includes("command"));
  const agentsScope = runner.scopeCoverage.scopes.find((scope) => scope.id === "agents");
  assert.ok(agentsScope);
  assert.equal(agentsScope.recommendedSurface, "agents");
  assert.ok(agentsScope.ownedSurfaceIds.includes("agents"));
  const inboxScope = runner.scopeCoverage.scopes.find((scope) => scope.id === "inbox");
  assert.ok(inboxScope);
  assert.equal(inboxScope.recommendedSurface, "inbox");
  assert.ok(inboxScope.ownedSurfaceIds.includes("inbox"));
  const timelineScope = runner.scopeCoverage.scopes.find((scope) => scope.id === "timeline");
  assert.ok(timelineScope);
  assert.equal(timelineScope.recommendedSurface, "timeline");
  assert.ok(timelineScope.ownedSurfaceIds.includes("timeline"));
  const productScope = runner.availableScopes.find((scope) => scope.id === "product");
  assert.ok(productScope);
  assert.equal(productScope.recommendedSurface, "command");
  assert.ok(productScope.ownedSurfaceIds.includes("permissions"));
});

test("test runner exposes release gate proof and historical deltas", () => {
  const runner = serverModule.publicTestRunner({
    testRuns: [
      {
        id: "testrun_latest",
        startedAt: "2026-04-26T01:00:00.000Z",
        completedAt: "2026-04-26T01:00:12.000Z",
        summary: { total: 3, passed: 2, failed: 1 },
        results: [
          {
            id: "runtime_kernel",
            label: "Runtime Kernel",
            area: "Core Runtime",
            status: "passed",
            detail: "Kernel ready.",
            evidence: "9/9 layers.",
            durationMs: 15,
          },
          {
            id: "npm_test_suite",
            label: "npm test",
            area: "Release Gates",
            status: "passed",
            detail: "Tests passed.",
            evidence: "ok",
            durationMs: 3200,
          },
          {
            id: "npm_build_suite",
            label: "npm run build",
            area: "Release Gates",
            status: "failed",
            detail: "Build failed.",
            evidence: "exit 1",
            durationMs: 4100,
          },
        ],
      },
      {
        id: "testrun_previous",
        startedAt: "2026-04-26T00:30:00.000Z",
        completedAt: "2026-04-26T00:30:10.000Z",
        summary: { total: 2, passed: 2, failed: 0 },
        results: [
          {
            id: "runtime_kernel",
            label: "Runtime Kernel",
            area: "Core Runtime",
            status: "passed",
            detail: "Kernel ready.",
            evidence: "9/9 layers.",
            durationMs: 15,
          },
          {
            id: "npm_test_suite",
            label: "npm test",
            area: "Release Gates",
            status: "passed",
            detail: "Tests passed.",
            evidence: "ok",
            durationMs: 2800,
          },
        ],
      },
    ],
  });

  assert.equal(runner.latestRun?.releaseGates.total, 2);
  assert.equal(runner.latestRun?.releaseGates.passed, 1);
  assert.equal(runner.latestRun?.releaseGates.failed, 1);
  assert.equal(runner.latestRun?.releaseGates.status, "needs_attention");
  assert.equal(runner.summary.previousRunRecorded, true);
  assert.equal(runner.summary.failedDelta, 1);
  assert.equal(runner.summary.passRateDelta, -33);
});

test("scheduler duplicate guard detects rapid repeat agent runs", () => {
  const recent = serverModule.recentRunForAgent(
    {
      runs: [
        {
          id: "run_recent",
          agentId: "agent_1",
          startedAt: "2026-04-25T20:59:40.000Z",
        },
      ],
    },
    "agent_1",
    "2026-04-25T20:59:55.000Z",
  );
  const old = serverModule.recentRunForAgent(
    {
      runs: [
        {
          id: "run_old",
          agentId: "agent_1",
          startedAt: "2026-04-25T20:58:00.000Z",
        },
      ],
    },
    "agent_1",
    "2026-04-25T20:59:55.000Z",
  );

  assert.equal(recent?.id, "run_recent");
  assert.equal(old, null);
});

test("executable test runner returns a green local run", async () => {
  const run = await serverModule.runExecutableTestSuite({
    accountConnections: [],
    testRuns: [],
  }, { includeReleaseGates: false });

  assert.ok(run.summary.total >= 8);
  assert.equal(run.summary.failed, 0);
  assert.equal(run.results.every((result) => result.status !== "failed"), true);
  assert.equal(run.results.filter((result) => result.area === "Release Gates").length, 0);
  assert.equal(
    run.results.some(
      (result) => result.id === "product_surface_separation" && result.area === "Product Surfaces",
    ),
    true,
  );
  assert.equal(
    run.results.some(
      (result) => result.id === "command_workspace_foundation" && result.area === "Product Surfaces",
    ),
    true,
  );
  assert.equal(
    run.results.some(
      (result) => result.id === "agents_workspace_foundation" && result.area === "Product Surfaces",
    ),
    true,
  );
  assert.equal(
    run.results.some(
      (result) => result.id === "inbox_workspace_foundation" && result.area === "Product Surfaces",
    ),
    true,
  );
  assert.equal(
    run.results.some(
      (result) => result.id === "approval_workspace_routes" && result.area === "Permissions",
    ),
    true,
  );
  assert.equal(
    run.results.some(
      (result) => result.id === "approval_workspace_focus" && result.area === "Permissions",
    ),
    true,
  );
  assert.equal(
    run.results.some(
      (result) => result.id === "account_workspace_focus" && result.area === "Account Safety",
    ),
    true,
  );
  assert.equal(
    run.results.some(
      (result) => result.id === "timeline_workspace_foundation" && result.area === "Product Surfaces",
    ),
    true,
  );
});

test("integration contracts expose connector, account, and runner readiness", async () => {
  const connectors = serverModule.publicConnectorsResponse();
  const accounts = serverModule.publicAccountsResponse({
    accountConnections: [],
    testRuns: [],
  });
  const runnerRun = await serverModule.runExecutableTestSuite({
    accountConnections: [],
    testRuns: [],
  }, { includeReleaseGates: false });
  const runner = serverModule.publicTestRunner({
    accountConnections: [],
    testRuns: [runnerRun],
  });

  assert.ok(connectors.connectors.some((connector) => connector.id === "local_calendar_demo"));
  assert.ok(accounts.providers.some((provider) => provider.id === "google_calendar"));
  assert.ok(runner.latestRun);
  assert.equal(runner.latestRun.summary.failed, 0);
  assert.ok(runner.latestRun.areas.some((area) => area.label === "Integration Hub"));
  assert.ok(runner.latestRun.checks.some((check) => check.id === "agents_workspace_foundation"));
  assert.ok(runner.latestRun.checks.some((check) => check.id === "command_workspace_foundation"));
  assert.ok(runner.latestRun.checks.some((check) => check.id === "inbox_workspace_foundation"));
  assert.ok(runner.latestRun.checks.some((check) => check.id === "timeline_workspace_foundation"));
  assert.ok(runner.latestRun.checks.some((check) => check.id === "approval_workspace_routes"));
  assert.ok(runner.latestRun.checks.some((check) => check.id === "approval_workspace_focus"));
  assert.ok(runner.latestRun.checks.some((check) => check.id === "connector_readiness_board"));
  assert.ok(runner.latestRun.checks.some((check) => check.id === "connector_readiness_catalog"));
  assert.ok(runner.latestRun.checks.some((check) => check.id === "connector_readiness_paths"));
  assert.ok(runner.latestRun.checks.some((check) => check.id === "account_workspace_routes"));
  assert.ok(runner.latestRun.checks.some((check) => check.id === "account_workspace_focus"));
  assert.ok(runner.latestRun.checks.some((check) => check.id === "workspace_route_mappings"));
  assert.ok(runner.latestRun.checks.some((check) => check.id === "product_surface_routes"));
  assert.ok(runner.latestRun.checks.some((check) => check.id === "product_surface_separation"));
  assert.ok(runner.latestRun.checks.some((check) => check.id === "approval_center_foundation"));
  assert.equal(runner.trend.latestStatus, "green");
  assert.ok(runner.coverage.checks >= 5);
  assert.equal(runner.summary.latestFailedChecks, 0);
  assert.equal(runner.summary.latestPassRate > 0, true);
  assert.equal(runner.connectorCoverage.summary.partial >= 1, true);
  assert.ok(runner.connectorCoverage.families.some((family) => family.id === "calendar"));
  assert.ok(runner.connectorCoverage.families.every((family) => typeof family.detail === "string"));
  assert.ok(runner.routeCoverage.routes.some((route) => route.surface === "integrations" && route.id === "calendar"));
  assert.ok(runner.routeCoverage.routes.some((route) => route.surface === "accounts" && route.id === "calendar"));
  assert.ok(runner.routeCoverage.routes.some((route) => route.surface === "permissions" && route.id === "browser"));
  assert.ok(runner.routeCoverage.routes.every((route) => typeof route.detail === "string"));
});

test("approval center mirrors permission-focused readiness routes", async () => {
  const runnerRun = await serverModule.runExecutableTestSuite({
    accountConnections: [],
    testRuns: [],
  }, { includeReleaseGates: false });
  const approvalCenter = serverModule.publicApprovalCenter({
    accountConnections: [],
    testRuns: [runnerRun],
    approvals: [],
    runs: [],
  });

  assert.equal(approvalCenter.approvalCenterRuntimeVersion, "approval-center-v1");
  assert.ok(Array.isArray(approvalCenter.workspaceRoutes));
  assert.ok(approvalCenter.workspaceRoutes.some((route) => route.id === "browser"));
  assert.ok(approvalCenter.workspaceRoutes.every((route) => route.recommendedSurface === "permissions"));
  assert.ok(
    approvalCenter.workspaceRoutes.every((route) => route.workspaceRoute === `#/permissions/${route.id}`),
  );
  assert.ok(
    approvalCenter.workspaceRoutes.every(
      (route) =>
        route.customerValue.length > 20 &&
        route.safetyBoundary.length > 20 &&
        route.nextUnlock.length > 0 &&
        Array.isArray(route.unlockExamples),
    ),
  );
  assert.equal(approvalCenter.proofLane?.id, "permissions");
  assert.equal(approvalCenter.proofLane?.label, "Permissions workspace");
  assert.equal(typeof approvalCenter.proofLane?.description, "string");
});

test("account hub exposes focusable onboarding workspace routes", async () => {
  const runnerRun = await serverModule.runExecutableTestSuite({
    accountConnections: [],
    testRuns: [],
  }, { includeReleaseGates: false });
  const accountHub = serverModule.publicAccountHub({
    accountConnections: [],
    testRuns: [runnerRun],
  });

  assert.ok(Array.isArray(accountHub.workspaceRoutes));
  assert.ok(accountHub.workspaceRoutes.some((route) => route.id === "calendar"));
  assert.ok(accountHub.workspaceRoutes.every((route) => route.recommendedSurface === "accounts"));
  assert.ok(accountHub.workspaceRoutes.every((route) => route.workspaceRoute === `#/accounts/${route.id}`));
  assert.ok(
    accountHub.workspaceRoutes.every(
      (route) =>
        route.customerValue.length > 20 &&
        route.safetyBoundary.length > 20 &&
        route.nextUnlock.length > 0 &&
        route.unlockExamples.length > 0,
    ),
  );
});

test("integration hub contract exposes readiness families and checklist", async () => {
  const runnerRun = await serverModule.runExecutableTestSuite({
    accountConnections: [],
    testRuns: [],
  }, { includeReleaseGates: false });
  const integrationHub = serverModule.publicIntegrationHub({
    accountConnections: [],
    testRuns: [runnerRun],
  });

  assert.equal(integrationHub.integrationHubRuntimeVersion, "integration-hub-v1");
  assert.ok(integrationHub.families.some((family) => family.id === "calendar"));
  assert.ok(integrationHub.journeys.some((journey) => journey.id === "calendar_to_action"));
  assert.ok(integrationHub.checklist.some((item) => item.id === "local_proof" && item.status === "ready"));
  assert.ok(integrationHub.readinessBoard.some((item) => item.id === "calendar"));
  assert.ok(Array.isArray(integrationHub.readinessPlans));
  assert.equal(integrationHub.latestProof?.summary.failed, 0);
  assert.equal(integrationHub.calendarOAuthSandbox.calendarOAuthSandboxRuntimeVersion, "calendar-oauth-sandbox-v1");
  assert.equal(integrationHub.calendarWriteSandbox.calendarWriteSandboxRuntimeVersion, "calendar-write-sandbox-v1");
  assert.ok(integrationHub.checklist.some((item) => item.id === "calendar_oauth_sandbox" && item.status === "ready"));
  assert.ok(integrationHub.checklist.some((item) => item.id === "calendar_write_approval_contract" && item.status === "ready"));
  const calendarFamily = integrationHub.families.find((family) => family.id === "calendar");
  assert.ok(calendarFamily);
  assert.equal(calendarFamily.proofStatus, "ready");
  assert.ok(Array.isArray(calendarFamily.blockers));
  const calendarBoard = integrationHub.readinessBoard.find((item) => item.id === "calendar");
  assert.ok(calendarBoard);
  assert.equal(calendarBoard.recommendedSurface, "accounts");
  assert.equal(calendarBoard.recommendedRoute, "#/accounts");
  assert.equal(calendarBoard.workspaceRoute, "#/integrations/calendar");
  assert.equal(calendarBoard.recommendedSurfaceStatus, "ready");
  assert.equal(calendarBoard.recommendedSurfaceLabel, "Accounts");
  assert.equal(typeof calendarBoard.recommendedSurfaceDetail, "string");
  assert.equal(typeof calendarBoard.customerValue, "string");
  assert.equal(typeof calendarBoard.safetyBoundary, "string");
  assert.ok(calendarBoard.unlockExamples.length >= 1);
  const calendarPlan = integrationHub.readinessPlans.find((plan) => plan.id === "calendar");
  assert.ok(calendarPlan);
  assert.equal(calendarPlan.recommendedSurface, "accounts");
  assert.equal(calendarPlan.workspaceRoute, "#/integrations/calendar");
  assert.equal(calendarPlan.planSteps.length >= 3, true);
  assert.equal(calendarPlan.planSteps.every((step) => typeof step.route === "string" && step.route.startsWith("#/")), true);
  assert.equal(calendarPlan.proofSources.some((source) => source.id === "calendar_write_approval_contract"), true);
  assert.equal(integrationHub.summary.stagedProviders >= 1, true);
  assert.equal(integrationHub.summary.proofChecksPassing, integrationHub.latestProof?.summary.passed ?? 0);
  assert.equal(integrationHub.summary.readinessBoardStagedNext >= 1, true);
  assert.equal(integrationHub.summary.readyProductSurfaces >= 1, true);
  assert.equal(integrationHub.summary.customerFacingSurfaces, 7);
  assert.equal(integrationHub.readinessBoard.length, integrationHub.families.length);
  assert.equal(integrationHub.readinessPlans.length, integrationHub.families.length);
  assert.equal(integrationHub.surfaceCoverage.surfaces.some((surface) => surface.id === "accounts" && surface.route === "#/accounts"), true);
  assert.equal(integrationHub.productSeparation.status, "preserved");
  assert.equal(calendarPlan.recommendedProofScope, "accounts");
  assert.equal(calendarPlan.recommendedProofLabel, "Accounts onboarding");
  assert.equal(calendarPlan.recommendedProofStatus, "green");
  assert.ok(integrationHub.checklist.some((item) => item.id === "product_surface_separation" && item.status === "ready"));
});

test("account hub contract exposes provider onboarding families and proof", async () => {
  const runnerRun = await serverModule.runExecutableTestSuite({
    accountConnections: [],
    testRuns: [],
  }, { includeReleaseGates: false });
  const accountHub = serverModule.publicAccountHub({
    accountConnections: [],
    testRuns: [runnerRun],
  });

  assert.equal(accountHub.accountHubRuntimeVersion, "account-hub-v1");
  assert.equal(accountHub.summary.totalProviders >= 6, true);
  assert.ok(accountHub.families.some((family) => family.id === "calendar_accounts"));
  assert.ok(accountHub.checklist.some((item) => item.id === "latest_proof" && item.status === "ready"));
  assert.equal(accountHub.providers.every((provider) => provider.readinessStage === "staged"), true);
  assert.ok(accountHub.workspaceRoutes.some((route) => route.id === "calendar"));
  assert.equal(accountHub.workspaceRoutes.every((route) => route.recommendedSurface === "accounts"), true);
  assert.equal(accountHub.workspaceRoutes.every((route) => route.workspaceRoute === `#/accounts/${route.id}`), true);
});

test("approval center contract exposes the permissions surface foundation and proof", async () => {
  const runnerRun = await serverModule.runExecutableTestSuite({
    accountConnections: [],
    testRuns: [],
    approvals: [],
    runs: [],
  }, { includeReleaseGates: false });
  const approvalCenter = serverModule.publicApprovalCenter({
    accountConnections: [],
    testRuns: [runnerRun],
    approvals: [
      {
        id: "approval_1",
        runId: "run_1",
        agentId: "agent_1",
        agentName: "Meeting Booker Agent",
        title: "Approve event send",
        summary: "Send the drafted invite after review.",
        source: "policy",
        tool: "calendar_send_invite",
        actionId: "action_1",
        actionType: "send_calendar_invite_demo",
        status: "pending",
        createdAt: "2026-04-26T02:00:00.000Z",
        resolvedAt: null,
      },
    ],
    runs: [
      {
        id: "run_1",
        agentId: "agent_1",
        agentName: "Meeting Booker Agent",
        status: "ready_to_resume",
        startedAt: "2026-04-26T02:00:00.000Z",
        completedAt: null,
        events: [{ label: "Draft invite", detail: "Ready for approval.", icon: "write" }],
        finalOutput: "Drafted a meeting invite and paused for approval.",
        pendingActions: [
          {
            id: "action_1",
            type: "send_calendar_invite_demo",
            title: "Send draft invite",
            description: "Ready to send after approval.",
            status: "ready",
            connector: "local_calendar_demo",
            tool: "calendar_send_invite",
            artifactId: "artifact_1",
            approvalRequired: true,
            result: null,
            createdAt: "2026-04-26T02:00:00.000Z",
            updatedAt: "2026-04-26T02:00:00.000Z",
          },
        ],
        policyChecks: [
          {
            tool: "calendar_send_invite",
            displayName: "Calendar Send Invite",
            risk: "high",
            permissions: ["calendar.write"],
            decision: "needs_approval",
            reason: "External sends require explicit approval.",
            approvalRules: ["Ask before sending external messages"],
            input: { eventId: "artifact_1" },
          },
        ],
      },
    ],
  });

  assert.equal(approvalCenter.approvalCenterRuntimeVersion, "approval-center-v1");
  assert.equal(approvalCenter.summary.pendingApprovals, 1);
  assert.equal(approvalCenter.summary.readyFamilies >= 1, true);
  assert.ok(approvalCenter.families.some((family) => family.id === "runtime_policy"));
  assert.ok(approvalCenter.checklist.some((item) => item.id === "latest_proof" && item.status === "ready"));
  assert.equal(approvalCenter.latestRun?.pendingActions, 1);
  assert.equal(approvalCenter.latestRun?.policyChecks, 1);
});

test("roadmap moves from alpha packaging into real connector alpha", () => {
  const roadmap = serverModule.publicProductRoadmap();
  const realConnectorPhase = roadmap.phases.find((phase) => phase.id === "phase_3_real_connector_alpha");

  assert.equal(roadmap.currentPhaseId, "phase_3_real_connector_alpha");
  assert.equal(roadmap.phases.find((phase) => phase.id === "phase_2_alpha_product")?.status, "complete");
  assert.equal(realConnectorPhase?.progress, 64);
  assert.ok(realConnectorPhase?.milestones.some((milestone) => milestone.label === "Google Calendar read-only" && milestone.status === "done"));
  assert.ok(realConnectorPhase?.milestones.some((milestone) => milestone.label === "Google Calendar OAuth sandbox" && milestone.status === "done"));
  assert.ok(realConnectorPhase?.milestones.some((milestone) => milestone.label === "Approval-gated calendar write" && milestone.status === "done"));
  assert.ok(roadmap.activePhases.some((phase) => phase.id === "phase_4_runtime_autonomy"));
  assert.ok(roadmap.phases.some((phase) => phase.id === "phase_7_open_source_launch"));
  assert.ok(roadmap.phases.some((phase) => phase.id === "phase_8_public_demo_website"));
  assert.ok(roadmap.phases.some((phase) => phase.id === "phase_9_contributor_ecosystem"));
  const openSourceLaunchPhase = roadmap.phases.find((phase) => phase.id === "phase_7_open_source_launch");
  assert.equal(openSourceLaunchPhase?.status, "in_progress");
  assert.equal(openSourceLaunchPhase?.progress, 80);
  assert.ok(
    openSourceLaunchPhase?.milestones.some(
      (milestone) => milestone.label === "Contribution and security docs" && milestone.status === "done",
    ),
  );
  assert.equal(roadmap.nextBuild.label, "Token vault and disabled write endpoint");
  assert.equal(roadmap.nextBuild.status, "current");
});

test("portfolio pack explains the product without making messaging a core dependency", async () => {
  const runnerRun = await serverModule.runExecutableTestSuite({
    accountConnections: [],
    testRuns: [],
  }, { includeReleaseGates: false });
  const pack = serverModule.publicPortfolioPack({
    accountConnections: [],
    testRuns: [runnerRun],
  });

  assert.equal(pack.portfolioPackRuntimeVersion, "portfolio-pack-v1");
  assert.equal(pack.proofStats.alphaProductProgress, 100);
  assert.equal(pack.proofStats.currentPhase, "Real Connector Alpha");
  assert.ok(pack.proofLoop.some((item) => item.label === "Approve"));
  assert.ok(pack.architectureLayers.some((item) => item.label === "Connector SDK"));
  const messagingBoundary = pack.boundaries.find((item) => item.label === "Messaging connectors");
  assert.ok(messagingBoundary);
  assert.equal(messagingBoundary.status, "optional");
});

test("calendar read sandbox is read-only and does not touch external accounts", async () => {
  const sandbox = serverModule.publicCalendarReadSandbox({
    accountConnections: [],
    testRuns: [],
  });

  assert.equal(sandbox.calendarReadSandboxRuntimeVersion, "calendar-read-sandbox-v1");
  assert.equal(sandbox.status, "ready");
  assert.equal(sandbox.externalAccountTouched, false);
  assert.equal(sandbox.readContract.writeActionsEnabled, false);
  assert.equal(sandbox.scopePlan.selectedScope, "https://www.googleapis.com/auth/calendar.events.readonly");
  assert.ok(sandbox.scopePlan.blockedWriteScopes.includes("https://www.googleapis.com/auth/calendar.events"));
  assert.ok(sandbox.availabilityPreview.freeSlots.length > 0);
  assert.equal(sandbox.setupChecklist.every((item) => item.status === "ready"), true);
});

test("calendar OAuth sandbox is config-aware without touching Google or exposing secrets", async () => {
  const sandbox = serverModule.publicCalendarOAuthSandbox({
    accountConnections: [],
    testRuns: [],
  });

  assert.equal(sandbox.calendarOAuthSandboxRuntimeVersion, "calendar-oauth-sandbox-v1");
  assert.equal(sandbox.mode, "oauth_sandbox_boundary");
  assert.equal(sandbox.liveOAuthStarted, false);
  assert.equal(sandbox.externalAccountTouched, false);
  assert.equal(sandbox.tokenStored, false);
  assert.equal(sandbox.exposesSecretsToClient, false);
  assert.equal(sandbox.scopeBoundary.selectedScope, "https://www.googleapis.com/auth/calendar.events.readonly");
  assert.equal(sandbox.scopeBoundary.writeActionsEnabled, false);
  assert.equal(sandbox.config.envRequirements.length, 3);
  assert.equal(sandbox.config.envRequirements.every((item) => !("value" in item)), true);
  assert.equal(sandbox.safetyChecklist.every((item) => item.status === "ready"), true);
  assert.ok(sandbox.consentStages.some((stage) => stage.id === "exchange_server_side"));
});

test("calendar write approval contract stays locked behind approval, vaulting, and audit", async () => {
  const sandbox = serverModule.publicCalendarWriteSandbox({
    accountConnections: [],
    testRuns: [],
  });

  assert.equal(sandbox.calendarWriteSandboxRuntimeVersion, "calendar-write-sandbox-v1");
  assert.equal(sandbox.status, "contract_ready");
  assert.equal(sandbox.mode, "approval_gated_write_contract");
  assert.equal(sandbox.approvalRequired, true);
  assert.equal(sandbox.liveWriteExecuted, false);
  assert.equal(sandbox.externalAccountTouched, false);
  assert.equal(sandbox.tokenStored, false);
  assert.equal(sandbox.tokenVaultReady, false);
  assert.equal(sandbox.writeScopePlan.currentScopeAllowsWrite, false);
  assert.equal(sandbox.writeScopePlan.scopeEscalationRequiresApproval, true);
  assert.equal(sandbox.approvalContract.payloadPreviewRequired, true);
  assert.equal(sandbox.approvalContract.auditEventRequired, true);
  assert.equal(sandbox.approvalContract.canAutoSend, false);
  assert.ok(sandbox.blockedUntil.some((item) => item.includes("Encrypted token vault")));
  assert.equal(sandbox.safetyChecklist.every((item) => item.status !== "blocked"), true);
});

test("OpenAI live test contract is explicit and does not call API without a key", async () => {
  const status = serverModule.publicOpenAiLiveTest({
    accountConnections: [],
    testRuns: [],
    openAiLiveTests: [],
  });
  const run = await serverModule.runOpenAiLiveTest();

  assert.equal(status.openAiLiveTestRuntimeVersion, "openai-live-test-v1");
  assert.equal(status.connected, false);
  assert.equal(status.safety.liveApiCallRequiresUserClick, true);
  assert.equal(run.status, "needs_key");
  assert.equal(run.liveCallMade, false);
  assert.equal(run.fallbackBlueprint.name, "Meeting Booker Agent");
});

test("executable runner validates provider unlock alignment", async () => {
  const run = await serverModule.runExecutableTestSuite({
    accountConnections: [],
    testRuns: [],
  }, { includeReleaseGates: false });

  const check = run.results.find((result) => result.id === "provider_unlock_map");
  assert.ok(check);
  assert.equal(check.status, "passed");

  const calendarSandboxCheck = run.results.find((result) => result.id === "calendar_read_sandbox");
  assert.ok(calendarSandboxCheck);
  assert.equal(calendarSandboxCheck.status, "passed");

  const calendarOAuthSandboxCheck = run.results.find((result) => result.id === "calendar_oauth_sandbox");
  assert.ok(calendarOAuthSandboxCheck);
  assert.equal(calendarOAuthSandboxCheck.status, "passed");

  const calendarWriteSandboxCheck = run.results.find((result) => result.id === "calendar_write_approval_contract");
  assert.ok(calendarWriteSandboxCheck);
  assert.equal(calendarWriteSandboxCheck.status, "passed");

  const runtimeKernelCheck = run.results.find((result) => result.id === "runtime_kernel");
  assert.ok(runtimeKernelCheck);
  assert.equal(runtimeKernelCheck.status, "passed");

  const accountHubCheck = run.results.find((result) => result.id === "account_hub_foundation");
  assert.ok(accountHubCheck);
  assert.equal(accountHubCheck.status, "passed");
});

test("explicit agent patch updates editable fields and bumps version", () => {
  const now = "2026-04-25T00:00:00.000Z";
  const agent = {
    id: "agent_test",
    name: "Launch Monitor",
    goal: "Find launches.",
    trigger: "Every day at 8:00 AM",
    tools: ["Web search", "Memory"],
    steps: ["Search", "Rank"],
    approvals: ["Ask before sending external messages."],
    output: "A short digest.",
    memory: ["Prefer concise output."],
    instructions: [],
    version: 2,
    createdAt: now,
    updatedAt: now,
    status: "draft",
  };

  const patched = serverModule.applyAgentPatch(agent, {
    summary: "Manual editor save.",
    changes: {
      goal: "Find launches and rank the highest-signal ones.",
      trigger: "Every weekday at 7:30 AM",
      tools: ["Web search", "Page reader", "Memory"],
      steps: ["Search", "Open sources", "Rank", "Write digest"],
      approvals: ["Ask before sending any external message."],
      output: "A ranked morning digest.",
      memory: ["Prefer concise output.", "Prioritize products with clear GTM motion."],
    },
  });

  assert.equal(patched.version, 3);
  assert.equal(patched.goal, "Find launches and rank the highest-signal ones.");
  assert.equal(patched.trigger, "Every weekday at 7:30 AM");
  assert.deepEqual(patched.tools, ["Web search", "Page reader", "Memory"]);
  assert.deepEqual(patched.steps, ["Search", "Open sources", "Rank", "Write digest"]);
  assert.deepEqual(patched.memory, ["Prefer concise output.", "Prioritize products with clear GTM motion."]);
});

test("test runner history is sorted newest first", async () => {
  const older = {
    id: "testrun_older",
    runtimeVersion: "test-center-v1",
    startedAt: "2026-04-24T00:00:00.000Z",
    completedAt: "2026-04-24T00:00:03.000Z",
    status: "passed",
    summary: {
      total: 2,
      passed: 2,
      localFallback: 0,
      needsKey: 0,
      failed: 0,
      runnableNow: 2,
    },
    results: [
      {
        id: "api_health",
        area: "Core Runtime",
        label: "API Health",
        status: "passed",
        detail: "Runtime versions are exposed.",
        evidence: "tool-runtime-v1",
        durationMs: 4,
      },
      {
        id: "connector_sdk",
        area: "Integration Hub",
        label: "Connector SDK",
        status: "passed",
        detail: "Connector manifests validate.",
        evidence: "7 manifests",
        durationMs: 7,
      },
    ],
  };
  const newer = {
    ...older,
    id: "testrun_newer",
    startedAt: "2026-04-25T00:01:00.000Z",
    completedAt: "2026-04-25T00:01:03.000Z",
  };

  const runner = serverModule.publicTestRunner({
    accountConnections: [],
    testRuns: [older, newer],
  });

  assert.equal(runner.latestRun.id, "testrun_newer");
  assert.deepEqual(
    runner.history.map((run) => run.id).slice(0, 2),
    ["testrun_newer", older.id],
  );
  assert.equal(runner.trend.greenStreak, 2);
  assert.equal(runner.coverage.lastCompletedAt, "2026-04-25T00:01:03.000Z");
  assert.equal(runner.summary.previousRunRecorded, true);
  assert.equal(runner.summary.passRateDelta, 0);
});

test("executable test runner can scope runs to integrations without release gates", async () => {
  const scopedRun = await serverModule.runExecutableTestSuite(
    {
      accountConnections: [],
      testRuns: [],
    },
    { scope: "integrations" },
  );

  assert.equal(scopedRun.scope, "integrations");
  assert.equal(scopedRun.scopeLabel, "Integration hub");
  assert.equal(scopedRun.results.some((result) => result.id === "connector_sdk"), true);
  assert.equal(scopedRun.results.some((result) => result.id === "connector_readiness_catalog"), true);
  assert.equal(scopedRun.results.some((result) => result.id === "calendar_oauth_sandbox"), true);
  assert.equal(scopedRun.results.some((result) => result.area === "Release Gates"), false);
  assert.equal(scopedRun.results.some((result) => result.id === "runtime_kernel"), false);
});

test("executable test runner can scope runs to permissions without release gates", async () => {
  const scopedRun = await serverModule.runExecutableTestSuite(
    {
      accountConnections: [],
      testRuns: [],
    },
    { scope: "permissions" },
  );

  assert.equal(scopedRun.scope, "permissions");
  assert.equal(scopedRun.scopeLabel, "Permissions workspace");
  assert.equal(scopedRun.results.some((result) => result.id === "approval_center_foundation"), true);
  assert.equal(scopedRun.results.some((result) => result.id === "approval_workspace_routes"), true);
  assert.equal(scopedRun.results.some((result) => result.id === "governance_runtime_contract"), true);
  assert.equal(scopedRun.results.some((result) => result.id === "calendar_oauth_sandbox"), false);
  assert.equal(scopedRun.results.some((result) => result.area === "Release Gates"), false);
});

test("executable test runner exposes page-owned scopes without release gates", async () => {
  const commandRun = await serverModule.runExecutableTestSuite(
    {
      accountConnections: [],
      testRuns: [],
    },
    { scope: "command" },
  );
  assert.equal(commandRun.scope, "command");
  assert.equal(commandRun.scopeLabel, "Command workspace");
  assert.equal(commandRun.results.some((result) => result.id === "command_workspace_foundation"), true);
  assert.equal(commandRun.results.some((result) => result.id === "product_surface_routes"), true);
  assert.equal(commandRun.results.some((result) => result.area === "Release Gates"), false);

  const agentsRun = await serverModule.runExecutableTestSuite(
    {
      accountConnections: [],
      testRuns: [],
    },
    { scope: "agents" },
  );
  assert.equal(agentsRun.scope, "agents");
  assert.equal(agentsRun.scopeLabel, "Agents workspace");
  assert.equal(agentsRun.results.some((result) => result.id === "agents_workspace_foundation"), true);
  assert.equal(agentsRun.results.some((result) => result.id === "calendar_demo_flow"), false);

  const inboxRun = await serverModule.runExecutableTestSuite(
    {
      accountConnections: [],
      testRuns: [],
    },
    { scope: "inbox" },
  );
  assert.equal(inboxRun.scope, "inbox");
  assert.equal(inboxRun.scopeLabel, "Inbox workspace");
  assert.equal(inboxRun.results.some((result) => result.id === "inbox_workspace_foundation"), true);
  assert.equal(inboxRun.results.some((result) => result.id === "account_safety"), true);

  const timelineRun = await serverModule.runExecutableTestSuite(
    {
      accountConnections: [],
      testRuns: [],
    },
    { scope: "timeline" },
  );
  assert.equal(timelineRun.scope, "timeline");
  assert.equal(timelineRun.scopeLabel, "Timeline workspace");
  assert.equal(timelineRun.results.some((result) => result.id === "timeline_workspace_foundation"), true);
  assert.equal(timelineRun.results.some((result) => result.id === "autonomy_runtime_contract"), true);
  assert.equal(timelineRun.results.some((result) => result.area === "Release Gates"), false);
});

test("test runner can filter history by scope", () => {
  const fullRun = {
    id: "testrun_full",
    runtimeVersion: "test-center-v1",
    scope: "full",
    scopeLabel: "Full automation",
    startedAt: "2026-04-24T00:00:00.000Z",
    completedAt: "2026-04-24T00:00:03.000Z",
    status: "passed",
    summary: {
      total: 1,
      passed: 1,
      localFallback: 0,
      needsKey: 0,
      failed: 0,
      runnableNow: 1,
    },
    results: [
      {
        id: "api_health",
        area: "Core Runtime",
        label: "API Health",
        status: "passed",
        detail: "Runtime versions are exposed.",
        evidence: "tool-runtime-v1",
        durationMs: 4,
      },
    ],
  };
  const accountRun = {
    ...fullRun,
    id: "testrun_accounts",
    scope: "accounts",
    scopeLabel: "Accounts onboarding",
    startedAt: "2026-04-25T00:01:00.000Z",
    completedAt: "2026-04-25T00:01:03.000Z",
    results: [
      {
        id: "account_hub_foundation",
        area: "Account Safety",
        label: "Account Hub Foundation",
        status: "passed",
        detail: "Account onboarding is mapped.",
        evidence: "4 families",
        durationMs: 7,
      },
    ],
  };

  const runner = serverModule.publicTestRunner(
    {
      accountConnections: [],
      testRuns: [fullRun, accountRun],
    },
    { scope: "accounts" },
  );

  assert.equal(runner.currentScope, "accounts");
  assert.equal(runner.latestRun.id, "testrun_accounts");
  assert.deepEqual(runner.history.map((run) => run.id), ["testrun_accounts"]);
  assert.equal(runner.availableScopes.some((scope) => scope.id === "integrations"), true);
});

test("integration hub exposes selectable family workspace mappings", () => {
  const integrationHub = serverModule.publicIntegrationHub({
    agents: [],
    runs: [],
    versions: [],
    approvals: [],
    inbox: [],
    accountConnections: [],
    testRuns: [],
    openAiLiveTests: [],
  });

  assert.ok(integrationHub.families.length >= 5);
  assert.equal(
    integrationHub.families.every(
      (family) =>
        Array.isArray(family.connectorIds) &&
        family.connectorIds.length > 0 &&
        Array.isArray(family.proofCheckIds) &&
        family.proofCheckIds.length > 0,
    ),
    true,
  );
  assert.equal(
    integrationHub.readinessBoard.every((item) => {
      const family = integrationHub.families.find((candidate) => candidate.id === item.id);
      return (
        Boolean(family) &&
        item.connectorIds.length === family.connectorIds.length &&
        item.proofCheckIds.length === family.proofCheckIds.length &&
        item.recommendedRoute.startsWith("#/") &&
        item.workspaceRoute === `#/integrations/${item.id}`
      );
    }),
    true,
  );
  assert.equal(
    integrationHub.readinessPlans.every((plan) => {
      const family = integrationHub.families.find((candidate) => candidate.id === plan.id);
      return (
        Boolean(family) &&
        plan.connectorIds.length === family.connectorIds.length &&
        Array.isArray(plan.providerIds) &&
        plan.planSteps.length >= 3 &&
        plan.workspaceRoute === `#/integrations/${plan.id}`
      );
    }),
    true,
  );
  assert.equal(integrationHub.connectorCatalog.length, integrationHub.connectors.length);
  assert.equal(
    integrationHub.connectorCatalog.every(
      (connector) =>
        connector.familyId.length > 0 &&
        connector.recommendedRoute.startsWith("#/") &&
        connector.workspaceRoute === `#/${connector.recommendedSurface}/${connector.familyId}` &&
        connector.proofCheckIds.length > 0,
    ),
    true,
  );
});

test("account hub routes still mirror integration hub account guidance", () => {
  const db = {
    agents: [],
    runs: [],
    versions: [],
    approvals: [],
    inbox: [],
    accountConnections: [],
    testRuns: [],
    openAiLiveTests: [],
  };
  const integrationHub = serverModule.publicIntegrationHub(db);
  const accountHub = serverModule.publicAccountHub(db);
  const expectedAccountRoutes = integrationHub.readinessBoard.filter((item) => item.recommendedSurface === "accounts");

  assert.equal(accountHub.workspaceRoutes.length, expectedAccountRoutes.length);
  assert.equal(
    accountHub.workspaceRoutes.every((route) =>
      expectedAccountRoutes.some(
        (item) =>
          item.id === route.id &&
          item.nextUnlock === route.nextUnlock &&
          item.safetyBoundary === route.safetyBoundary &&
          route.workspaceRoute === `#/accounts/${route.id}`,
      ),
    ),
    true,
  );
});
