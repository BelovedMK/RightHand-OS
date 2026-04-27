import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  Activity,
  Bot,
  CalendarClock,
  Check,
  ChevronRight,
  CirclePlay,
  FileText,
  History,
  Eye,
  Globe2,
  Inbox,
  KeyRound,
  Layers3,
  MessageSquareText,
  Pause,
  PlugZap,
  Plus,
  Power,
  Radar,
  Save,
  Search,
  ShieldCheck,
  ShieldQuestion,
  Sparkles,
  Wand2,
} from "lucide-react";
import "./styles.css";

type AgentBlueprint = {
  name: string;
  goal: string;
  trigger: string;
  tools: string[];
  steps: string[];
  approvals: string[];
  output: string;
};

type RunEvent = {
  label: string;
  detail: string;
  icon: "search" | "read" | "rank" | "write" | "done";
};

type BlueprintResponse = {
  blueprint: AgentBlueprint;
  source: "openai" | "local";
  model?: string;
  note?: string;
};

type SavedAgent = AgentBlueprint & {
  id: string;
  status: "draft" | "active" | "paused";
  memory: string[];
  instructions: string[];
  version: number;
  createdAt: string;
  updatedAt: string;
};

type AgentVersion = {
  id: string;
  agentId: string;
  version: number;
  changeSummary: string;
  createdAt: string;
};

type AgentRun = {
  id: string;
  agentId: string | null;
  agentName: string;
  status: "completed" | "waiting_approval" | "ready_to_resume" | "blocked";
  startedAt: string;
  completedAt: string | null;
  events: RunEvent[];
  finalOutput: string;
  artifacts?: RunArtifact[];
  pendingActions?: PendingAction[];
  capabilityPlan?: CapabilityPlan;
  executionPlan?: ExecutionPlan;
  toolCalls?: ToolCall[];
  toolRuntimeVersion?: string;
  policyChecks?: PolicyCheck[];
  policyRuntimeVersion?: string;
  actionRuntimeVersion?: string;
  connectorRuntimeVersion?: string;
  capabilityRuntimeVersion?: string;
  browserRuntimeVersion?: string;
  executionPlanRuntimeVersion?: string;
};

type RunArtifact = {
  id: string;
  type: "calendar_invite" | string;
  title: string;
  status: "draft" | "ready" | "blocked" | "sent_demo" | "completed_demo" | string;
  fields: Record<string, string>;
  createdAt: string;
  updatedAt: string;
};

type PendingAction = {
  id: string;
  type: string;
  title: string;
  description: string;
  status: "draft" | "waiting_approval" | "ready" | "blocked" | "completed_demo" | string;
  connector?: string;
  tool: string;
  artifactId?: string;
  approvalRequired: boolean;
  result: string | null;
  createdAt: string;
  updatedAt: string;
};

type ToolCall = {
  tool: string;
  input: Record<string, unknown>;
  status: "completed" | "failed" | string;
  output?: unknown;
};

type ToolDefinition = {
  name: string;
  connector: string;
  displayName: string;
  description: string;
  risk: "low" | "medium" | "high" | string;
  permissions: string[];
  inputSchema: unknown;
  outputSchema: unknown;
};

type ConnectorDefinition = {
  id: string;
  displayName: string;
  mode: "built_in" | "demo" | "future_connector" | string;
  status: "available" | "locked" | string;
  risk: "low" | "medium" | "high" | string;
  configured: boolean;
  description: string;
  tools: string[];
  actions: string[];
  permissions: string[];
  auth: ConnectorAuth;
};

type ConnectorAuth = {
  type: string;
  state: "ready" | "not_connected" | "not_enabled" | string;
  required: boolean;
  description: string;
};

type ConnectorSdkValidation = {
  connectorId: string;
  status: "ready" | "ready_with_planned_work" | "invalid" | string;
  errors: string[];
  warnings: string[];
};

type ConnectorSdkConnector = ConnectorDefinition & {
  sdkStatus: "ready" | "ready_with_planned_work" | "invalid" | string;
  validation: ConnectorSdkValidation;
};

type ConnectorSdkAction = {
  type: string;
  connector: string;
  tool: string;
  status: "implemented" | "planned" | string;
  risk: "low" | "medium" | "high" | string;
  approvalRequired: boolean;
  description: string;
};

type ConnectorSdkContract = {
  runtimeVersion: string;
  manifestFields: string[];
  authStates: string[];
  authTypes: string[];
  lifecycle: string[];
  extensionPoints: string[];
  safetyRules: string[];
};

type ConnectorSdkResponse = {
  connectorSdkRuntimeVersion: string;
  connectorRuntimeVersion: string;
  actionRuntimeVersion: string;
  toolRuntimeVersion: string;
  browserRuntimeVersion: string;
  contract: ConnectorSdkContract;
  connectors: ConnectorSdkConnector[];
  actions: ConnectorSdkAction[];
  summary: {
    totalConnectors: number;
    ready: number;
    readyWithPlannedWork: number;
    invalid: number;
    implementedActions: number;
    plannedActions: number;
    manifestFields: number;
    safetyRules: number;
  };
};

type AccountProvider = {
  id: string;
  displayName: string;
  connectorId: string;
  connectorName: string;
  connectorStatus: "available" | "locked" | string;
  connectorConfigured: boolean;
  authType: "oauth" | "provider_key" | string;
  status: "connected" | "not_connected" | string;
  risk: "low" | "medium" | "high" | string;
  permissions: string[];
  scopes: string[];
  unlocks: string[];
  approvalGates: string[];
  dataAccess: string;
  setupSteps: string[];
  mvpMode: "design_only" | string;
  tokenStorage: string;
  externalAccountTouched: boolean;
  connectedAt: string | null;
  lastCheckedAt: string | null;
};

type AccountConnectionsResponse = {
  accountRuntimeVersion: string;
  connectorRuntimeVersion: string;
  providers: AccountProvider[];
  summary: {
    total: number;
    connected: number;
    notConnected: number;
    oauth: number;
    providerKey: number;
    designOnly: number;
    externalAccountsTouched: boolean;
  };
  safetyModel: {
    tokenStorage: string;
    oauthStatus: string;
    writePolicy: string;
    dataBoundary: string;
  };
};

type AccountHubFamily = {
  id: string;
  label: string;
  promise: string;
  nextStep: string;
  connected: number;
  staged: number;
  total: number;
  setupReady: number;
  approvalReady: number;
  proofStatus: "ready" | "blocked" | "not_run" | string;
  proofLabel: string;
  blockers: string[];
};

type AccountHubChecklistItem = {
  id: string;
  label: string;
  status: "ready" | "blocked" | string;
  detail: string;
};

type AccountHubProvider = AccountProvider & {
  readinessStage: "connected" | "staged" | "planned" | string;
  setupReady: boolean;
  approvalReady: boolean;
};

type AccountWorkspaceRoute = {
  id: string;
  label: string;
  stage: "ready_now" | "staged_next" | "planned" | string;
  recommendedSurface: SurfaceId;
  workspaceRoute: string;
  customerValue: string;
  safetyBoundary: string;
  nextUnlock: string;
  proofStatus: "ready" | "blocked" | "not_run" | string;
  proofLabel: string;
  stagedProviders: number;
  readyConnectors: number;
  totalConnectors: number;
  unlockExamples: string[];
};

type AccountHubResponse = {
  accountHubRuntimeVersion: string;
  accountRuntimeVersion: string;
  connectorRuntimeVersion: string;
  integrationHubRuntimeVersion: string;
  testRunnerRuntimeVersion: string;
  summary: {
    totalProviders: number;
    stagedProviders: number;
    connectedProviders: number;
    oauthProviders: number;
    providerKeyProviders: number;
    readyFamilies: number;
  };
  families: AccountHubFamily[];
  providers: AccountHubProvider[];
  workspaceRoutes: AccountWorkspaceRoute[];
  checklist: AccountHubChecklistItem[];
  nextActions: string[];
};

type ApprovalCenterFamily = {
  id: string;
  label: string;
  detail: string;
  nextStep: string;
  proofStatus: "ready" | "blocked" | "not_run" | string;
  proofLabel: string;
  approvals: number;
  blockers: string[];
};

type ApprovalCenterChecklistItem = {
  id: string;
  label: string;
  status: "ready" | "blocked" | string;
  detail: string;
};

type ApprovalWorkspaceRoute = {
  id: string;
  label: string;
  stage: "ready_now" | "staged_next" | "planned" | string;
  recommendedSurface: SurfaceId;
  workspaceRoute: string;
  customerValue: string;
  safetyBoundary: string;
  nextUnlock: string;
  proofStatus: "ready" | "blocked" | "not_run" | string;
  proofLabel: string;
  stagedProviders: number;
  readyConnectors: number;
  totalConnectors: number;
  unlockExamples: string[];
};

type ApprovalCenterResponse = {
  approvalCenterRuntimeVersion: string;
  testRunnerRuntimeVersion: string;
  accountRuntimeVersion: string;
  summary: {
    totalApprovals: number;
    pendingApprovals: number;
    approvedApprovals: number;
    rejectedApprovals: number;
    approvalRequiredActions: number;
    readyActions: number;
    blockedActions: number;
    governedPolicyChecks: number;
    readyFamilies: number;
  };
  proofLane: {
    id: ExecutableTestScope;
    label: string;
    status: "green" | "needs_attention" | "not_run" | string;
    latestRunId: string | null;
    latestCompletedAt: string | null;
    latestPassRate: number;
    latestSummary: ExecutableTestRun["summary"] | null;
    description: string;
  } | null;
  latestRun: {
    id: string;
    agentName: string;
    status: string;
    startedAt: string;
    pendingActions: number;
    policyChecks: number;
  } | null;
  families: ApprovalCenterFamily[];
  workspaceRoutes: ApprovalWorkspaceRoute[];
  checklist: ApprovalCenterChecklistItem[];
  nextActions: string[];
};

type CommandWorkspaceRouteCard = {
  id: string;
  label: string;
  surface: SurfaceId;
  focusId: string | null;
  stage: string;
  proofStatus: string;
  proofLabel: string;
  customerValue: string;
  safetyBoundary: string;
  workspaceRoute: string;
  nextUnlock: string;
};

type NightBuildRule = {
  label: string;
  detail: string;
  status?: string;
};

type NightBuildResponse = {
  nightBuildRuntimeVersion: string;
  mode: {
    runtimeVersion: string;
    modeName: string;
    status: "ready" | string;
    purpose: string;
    cadence: {
      checkpointEveryMinutes: number;
      summaryStyle: string;
      runWindow: string;
    };
    checkpoints: NightBuildRule[];
    allowedWork: NightBuildRule[];
    blockedWork: NightBuildRule[];
    handoffRules: string[];
    completionCriteria: string[];
    summary: {
      checkpointsReady: number;
      allowedWork: number;
      blockedWork: number;
      completionCriteria: number;
      externalActionsAllowed: boolean;
      foundationState: string;
    };
  };
};

type AiProviderStatusResponse = {
  aiProviderRuntimeVersion: string;
  provider: string;
  connected: boolean;
  model: string;
  generationMode: "openai" | "local_fallback" | string;
  keyEnvName: string;
  lastCheckedAt: string;
  statusLabel: string;
  testability: string;
  setupSteps: string[];
};

type OpenAiLiveTestCheck = {
  id: string;
  label: string;
  status: "passed" | "failed" | "ready" | "blocked" | "needs_key" | "ready_to_run" | string;
  detail: string;
  evidence?: string;
};

type OpenAiLiveTestRun = {
  id: string;
  runtimeVersion: string;
  startedAt: string;
  completedAt: string;
  status: "passed" | "failed" | "needs_key" | "requires_confirmation" | string;
  source: "openai" | "local_fallback" | "not_run" | string;
  model: string;
  prompt: string;
  liveCallMade: boolean;
  fallbackBlueprint: AgentBlueprint;
  openAiBlueprint: AgentBlueprint | null;
  comparison: {
    nameChanged: boolean;
    toolOverlap: number;
    stepCountDelta: number;
    approvalCountDelta: number;
  } | null;
  checks: OpenAiLiveTestCheck[];
  recommendation: string;
};

type OpenAiLiveTestResponse = {
  openAiLiveTestRuntimeVersion: string;
  aiProviderRuntimeVersion: string;
  provider: string;
  model: string;
  connected: boolean;
  mode: "ready_for_live_test" | "needs_api_key" | string;
  latestRun: OpenAiLiveTestRun | null;
  safety: {
    liveApiCallRequiresUserClick: boolean;
    testPrompt: string;
    sendsPersonalData: boolean;
    externalAccountAccess: boolean;
    expectedCost: string;
  };
  checklist: OpenAiLiveTestCheck[];
  setupSteps: string[];
};

type MvpTestStatus = "passed" | "local_fallback" | "needs_key" | "failed" | string;

type MvpTestItem = {
  id: string;
  label: string;
  status: MvpTestStatus;
  area: string;
  detail: string;
  evidence: string;
  howToTest: string;
  cta: string;
  needsOpenAI: boolean;
};

type TestCenterResponse = {
  testCenterRuntimeVersion: string;
  aiProviderRuntimeVersion: string;
  generatedAt: string;
  tests: MvpTestItem[];
  summary: {
    total: number;
    passed: number;
    localFallback: number;
    needsKey: number;
    failed: number;
    runnableNow: number;
  };
  recommendation: string;
};

type RuntimeKernelLayer = {
  id: string;
  label: string;
  runtime: string;
  status: "active" | string;
  responsibility: string;
  proof: string;
};

type RuntimeKernelGuardrail = {
  id: string;
  label: string;
  status: "ready" | "blocked" | "not_run" | string;
  detail: string;
};

type RuntimeKernelMode = {
  id: string;
  label: string;
  status: "active" | "available" | "needs_key" | "locked" | "blocked" | string;
  externalEffect: boolean;
  detail: string;
};

type RuntimeKernelLoopStep = {
  id: string;
  label: string;
  detail: string;
  runtime: string;
};

type RuntimeKernelControl = {
  id: string;
  label: string;
  status: "active_v1" | "partial_v1" | "planned" | string;
  enterpriseNeed: string;
  currentState: string;
  nextBuild: string;
};

type RuntimeKernelDeploymentMode = {
  id: string;
  label: string;
  status: "active_v1" | "planned" | "future_option" | string;
  dataLocation: string;
  modelStrategy: string;
  detail: string;
};

type RuntimeSecurityGrant = {
  id: string;
  label: string;
  status: string;
  source: string;
  exposedToBrowser: boolean;
  exposedToPrompt: boolean;
  currentUse: string;
  nextStep: string;
};

type RuntimeModelRoute = {
  id: string;
  label: string;
  taskType: string;
  sensitivity: string;
  primary: string;
  fallback: string;
  dataBoundary: string;
  approvalRequired: boolean;
};

type RuntimeSandboxBoundary = {
  id: string;
  label: string;
  status: string;
  currentBoundary: string;
  nextIsolation: string;
};

type RuntimePackageUnit = {
  id: string;
  label: string;
  status: string;
  boundary: string;
  currentArtifact: string;
  selfHostedNeed: string;
};

type RuntimeEnvironmentBinding = {
  id: string;
  label: string;
  status: string;
  key: string;
  valueExposed: boolean;
  detail: string;
};

type RuntimeDeploymentMode = {
  id: string;
  label: string;
  status: string;
  target: string;
  command: string;
  dataBoundary: string;
};

type RuntimeReleaseGate = {
  id: string;
  label: string;
  status: string;
  detail: string;
};

type RuntimeAuditEventType = {
  id: string;
  label: string;
  status: string;
  source: string;
  retention: string;
  exportReady: boolean;
  detail: string;
};

type RuntimeAdminRole = {
  id: string;
  label: string;
  status: string;
  scope: string;
  permissions: string[];
  currentActor: string;
};

type RuntimePolicyPack = {
  id: string;
  label: string;
  status: string;
  appliesTo: string;
  rules: string[];
  nextHardening: string;
};

type RuntimeRetentionRule = {
  id: string;
  label: string;
  status: string;
  target: string;
  rule: string;
};

type RuntimeApprovalOwnership = {
  id: string;
  label: string;
  status: string;
  owner: string;
  queue: string;
  escalation: string;
};

type RuntimeAutonomyEvent = {
  id: string;
  label: string;
  status: string;
  source: string;
  durable: boolean;
  detail: string;
};

type RuntimeJobLease = {
  id: string;
  label: string;
  status: string;
  owner: string;
  timeout: string;
  recovery: string;
  detail: string;
};

type RuntimeRetryPolicy = {
  id: string;
  label: string;
  status: string;
  appliesTo: string;
  maxAttempts: number;
  fallback: string;
};

type RuntimeResumeContract = {
  id: string;
  label: string;
  status: string;
  from: string;
  to: string;
  guard: string;
};

type RuntimeQueueState = {
  id: string;
  label: string;
  count: number;
  action: string;
};

type RuntimeEventRecord = {
  id: string;
  sequence: number;
  runId: string;
  agentId?: string | null;
  agentName: string;
  runStatus?: string;
  eventIndex: number;
  eventType: string;
  label: string;
  detail: string;
  icon?: string;
  occurredAt?: string;
  source: string;
  durable: boolean;
};

type RuntimeEventStreamContract = {
  runtimeEventStreamVersion: string;
  status: string;
  endpoint: string;
  transport: string;
  currentTruth: string;
  summary: {
    replayEvents: number;
    latestSequence: number;
    retryMs: number;
    livePush: boolean;
    externalEffect: boolean;
  };
  events: Array<{
    id: string;
    label: string;
    status: string;
    source: string;
    detail: string;
  }>;
  snapshotEvent: {
    id: string;
    event: string;
    retryMs: number;
    data: {
      runtimeEventLedgerVersion: string;
      runtimeEventStreamVersion: string;
      status: string;
      latestSequence: number;
      events: RuntimeEventRecord[];
    };
  };
};

type RuntimeKernelResponse = {
  runtimeKernelVersion: string;
  toolRuntimeVersion: string;
  policyRuntimeVersion: string;
  actionRuntimeVersion: string;
  connectorRuntimeVersion: string;
  connectorSdkRuntimeVersion: string;
  securityRuntimeVersion: string;
  deploymentRuntimeVersion: string;
  governanceRuntimeVersion: string;
  autonomyRuntimeVersion: string;
  runtimeEventLedgerVersion: string;
  runtimeEventStreamVersion: string;
  capabilityRuntimeVersion: string;
  browserRuntimeVersion: string;
  executionPlanRuntimeVersion: string;
  testRunnerRuntimeVersion: string;
  status: "governed_runtime_active" | "needs_attention" | string;
  thesis: string;
  currentTruth: string;
  summary: {
    layers: number;
    activeLayers: number;
    tools: number;
    connectors: number;
    availableConnectors: number;
    lockedConnectors: number;
    approvalGatedActions: number;
    persistedRuns: number;
    controlPlaneActive: number;
    controlPlanePartial: number;
    controlPlanePlanned: number;
    deploymentActive: number;
    deploymentPlanned: number;
    securityControls: number;
    secretGrants: number;
    modelRoutes: number;
    sandboxBoundaries: number;
    packageUnits: number;
    readyPackageUnits: number;
    releaseGates: number;
    readyReleaseGates: number;
    auditEventTypes: number;
    policyPacks: number;
    adminRoles: number;
    retentionRules: number;
    eventTypes: number;
    activeEventTypes: number;
    sequencedEvents: number;
    latestEventSequence: number;
    activeStreamTransports: number;
    jobLeasePolicies: number;
    resumeContracts: number;
    latestProofStatus: "green" | "needs_attention" | "not_run" | string;
    advancedReadiness: number;
  };
  layers: RuntimeKernelLayer[];
  guardrails: RuntimeKernelGuardrail[];
  modes: RuntimeKernelMode[];
  controlPlane: RuntimeKernelControl[];
  deploymentStory: {
    position: string;
    currentTruth: string;
    modes: RuntimeKernelDeploymentMode[];
    principles: string[];
    roadmap: string[];
  };
  securityRuntime: {
    securityRuntimeVersion: string;
    status: string;
    currentTruth: string;
    summary: {
      secretGrants: number;
      browserExposedSecrets: number;
      promptExposedSecrets: number;
      modelRoutes: number;
      sandboxBoundaries: number;
      blockedByDefault: number;
    };
    secretVault: {
      status: string;
      currentStorage: string;
      futureStorage: string;
      browserExposure: string;
      promptExposure: string;
      grants: RuntimeSecurityGrant[];
      accessRules: string[];
    };
    modelRouter: {
      status: string;
      defaultModel: string;
      localFallback: string;
      routingInputs: string[];
      routes: RuntimeModelRoute[];
    };
    sandboxPolicy: {
      status: string;
      enforcementToday: string;
      nextIsolation: string;
      boundaries: RuntimeSandboxBoundary[];
      blockedByDefault: string[];
    };
  };
  deploymentRuntime: {
    deploymentRuntimeVersion: string;
    status: string;
    currentTruth: string;
    summary: {
      packageUnits: number;
      readyPackageUnits: number;
      deploymentModes: number;
      activeModes: number;
      contractReadyModes: number;
      environmentBindings: number;
      releaseGates: number;
      readyReleaseGates: number;
    };
    packageUnits: RuntimePackageUnit[];
    environmentContract: RuntimeEnvironmentBinding[];
    deploymentModes: RuntimeDeploymentMode[];
    releaseGates: RuntimeReleaseGate[];
    nextPackagingSteps: string[];
  };
  governanceRuntime: {
    governanceRuntimeVersion: string;
    status: string;
    currentTruth: string;
    summary: {
      auditEventTypes: number;
      observedAuditTypes: number;
      adminRoles: number;
      plannedRoles: number;
      policyPacks: number;
      activePolicyPacks: number;
      retentionRules: number;
      approvalOwnership: number;
      exportReadyTypes: number;
    };
    audit: {
      status: string;
      currentStorage: string;
      futureExport: string;
      eventTypes: RuntimeAuditEventType[];
    };
    admin: {
      status: string;
      currentModel: string;
      futureModel: string;
      roles: RuntimeAdminRole[];
    };
    policy: {
      status: string;
      packs: RuntimePolicyPack[];
      retentionRules: RuntimeRetentionRule[];
      approvalOwnership: RuntimeApprovalOwnership[];
    };
    nextGovernanceSteps: string[];
  };
  autonomyRuntime: {
    autonomyRuntimeVersion: string;
    status: string;
    currentTruth: string;
    summary: {
      eventTypes: number;
      activeEventTypes: number;
      sequencedEvents: number;
      latestEventSequence: number;
      persistedLedgerEvents: number;
      streamTransports: number;
      activeStreamTransports: number;
      jobLeasePolicies: number;
      contractReadyLeases: number;
      retryPolicies: number;
      activeRetryPolicies: number;
      resumeContracts: number;
      activeResumeContracts: number;
      persistedRuns: number;
      activeRuns: number;
      persistedEvents: number;
      pendingActions: number;
    };
    eventStream: {
      status: string;
      currentTransport: string;
      futureTransport: string;
      streamEndpoint: string;
      streamStatus: string;
      events: RuntimeAutonomyEvent[];
    };
    eventLedger: {
      runtimeEventLedgerVersion: string;
      status: string;
      storageMode: string;
      latestSequence: number;
      nextSequence: number;
      summary: {
        events: number;
        persistedEvents: number;
        derivedEvents: number;
        eventTypes: number;
        durableEvents: number;
      };
      events: RuntimeEventRecord[];
    };
    eventStreamContract: RuntimeEventStreamContract;
    leases: {
      status: string;
      currentOwner: string;
      futureOwner: string;
      policies: RuntimeJobLease[];
    };
    retries: {
      status: string;
      policies: RuntimeRetryPolicy[];
    };
    resumes: {
      status: string;
      contracts: RuntimeResumeContract[];
      queueStates: RuntimeQueueState[];
    };
    nextAutonomySteps: string[];
  };
  kernelLoop: RuntimeKernelLoopStep[];
  latestProof: {
    id: string;
    completedAt: string;
    summary: ExecutableTestRun["summary"];
    checks: ExecutableTestCheck[];
  } | null;
  nextUpgrades: string[];
};

type ExecutableTestCheck = {
  id: string;
  label: string;
  area: string;
  status: "passed" | "failed" | string;
  detail: string;
  evidence: string;
  durationMs: number;
};

type ExecutableTestArea = {
  id: string;
  label: string;
  total: number;
  passed: number;
  failed: number;
};

type ExecutableTestFailureFocus = {
  id: string;
  label: string;
  area: string;
  detail: string;
};

type ExecutableReleaseGateSummary = {
  total: number;
  passed: number;
  failed: number;
  status: "green" | "needs_attention" | "not_run" | string;
  checks: ExecutableTestCheck[];
};

type ExecutableTestScope =
  | "full"
  | "product"
  | "command"
  | "agents"
  | "inbox"
  | "timeline"
  | "integrations"
  | "permissions"
  | "accounts";

type ExecutableTestRun = {
  id: string;
  testRunnerRuntimeVersion: string;
  scope: ExecutableTestScope;
  scopeLabel: string;
  startedAt: string;
  completedAt: string;
  durationMs: number;
  summary: {
    total: number;
    passed: number;
    failed: number;
  };
  checks: ExecutableTestCheck[];
  areas: ExecutableTestArea[];
  failureFocus: ExecutableTestFailureFocus[];
  releaseGates: ExecutableReleaseGateSummary;
  recommendation: string;
};

type TestRunnerResponse = {
  testRunnerRuntimeVersion: string;
  latestRun: ExecutableTestRun | null;
  history: ExecutableTestRun[];
  currentScope: ExecutableTestScope | "all";
  availableScopes: Array<{
    id: ExecutableTestScope;
    label: string;
    includesReleaseGates: boolean;
    checks: number | null;
    description: string;
    recommendedSurface: SurfaceId | "build";
    ownedSurfaceIds: SurfaceId[];
    ownedConnectorFamilyIds: string[];
  }>;
  summary: {
    latestPassRate: number;
    latestFailedChecks: number;
    latestHealthyAreas: number;
    previousRunRecorded: boolean;
    passRateDelta: number | null;
    failedDelta: number | null;
    durationDeltaMs: number | null;
  };
  coverage: {
    checks: number;
    areas: number;
    lastCompletedAt: string | null;
  };
  trend: {
    totalRuns: number;
    healthyRuns: number;
    greenStreak: number;
    averageDurationMs: number;
    latestStatus: "green" | "needs_attention" | "not_run" | string;
    focusAreas: string[];
  };
  scopeCoverage: {
    summary: {
      green: number;
      needsAttention: number;
      notRun: number;
    };
    scopes: {
      id: ExecutableTestScope;
      label: string;
      description: string;
      includesReleaseGates: boolean;
      checks: number | null;
      status: "green" | "needs_attention" | "not_run" | string;
      latestRunId: string | null;
      latestCompletedAt: string | null;
      latestPassRate: number;
      latestSummary: ExecutableTestRun["summary"] | null;
      ownedSurfaceIds: SurfaceId[];
      ownedConnectorFamilyIds: string[];
      recommendedSurface: SurfaceId | "build";
    }[];
  };
  connectorCoverage: {
    summary: {
      ready: number;
      partial: number;
      blocked: number;
      notRun: number;
    };
    families: {
      id: string;
      label: string;
      status: "ready" | "partial" | "blocked" | "not_run" | string;
      proofStatus: string;
      nextUnlock: string;
      recommendedSurface: SurfaceId;
      readyConnectors: number;
      totalConnectors: number;
      stagedProviders: number;
      passedChecks: number;
      checksMapped: number;
      customerValue: string;
      safetyBoundary: string;
      blockers: string[];
      detail: string;
    }[];
  };
  routeCoverage: {
    summary: {
      ready: number;
      partial: number;
      blocked: number;
      notRun: number;
      integrations: number;
      accounts: number;
      permissions: number;
    };
    routes: {
      id: string;
      label: string;
      surface: "integrations" | "accounts" | "permissions" | string;
      route: string;
      stage: "ready_now" | "staged_next" | "planned" | string;
      status: "ready" | "partial" | "blocked" | "not_run" | string;
      nextUnlock: string;
      customerValue: string;
      safetyBoundary: string;
      proofCheckIds: string[];
      proofCheckLabels: string[];
      proofChecks: {
        id: string;
        label: string;
        status: "passed" | "failed" | "not_run" | string;
        detail: string;
      }[];
      checksMapped: number;
      passedChecks: number;
      recommendedProofScope: ExecutableTestScope;
      recommendedProofLabel: string;
      detail: string;
    }[];
  };
  surfaceCoverage: {
    summary: {
      ready: number;
      partial: number;
      blocked: number;
      notRun: number;
    };
    surfaces: {
      id: SurfaceId;
      label: string;
      route: string;
      purpose: string;
      status: "ready" | "partial" | "blocked" | "not_run" | string;
      proofCheckIds: string[];
      proofCheckLabels: string[];
      proofChecks: {
        id: string;
        label: string;
        status: "passed" | "failed" | "not_run" | string;
        detail: string;
      }[];
      checksMapped: number;
      passedChecks: number;
      recommendedAction: string;
      recommendedProofScope: ExecutableTestScope;
      recommendedProofLabel: string;
      detail: string;
    }[];
  };
  productSeparation: {
    status: "preserved" | string;
    customerFacingSurfaces: SurfaceId[];
    internalSurfaces: string[];
    detail: string;
  };
};

type IntegrationHubFamily = {
  id: string;
  label: string;
  detail: string;
  connectorIds: string[];
  providerIds: string[];
  proofCheckIds: string[];
  nextUnlock: string;
  ready: number;
  total: number;
  blockers: string[];
  proofStatus: "ready" | "blocked" | "not_run" | string;
  proofLabel: string;
  stage: "ready" | "partial" | "planned" | string;
};

type IntegrationHubChecklistItem = {
  id: string;
  label: string;
  status: "ready" | "blocked" | string;
  detail: string;
};

type IntegrationHubProvider = AccountProvider & {
  readinessStage: "connected" | "staged" | "planned" | string;
};

type IntegrationHubJourney = {
  id: string;
  label: string;
  status: "ready_now" | "staged_next" | "planned" | string;
  promise: string;
  currentState: string;
  proof: string;
  nextAction: string;
};

type IntegrationHubReadinessCard = {
  id: string;
  label: string;
  connectorIds: string[];
  providerIds: string[];
  proofCheckIds: string[];
  stage: "ready_now" | "staged_next" | "planned" | string;
  readyConnectors: number;
  totalConnectors: number;
  stagedProviders: number;
  manifestsReady: boolean;
  proofStatus: "ready" | "blocked" | "not_run" | string;
  proofLabel: string;
  nextUnlock: string;
  customerValue: string;
  safetyBoundary: string;
  recommendedSurface: SurfaceId;
  recommendedRoute: string;
  workspaceRoute: string;
  recommendedSurfaceStatus: "ready" | "partial" | "blocked" | "not_run" | string;
  recommendedSurfaceLabel: string;
  recommendedSurfaceDetail: string;
  unlockExamples: string[];
};

type IntegrationHubConnectorReadiness = {
  id: string;
  displayName: string;
  familyId: string;
  familyLabel: string;
  stage: "ready_now" | "staged_next" | "planned" | string;
  status: "available" | "locked" | string;
  mode: string;
  risk: "low" | "medium" | "high" | string;
  configured: boolean;
  description: string;
  auth: ConnectorAuth;
  tools: string[];
  actions: string[];
  permissions: string[];
  providerIds: string[];
  providerNames: string[];
  stagedProviders: number;
  connectedProviders: number;
  setupReadyProviders: number;
  approvalReadyProviders: number;
  proofCheckIds: string[];
  proofStatus: "ready" | "partial" | "blocked" | "not_run" | string;
  proofLabel: string;
  recommendedSurface: SurfaceId;
  recommendedRoute: string;
  workspaceRoute: string;
  recommendedSurfaceStatus: "ready" | "partial" | "blocked" | "not_run" | string;
  recommendedSurfaceLabel: string;
  recommendedSurfaceDetail: string;
  nextUnlock: string;
  nextStep: string;
  customerValue: string;
  safetyBoundary: string;
  blockers: string[];
};

type IntegrationHubReadinessPlanStep = {
  id: string;
  label: string;
  status: "ready" | "current" | "planned" | "blocked" | string;
  detail: string;
  route: string;
  proofCheckId: string;
};

type IntegrationHubReadinessPlan = {
  id: string;
  label: string;
  stage: "ready" | "partial" | "planned" | string;
  recommendedSurface: SurfaceId;
  recommendedRoute: string;
  workspaceRoute: string;
  recommendedProofScope: ExecutableTestScope;
  recommendedProofLabel: string;
  recommendedProofStatus: "green" | "needs_attention" | "not_run" | string;
  connectorIds: string[];
  providerIds: string[];
  planSteps: IntegrationHubReadinessPlanStep[];
  proofSources: {
    id: string;
    label: string;
    status: "passed" | "failed" | string;
    detail: string;
  }[];
  nextUnlock: string;
  customerValue: string;
};

type CalendarReadSandboxChecklist = {
  id: string;
  label: string;
  status: "ready" | "blocked" | string;
  detail: string;
};

type CalendarReadSandboxResponse = {
  calendarReadSandboxRuntimeVersion: string;
  connectorRuntimeVersion: string;
  accountRuntimeVersion: string;
  testRunnerRuntimeVersion: string;
  mode: "read_only_sandbox" | string;
  status: "ready" | "blocked" | string;
  provider: AccountProvider;
  connector: ConnectorDefinition;
  externalAccountTouched: boolean;
  source: string;
  scopePlan: {
    principle: string;
    selectedScope: string;
    selectedScopePurpose: string;
    blockedWriteScopes: string[];
    blockedWritePurpose: string;
  };
  readContract: {
    calendars: string[];
    requestedFields: string[];
    excludedFields: string[];
    retention: string;
    writeActionsEnabled: boolean;
  };
  availabilityPreview: {
    timezone: string;
    dateLabel: string;
    busyBlocks: string[];
    freeSlots: string[];
    selectedSlot: string | null;
    summary: string;
  };
  setupChecklist: CalendarReadSandboxChecklist[];
  nextImplementation: string[];
  latestProof: ExecutableTestRun | null;
};

type CalendarOAuthSandboxResponse = {
  calendarOAuthSandboxRuntimeVersion: string;
  calendarReadSandboxRuntimeVersion: string;
  connectorRuntimeVersion: string;
  accountRuntimeVersion: string;
  testRunnerRuntimeVersion: string;
  mode: "oauth_sandbox_boundary" | string;
  status: "configured_not_started" | "waiting_for_oauth_config" | string;
  provider: AccountProvider;
  connector: ConnectorDefinition;
  readSandboxStatus: string;
  liveOAuthStarted: boolean;
  externalAccountTouched: boolean;
  tokenStored: boolean;
  exposesSecretsToClient: boolean;
  config: {
    configuredCount: number;
    totalRequired: number;
    envRequirements: {
      id: string;
      label: string;
      envName: string;
      configured: boolean;
      secret: boolean;
      purpose: string;
    }[];
    redirect: {
      envName: string;
      callbackPath: string;
      recommendedLocalUri: string;
      configured: boolean;
      actualValueExposed: boolean;
    };
    browserReceives: string;
    serverKeeps: string;
  };
  scopeBoundary: {
    principle: string;
    allowedScopes: string[];
    selectedScope: string;
    blockedWriteScopes: string[];
    readonlyOnly: boolean;
    writeActionsEnabled: boolean;
  };
  consentStages: {
    id: string;
    label: string;
    status: "ready" | "blocked" | "future" | string;
    detail: string;
  }[];
  tokenBoundary: {
    sandboxStorage: string;
    futureStorage: string;
    browserStorage: string;
    refreshTokenPolicy: string;
    clientSecretExposure: boolean;
  };
  safetyChecklist: CalendarReadSandboxChecklist[];
  nextImplementation: string[];
  latestProof: ExecutableTestRun | null;
};

type CalendarWriteSandboxResponse = {
  calendarWriteSandboxRuntimeVersion: string;
  calendarOAuthSandboxRuntimeVersion: string;
  calendarReadSandboxRuntimeVersion: string;
  connectorRuntimeVersion: string;
  accountRuntimeVersion: string;
  actionRuntimeVersion: string;
  governanceRuntimeVersion: string;
  testRunnerRuntimeVersion: string;
  mode: "approval_gated_write_contract" | string;
  status: "contract_ready" | "blocked" | string;
  provider: AccountProvider;
  connector: ConnectorDefinition;
  oauthSandboxStatus: string;
  readSandboxStatus: string;
  externalAccountTouched: boolean;
  liveWriteExecuted: boolean;
  tokenStored: boolean;
  tokenVaultReady: boolean;
  approvalRequired: boolean;
  writeScopePlan: {
    currentScope: string;
    futureWriteScope: string;
    currentScopeAllowsWrite: boolean;
    scopeEscalationRequiresApproval: boolean;
    purpose: string;
  };
  draftEventPreview: {
    source: string;
    subject: string;
    attendee: string;
    date: string;
    time: string;
    duration: string;
    location: string;
    payloadFields: string[];
    excludedUntilApproval: string[];
    idempotencyKeyShape: string;
  };
  approvalContract: {
    actionType: string;
    connector: string;
    tool: string;
    risk: string;
    approvalRequired: boolean;
    approver: string;
    requiredBefore: string;
    payloadPreviewRequired: boolean;
    auditEventRequired: boolean;
    canAutoSend: boolean;
  };
  safetyChecklist: CalendarReadSandboxChecklist[];
  blockedUntil: string[];
  nextImplementation: string[];
  latestProof: ExecutableTestRun | null;
};

type IntegrationHubResponse = {
  integrationHubRuntimeVersion: string;
  connectorRuntimeVersion: string;
  accountRuntimeVersion: string;
  testRunnerRuntimeVersion: string;
  summary: {
    readyConnectors: number;
    lockedConnectors: number;
    readyFamilies: number;
    readinessBoardReadyNow: number;
    readinessBoardStagedNext: number;
    connectorCatalogReadyNow: number;
    connectorCatalogStagedNext: number;
    connectorCatalogPlanned: number;
    providers: number;
    stagedProviders: number;
    unlocksMapped: number;
    implementedActions: number;
    plannedActions: number;
    calendarReadSandbox: string;
    calendarOAuthSandbox: string;
    calendarWriteSandbox: string;
    proofChecksPassing: number;
    proofChecksTotal: number;
    readyProductSurfaces: number;
    blockedProductSurfaces: number;
    customerFacingSurfaces: number;
  };
  journeys: IntegrationHubJourney[];
  families: IntegrationHubFamily[];
  readinessBoard: IntegrationHubReadinessCard[];
  connectorCatalog: IntegrationHubConnectorReadiness[];
  connectors: ConnectorDefinition[];
  providers: IntegrationHubProvider[];
  surfaceCoverage: TestRunnerResponse["surfaceCoverage"];
  productSeparation: TestRunnerResponse["productSeparation"];
  calendarReadSandbox: CalendarReadSandboxResponse;
  calendarOAuthSandbox: CalendarOAuthSandboxResponse;
  calendarWriteSandbox: CalendarWriteSandboxResponse;
  latestProof: ExecutableTestRun | null;
  checklist: IntegrationHubChecklistItem[];
  readinessPlans: IntegrationHubReadinessPlan[];
};

type ScenarioStatus = "works_now" | "local_fallback" | "needs_openai" | "needs_connector" | string;

type DemoScenario = {
  id: string;
  title: string;
  category: string;
  status: ScenarioStatus;
  prompt: string;
  promise: string;
  expectedResult: string;
  runMode: string;
  primaryConnector: string;
  proofSignals: string[];
  demoSteps: string[];
  limitations: string[];
};

type DemoGuideStep = {
  id: string;
  label: string;
  detail: string;
  proof: string;
};

type DemoGuideResponse = {
  guidedDemoRuntimeVersion: string;
  scenarioLibraryRuntimeVersion: string;
  guide: {
    title: string;
    status: string;
    purpose: string;
    recommendedScenarioId: string;
    steps: DemoGuideStep[];
  };
  scenarios: DemoScenario[];
  summary: {
    totalScenarios: number;
    worksNow: number;
    localFallback: number;
    needsOpenAI: number;
    needsConnector: number;
    recommendedScenarioId: string;
  };
  demoPromise: string;
};

type RoadmapMilestone = {
  label: string;
  status: "done" | "current" | "next" | string;
  detail: string;
};

type RoadmapPhase = {
  id: string;
  title: string;
  status: "complete" | "in_progress" | "planned" | "future" | string;
  progress: number;
  promise: string;
  milestones: RoadmapMilestone[];
  summary: {
    total: number;
    done: number;
    current: number;
    next: number;
  };
};

type ProductRoadmapResponse = {
  productRoadmapRuntimeVersion: string;
  vision: string;
  currentPhaseId: string;
  currentPhase: RoadmapPhase;
  activePhases: RoadmapPhase[];
  phases: RoadmapPhase[];
  summary: {
    phases: number;
    completedPhases: number;
    totalMilestones: number;
    completedMilestones: number;
  };
  nextBuild: RoadmapMilestone | null;
};

type PortfolioPackItem = {
  label: string;
  detail: string;
  proof?: string;
  evidence?: string;
  status?: string;
};

type PortfolioPackScriptStep = {
  step: string;
  action: string;
  proof: string;
};

type PortfolioPackRoute = {
  label: string;
  route: string;
  detail: string;
};

type PortfolioPackResponse = {
  portfolioPackRuntimeVersion: string;
  productRoadmapRuntimeVersion: string;
  generatedAt: string;
  title: string;
  tagline: string;
  elevatorPitch: string;
  proofStats: {
    mvpFoundationProgress: number;
    alphaProductProgress: number;
    currentPhase: string;
    currentPhaseProgress: number;
    readyConnectors: number;
    lockedConnectors: number;
    scenarios: number;
    runnableScenarios: number;
    executableChecks: number;
    executableChecksPassing: number;
  };
  proofLoop: PortfolioPackItem[];
  architectureLayers: PortfolioPackItem[];
  demoScript: PortfolioPackScriptStep[];
  interviewNarrative: {
    problem: string;
    insight: string;
    build: string;
    result: string;
    next: string;
  };
  boundaries: PortfolioPackItem[];
  routes: PortfolioPackRoute[];
};

type CapabilityNeed = {
  id: string;
  label: string;
  connectorId: string;
  connectorName: string;
  status: "available" | "locked" | string;
  mode: string;
  risk: "low" | "medium" | "high" | string;
  configured: boolean;
  runnableNow: boolean;
  tools: string[];
  actions: string[];
  permissions: string[];
  reason: string;
};

type CapabilityPlan = {
  runtimeVersion: string;
  needs: CapabilityNeed[];
  summary: {
    total: number;
    available: number;
    locked: number;
    runnableNow: boolean;
  };
};

type ExecutionPlanNode = {
  id: string;
  phase: string;
  type: string;
  title: string;
  status: "completed" | "ready" | "waiting" | "blocked" | "locked" | string;
  rawStatus: string;
  detail: string;
  dependsOn: string[];
  connectorId?: string;
  connectorName?: string;
  connector?: string | null;
  tool?: string;
  actionId?: string | null;
  actionType?: string | null;
};

type ExecutionPlanEdge = {
  id: string;
  from: string;
  to: string;
  label: string;
};

type ExecutionPlan = {
  runtimeVersion: string;
  compiledAt: string;
  nodes: ExecutionPlanNode[];
  edges?: ExecutionPlanEdge[];
  currentNodeId?: string | null;
  nextAction?: string;
  summary: {
    total: number;
    completed: number;
    ready: number;
    waiting: number;
    blocked: number;
    locked: number;
    edges?: number;
    phases?: Record<string, number>;
  };
};

type PolicyCheck = {
  tool: string;
  displayName: string;
  risk: "low" | "medium" | "high" | string;
  permissions: string[];
  decision: "allowed" | "needs_approval" | "blocked" | string;
  reason: string;
  approvalRules: string[];
  input: Record<string, unknown>;
};

type ApprovalItem = {
  id: string;
  runId: string;
  agentId: string | null;
  agentName: string;
  title: string;
  summary: string;
  source?: "policy" | "blueprint_rule" | string;
  tool?: string;
  actionId?: string | null;
  actionType?: string | null;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  resolvedAt: string | null;
};

type InboxItem = {
  id: string;
  runId: string;
  agentId: string | null;
  agentName: string;
  title: string;
  body: string;
  status: "action_required" | "ready" | "blocked" | "done" | "info" | string;
  artifactCount: number;
  read: boolean;
  createdAt: string;
  updatedAt: string;
};

type BuildMilestone = {
  label: string;
  detail: string;
  status: "done" | "current" | "next";
};

const sampleBlueprint: AgentBlueprint = {
  name: "Daily AI Launch Monitor",
  goal: "Find new AI product launches every morning and summarize the most useful ones.",
  trigger: "Every day at 8:00 AM",
  tools: ["Web search", "Page reader", "Memory", "RightHand OS inbox"],
  steps: [
    "Search trusted sources for new AI product launches.",
    "Open promising pages and extract product details.",
    "Compare against previous launches saved in memory.",
    "Rank the top five by usefulness, novelty, and relevance.",
    "Create a concise morning brief in the RightHand OS inbox.",
  ],
  approvals: [
    "No approval needed for reading public pages.",
    "Ask before sending external messages.",
    "Ask before connecting private accounts.",
  ],
  output: "A daily brief with product name, link, one-line summary, and why it matters.",
};

const examples = [
  "Book a meeting with Mani tomorrow.",
  "Create an agent that opens a browser page, fills a form, and asks before submitting.",
  "Create an agent that monitors https://docs.n8n.io/ every morning and summarizes important updates.",
  "Create an agent that finds relevant product manager jobs every weekday.",
  "Create an agent that monitors competitor pricing and alerts me when it changes.",
];

const runEvents: RunEvent[] = [
  {
    label: "Searching the web",
    detail: "Looking for fresh AI product launches from trusted sources.",
    icon: "search",
  },
  {
    label: "Reading source pages",
    detail: "Extracting names, descriptions, launch dates, and links.",
    icon: "read",
  },
  {
    label: "Ranking candidates",
    detail: "Scoring by usefulness, novelty, credibility, and relevance.",
    icon: "rank",
  },
  {
    label: "Writing the brief",
    detail: "Creating a concise summary for the RightHand OS inbox.",
    icon: "write",
  },
  {
    label: "Ready for review",
    detail: "Saved run trace, final output, and next scheduled trigger.",
    icon: "done",
  },
];

const buildMilestones: BuildMilestone[] = [
  {
    label: "Product shell",
    detail: "Command center, builder, dashboards, and local app loop.",
    status: "done",
  },
  {
    label: "Blueprint engine",
    detail: "Prompt to structured agent plan with OpenAI or local fallback.",
    status: "done",
  },
  {
    label: "Agent memory",
    detail: "Saved drafts, refinements, versions, lifecycle, and instructions.",
    status: "done",
  },
  {
    label: "Run system",
    detail: "Persisted test runs, traces, artifacts, inbox, and history.",
    status: "done",
  },
  {
    label: "Runtime core",
    detail: "Tool registry, schemas, policies, approvals, and action queue.",
    status: "done",
  },
  {
    label: "Connector map",
    detail: "Available and locked connectors with capability resolution.",
    status: "done",
  },
  {
    label: "Execution graph",
    detail: "Nodes, dependencies, current state, and next action visibility.",
    status: "done",
  },
  {
    label: "Scope visibility",
    detail: "On-screen progress, guardrails, and next-build clarity.",
    status: "done",
  },
  {
    label: "Connector SDK",
    detail: "Manifest contract, auth states, action contracts, and validation.",
    status: "done",
  },
  {
    label: "Browser control",
    detail: "Safe browser action planner with approval-gated control contracts.",
    status: "done",
  },
  {
    label: "Real accounts",
    detail: "Provider manifests, OAuth scopes, consent model, and safety gates.",
    status: "done",
  },
  {
    label: "Night build mode",
    detail: "Long-running autonomous development checklist for later.",
    status: "done",
  },
];

function extractMeetingAttendee(text: string) {
  const match = text.match(/\bwith\s+([A-Z][A-Za-z0-9_-]{1,40})\b/);
  return match?.[1] ?? "Mani";
}

function buildBlueprint(prompt: string): AgentBlueprint {
  const normalized = prompt.toLowerCase();
  const url = prompt.match(/https?:\/\/[^\s)"'<]+/i)?.[0]?.replace(/[.,;:!?]+$/, "");
  const looksLikeCalendarRequest =
    normalized.includes("calendar") ||
    normalized.includes("meeting") ||
    normalized.includes("invite") ||
    normalized.includes("free slot") ||
    normalized.includes("schedule") ||
    normalized.includes("book a call") ||
    (normalized.includes("book") && normalized.includes("tomorrow"));
  const looksLikeBrowserRequest =
    normalized.includes("browser") ||
    normalized.includes("click") ||
    normalized.includes("type") ||
    normalized.includes("form") ||
    normalized.includes("submit") ||
    normalized.includes("fill") ||
    normalized.includes("open tab") ||
    normalized.includes("control browser");

  if (looksLikeCalendarRequest) {
    const attendee = extractMeetingAttendee(prompt);
    return {
      name: "Meeting Booker Agent",
      goal: `Book a meeting with ${attendee} tomorrow by finding a free slot and preparing the invite.`,
      trigger: "Manual run",
      tools: ["Calendar connector", "Memory", "RightHand OS inbox"],
      steps: [
        "Read the approved local demo calendar for tomorrow.",
        "Find open 30-minute slots around existing busy blocks.",
        `Draft a meeting invite for ${attendee}.`,
        "Ask for approval before sending the calendar invite.",
        "Log the result in the RightHand OS inbox.",
      ],
      approvals: [
        "No approval needed for reading the local demo calendar.",
        "Ask before sending calendar invite.",
      ],
      output: `A drafted invite for ${attendee} with the best available time slot, waiting for approval before send.`,
    };
  }

  if (looksLikeBrowserRequest) {
    const target = url ?? "the current browser tab";
    return {
      name: "Browser Operator Agent",
      goal: `Prepare a safe browser action plan for ${target} without taking control until approved.`,
      trigger: "Manual run",
      tools: ["Browser planner", "Browser control", "RightHand OS inbox"],
      steps: [
        `Observe the requested browser target: ${target}.`,
        "Identify the intended navigation, click, typing, or form action.",
        "Draft a step-by-step browser action plan with risk notes.",
        "Ask for approval before any browser click, typing, navigation, or submission.",
        "Log the approved plan and result in the RightHand OS inbox.",
      ],
      approvals: [
        "No approval needed for drafting a browser action plan.",
        "Ask before controlling the browser.",
        "Ask before typing sensitive data or submitting forms.",
      ],
      output: "A browser action plan artifact waiting for approval before any real browser control.",
    };
  }

  if (url || normalized.includes("website")) {
    const target = url ?? "the target website";
    return {
      name: "Website Monitor Agent",
      goal: `Monitor ${target} and summarize important changes or updates.`,
      trigger: "Every day at 9:00 AM",
      tools: ["Page reader", "Memory", "RightHand OS inbox"],
      steps: [
        `Open ${target}.`,
        "Read the main page content and metadata.",
        "Compare the latest page summary with previous memory.",
        "Highlight meaningful changes or issues.",
        "Create a concise update for the RightHand OS inbox.",
      ],
      approvals: [
        "No approval needed for reading public pages.",
        "Ask before editing website content.",
        "Ask before sending external messages.",
      ],
      output: "A concise website monitoring report with title, summary, and notable changes.",
    };
  }

  if (normalized.includes("job")) {
    return {
      name: "Job Opportunity Scout",
      goal: "Find relevant job openings and prepare a short application-ready summary.",
      trigger: "Every weekday at 9:00 AM",
      tools: ["Web search", "Page reader", "Memory", "RightHand OS inbox"],
      steps: [
        "Search job boards and company career pages for matching roles.",
        "Filter by role, location, seniority, and required skills.",
        "Compare results against jobs already seen.",
        "Rank the best opportunities by fit and freshness.",
        "Send a daily shortlist with links and suggested next actions.",
      ],
      approvals: [
        "No approval needed for public job research.",
        "Ask before submitting applications.",
        "Ask before emailing recruiters.",
      ],
      output: "A daily shortlist of roles with fit score, link, and application notes.",
    };
  }

  if (normalized.includes("competitor") || normalized.includes("price")) {
    return {
      name: "Competitor Watch Agent",
      goal: "Monitor competitor websites and alert the user when positioning or pricing changes.",
      trigger: "Every Monday at 8:30 AM",
      tools: ["Web search", "Page reader", "Memory", "RightHand OS inbox"],
      steps: [
        "Visit saved competitor websites.",
        "Read pricing, plans, feature pages, and announcements.",
        "Compare findings with the previous snapshot in memory.",
        "Highlight meaningful changes.",
        "Create an action-oriented monitoring report.",
      ],
      approvals: [
        "No approval needed for reading public pages.",
        "Ask before contacting competitors or customers.",
        "Ask before changing any public business content.",
      ],
      output: "A weekly change report with screenshots/links, summary, and suggested response.",
    };
  }

  if (normalized.includes("interview")) {
    return {
      name: "Interview Prep Agent",
      goal: "Prepare a focused interview briefing from company information and recent news.",
      trigger: "Manual run before an interview",
      tools: ["Web search", "Page reader", "Memory", "RightHand OS inbox"],
      steps: [
        "Research the company website, product pages, and recent announcements.",
        "Extract business model, customers, competitors, and current priorities.",
        "Generate likely interview topics and questions.",
        "Prepare thoughtful questions for the interviewer.",
        "Save a crisp briefing for review.",
      ],
      approvals: [
        "No approval needed for public research.",
        "Ask before contacting employees.",
        "Ask before sending any external message.",
      ],
      output: "A briefing with company summary, product notes, risks, questions, and talking points.",
    };
  }

  return sampleBlueprint;
}

function ToolIcon({ name }: { name: string }) {
  if (name.toLowerCase().includes("search")) return <Search size={16} />;
  if (name.toLowerCase().includes("reader")) return <Globe2 size={16} />;
  if (name.toLowerCase().includes("calendar")) return <CalendarClock size={16} />;
  if (name.toLowerCase().includes("memory")) return <Layers3 size={16} />;
  return <MessageSquareText size={16} />;
}

function EventIcon({ type }: { type: RunEvent["icon"] }) {
  const props = { size: 17 };
  if (type === "search") return <Search {...props} />;
  if (type === "read") return <Eye {...props} />;
  if (type === "rank") return <Radar {...props} />;
  if (type === "write") return <Wand2 {...props} />;
  return <Check {...props} />;
}

function testStatusLabel(status: MvpTestStatus) {
  if (status === "passed") return "Passed";
  if (status === "local_fallback") return "Local fallback";
  if (status === "needs_key") return "Needs API key";
  if (status === "failed") return "Failed";
  return status.replaceAll("_", " ");
}

function scenarioStatusLabel(status: ScenarioStatus) {
  if (status === "works_now") return "Works now";
  if (status === "local_fallback") return "Local fallback";
  if (status === "needs_openai") return "Needs OpenAI";
  if (status === "needs_connector") return "Needs connector";
  return status.replaceAll("_", " ");
}

function roadmapStatusLabel(status: string) {
  if (status === "in_progress") return "In progress";
  return status.replaceAll("_", " ");
}

function runnerTrendLabel(status: string) {
  if (status === "green") return "Green";
  if (status === "needs_attention") return "Needs attention";
  if (status === "not_run") return "Not run";
  return status.replaceAll("_", " ");
}

function releaseGateStatusLabel(status: string) {
  if (status === "green") return "Green";
  if (status === "needs_attention") return "Needs attention";
  if (status === "not_run") return "Not run";
  return status.replaceAll("_", " ");
}

function proofStatusLabel(status: string) {
  if (status === "not_run") return "Not run";
  return status.replaceAll("_", " ");
}

function readinessStepStatusLabel(status: string) {
  if (status === "ready") return "Ready";
  if (status === "current") return "Current";
  if (status === "blocked") return "Blocked";
  return "Planned";
}

function compareExecutableRuns(current: ExecutableTestRun | null, baseline: ExecutableTestRun | null) {
  if (!current) {
    return {
      regressions: [] as ExecutableTestFailureFocus[],
      recoveries: [] as ExecutableTestFailureFocus[],
      carriedFailures: [] as ExecutableTestFailureFocus[],
    };
  }

  const baselineChecks = new Map((baseline?.checks ?? []).map((check) => [check.id, check]));
  const regressions: ExecutableTestFailureFocus[] = [];
  const recoveries: ExecutableTestFailureFocus[] = [];
  const carriedFailures: ExecutableTestFailureFocus[] = [];

  for (const check of current.checks) {
    const previous = baselineChecks.get(check.id);
    if (check.status === "failed" && previous?.status !== "failed") {
      regressions.push({
        id: check.id,
        label: check.label,
        area: check.area,
        detail: check.detail,
      });
    } else if (check.status !== "failed" && previous?.status === "failed") {
      recoveries.push({
        id: check.id,
        label: check.label,
        area: check.area,
        detail: check.detail,
      });
    } else if (check.status === "failed" && previous?.status === "failed") {
      carriedFailures.push({
        id: check.id,
        label: check.label,
        area: check.area,
        detail: check.detail,
      });
    }
  }

  return { regressions, recoveries, carriedFailures };
}

function surfaceCoverageStatusLabel(status?: string | null) {
  if (!status) return "Not run";
  if (status === "ready") return "Ready";
  if (status === "partial") return "Partial";
  if (status === "blocked") return "Blocked";
  if (status === "not_run") return "Not run";
  return status.replaceAll("_", " ");
}

function journeyStatusLabel(status: string) {
  if (status === "ready_now") return "Ready now";
  if (status === "staged_next") return "Staged next";
  return status.replaceAll("_", " ");
}

function planStepStatusLabel(status: string) {
  if (status === "ready") return "Ready";
  if (status === "current") return "Current";
  if (status === "planned") return "Planned";
  if (status === "blocked") return "Blocked";
  return status.replaceAll("_", " ");
}

function surfaceCtaLabel(surface: SurfaceId) {
  if (surface === "accounts") return "Open Accounts";
  if (surface === "permissions") return "Open Permissions";
  if (surface === "integrations") return "Stay in Integration Hub";
  return `Open ${surface.replaceAll("_", " ")}`;
}

function deltaLabel(value: number | null, suffix = "") {
  if (value === null) {
    return "No previous run";
  }
  if (value === 0) {
    return `No change${suffix}`;
  }
  return `${value > 0 ? "+" : ""}${value}${suffix}`;
}

function executableCheckStatusLabel(status: string) {
  if (status === "passed") return "Passed";
  if (status === "failed") return "Failed";
  return status.replaceAll("_", " ");
}

function executableScopeLabel(scope: ExecutableTestScope | "all") {
  if (scope === "all") return "All scopes";
  if (scope === "full") return "Full automation";
  if (scope === "product") return "Product surfaces";
  if (scope === "integrations") return "Integration Hub";
  if (scope === "permissions") return "Permissions";
  return "Accounts";
}

function runnerScopeStatusLabel(status: string) {
  if (status === "green") return "Green";
  if (status === "needs_attention") return "Needs attention";
  if (status === "not_run") return "Not run";
  return status.replaceAll("_", " ");
}

function approvalSourceLabel(source?: string) {
  if (source === "policy") return "Runtime policy";
  if (source === "blueprint_rule") return "Agent rule";
  return source ? source.replaceAll("_", " ") : "Approval";
}

function policyDecisionLabel(decision: string) {
  if (decision === "needs_approval") return "Needs approval";
  return decision.replaceAll("_", " ");
}

type SurfaceId =
  | "command"
  | "agents"
  | "inbox"
  | "timeline"
  | "permissions"
  | "integrations"
  | "accounts"
  | "build";

type ProductSurfaceId = Exclude<SurfaceId, "build">;

const productSurfaces: SurfaceId[] = [
  "command",
  "agents",
  "inbox",
  "timeline",
  "permissions",
  "integrations",
  "accounts",
];
const buildSurfaces: SurfaceId[] = ["build"];

const productSurfaceProofScopes: Record<ProductSurfaceId, ExecutableTestScope> = {
  command: "command",
  agents: "agents",
  inbox: "inbox",
  timeline: "timeline",
  permissions: "permissions",
  integrations: "integrations",
  accounts: "accounts",
};

const productSurfaceContext: Record<
  ProductSurfaceId,
  { customerPromise: string; buildConsoleOwns: string }
> = {
  command: {
    customerPromise: "Create work, launch agents, and route into the right workspace without exposing internal runtime tooling.",
    buildConsoleOwns: "Executable proof runs, regression history, and internal release-gate diagnostics.",
  },
  agents: {
    customerPromise: "Keep saved agents editable, versioned, and ready to run as a real product workspace.",
    buildConsoleOwns: "Deep runtime contracts, internal scenario audits, and non-customer diagnostic detail.",
  },
  inbox: {
    customerPromise: "Land results, action requests, and blocked work in a customer-facing queue first.",
    buildConsoleOwns: "Proof internals explaining why a result path is green, partial, or blocked.",
  },
  timeline: {
    customerPromise: "Show the execution story, approvals, tool calls, and artifacts as user-facing proof of work.",
    buildConsoleOwns: "Regression deltas, coverage math, and release-gate execution internals.",
  },
  permissions: {
    customerPromise: "Pause risky actions in a human-readable approval workspace before anything sensitive happens.",
    buildConsoleOwns: "Policy engine diagnostics, release-gate evidence, and low-level contract debugging.",
  },
  integrations: {
    customerPromise: "Explain which connector families are ready, staged next, or blocked in product terms.",
    buildConsoleOwns: "Connector SDK validation, full automated proof history, and internal readiness debugging.",
  },
  accounts: {
    customerPromise: "Stage provider onboarding safely without implying that real external accounts were touched.",
    buildConsoleOwns: "Onboarding proof internals, release gates, and connector/account contract diagnostics.",
  },
};

function readSurfaceFromHash(): SurfaceId {
  const candidate = window.location.hash.replace(/^#\/?/, "").trim().toLowerCase();
  const [surface] = candidate.split("/").filter(Boolean);
  return [...productSurfaces, ...buildSurfaces].includes(surface as SurfaceId)
    ? (surface as SurfaceId)
    : "command";
}

function readWorkspaceFocusFromHash() {
  const candidate = window.location.hash.replace(/^#\/?/, "").trim().toLowerCase();
  const [, focusId] = candidate.split("/").filter(Boolean);
  return focusId || null;
}

function buildWorkspaceRoute(surface: SurfaceId, focusId?: string | null) {
  return focusId ? `#/${surface}/${focusId}` : `#/${surface}`;
}

type EditableAgentForm = {
  name: string;
  goal: string;
  trigger: string;
  output: string;
  toolsText: string;
  stepsText: string;
  approvalsText: string;
  memoryText: string;
};

function listToEditorText(values: string[] | undefined) {
  return (values ?? []).join("\n");
}

function listFromEditorText(value: string) {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

function createEditableAgentForm(agent: AgentBlueprint | SavedAgent): EditableAgentForm {
  return {
    name: agent.name,
    goal: agent.goal,
    trigger: agent.trigger,
    output: agent.output,
    toolsText: listToEditorText(agent.tools),
    stepsText: listToEditorText(agent.steps),
    approvalsText: listToEditorText(agent.approvals),
    memoryText: listToEditorText("memory" in agent ? agent.memory : []),
  };
}

const surfaceHeaders: Record<SurfaceId, { eyebrow: string; title: string }> = {
  command: {
    eyebrow: "Personal AI operating layer",
    title: "Create AI agents by describing the work.",
  },
  agents: {
    eyebrow: "Agent workspace",
    title: "Manage the agents that work for you.",
  },
  inbox: {
    eyebrow: "Results and follow-up",
    title: "Review what your agents delivered and what needs attention.",
  },
  timeline: {
    eyebrow: "Run history",
    title: "Review what RightHand OS has done.",
  },
  permissions: {
    eyebrow: "Safety layer",
    title: "Approve sensitive work before it happens.",
  },
  integrations: {
    eyebrow: "Integration hub",
    title: "Connect the tools that make RightHand OS useful.",
  },
  accounts: {
    eyebrow: "Account onboarding",
    title: "Stage real providers without crossing the local safety boundary.",
  },
  build: {
    eyebrow: "Founder console",
    title: "Track the build without cluttering the product.",
  },
};

function App() {
  const [activeSurface, setActiveSurface] = useState<SurfaceId>(() => readSurfaceFromHash());
  const [workspaceFocusId, setWorkspaceFocusId] = useState<string | null>(() => readWorkspaceFocusFromHash());
  const [prompt, setPrompt] = useState(
    "Create an agent that finds new AI product launches every morning and gives me a concise summary.",
  );
  const [blueprint, setBlueprint] = useState<AgentBlueprint>(sampleBlueprint);
  const [running, setRunning] = useState(false);
  const [schedulerRunning, setSchedulerRunning] = useState(false);
  const [resumingRunId, setResumingRunId] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [runTrace, setRunTrace] = useState<RunEvent[]>(runEvents);
  const [runOutput, setRunOutput] = useState(sampleBlueprint.output);
  const [generationSource, setGenerationSource] = useState<BlueprintResponse["source"]>("local");
  const [generationNote, setGenerationNote] = useState("Prototype fallback loaded.");
  const [generationError, setGenerationError] = useState("");
  const [savedAgents, setSavedAgents] = useState<SavedAgent[]>([]);
  const [currentAgentId, setCurrentAgentId] = useState<string | null>(null);
  const [latestRun, setLatestRun] = useState<AgentRun | null>(null);
  const [runHistory, setRunHistory] = useState<AgentRun[]>([]);
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [inboxItems, setInboxItems] = useState<InboxItem[]>([]);
  const [runtimeTools, setRuntimeTools] = useState<ToolDefinition[]>([]);
  const [runtimeConnectors, setRuntimeConnectors] = useState<ConnectorDefinition[]>([]);
  const [connectorSdk, setConnectorSdk] = useState<ConnectorSdkResponse | null>(null);
  const [accountConnections, setAccountConnections] = useState<AccountConnectionsResponse | null>(null);
  const [accountHub, setAccountHub] = useState<AccountHubResponse | null>(null);
  const [approvalCenter, setApprovalCenter] = useState<ApprovalCenterResponse | null>(null);
  const [integrationHub, setIntegrationHub] = useState<IntegrationHubResponse | null>(null);
  const [nightBuild, setNightBuild] = useState<NightBuildResponse | null>(null);
  const [aiProviderStatus, setAiProviderStatus] = useState<AiProviderStatusResponse | null>(null);
  const [runtimeKernel, setRuntimeKernel] = useState<RuntimeKernelResponse | null>(null);
  const [openAiLiveTest, setOpenAiLiveTest] = useState<OpenAiLiveTestResponse | null>(null);
  const [testCenter, setTestCenter] = useState<TestCenterResponse | null>(null);
  const [testRunner, setTestRunner] = useState<TestRunnerResponse | null>(null);
  const [demoGuide, setDemoGuide] = useState<DemoGuideResponse | null>(null);
  const [productRoadmap, setProductRoadmap] = useState<ProductRoadmapResponse | null>(null);
  const [portfolioPack, setPortfolioPack] = useState<PortfolioPackResponse | null>(null);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string | null>(null);
  const [lastGeneratedPrompt, setLastGeneratedPrompt] = useState("");
  const [capabilityPlan, setCapabilityPlan] = useState<CapabilityPlan | null>(null);
  const [runtimeVersion, setRuntimeVersion] = useState("tool-runtime-v1");
  const [policyRuntimeVersion, setPolicyRuntimeVersion] = useState("permission-policy-v1");
  const [actionRuntimeVersion, setActionRuntimeVersion] = useState("action-runtime-v1");
  const [connectorRuntimeVersion, setConnectorRuntimeVersion] = useState("connector-runtime-v1");
  const [connectorSdkRuntimeVersion, setConnectorSdkRuntimeVersion] = useState("connector-sdk-v1");
  const [runtimeKernelVersion, setRuntimeKernelVersion] = useState("runtime-kernel-v1");
  const [capabilityRuntimeVersion, setCapabilityRuntimeVersion] = useState("capability-runtime-v1");
  const [browserRuntimeVersion, setBrowserRuntimeVersion] = useState("browser-runtime-v1");
  const [accountRuntimeVersion, setAccountRuntimeVersion] = useState("account-runtime-v1");
  const [nightBuildRuntimeVersion, setNightBuildRuntimeVersion] = useState("night-build-v1");
  const [aiProviderRuntimeVersion, setAiProviderRuntimeVersion] = useState("ai-provider-v1");
  const [openAiLiveTestRuntimeVersion, setOpenAiLiveTestRuntimeVersion] = useState("openai-live-test-v1");
  const [testCenterRuntimeVersion, setTestCenterRuntimeVersion] = useState("test-center-v1");
  const [testRunnerRuntimeVersion, setTestRunnerRuntimeVersion] = useState("test-runner-v1");
  const [scenarioLibraryRuntimeVersion, setScenarioLibraryRuntimeVersion] = useState("scenario-library-v1");
  const [guidedDemoRuntimeVersion, setGuidedDemoRuntimeVersion] = useState("guided-demo-v1");
  const [productRoadmapRuntimeVersion, setProductRoadmapRuntimeVersion] = useState("product-roadmap-v1");
  const [portfolioPackRuntimeVersion, setPortfolioPackRuntimeVersion] = useState("portfolio-pack-v1");
  const executionPlanRuntimeVersion = "execution-plan-v1";
  const [refinePrompt, setRefinePrompt] = useState(
    "Remember that I prefer remote-friendly options and ask before sending any external message.",
  );
  const [refining, setRefining] = useState(false);
  const [savingAgentEdit, setSavingAgentEdit] = useState(false);
  const [agentEditor, setAgentEditor] = useState<EditableAgentForm>(() =>
    createEditableAgentForm(sampleBlueprint),
  );
  const [checkingTests, setCheckingTests] = useState(false);
  const [runningExecutableTests, setRunningExecutableTests] = useState(false);
  const [runningOpenAiLiveTest, setRunningOpenAiLiveTest] = useState(false);
  const [selectedExecutableRunId, setSelectedExecutableRunId] = useState<string | null>(null);
  const [selectedIntegrationFamilyId, setSelectedIntegrationFamilyId] = useState<string | null>(null);
  const [runnerScope, setRunnerScope] = useState<ExecutableTestScope | "all">("all");
  const [runnerAreaFilter, setRunnerAreaFilter] = useState("all");
  const [runnerStatusFilter, setRunnerStatusFilter] = useState("all");
  const [versions, setVersions] = useState<AgentVersion[]>([]);
  const runIntervalRef = useRef<number | null>(null);
  const currentAgent = savedAgents.find((agent) => agent.id === currentAgentId) ?? null;
  const activeCount = savedAgents.filter((agent) => agent.status === "active").length;
  const pausedCount = savedAgents.filter((agent) => agent.status === "paused").length;
  const pendingApprovalCount = approvals.filter((approval) => approval.status === "pending").length;
  const unreadInboxCount = inboxItems.filter((item) => !item.read).length;
  const actionRequiredInboxCount = inboxItems.filter((item) => item.status === "action_required").length;
  const readyInboxCount = inboxItems.filter((item) => item.status === "ready").length;
  const blockedInboxCount = inboxItems.filter((item) => item.status === "blocked").length;
  const displayedCapabilityPlan = latestRun?.capabilityPlan ?? capabilityPlan;
  const displayedExecutionPlan = latestRun?.executionPlan ?? null;
  const currentExecutionNode = displayedExecutionPlan?.nodes.find(
    (node) => node.id === displayedExecutionPlan.currentNodeId,
  );
  const selectedRunApprovals = latestRun ? approvals.filter((approval) => approval.runId === latestRun.id) : [];
  const selectedRunPolicyChecks = latestRun?.policyChecks ?? [];
  const selectedRunToolCalls = latestRun?.toolCalls ?? [];
  const selectedRunPendingActions = latestRun?.pendingActions ?? [];
  const selectedRunArtifacts = latestRun?.artifacts ?? [];
  const selectedRunCompletedEvents = latestRun?.events.filter((event) => event.icon === "done").length ?? 0;
  const completedMilestones = buildMilestones.filter((item) => item.status === "done").length;
  const currentMilestones = buildMilestones.filter((item) => item.status === "current").length;
  const mvpProgress = Math.round(
    ((completedMilestones + currentMilestones * 0.5) / buildMilestones.length) * 100,
  );
  const currentMilestone = buildMilestones.find((item) => item.status === "current");
  const selectedScenario = demoGuide?.scenarios.find((scenario) => scenario.id === selectedScenarioId) ?? null;
  const phaseOne = productRoadmap?.phases.find((phase) => phase.id === "phase_1_mvp_foundation") ?? null;
  const currentRoadmapPhase = productRoadmap?.currentPhase ?? null;
  const currentRoadmapMilestone =
    currentRoadmapPhase?.milestones.find((milestone) => milestone.status === "current") ?? null;
  const activeRoadmapPhases =
    productRoadmap?.activePhases ?? productRoadmap?.phases?.filter((phase) => phase.status === "in_progress") ?? [];
  const supportingActivePhase = activeRoadmapPhases.find((phase) => phase.id !== productRoadmap?.currentPhaseId) ?? null;
  const readyConnectors = integrationHub?.connectors.filter((connector) => connector.status === "available") ?? [];
  const lockedConnectors = integrationHub?.connectors.filter((connector) => connector.status === "locked") ?? [];
  const integrationProviders = integrationHub?.providers ?? accountConnections?.providers ?? [];
  const integrationReadinessPlans = integrationHub?.readinessPlans ?? [];
  const commandRecentInbox = inboxItems.slice(0, 4);
  const commandRecentAgents = savedAgents.slice(0, 4);
  const commandLatestArtifact = latestRun?.artifacts?.[0] ?? null;
  const commandSurfaceCoverageById = new Map(
    (testRunner?.surfaceCoverage?.surfaces ?? []).map((surface) => [surface.id, surface] as const),
  );
  const providerUnlockCount =
    integrationHub?.summary.unlocksMapped ??
    integrationProviders.reduce((sum, provider) => sum + provider.unlocks.length, 0);
  const latestExecutableRun = testRunner?.latestRun ?? null;
  const latestExecutableReleaseGates = latestExecutableRun?.releaseGates ?? {
    total: 0,
    passed: 0,
    failed: 0,
    status: "not_run",
    checks: [],
  };
  const latestOpenAiLiveRun = openAiLiveTest?.latestRun ?? null;
  const automatedRunHistory = testRunner?.history ?? [];
  const automatedRunnerTrend = testRunner?.trend ?? null;
  const automatedRunnerSummary = testRunner?.summary ?? null;
  const automatedRunnerCoverage = testRunner?.coverage ?? null;
  const automatedRunnerConnectorCoverage = testRunner?.connectorCoverage ?? null;
  const automatedRunnerSurfaceCoverage = testRunner?.surfaceCoverage ?? null;
  const automatedRunnerScopeCoverage = testRunner?.scopeCoverage ?? null;
  const automatedRunnerProductSeparation = testRunner?.productSeparation ?? null;
  const automatedRunnerSurfaceCoverageMap = new Map(
    (automatedRunnerSurfaceCoverage?.surfaces ?? []).map((surface) => [surface.id, surface] as const),
  );
  const integrationSurfaceCoverage = integrationHub?.surfaceCoverage ?? automatedRunnerSurfaceCoverage;
  const integrationProductSeparation = integrationHub?.productSeparation ?? automatedRunnerProductSeparation;
  const selectedExecutableRun =
    automatedRunHistory.find((run) => run.id === selectedExecutableRunId) ?? latestExecutableRun;
  const selectedExecutableRunIndex = selectedExecutableRun
    ? automatedRunHistory.findIndex((run) => run.id === selectedExecutableRun.id)
    : -1;
  const selectedRunnerBaseline =
    selectedExecutableRunIndex >= 0 ? automatedRunHistory[selectedExecutableRunIndex + 1] ?? null : null;
  const selectedRunnerFailures = selectedExecutableRun?.failureFocus ?? [];
  const selectedRunnerReleaseGates = selectedExecutableRun?.releaseGates ?? {
    total: 0,
    passed: 0,
    failed: 0,
    status: "not_run",
    checks: [],
  };
  const selectedRunnerChanges = compareExecutableRuns(selectedExecutableRun, selectedRunnerBaseline);
  const selectedRunnerAreaOptions = Array.from(
    new Set((selectedExecutableRun?.checks ?? []).map((check) => check.area)),
  );
  const filteredExecutableChecks = (selectedExecutableRun?.checks ?? []).filter((check) => {
    const areaMatch = runnerAreaFilter === "all" || check.area === runnerAreaFilter;
    const statusMatch = runnerStatusFilter === "all" || check.status === runnerStatusFilter;
    return areaMatch && statusMatch;
  });
  const runnerPassRate = selectedExecutableRun?.summary.total
    ? Math.round((selectedExecutableRun.summary.passed / selectedExecutableRun.summary.total) * 100)
    : 0;
  const selectedRunnerIsLatest = Boolean(
    selectedExecutableRun && latestExecutableRun && selectedExecutableRun.id === latestExecutableRun.id,
  );
  const providerReadinessLabel = integrationProviders.length
    ? `${integrationProviders.filter((provider) => provider.status === "connected").length} connected · ${
        integrationProviders.filter((provider) => provider.status !== "connected").length
      } staged`
    : "Provider staging will appear when the API is connected";
  const accountHubFamilies = accountHub?.families ?? [];
  const accountHubProviders = accountHub?.providers ?? [];
  const accountHubChecklist = accountHub?.checklist ?? [];
  const accountWorkspaceRoutes = accountHub?.workspaceRoutes ?? [];
  const approvalCenterFamilies = approvalCenter?.families ?? [];
  const approvalCenterWorkspaceRoutes = approvalCenter?.workspaceRoutes ?? [];
  const approvalCenterChecklist = approvalCenter?.checklist ?? [];
  const connectorFamilyReadiness = [
    {
      label: "Research",
      readiness:
        runtimeConnectors.filter((connector) => ["public_web", "web_search"].includes(connector.id)).filter(
          (connector) => connector.status === "available",
        ).length,
      total: runtimeConnectors.filter((connector) => ["public_web", "web_search"].includes(connector.id)).length,
      detail: "Public reading is ready. Discovery still waits on managed search.",
    },
    {
      label: "Calendar",
      readiness:
        runtimeConnectors.filter((connector) => ["local_calendar_demo", "real_calendar"].includes(connector.id)).filter(
          (connector) => connector.status === "available",
        ).length,
      total: runtimeConnectors.filter((connector) => ["local_calendar_demo", "real_calendar"].includes(connector.id)).length,
      detail: "Local draft/send proof exists before OAuth calendar writes.",
    },
    {
      label: "Browser",
      readiness:
        runtimeConnectors.filter((connector) => ["browser_planner_demo", "browser_control"].includes(connector.id)).filter(
          (connector) => connector.status === "available",
        ).length,
      total: runtimeConnectors.filter((connector) => ["browser_planner_demo", "browser_control"].includes(connector.id)).length,
      detail: "Observe and plan is available. Real control remains locked behind approvals.",
    },
    {
      label: "Communication",
      readiness: runtimeConnectors.filter((connector) => ["email"].includes(connector.id)).filter(
        (connector) => connector.status === "available",
      ).length,
      total: runtimeConnectors.filter((connector) => ["email"].includes(connector.id)).length,
      detail: "Mail stays staged until approval-gated send paths are implemented.",
    },
    {
      label: "Knowledge",
      readiness: runtimeConnectors.filter((connector) => ["sheets"].includes(connector.id)).filter(
        (connector) => connector.status === "available",
      ).length,
      total: runtimeConnectors.filter((connector) => ["sheets"].includes(connector.id)).length,
      detail: "Structured sheet memory is planned after account safety stays green.",
    },
  ];
  const selectedScenarioGenerated = Boolean(
    selectedScenario && lastGeneratedPrompt.trim() === selectedScenario.prompt.trim(),
  );
  const demoHasRun = Boolean(latestRun && selectedScenarioGenerated);
  const demoHasGraph = Boolean(displayedExecutionPlan && demoHasRun);
  const demoReadyToResume = latestRun?.status === "ready_to_resume";
  const demoCompleted = latestRun?.status === "completed" && demoHasRun;
  const demoHasArtifact = Boolean(latestRun?.artifacts?.length && demoHasRun);
  const guidedDemoActionLabel = !selectedScenario
    ? "Load Recommended"
    : !selectedScenarioGenerated
      ? "Generate Blueprint"
      : !demoHasRun
        ? "Run Test"
        : latestRun?.status === "waiting_approval"
          ? "Approve In Queue"
          : latestRun?.status === "ready_to_resume"
            ? "Resume Run"
            : "Review Proof";
  const activeSurfaceHeader = surfaceHeaders[activeSurface];
  const integrationChecklist = integrationHub?.checklist ?? [];
  const integrationFamilies = integrationHub?.families ?? [];
  const integrationJourneys = integrationHub?.journeys ?? [];
  const integrationReadinessBoard = integrationHub?.readinessBoard ?? [];
  const integrationConnectorCatalog = integrationHub?.connectorCatalog ?? [];
  const selectedIntegrationFamily =
    integrationFamilies.find((family) => family.id === selectedIntegrationFamilyId) ?? integrationFamilies[0] ?? null;
  const selectedIntegrationReadinessCard =
    integrationReadinessBoard.find((item) => item.id === selectedIntegrationFamily?.id) ?? null;
  const selectedIntegrationReadinessPlan =
    integrationReadinessPlans.find((plan) => plan.id === selectedIntegrationFamily?.id) ?? null;
  const selectedIntegrationConnectorCatalog = integrationConnectorCatalog.filter(
    (connector) => connector.familyId === selectedIntegrationFamily?.id,
  );
  const selectedIntegrationProviders = integrationProviders.filter((provider) =>
    (selectedIntegrationFamily?.providerIds ?? []).includes(provider.id),
  );
  const selectedIntegrationRouteProof =
    (testRunner?.routeCoverage?.routes ?? []).find(
      (route) => route.surface === "integrations" && route.id === selectedIntegrationFamily?.id,
    ) ?? null;
  const accountConnectorCatalog = integrationConnectorCatalog.filter(
    (connector) => connector.recommendedSurface === "accounts",
  );
  const permissionReadinessRoutes = approvalCenterWorkspaceRoutes.length
    ? approvalCenterWorkspaceRoutes
    : integrationReadinessBoard.filter((item) => item.recommendedSurface === "permissions");
  const focusedAccountWorkspaceRoute =
    activeSurface === "accounts"
      ? accountWorkspaceRoutes.find((route) => route.id === workspaceFocusId) ?? null
      : null;
  const focusedPermissionWorkspaceRoute =
    activeSurface === "permissions"
      ? permissionReadinessRoutes.find((route) => route.id === workspaceFocusId) ?? null
      : null;
  const selectedAccountWorkspaceRoute =
    accountWorkspaceRoutes.find((route) => route.id === focusedAccountWorkspaceRoute?.id) ??
    accountWorkspaceRoutes[0] ??
    null;
  const selectedAccountRouteProof =
    (testRunner?.routeCoverage?.routes ?? []).find(
      (route) => route.surface === "accounts" && route.id === selectedAccountWorkspaceRoute?.id,
    ) ?? null;
  const selectedPermissionWorkspaceRoute =
    permissionReadinessRoutes.find((route) => route.id === focusedPermissionWorkspaceRoute?.id) ??
    permissionReadinessRoutes[0] ??
    null;
  const selectedPermissionRouteProof =
    (testRunner?.routeCoverage?.routes ?? []).find(
      (route) => route.surface === "permissions" && route.id === selectedPermissionWorkspaceRoute?.id,
    ) ?? null;
  const commandShortcuts = [
    {
      surface: "agents" as const,
      focusId: null,
      label: "Agents",
      detail: `${savedAgents.length} saved agents · ${activeCount} active`,
    },
    {
      surface: "inbox" as const,
      focusId: null,
      label: "Inbox",
      detail: `${unreadInboxCount} unread · ${actionRequiredInboxCount} need attention`,
    },
    {
      surface: "timeline" as const,
      focusId: null,
      label: "Timeline",
      detail: `${runHistory.length} recorded runs · ${latestRun?.status ?? "no recent run"}`,
    },
    {
      surface: "permissions" as const,
      focusId: selectedPermissionWorkspaceRoute?.id ?? permissionReadinessRoutes[0]?.id ?? null,
      label: "Permissions",
      detail: `${approvalCenter?.summary.pendingApprovals ?? pendingApprovalCount} pending approvals · ${
        approvalCenter?.summary.readyFamilies ?? 0
      } safety layers proof-ready`,
    },
    {
      surface: "integrations" as const,
      focusId: selectedIntegrationFamily?.id ?? integrationFamilies[0]?.id ?? null,
      label: "Integration Hub",
      detail: `${readyConnectors.length} ready connectors · ${lockedConnectors.length} staged next`,
    },
    {
      surface: "accounts" as const,
      focusId: selectedAccountWorkspaceRoute?.id ?? accountWorkspaceRoutes[0]?.id ?? null,
      label: "Accounts",
      detail: `${accountHub?.summary.stagedProviders ?? integrationProviders.length} staged providers · ${
        accountHub?.summary.readyFamilies ?? 0
      } families proof-ready`,
    },
  ].map((shortcut) => ({
    ...shortcut,
    proof: commandSurfaceCoverageById.get(shortcut.surface) ?? null,
  }));
  const commandWorkspaceRoutes: CommandWorkspaceRouteCard[] = [
    ...(selectedIntegrationReadinessCard
      ? [
          {
            id: `integrations:${selectedIntegrationReadinessCard.id}`,
            label: selectedIntegrationReadinessCard.label,
            surface: selectedIntegrationReadinessCard.recommendedSurface as SurfaceId,
            focusId: selectedIntegrationReadinessCard.id,
            stage: selectedIntegrationReadinessCard.stage,
            proofStatus: selectedIntegrationReadinessCard.proofStatus,
            proofLabel: selectedIntegrationReadinessCard.proofLabel,
            customerValue: selectedIntegrationReadinessCard.customerValue,
            safetyBoundary: selectedIntegrationReadinessCard.safetyBoundary,
            workspaceRoute: selectedIntegrationReadinessCard.workspaceRoute,
            nextUnlock: selectedIntegrationReadinessCard.nextUnlock,
          },
        ]
      : []),
    ...(selectedAccountWorkspaceRoute
      ? [
          {
            id: `accounts:${selectedAccountWorkspaceRoute.id}`,
            label: selectedAccountWorkspaceRoute.label,
            surface: "accounts" as SurfaceId,
            focusId: selectedAccountWorkspaceRoute.id,
            stage: selectedAccountWorkspaceRoute.stage,
            proofStatus: selectedAccountWorkspaceRoute.proofStatus,
            proofLabel: selectedAccountWorkspaceRoute.proofLabel,
            customerValue: selectedAccountWorkspaceRoute.customerValue,
            safetyBoundary: selectedAccountWorkspaceRoute.safetyBoundary,
            workspaceRoute: selectedAccountWorkspaceRoute.workspaceRoute,
            nextUnlock: selectedAccountWorkspaceRoute.nextUnlock,
          },
        ]
      : []),
    ...(selectedPermissionWorkspaceRoute
      ? [
          {
            id: `permissions:${selectedPermissionWorkspaceRoute.id}`,
            label: selectedPermissionWorkspaceRoute.label,
            surface: "permissions" as SurfaceId,
            focusId: selectedPermissionWorkspaceRoute.id,
            stage: selectedPermissionWorkspaceRoute.stage,
            proofStatus: selectedPermissionWorkspaceRoute.proofStatus,
            proofLabel: selectedPermissionWorkspaceRoute.proofLabel,
            customerValue: selectedPermissionWorkspaceRoute.customerValue,
            safetyBoundary: selectedPermissionWorkspaceRoute.safetyBoundary,
            workspaceRoute: selectedPermissionWorkspaceRoute.workspaceRoute,
            nextUnlock: selectedPermissionWorkspaceRoute.nextUnlock,
          },
        ]
      : []),
  ];
  const providerApprovalHighlights = accountHubProviders
    .filter((provider) => provider.approvalGates.length > 0)
    .slice(0, 4);
  const calendarReadSandbox = integrationHub?.calendarReadSandbox ?? null;
  const calendarOAuthSandbox = integrationHub?.calendarOAuthSandbox ?? null;
  const calendarWriteSandbox = integrationHub?.calendarWriteSandbox ?? null;

  useEffect(() => {
    if (activeSurface !== "integrations") {
      return;
    }

    if (!integrationFamilies.length) {
      if (selectedIntegrationFamilyId !== null) {
        setSelectedIntegrationFamilyId(null);
      }
      return;
    }

    const focusedFamilyId =
      workspaceFocusId && integrationFamilies.some((family) => family.id === workspaceFocusId)
        ? workspaceFocusId
        : null;
    const nextFamilyId =
      focusedFamilyId ??
      (selectedIntegrationFamilyId &&
      integrationFamilies.some((family) => family.id === selectedIntegrationFamilyId)
        ? selectedIntegrationFamilyId
        : integrationFamilies[0].id);

    if (nextFamilyId !== selectedIntegrationFamilyId) {
      setSelectedIntegrationFamilyId(nextFamilyId);
    }

    if (nextFamilyId !== workspaceFocusId) {
      setWorkspaceFocusId(nextFamilyId);
      window.history.replaceState(null, "", buildWorkspaceRoute("integrations", nextFamilyId));
    }
  }, [activeSurface, integrationFamilies, selectedIntegrationFamilyId, workspaceFocusId]);

  useEffect(() => {
    if (activeSurface !== "accounts") {
      return;
    }

    if (!accountWorkspaceRoutes.length) {
      if (workspaceFocusId !== null) {
        setWorkspaceFocusId(null);
        window.history.replaceState(null, "", buildWorkspaceRoute("accounts"));
      }
      return;
    }

    const nextRouteId =
      workspaceFocusId && accountWorkspaceRoutes.some((route) => route.id === workspaceFocusId)
        ? workspaceFocusId
        : accountWorkspaceRoutes[0].id;

    if (nextRouteId !== workspaceFocusId) {
      setWorkspaceFocusId(nextRouteId);
      window.history.replaceState(null, "", buildWorkspaceRoute("accounts", nextRouteId));
    }
  }, [activeSurface, accountWorkspaceRoutes, workspaceFocusId]);

  useEffect(() => {
    if (activeSurface !== "permissions") {
      return;
    }

    if (!permissionReadinessRoutes.length) {
      if (workspaceFocusId !== null) {
        setWorkspaceFocusId(null);
        window.history.replaceState(null, "", buildWorkspaceRoute("permissions"));
      }
      return;
    }

    const nextRouteId =
      workspaceFocusId && permissionReadinessRoutes.some((route) => route.id === workspaceFocusId)
        ? workspaceFocusId
        : permissionReadinessRoutes[0].id;

    if (nextRouteId !== workspaceFocusId) {
      setWorkspaceFocusId(nextRouteId);
      window.history.replaceState(null, "", buildWorkspaceRoute("permissions", nextRouteId));
    }
  }, [activeSurface, permissionReadinessRoutes, workspaceFocusId]);

  useEffect(() => {
    if (!automatedRunHistory.length) {
      if (selectedExecutableRunId !== null) {
        setSelectedExecutableRunId(null);
      }
      return;
    }

    if (!selectedExecutableRunId || !automatedRunHistory.some((run) => run.id === selectedExecutableRunId)) {
      setSelectedExecutableRunId(automatedRunHistory[0].id);
    }
  }, [automatedRunHistory, selectedExecutableRunId]);

  useEffect(() => {
    if (runnerAreaFilter !== "all" && !selectedRunnerAreaOptions.includes(runnerAreaFilter)) {
      setRunnerAreaFilter("all");
    }
  }, [runnerAreaFilter, selectedRunnerAreaOptions]);

  useEffect(() => {
    void refreshTestRunner(runnerScope);
  }, [runnerScope]);

  function navigateToSurface(surface: SurfaceId, focusId?: string | null) {
    setActiveSurface(surface);
    setWorkspaceFocusId(focusId ?? null);
    window.history.replaceState(null, "", buildWorkspaceRoute(surface, focusId ?? null));
  }

  useEffect(() => {
    void refreshAgents();
    void refreshRuns();
    void refreshApprovals();
    void refreshInbox();
    void refreshTools();
    void refreshConnectors();
    void refreshIntegrationHub();
    void refreshConnectorSdk();
    void refreshAccounts();
    void refreshAccountHub();
    void refreshApprovalCenter();
    void refreshNightBuild();
    void refreshAiProvider();
    void refreshRuntimeKernel();
    void refreshOpenAiLiveTest();
    void refreshTestCenter();
    void refreshDemoGuide();
    void refreshProductRoadmap();
    void refreshPortfolioPack();
    void resolveCapabilities(sampleBlueprint);
    return () => {
      if (runIntervalRef.current) {
        window.clearInterval(runIntervalRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      setActiveSurface(readSurfaceFromHash());
      setWorkspaceFocusId(readWorkspaceFocusFromHash());
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  function syncAgentEditor(agent: AgentBlueprint | SavedAgent) {
    setAgentEditor(createEditableAgentForm(agent));
  }

  async function refreshAgents() {
    try {
      const response = await fetch("/api/agents");
      if (!response.ok) {
        throw new Error(`Agent registry returned ${response.status}.`);
      }
      const data = (await response.json()) as { agents: SavedAgent[] };
      setSavedAgents(data.agents);
    } catch (error) {
      setGenerationError(
        error instanceof Error ? error.message : "Could not load the agent registry.",
      );
    }
  }

  async function refreshRuns() {
    try {
      const response = await fetch("/api/runs");
      if (!response.ok) {
        throw new Error(`Run history returned ${response.status}.`);
      }
      const data = (await response.json()) as { runs: AgentRun[] };
      setRunHistory(data.runs);
      return data.runs;
    } catch {
      setRunHistory([]);
      return [];
    }
  }

  async function refreshApprovals() {
    try {
      const response = await fetch("/api/approvals");
      if (!response.ok) {
        throw new Error(`Approval queue returned ${response.status}.`);
      }
      const data = (await response.json()) as { approvals: ApprovalItem[] };
      setApprovals(data.approvals);
    } catch {
      setApprovals([]);
    }
  }

  async function refreshInbox() {
    try {
      const response = await fetch("/api/inbox");
      if (!response.ok) {
        throw new Error(`Inbox returned ${response.status}.`);
      }
      const data = (await response.json()) as { inbox: InboxItem[] };
      setInboxItems(data.inbox);
      return data.inbox;
    } catch {
      setInboxItems([]);
      return [];
    }
  }

  async function refreshTools() {
    try {
      const response = await fetch("/api/tools");
      if (!response.ok) {
        throw new Error(`Tool runtime returned ${response.status}.`);
      }
      const data = (await response.json()) as {
        tools: ToolDefinition[];
        runtimeVersion: string;
        policyRuntimeVersion: string;
        actionRuntimeVersion: string;
        connectorRuntimeVersion: string;
        connectorSdkRuntimeVersion: string;
        browserRuntimeVersion: string;
      };
      setRuntimeTools(data.tools);
      setRuntimeVersion(data.runtimeVersion);
      setPolicyRuntimeVersion(data.policyRuntimeVersion);
      setActionRuntimeVersion(data.actionRuntimeVersion);
      setConnectorRuntimeVersion(data.connectorRuntimeVersion);
      setConnectorSdkRuntimeVersion(data.connectorSdkRuntimeVersion);
      setBrowserRuntimeVersion(data.browserRuntimeVersion);
    } catch {
      setRuntimeTools([]);
    }
  }

  async function refreshConnectors() {
    try {
      const response = await fetch("/api/connectors");
      if (!response.ok) {
        throw new Error(`Connector runtime returned ${response.status}.`);
      }
      const data = (await response.json()) as {
        connectors: ConnectorDefinition[];
        connectorRuntimeVersion: string;
        connectorSdkRuntimeVersion: string;
        browserRuntimeVersion: string;
        capabilityRuntimeVersion: string;
      };
      setRuntimeConnectors(data.connectors);
      setConnectorRuntimeVersion(data.connectorRuntimeVersion);
      setConnectorSdkRuntimeVersion(data.connectorSdkRuntimeVersion);
      setBrowserRuntimeVersion(data.browserRuntimeVersion);
      setCapabilityRuntimeVersion(data.capabilityRuntimeVersion);
    } catch {
      setRuntimeConnectors([]);
    }
  }

  async function refreshConnectorSdk() {
    try {
      const response = await fetch("/api/connector-sdk");
      if (!response.ok) {
        throw new Error(`Connector SDK returned ${response.status}.`);
      }
      const data = (await response.json()) as ConnectorSdkResponse;
      setConnectorSdk(data);
      setConnectorSdkRuntimeVersion(data.connectorSdkRuntimeVersion);
      setBrowserRuntimeVersion(data.browserRuntimeVersion);
    } catch {
      setConnectorSdk(null);
    }
  }

  async function refreshAccounts() {
    try {
      const response = await fetch("/api/accounts");
      if (!response.ok) {
        throw new Error(`Account runtime returned ${response.status}.`);
      }
      const data = (await response.json()) as AccountConnectionsResponse;
      setAccountConnections(data);
      setAccountRuntimeVersion(data.accountRuntimeVersion);
    } catch {
      setAccountConnections(null);
    }
  }

  async function refreshAccountHub() {
    try {
      const response = await fetch("/api/account-hub");
      if (!response.ok) {
        throw new Error(`Account Hub returned ${response.status}.`);
      }
      const data = (await response.json()) as AccountHubResponse;
      setAccountHub(data);
      setAccountRuntimeVersion(data.accountRuntimeVersion);
      setConnectorRuntimeVersion(data.connectorRuntimeVersion);
      setTestRunnerRuntimeVersion(data.testRunnerRuntimeVersion);
    } catch {
      setAccountHub(null);
    }
  }

  async function refreshApprovalCenter() {
    try {
      const response = await fetch("/api/approval-center");
      if (!response.ok) {
        throw new Error(`Approval Center returned ${response.status}.`);
      }
      const data = (await response.json()) as ApprovalCenterResponse;
      setApprovalCenter(data);
      setAccountRuntimeVersion(data.accountRuntimeVersion);
      setTestRunnerRuntimeVersion(data.testRunnerRuntimeVersion);
    } catch {
      setApprovalCenter(null);
    }
  }

  async function refreshIntegrationHub() {
    try {
      const response = await fetch("/api/integration-hub");
      if (!response.ok) {
        throw new Error(`Integration Hub returned ${response.status}.`);
      }
      const data = (await response.json()) as IntegrationHubResponse;
      setIntegrationHub(data);
      setConnectorRuntimeVersion(data.connectorRuntimeVersion);
      setAccountRuntimeVersion(data.accountRuntimeVersion);
      setTestRunnerRuntimeVersion(data.testRunnerRuntimeVersion);
    } catch {
      setIntegrationHub(null);
    }
  }

  async function refreshNightBuild() {
    try {
      const response = await fetch("/api/night-build");
      if (!response.ok) {
        throw new Error(`Night Build runtime returned ${response.status}.`);
      }
      const data = (await response.json()) as NightBuildResponse;
      setNightBuild(data);
      setNightBuildRuntimeVersion(data.nightBuildRuntimeVersion);
    } catch {
      setNightBuild(null);
    }
  }

  async function refreshAiProvider() {
    try {
      const response = await fetch("/api/ai-provider");
      if (!response.ok) {
        throw new Error(`AI provider runtime returned ${response.status}.`);
      }
      const data = (await response.json()) as AiProviderStatusResponse;
      setAiProviderStatus(data);
      setAiProviderRuntimeVersion(data.aiProviderRuntimeVersion);
    } catch {
      setAiProviderStatus(null);
    }
  }

  async function refreshRuntimeKernel() {
    try {
      const response = await fetch("/api/runtime-kernel");
      if (!response.ok) {
        throw new Error(`Runtime Kernel returned ${response.status}.`);
      }
      const data = (await response.json()) as RuntimeKernelResponse;
      setRuntimeKernel(data);
      setRuntimeKernelVersion(data.runtimeKernelVersion);
      setRuntimeVersion(data.toolRuntimeVersion);
      setPolicyRuntimeVersion(data.policyRuntimeVersion);
      setActionRuntimeVersion(data.actionRuntimeVersion);
      setConnectorRuntimeVersion(data.connectorRuntimeVersion);
      setConnectorSdkRuntimeVersion(data.connectorSdkRuntimeVersion);
      setCapabilityRuntimeVersion(data.capabilityRuntimeVersion);
      setBrowserRuntimeVersion(data.browserRuntimeVersion);
      setTestRunnerRuntimeVersion(data.testRunnerRuntimeVersion);
    } catch {
      setRuntimeKernel(null);
    }
  }

  async function refreshOpenAiLiveTest() {
    try {
      const response = await fetch("/api/openai-live-test");
      if (!response.ok) {
        throw new Error(`OpenAI live test path returned ${response.status}.`);
      }
      const data = (await response.json()) as OpenAiLiveTestResponse;
      setOpenAiLiveTest(data);
      setOpenAiLiveTestRuntimeVersion(data.openAiLiveTestRuntimeVersion);
      setAiProviderRuntimeVersion(data.aiProviderRuntimeVersion);
    } catch {
      setOpenAiLiveTest(null);
    }
  }

  async function refreshTestCenter() {
    setCheckingTests(true);
    try {
      const response = await fetch("/api/test-center");
      if (!response.ok) {
        throw new Error(`Test Center returned ${response.status}.`);
      }
      const data = (await response.json()) as TestCenterResponse;
      setTestCenter(data);
      setTestCenterRuntimeVersion(data.testCenterRuntimeVersion);
      setAiProviderRuntimeVersion(data.aiProviderRuntimeVersion);
    } catch {
      setTestCenter(null);
    } finally {
      setCheckingTests(false);
    }
  }

  async function refreshDemoGuide() {
    try {
      const response = await fetch("/api/demo-guide");
      if (!response.ok) {
        throw new Error(`Demo Guide returned ${response.status}.`);
      }
      const data = (await response.json()) as DemoGuideResponse;
      setDemoGuide(data);
      setGuidedDemoRuntimeVersion(data.guidedDemoRuntimeVersion);
      setScenarioLibraryRuntimeVersion(data.scenarioLibraryRuntimeVersion);
      setSelectedScenarioId((current) => current ?? data.guide.recommendedScenarioId);
    } catch {
      setDemoGuide(null);
    }
  }

  async function refreshTestRunner(scope: ExecutableTestScope | "all" = runnerScope) {
    try {
      const response = await fetch(`/api/test-runner?scope=${encodeURIComponent(scope)}`);
      if (!response.ok) {
        throw new Error(`Executable Test Runner returned ${response.status}.`);
      }
      const data = (await response.json()) as TestRunnerResponse;
      setTestRunner(data);
      setTestRunnerRuntimeVersion(data.testRunnerRuntimeVersion);
      setSelectedExecutableRunId((current) =>
        current && data.history.some((run) => run.id === current)
          ? current
          : (data.latestRun?.id ?? null),
      );
    } catch {
      setTestRunner(null);
    }
  }

  async function refreshProductRoadmap() {
    try {
      const response = await fetch("/api/product-roadmap");
      if (!response.ok) {
        throw new Error(`Product Roadmap returned ${response.status}.`);
      }
      const data = (await response.json()) as ProductRoadmapResponse;
      setProductRoadmap(data);
      setProductRoadmapRuntimeVersion(data.productRoadmapRuntimeVersion);
    } catch {
      setProductRoadmap(null);
    }
  }

  async function refreshPortfolioPack() {
    try {
      const response = await fetch("/api/portfolio-pack");
      if (!response.ok) {
        throw new Error(`Portfolio Pack returned ${response.status}.`);
      }
      const data = (await response.json()) as PortfolioPackResponse;
      setPortfolioPack(data);
      setPortfolioPackRuntimeVersion(data.portfolioPackRuntimeVersion);
      setProductRoadmapRuntimeVersion(data.productRoadmapRuntimeVersion);
    } catch {
      setPortfolioPack(null);
    }
  }

  async function runMvpCheckup() {
    await Promise.all([
      refreshAiProvider(),
      refreshOpenAiLiveTest(),
      refreshTestCenter(),
      refreshTestRunner(runnerScope),
      refreshTools(),
      refreshConnectors(),
      refreshRuntimeKernel(),
      refreshIntegrationHub(),
      refreshConnectorSdk(),
      refreshAccounts(),
      refreshAccountHub(),
      refreshApprovalCenter(),
      refreshNightBuild(),
      refreshDemoGuide(),
      refreshProductRoadmap(),
      refreshPortfolioPack(),
    ]);
  }

  async function runExecutableTestRunner(scope: ExecutableTestScope = "full") {
    setRunningExecutableTests(true);
    try {
      const response = await fetch("/api/test-runner/run", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({ scope }),
      });
      if (!response.ok) {
        throw new Error(`Executable Test Runner returned ${response.status}.`);
      }
      const data = (await response.json()) as TestRunnerResponse & { run: ExecutableTestRun };
      setSelectedExecutableRunId(data.run.id);
      setRunnerAreaFilter("all");
      setRunnerStatusFilter("all");
      await Promise.all([
        refreshTestRunner(scope),
        refreshIntegrationHub(),
        refreshAccountHub(),
        refreshApprovalCenter(),
        refreshRuntimeKernel(),
        refreshTestCenter(),
      ]);
    } catch (error) {
      setGenerationError(
        error instanceof Error ? error.message : "Could not run the executable test runner.",
      );
    } finally {
      setRunningExecutableTests(false);
    }
  }

  async function runOpenAiLiveTest() {
    setRunningOpenAiLiveTest(true);
    try {
      const response = await fetch("/api/openai-live-test/run", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({ allowApiSpend: true }),
      });
      if (!response.ok) {
        throw new Error(`OpenAI live test path returned ${response.status}.`);
      }
      const data = (await response.json()) as OpenAiLiveTestResponse & { run: OpenAiLiveTestRun };
      setOpenAiLiveTest({
        openAiLiveTestRuntimeVersion: data.openAiLiveTestRuntimeVersion,
        aiProviderRuntimeVersion: data.aiProviderRuntimeVersion,
        provider: data.provider,
        model: data.model,
        connected: data.connected,
        mode: data.mode,
        latestRun: data.run,
        safety: data.safety,
        checklist: data.checklist,
        setupSteps: data.setupSteps,
      });
      setOpenAiLiveTestRuntimeVersion(data.openAiLiveTestRuntimeVersion);
    } catch (error) {
      setGenerationError(error instanceof Error ? error.message : "Could not run OpenAI live test.");
    } finally {
      setRunningOpenAiLiveTest(false);
    }
  }

  async function resolveCapabilities(nextBlueprint: AgentBlueprint) {
    try {
      const response = await fetch("/api/capabilities/resolve", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({ blueprint: nextBlueprint }),
      });
      if (!response.ok) {
        throw new Error(`Capability resolver returned ${response.status}.`);
      }
      const data = (await response.json()) as { capabilityPlan: CapabilityPlan };
      setCapabilityPlan(data.capabilityPlan);
      setCapabilityRuntimeVersion(data.capabilityPlan.runtimeVersion);
    } catch {
      setCapabilityPlan(null);
    }
  }

  async function refreshVersions(agentId: string) {
    try {
      const response = await fetch(`/api/agents/${agentId}/versions`);
      if (!response.ok) {
        throw new Error(`Version history returned ${response.status}.`);
      }
      const data = (await response.json()) as { versions: AgentVersion[] };
      setVersions(data.versions);
    } catch {
      setVersions([]);
    }
  }

  function loadAgent(agent: SavedAgent) {
    setBlueprint(agent);
    syncAgentEditor(agent);
    void resolveCapabilities(agent);
    setCurrentAgentId(agent.id);
    setLastGeneratedPrompt("");
    setRunOutput(agent.output);
    setRunTrace(runEvents);
    setLatestRun(null);
    setActiveStep(0);
    setGenerationNote(`${agent.name} loaded from saved drafts.`);
    void refreshVersions(agent.id);
  }

  function showRun(run: AgentRun) {
    setLatestRun(run);
    setCapabilityPlan(run.capabilityPlan ?? null);
    setRunTrace(run.events);
    setRunOutput(run.finalOutput);
    setActiveStep(run.events.length - 1);
    setGenerationNote(`${run.agentName} run loaded from history.`);
  }

  async function openInboxItem(item: InboxItem) {
    const runs = await refreshRuns();
    const run = runs.find((candidate) => candidate.id === item.runId);
    if (run) {
      showRun(run);
    }

    if (!item.read) {
      try {
        const response = await fetch(`/api/inbox/${item.id}`, {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({ read: true }),
        });
        if (response.ok) {
          const data = (await response.json()) as { item: InboxItem };
          setInboxItems((items) =>
            items.map((candidate) => (candidate.id === item.id ? data.item : candidate)),
          );
        }
      } catch {
        // Inbox read state is non-critical for the main agent flow.
      }
    }
  }

  async function generateForPrompt(nextPrompt: string) {
    const trimmedPrompt = nextPrompt.trim();
    if (!trimmedPrompt) {
      setGenerationError("Describe the agent you want RightHand OS to create.");
      return;
    }

    setGenerating(true);
    setGenerationError("");
    setActiveStep(0);
    setRunning(false);

    try {
      const response = await fetch("/api/generate-agent-blueprint", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({ prompt: trimmedPrompt }),
      });

      if (!response.ok) {
        throw new Error(`Blueprint API returned ${response.status}.`);
      }

      const data = (await response.json()) as BlueprintResponse;
      setBlueprint(data.blueprint);
      syncAgentEditor(data.blueprint);
      void resolveCapabilities(data.blueprint);
      setCurrentAgentId(null);
      setRunOutput(data.blueprint.output);
      setRunTrace(runEvents);
      setLatestRun(null);
      setVersions([]);
      setGenerationSource(data.source);
      setLastGeneratedPrompt(trimmedPrompt);
      setGenerationNote(
        data.source === "openai"
          ? `Generated with ${data.model ?? "OpenAI"}.`
          : (data.note ?? "Generated with local fallback."),
      );
    } catch (error) {
      const fallback = buildBlueprint(trimmedPrompt);
      setBlueprint(fallback);
      syncAgentEditor(fallback);
      void resolveCapabilities(fallback);
      setCurrentAgentId(null);
      setLatestRun(null);
      setVersions([]);
      setGenerationSource("local");
      setLastGeneratedPrompt(trimmedPrompt);
      setGenerationNote("The API server was not reachable, so the UI used its local fallback.");
      setGenerationError(error instanceof Error ? error.message : "Could not generate blueprint.");
    } finally {
      setGenerating(false);
    }
  }

  function generate() {
    void generateForPrompt(prompt);
  }

  async function runMvpTest(testId: string) {
    if (testId === "blueprint_generation") {
      const nextPrompt =
        "Create an agent that finds new AI product launches every morning and gives me a concise summary.";
      setPrompt(nextPrompt);
      await generateForPrompt(nextPrompt);
      return;
    }

    if (testId === "calendar_demo_flow") {
      const nextPrompt = "Book a meeting with Mani tomorrow.";
      setPrompt(nextPrompt);
      await generateForPrompt(nextPrompt);
      return;
    }

    if (testId === "browser_plan_safety") {
      const nextPrompt = "Create an agent that opens a browser page, fills a form, and waits before submit.";
      setPrompt(nextPrompt);
      await generateForPrompt(nextPrompt);
      return;
    }

    if (testId === "ai_provider") {
      await Promise.all([refreshAiProvider(), refreshTestCenter()]);
      return;
    }

    await runMvpCheckup();
  }

  function loadScenario(scenario: DemoScenario) {
    setSelectedScenarioId(scenario.id);
    setPrompt(scenario.prompt);
    setLatestRun(null);
    setRunTrace(runEvents);
    setActiveStep(0);
    setGenerationError("");
    setGenerationNote(`${scenario.title} loaded. Generate the blueprint when ready.`);
  }

  async function generateScenario(scenario: DemoScenario) {
    setSelectedScenarioId(scenario.id);
    setPrompt(scenario.prompt);
    await generateForPrompt(scenario.prompt);
  }

  async function runGuidedDemoNext() {
    const scenario =
      selectedScenario ??
      demoGuide?.scenarios.find((item) => item.id === demoGuide.summary.recommendedScenarioId) ??
      demoGuide?.scenarios[0] ??
      null;

    if (!scenario) {
      setGenerationError("Scenario library is not loaded yet.");
      return;
    }

    if (!selectedScenario || selectedScenario.id !== scenario.id) {
      loadScenario(scenario);
      return;
    }

    if (!selectedScenarioGenerated) {
      await generateScenario(scenario);
      return;
    }

    if (!demoHasRun) {
      await runTest();
      return;
    }

    if (latestRun?.status === "waiting_approval") {
      setGenerationNote("Approve the pending action in the Approval Queue, then continue the guided demo.");
      return;
    }

    if (latestRun?.status === "ready_to_resume") {
      await resumeRun(latestRun.id);
      return;
    }

    setGenerationNote("Guided demo proof is complete. Review the artifact, execution graph, and inbox result.");
  }

  function demoStepStatus(stepId: string) {
    if (stepId === "select_scenario") {
      return selectedScenario ? "done" : "current";
    }
    if (stepId === "generate_blueprint") {
      if (selectedScenarioGenerated) return "done";
      return selectedScenario ? "current" : "pending";
    }
    if (stepId === "run_test") {
      if (demoHasRun) return "done";
      return selectedScenarioGenerated ? "current" : "pending";
    }
    if (stepId === "review_graph") {
      if (demoHasGraph) return "done";
      return demoHasRun ? "current" : "pending";
    }
    if (stepId === "approve_action") {
      if (demoCompleted || demoReadyToResume) return "done";
      if (latestRun?.status === "waiting_approval") return "current";
      return "pending";
    }
    if (stepId === "resume_run") {
      if (demoCompleted) return "done";
      return demoReadyToResume ? "current" : "pending";
    }
    if (stepId === "show_artifact") {
      if (demoHasArtifact && demoCompleted) return "done";
      return demoCompleted ? "current" : "pending";
    }
    return "pending";
  }

  function animateTrace(events: RunEvent[]) {
    if (runIntervalRef.current) {
      window.clearInterval(runIntervalRef.current);
    }
    setRunning(true);
    setActiveStep(0);
    runIntervalRef.current = window.setInterval(() => {
      setActiveStep((step) => {
        if (step >= events.length - 1) {
          if (runIntervalRef.current) {
            window.clearInterval(runIntervalRef.current);
          }
          setRunning(false);
          return step;
        }
        return step + 1;
      });
    }, 720);
  }

  async function runTest() {
    setGenerationError("");
    try {
      const response = await fetch("/api/runs", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({ agentId: currentAgentId, blueprint }),
      });

      if (!response.ok) {
        throw new Error(`Run API returned ${response.status}.`);
      }

      const data = (await response.json()) as { run: AgentRun; approvals: ApprovalItem[] };
      setLatestRun(data.run);
      setCapabilityPlan(data.run.capabilityPlan ?? null);
      setRunHistory((runs) => [data.run, ...runs.filter((run) => run.id !== data.run.id)].slice(0, 8));
      setApprovals((items) => [...data.approvals, ...items].slice(0, 12));
      void refreshInbox();
      setRunTrace(data.run.events);
      setRunOutput(data.run.finalOutput);
      setGenerationNote(
        data.approvals.length
          ? `Test run paused for ${data.run.agentName}; ${data.approvals.length} approval needed.`
          : `Test run completed for ${data.run.agentName}.`,
      );
      animateTrace(data.run.events);
    } catch (error) {
      setLatestRun(null);
      setRunTrace(runEvents);
      setRunOutput(blueprint.output);
      setGenerationError(error instanceof Error ? error.message : "Could not run agent.");
      animateTrace(runEvents);
    }
  }

  async function runActiveAgents() {
    setSchedulerRunning(true);
    setGenerationError("");

    try {
      const response = await fetch("/api/scheduler/tick", {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error(`Scheduler returned ${response.status}.`);
      }

      const data = (await response.json()) as {
        ran: number;
        runs: AgentRun[];
        approvals: ApprovalItem[];
        duplicateSkips?: Array<{
          agentId: string;
          agentName: string;
          runId: string;
          startedAt: string;
        }>;
      };
      if (data.ran === 0) {
        if ((data.duplicateSkips?.length ?? 0) > 0) {
          setGenerationNote(
            `Already ran ${data.duplicateSkips?.length} active agent${data.duplicateSkips?.length === 1 ? "" : "s"} a moment ago, so RightHand OS skipped duplicate runs.`,
          );
        } else {
          setGenerationNote("No active agents to run. Activate a saved agent first.");
        }
        return;
      }

      const firstRun = data.runs[0];
      setRunHistory((runs) => [...data.runs, ...runs].slice(0, 8));
      setApprovals((items) => [...data.approvals, ...items].slice(0, 12));
      void refreshInbox();
      setLatestRun(firstRun);
      setCapabilityPlan(firstRun.capabilityPlan ?? null);
      setRunTrace(firstRun.events);
      setRunOutput(firstRun.finalOutput);
      setActiveStep(firstRun.events.length - 1);
      setGenerationNote(
        `Scheduler ran ${data.ran} active agent${data.ran === 1 ? "" : "s"}${
          data.approvals.length ? ` and paused ${data.approvals.length} action for approval.` : "."
        }${(data.duplicateSkips?.length ?? 0) > 0 ? ` Skipped ${data.duplicateSkips?.length} recent duplicate.` : ""}`,
      );
    } catch (error) {
      setGenerationError(error instanceof Error ? error.message : "Could not run active agents.");
    } finally {
      setSchedulerRunning(false);
    }
  }

  async function saveDraft() {
    setGenerationError("");
    try {
      const response = await fetch("/api/agents", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({ blueprint }),
      });

      if (!response.ok) {
        throw new Error(`Agent registry returned ${response.status}.`);
      }

      const data = (await response.json()) as { agent: SavedAgent };
      setSavedAgents((agents) => [data.agent, ...agents.filter((agent) => agent.id !== data.agent.id)]);
      setBlueprint(data.agent);
      syncAgentEditor(data.agent);
      setCurrentAgentId(data.agent.id);
      setGenerationNote(`${data.agent.name} saved to the agent registry.`);
      void refreshVersions(data.agent.id);
    } catch (error) {
      setGenerationError(error instanceof Error ? error.message : "Could not save agent.");
    }
  }

  async function updateAgentStatus(status: SavedAgent["status"]) {
    if (!currentAgentId) {
      setGenerationError("Save or select an agent before changing its status.");
      return;
    }

    setGenerationError("");

    try {
      const response = await fetch(`/api/agents/${currentAgentId}/status`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({ status }),
      });

      if (!response.ok) {
        throw new Error(`Status update returned ${response.status}.`);
      }

      const data = (await response.json()) as { agent: SavedAgent };
      setSavedAgents((agents) => [data.agent, ...agents.filter((agent) => agent.id !== data.agent.id)]);
      setBlueprint(data.agent);
      syncAgentEditor(data.agent);
      void resolveCapabilities(data.agent);
      setGenerationNote(`${data.agent.name} is now ${data.agent.status}.`);
    } catch (error) {
      setGenerationError(error instanceof Error ? error.message : "Could not update status.");
    }
  }

  async function saveEditedAgent() {
    if (!currentAgentId) {
      setGenerationError("Select a saved agent before using the visual editor.");
      return;
    }

    setSavingAgentEdit(true);
    setGenerationError("");

    try {
      const response = await fetch(`/api/agents/${currentAgentId}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          summary: "Updated in visual editor.",
          changes: {
            name: agentEditor.name,
            goal: agentEditor.goal,
            trigger: agentEditor.trigger,
            output: agentEditor.output,
            tools: listFromEditorText(agentEditor.toolsText),
            steps: listFromEditorText(agentEditor.stepsText),
            approvals: listFromEditorText(agentEditor.approvalsText),
            memory: listFromEditorText(agentEditor.memoryText),
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`Visual editor save returned ${response.status}.`);
      }

      const data = (await response.json()) as {
        agent: SavedAgent;
        patch: { summary: string };
      };
      setSavedAgents((agents) => [data.agent, ...agents.filter((agent) => agent.id !== data.agent.id)]);
      setBlueprint(data.agent);
      syncAgentEditor(data.agent);
      void resolveCapabilities(data.agent);
      setRunOutput(data.agent.output);
      setGenerationNote(`${data.patch.summary} Version ${data.agent.version} saved.`);
      await refreshVersions(data.agent.id);
    } catch (error) {
      setGenerationError(error instanceof Error ? error.message : "Could not save visual agent edits.");
    } finally {
      setSavingAgentEdit(false);
    }
  }

  async function resolveApproval(id: string, status: "approved" | "rejected") {
    setGenerationError("");

    try {
      const response = await fetch(`/api/approvals/${id}/status`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({ status }),
      });

      if (!response.ok) {
        throw new Error(`Approval update returned ${response.status}.`);
      }

      const data = (await response.json()) as { approval: ApprovalItem };
      setApprovals((items) =>
        items.map((approval) => (approval.id === id ? data.approval : approval)),
      );
      setGenerationNote(`${data.approval.title} ${status}.`);
      const runs = await refreshRuns();
      await refreshInbox();
      const updatedRun = runs.find((run) => run.id === data.approval.runId);
      if (updatedRun && latestRun?.id === updatedRun.id) {
        setLatestRun(updatedRun);
        setCapabilityPlan(updatedRun.capabilityPlan ?? null);
        setRunTrace(updatedRun.events);
        setRunOutput(updatedRun.finalOutput);
        setActiveStep(updatedRun.events.length - 1);
      }
    } catch (error) {
      setGenerationError(error instanceof Error ? error.message : "Could not update approval.");
    }
  }

  async function resumeRun(runId: string) {
    setResumingRunId(runId);
    setGenerationError("");

    try {
      const response = await fetch(`/api/runs/${runId}/resume`, {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error(`Resume run returned ${response.status}.`);
      }

      const data = (await response.json()) as { run: AgentRun };
      setLatestRun(data.run);
      setCapabilityPlan(data.run.capabilityPlan ?? null);
      setRunHistory((runs) => [data.run, ...runs.filter((run) => run.id !== data.run.id)].slice(0, 8));
      setRunTrace(data.run.events);
      setRunOutput(data.run.finalOutput);
      setActiveStep(data.run.events.length - 1);
      void refreshInbox();
      setGenerationNote(`${data.run.agentName} resumed after approval.`);
    } catch (error) {
      setGenerationError(error instanceof Error ? error.message : "Could not resume run.");
    } finally {
      setResumingRunId(null);
    }
  }

  async function refineAgent() {
    const instruction = refinePrompt.trim();
    if (!currentAgentId) {
      setGenerationError("Save or select a draft agent before refining it.");
      return;
    }
    if (!instruction) {
      setGenerationError("Tell RightHand OS how this agent should change.");
      return;
    }

    setRefining(true);
    setGenerationError("");

    try {
      const response = await fetch(`/api/agents/${currentAgentId}/updates`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({ instruction }),
      });

      if (!response.ok) {
        throw new Error(`Agent update returned ${response.status}.`);
      }

      const data = (await response.json()) as {
        agent: SavedAgent;
        patch: { summary: string; source: string };
      };
      setSavedAgents((agents) => [data.agent, ...agents.filter((agent) => agent.id !== data.agent.id)]);
      setBlueprint(data.agent);
      syncAgentEditor(data.agent);
      void resolveCapabilities(data.agent);
      setRunOutput(data.agent.output);
      setRunTrace(runEvents);
      setLatestRun(null);
      setActiveStep(0);
      setRefinePrompt("");
      setGenerationNote(`${data.patch.summary} Version ${data.agent.version} saved.`);
      await refreshVersions(data.agent.id);
    } catch (error) {
      setGenerationError(error instanceof Error ? error.message : "Could not update agent.");
    } finally {
      setRefining(false);
    }
  }

  function renderProductWorkspaceContract(surfaceId: ProductSurfaceId) {
    const coverage = automatedRunnerSurfaceCoverageMap.get(surfaceId) ?? null;
    const context = productSurfaceContext[surfaceId];
    const proofScope = productSurfaceProofScopes[surfaceId];
    const proofLane = automatedRunnerScopeCoverage?.scopes.find((scope) => scope.id === proofScope) ?? null;
    const proofCheckLabels = coverage?.proofCheckLabels ?? [];
    const proofChecks =
      coverage?.proofChecks ??
      proofCheckLabels.map((label, index) => ({
        id: coverage?.proofCheckIds?.[index] ?? `${surfaceId}-proof-${index}`,
        label,
        status: coverage?.status === "ready" ? "passed" : "not_run",
        detail: coverage?.detail ?? "Run the executable test runner to refresh proof for this workspace contract.",
      }));
    const checksPassingLabel = coverage
      ? `${coverage.passedChecks}/${coverage.proofCheckIds.length} mapped checks passing`
      : "No proof recorded yet";

    return (
      <article className="surfacePanel wide workspaceContractPanel">
        <div className="cardHeader compact">
          <div>
            <h2>{surfaceHeaders[surfaceId].title}</h2>
            <small>{context.customerPromise}</small>
          </div>
          <div className={`proofBadge ${coverage?.status ?? "blocked"}`}>
            <strong>{surfaceCoverageStatusLabel(coverage?.status ?? "not_run")}</strong>
            <span>{checksPassingLabel}</span>
          </div>
        </div>
        <div className="workspaceContractGrid">
          <div className="runtimeSummary workspaceSummary">
            <span>{testRunner?.testRunnerRuntimeVersion ?? testRunnerRuntimeVersion}</span>
            <strong>{coverage?.recommendedAction ?? "Run the executable test runner from Build Console."}</strong>
            <small>{coverage?.detail ?? "This page does not have recorded proof coverage yet."}</small>
            {proofLane ? (
              <div className="runnerFocusList">
                <span>{proofLane.label}</span>
                <span>{runnerScopeStatusLabel(proofLane.status)}</span>
                <span>
                  {proofLane.latestCompletedAt
                    ? new Date(proofLane.latestCompletedAt).toLocaleString()
                    : "No page-owned proof recorded yet"}
                </span>
              </div>
            ) : null}
          </div>
          <div className="workspaceBoundaryCard">
            <strong>Build Console stays internal</strong>
            <p>{context.buildConsoleOwns}</p>
            {automatedRunnerProductSeparation ? (
              <small>{automatedRunnerProductSeparation.detail}</small>
            ) : (
              <small>Customer pages stay separate from internal runtime diagnostics.</small>
            )}
          </div>
        </div>
        {proofChecks.length ? (
          <div className="proofChecklist">
            {proofChecks.map((check) => (
              <div
                className={`proofItem ${
                  check.status === "passed"
                    ? "passed"
                    : check.status === "not_run"
                      ? "pending"
                      : "failed"
                }`}
                key={`${surfaceId}-${check.id}`}
              >
                <strong>{check.label}</strong>
                <span>{check.detail}</span>
              </div>
            ))}
          </div>
        ) : null}
        <div className="workspaceContractActions">
          <button
            className="secondaryButton compactButton"
            onClick={() => void runExecutableTestRunner(proofScope)}
            disabled={runningExecutableTests}
          >
            <CirclePlay size={16} />
            {runningExecutableTests ? "Running..." : `Run ${proofLane?.label ?? coverage?.recommendedProofLabel ?? "Workspace"} Proof`}
          </button>
          <button className="secondaryButton compactButton" onClick={() => navigateToSurface("build")}>
            <Radar size={16} />
            Open Build Console
          </button>
        </div>
      </article>
    );
  }

  return (
    <main className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brandMark">
            <Sparkles size={20} />
          </div>
          <div>
            <strong>RightHand OS</strong>
            <span>Agent OS</span>
          </div>
        </div>

        <nav className="nav">
          <span className="navSectionLabel">Product</span>
          <button
            className={`navItem ${activeSurface === "command" ? "active" : ""}`}
            aria-label="Command"
            title="Command Center"
            onClick={() => navigateToSurface("command")}
          >
            <Bot size={18} />
            <span>Command</span>
          </button>
          <button
            className={`navItem ${activeSurface === "agents" ? "active" : ""}`}
            aria-label="Agents"
            title="My Agents"
            onClick={() => navigateToSurface("agents")}
          >
            <Layers3 size={18} />
            <span>Agents</span>
          </button>
          <button
            className={`navItem ${activeSurface === "inbox" ? "active" : ""}`}
            aria-label="Inbox"
            title="RightHand OS Inbox"
            onClick={() => navigateToSurface("inbox")}
          >
            <Inbox size={18} />
            <span>Inbox</span>
          </button>
          <button
            className={`navItem ${activeSurface === "timeline" ? "active" : ""}`}
            aria-label="Timeline"
            title="Activity Timeline"
            onClick={() => navigateToSurface("timeline")}
          >
            <Activity size={18} />
            <span>Timeline</span>
          </button>
          <button
            className={`navItem ${activeSurface === "permissions" ? "active" : ""}`}
            aria-label="Permissions"
            title="Permissions"
            onClick={() => navigateToSurface("permissions")}
          >
            <ShieldCheck size={18} />
            <span>Permissions</span>
          </button>
          <button
            className={`navItem ${activeSurface === "integrations" ? "active" : ""}`}
            aria-label="Integrations"
            title="Integration Hub"
            onClick={() => navigateToSurface("integrations")}
          >
            <PlugZap size={18} />
            <span>Integrations</span>
          </button>
          <button
            className={`navItem ${activeSurface === "accounts" ? "active" : ""}`}
            aria-label="Accounts"
            title="Accounts"
            onClick={() => navigateToSurface("accounts")}
          >
            <KeyRound size={18} />
            <span>Accounts</span>
          </button>
          <span className="navSectionLabel">Internal</span>
          <button
            className={`navItem ${activeSurface === "build" ? "active" : ""}`}
            aria-label="Build Console"
            title="Build Console"
            onClick={() => navigateToSurface("build")}
          >
            <Radar size={18} />
            <span>Build Console</span>
          </button>
        </nav>

        <div className="sidebarPanel">
          <span className="panelLabel">Active Agents</span>
          <strong>{activeCount}</strong>
          <small>
            {pausedCount} paused · {pendingApprovalCount} approvals · {unreadInboxCount} inbox
          </small>
        </div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">{activeSurfaceHeader.eyebrow}</p>
            <h1>{activeSurfaceHeader.title}</h1>
          </div>
          <div className="topbarActions">
            {activeSurface === "build" ? (
              <button
                className="secondaryButton"
                onClick={() => void runMvpCheckup()}
                disabled={checkingTests}
              >
                <Radar size={17} />
                {checkingTests ? "Checking..." : "Run Build Checkup"}
              </button>
            ) : (
              <>
                <button
                  className="secondaryButton"
                  onClick={() => void runActiveAgents()}
                  disabled={schedulerRunning}
                >
                  <CirclePlay size={17} />
                  {schedulerRunning ? "Running..." : "Run Active"}
                </button>
                <button className="iconButton" title="Create new agent">
                  <Plus size={20} />
                </button>
              </>
            )}
          </div>
        </header>

        {activeSurface === "build" ? (
          <>
        <section className="buildProgress" aria-label="RightHand OS build progress">
          <div className="progressHero">
            <div>
              <p className="eyebrow">Project Status</p>
              <h2>
                {mvpProgress === 100
                  ? "RightHand OS MVP foundation is complete."
                  : "RightHand OS MVP is in the runtime foundation stage."}
              </h2>
              <p>
                The fixed scope is to prove a working agent OS loop: prompt to blueprint,
                capability plan, tool execution, approvals, actions, graph trace, safe account
                boundaries, night-build handoff, and saved results.
              </p>
            </div>
            <div className="progressScore" aria-label={`${mvpProgress}% MVP foundation progress`}>
              <strong>{mvpProgress}%</strong>
              <span>MVP foundation</span>
            </div>
          </div>
          <div className="progressBar" aria-hidden="true">
            <span style={{ width: `${mvpProgress}%` }} />
          </div>
          <div className="progressStats">
            <div>
              <span>Done</span>
              <strong>{completedMilestones}</strong>
            </div>
            <div>
              <span>Current</span>
              <strong>{currentMilestones}</strong>
            </div>
            <div>
              <span>Next</span>
              <strong>{buildMilestones.filter((item) => item.status === "next").length}</strong>
            </div>
            <div>
              <span>{currentMilestone ? "Current build" : "MVP state"}</span>
              <strong>{currentMilestone?.label ?? "Foundation complete"}</strong>
            </div>
          </div>
          <div className="milestoneGrid">
            {buildMilestones.map((milestone) => (
              <div className={`milestone ${milestone.status}`} key={milestone.label}>
                <div className="milestoneHeader">
                  <span>
                    {milestone.status === "done" ? (
                      <Check size={14} />
                    ) : milestone.status === "current" ? (
                      <CirclePlay size={14} />
                    ) : (
                      <ChevronRight size={14} />
                    )}
                  </span>
                  <strong>{milestone.label}</strong>
                </div>
                <p>{milestone.detail}</p>
              </div>
            ))}
          </div>
          <div className="scopeGuardrail">
            <div>
              <strong>On track</strong>
              <span>Core OS runtime, agent creation, approvals, connector foundation, inspectable execution, and safe handoff.</span>
            </div>
            <div>
              <strong>Not now</strong>
              <span>Marketplace, billing, team admin, mobile app, and real account writes before connector safety is ready.</span>
            </div>
          </div>
        </section>

        <section className="runtimeKernelLayer" aria-label="Runtime Kernel">
          <div className="runtimeKernelHero">
            <div>
              <p className="eyebrow">Runtime Kernel</p>
              <h2>{runtimeKernel?.status === "governed_runtime_active" ? "The governed agent runtime is active." : "Runtime Kernel is loading."}</h2>
              <p>
                {runtimeKernel?.thesis ??
                  "RightHand OS needs a controlled environment where agents can use tools, apply policy, pause for approval, and leave proof."}
              </p>
            </div>
            <div className="kernelScore">
              <span>{runtimeKernel?.runtimeKernelVersion ?? runtimeKernelVersion}</span>
              <strong>{runtimeKernel?.summary.advancedReadiness ?? 0}%</strong>
              <small>runtime readiness</small>
            </div>
          </div>

          <div className="kernelStatsGrid">
            <div>
              <span>Layers</span>
              <strong>{runtimeKernel ? `${runtimeKernel.summary.activeLayers}/${runtimeKernel.summary.layers}` : "0/0"}</strong>
              <small>active</small>
            </div>
            <div>
              <span>Tools</span>
              <strong>{runtimeKernel?.summary.tools ?? runtimeTools.length}</strong>
              <small>{runtimeVersion}</small>
            </div>
            <div>
              <span>Connectors</span>
              <strong>{runtimeKernel?.summary.availableConnectors ?? readyConnectors.length}</strong>
              <small>{runtimeKernel?.summary.lockedConnectors ?? lockedConnectors.length} locked</small>
            </div>
            <div>
              <span>Approval gates</span>
              <strong>{runtimeKernel?.summary.approvalGatedActions ?? 0}</strong>
              <small>{actionRuntimeVersion}</small>
            </div>
          </div>

          <div className="kernelLoopStrip">
            {(runtimeKernel?.kernelLoop ?? []).map((step, index) => (
              <div key={step.id}>
                <span>{index + 1}</span>
                <strong>{step.label}</strong>
                <small>{step.runtime}</small>
              </div>
            ))}
          </div>

          <div className="kernelGrid">
            <article className="kernelPanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>Runtime Layers</h2>
                  <small>{runtimeKernel?.currentTruth ?? "Current runtime truth appears after the API loads."}</small>
                </div>
                <Layers3 size={18} />
              </div>
              <div className="kernelLayerGrid">
                {(runtimeKernel?.layers ?? []).map((layer) => (
                  <div className={layer.status} key={layer.id}>
                    <span>{layer.runtime}</span>
                    <strong>{layer.label}</strong>
                    <p>{layer.responsibility}</p>
                    <small>{layer.proof}</small>
                  </div>
                ))}
              </div>
            </article>

            <article className="kernelPanel">
              <div className="cardHeader compact">
                <h2>Safety Guardrails</h2>
                <ShieldCheck size={18} />
              </div>
              <div className="kernelList">
                {(runtimeKernel?.guardrails ?? []).map((guardrail) => (
                  <div className={guardrail.status} key={guardrail.id}>
                    <strong>{guardrail.label}</strong>
                    <span>{guardrail.status.replaceAll("_", " ")}</span>
                    <p>{guardrail.detail}</p>
                  </div>
                ))}
              </div>
            </article>

            <article className="kernelPanel">
              <div className="cardHeader compact">
                <h2>Runtime Modes</h2>
                <Power size={18} />
              </div>
              <div className="kernelList">
                {(runtimeKernel?.modes ?? []).map((mode) => (
                  <div className={mode.status} key={mode.id}>
                    <strong>{mode.label}</strong>
                    <span>{mode.status.replaceAll("_", " ")} · external effect: {mode.externalEffect ? "yes" : "no"}</span>
                    <p>{mode.detail}</p>
                  </div>
                ))}
              </div>
            </article>

            <article className="kernelPanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>Enterprise Control Plane</h2>
                  <small>
                    {runtimeKernel
                      ? `${runtimeKernel.summary.controlPlaneActive} active · ${runtimeKernel.summary.controlPlanePartial} partial · ${runtimeKernel.summary.controlPlanePlanned} planned`
                      : "Classifying enterprise-grade runtime controls"}
                  </small>
                </div>
                <ShieldQuestion size={18} />
              </div>
              <div className="controlPlaneGrid">
                {(runtimeKernel?.controlPlane ?? []).map((control) => (
                  <div className={control.status} key={control.id}>
                    <span>{control.status.replaceAll("_", " ")}</span>
                    <strong>{control.label}</strong>
                    <p>{control.enterpriseNeed}</p>
                    <small>{control.currentState}</small>
                    <em>{control.nextBuild}</em>
                  </div>
                ))}
              </div>
            </article>

            <article className="kernelPanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>Security Runtime</h2>
                  <small>
                    {runtimeKernel
                      ? `${runtimeKernel.summary.secretGrants ?? 0} secret grants · ${runtimeKernel.summary.modelRoutes ?? 0} model routes · ${runtimeKernel.summary.sandboxBoundaries ?? 0} sandboxes`
                      : "Secret vault, model routing, and sandbox policy"}
                  </small>
                </div>
                <KeyRound size={18} />
              </div>
              <div className="securityStoryLead">
                <strong>{runtimeKernel?.securityRuntime?.status.replaceAll("_", " ") ?? "security contract loading"}</strong>
                <span>
                  {runtimeKernel?.securityRuntime?.currentTruth ??
                    "Security runtime appears after Runtime Kernel loads."}
                </span>
              </div>
              <div className="securityRuntimeGrid">
                <div>
                  <span>{runtimeKernel?.securityRuntime?.secretVault.status.replaceAll("_", " ") ?? "contract"}</span>
                  <strong>Secret Vault</strong>
                  <p>{runtimeKernel?.securityRuntime?.secretVault.currentStorage.replaceAll("_", " ") ?? "Server-side secret boundary is loading."}</p>
                  <small>
                    {runtimeKernel?.securityRuntime?.secretVault.browserExposure.replaceAll("_", " ") ??
                      "No browser secret exposure"}
                  </small>
                </div>
                <div>
                  <span>{runtimeKernel?.securityRuntime?.modelRouter.status.replaceAll("_", " ") ?? "policy"}</span>
                  <strong>Model Router</strong>
                  <p>
                    Default: {runtimeKernel?.securityRuntime?.modelRouter.defaultModel ?? "configured model"} · Fallback:{" "}
                    {runtimeKernel?.securityRuntime?.modelRouter.localFallback.replaceAll("_", " ") ?? "local fallback"}
                  </p>
                  <small>{runtimeKernel?.securityRuntime?.modelRouter.routingInputs.join(", ") ?? "Routing inputs loading"}</small>
                </div>
                <div>
                  <span>{runtimeKernel?.securityRuntime?.sandboxPolicy.status.replaceAll("_", " ") ?? "boundary"}</span>
                  <strong>Sandbox Policy</strong>
                  <p>{runtimeKernel?.securityRuntime?.sandboxPolicy.enforcementToday ?? "Sandbox policy is loading."}</p>
                  <small>{runtimeKernel?.securityRuntime?.sandboxPolicy.nextIsolation ?? "Next isolation path loading."}</small>
                </div>
              </div>
              <div className="securityPolicyGrid">
                <div>
                  <strong>Secret Grants</strong>
                  {(runtimeKernel?.securityRuntime?.secretVault.grants ?? []).map((grant) => (
                    <span key={grant.id}>{grant.label} · {grant.status.replaceAll("_", " ")}</span>
                  ))}
                </div>
                <div>
                  <strong>Model Routes</strong>
                  {(runtimeKernel?.securityRuntime?.modelRouter.routes ?? []).map((route) => (
                    <span key={route.id}>{route.label} · {route.primary.replaceAll("_", " ")}</span>
                  ))}
                </div>
                <div>
                  <strong>Sandbox Boundaries</strong>
                  {(runtimeKernel?.securityRuntime?.sandboxPolicy.boundaries ?? []).map((boundary) => (
                    <span key={boundary.id}>{boundary.label} · {boundary.status.replaceAll("_", " ")}</span>
                  ))}
                </div>
                <div>
                  <strong>Blocked By Default</strong>
                  {(runtimeKernel?.securityRuntime?.sandboxPolicy.blockedByDefault ?? []).map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </div>
              </div>
            </article>

            <article className="kernelPanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>Local / On-Prem Story</h2>
                  <small>
                    {runtimeKernel
                      ? `${runtimeKernel.summary.deploymentActive ?? 0} active · ${runtimeKernel.summary.deploymentPlanned ?? 0} planned deployment paths`
                      : "Local-first and self-hosted deployment positioning"}
                  </small>
                </div>
                <Globe2 size={18} />
              </div>
              <div className="deploymentStoryLead">
                <strong>{runtimeKernel?.deploymentStory?.position ?? "Local-first agent OS foundation"}</strong>
                <span>{runtimeKernel?.deploymentStory?.currentTruth ?? "Deployment story appears after Runtime Kernel loads."}</span>
              </div>
              <div className="deploymentGrid">
                {(runtimeKernel?.deploymentStory?.modes ?? []).map((mode) => (
                  <div className={mode.status} key={mode.id}>
                    <span>{mode.status.replaceAll("_", " ")}</span>
                    <strong>{mode.label}</strong>
                    <p>{mode.detail}</p>
                    <small>{mode.dataLocation.replaceAll("_", " ")} · {mode.modelStrategy.replaceAll("_", " ")}</small>
                  </div>
                ))}
              </div>
              <div className="deploymentLists">
                <div>
                  <strong>Principles</strong>
                  {(runtimeKernel?.deploymentStory?.principles ?? []).map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </div>
                <div>
                  <strong>Roadmap</strong>
                  {(runtimeKernel?.deploymentStory?.roadmap ?? []).map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </div>
              </div>
            </article>

            <article className="kernelPanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>Deployment Packaging</h2>
                  <small>
                    {runtimeKernel
                      ? `${runtimeKernel.summary.readyPackageUnits ?? 0}/${runtimeKernel.summary.packageUnits ?? 0} package units · ${runtimeKernel.summary.readyReleaseGates ?? 0}/${runtimeKernel.summary.releaseGates ?? 0} release gates ready`
                      : "Self-hosting and on-prem packaging contract"}
                  </small>
                </div>
                <PlugZap size={18} />
              </div>
              <div className="deploymentRuntimeLead">
                <strong>{runtimeKernel?.deploymentRuntime?.status.replaceAll("_", " ") ?? "deployment contract loading"}</strong>
                <span>
                  {runtimeKernel?.deploymentRuntime?.currentTruth ??
                    "Deployment packaging appears after Runtime Kernel loads."}
                </span>
              </div>
              <div className="deploymentRuntimeGrid">
                {(runtimeKernel?.deploymentRuntime?.packageUnits ?? []).map((unit) => (
                  <div className={unit.status} key={unit.id}>
                    <span>{unit.status.replaceAll("_", " ")}</span>
                    <strong>{unit.label}</strong>
                    <p>{unit.currentArtifact}</p>
                    <small>{unit.selfHostedNeed}</small>
                  </div>
                ))}
              </div>
              <div className="deploymentRuntimeLists">
                <div>
                  <strong>Deployment Modes</strong>
                  {(runtimeKernel?.deploymentRuntime?.deploymentModes ?? []).map((mode) => (
                    <span key={mode.id}>{mode.label} · {mode.status.replaceAll("_", " ")} · {mode.target.replaceAll("_", " ")}</span>
                  ))}
                </div>
                <div>
                  <strong>Environment Contract</strong>
                  {(runtimeKernel?.deploymentRuntime?.environmentContract ?? []).map((binding) => (
                    <span key={binding.id}>{binding.label} · {binding.status.replaceAll("_", " ")} · value exposed: {binding.valueExposed ? "yes" : "no"}</span>
                  ))}
                </div>
                <div>
                  <strong>Release Gates</strong>
                  {(runtimeKernel?.deploymentRuntime?.releaseGates ?? []).map((gate) => (
                    <span className={gate.status} key={gate.id}>{gate.label} · {gate.status.replaceAll("_", " ")}</span>
                  ))}
                </div>
                <div>
                  <strong>Next Packaging Steps</strong>
                  {(runtimeKernel?.deploymentRuntime?.nextPackagingSteps ?? []).map((step) => (
                    <span key={step}>{step}</span>
                  ))}
                </div>
              </div>
            </article>

            <article className="kernelPanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>Autonomy Runtime</h2>
                  <small>
                    {runtimeKernel
                      ? `${runtimeKernel.summary.activeEventTypes ?? 0}/${runtimeKernel.summary.eventTypes ?? 0} event types · ${runtimeKernel.summary.sequencedEvents ?? 0} sequenced events · ${runtimeKernel.summary.activeStreamTransports ?? 0} stream contracts`
                      : "Event streams, leases, retries, queues, and resumes"}
                  </small>
                </div>
                <Activity size={18} />
              </div>
              <div className="autonomyRuntimeLead">
                <strong>{runtimeKernel?.autonomyRuntime?.status.replaceAll("_", " ") ?? "autonomy contract loading"}</strong>
                <span>
                  {runtimeKernel?.autonomyRuntime?.currentTruth ??
                    "Autonomy Runtime appears after Runtime Kernel loads."}
                </span>
              </div>
              <div className="autonomyRuntimeGrid">
                <div>
                  <span>{runtimeKernel?.autonomyRuntime?.eventStream.status.replaceAll("_", " ") ?? "events"}</span>
                  <strong>Event Stream</strong>
                  <p>{runtimeKernel?.autonomyRuntime?.eventStream.currentTransport.replaceAll("_", " ") ?? "Event transport loading."}</p>
                  <small>{runtimeKernel?.autonomyRuntime?.eventStream.futureTransport.replaceAll("_", " ") ?? "Future stream loading."}</small>
                </div>
                <div>
                  <span>{runtimeKernel?.autonomyRuntime?.eventStreamContract.status.replaceAll("_", " ") ?? "stream"}</span>
                  <strong>Stream Contract</strong>
                  <p>{runtimeKernel?.autonomyRuntime?.eventStreamContract.transport.replaceAll("_", " ") ?? "Stream transport loading."}</p>
                  <small>{runtimeKernel?.autonomyRuntime?.eventStreamContract.endpoint ?? "/api/runtime-events/stream"}</small>
                </div>
                <div>
                  <span>{runtimeKernel?.autonomyRuntime?.eventLedger.status.replaceAll("_", " ") ?? "ledger"}</span>
                  <strong>Event Ledger</strong>
                  <p>{runtimeKernel?.autonomyRuntime?.eventLedger.latestSequence ?? 0} latest sequence.</p>
                  <small>{runtimeKernel?.autonomyRuntime?.eventLedger.storageMode.replaceAll("_", " ") ?? "Sequence storage loading."}</small>
                </div>
                <div>
                  <span>{runtimeKernel?.autonomyRuntime?.leases.status.replaceAll("_", " ") ?? "leases"}</span>
                  <strong>Job Leases</strong>
                  <p>{runtimeKernel?.autonomyRuntime?.leases.currentOwner.replaceAll("_", " ") ?? "Lease owner loading."}</p>
                  <small>{runtimeKernel?.autonomyRuntime?.leases.futureOwner.replaceAll("_", " ") ?? "Future worker loading."}</small>
                </div>
                <div>
                  <span>{runtimeKernel?.autonomyRuntime?.retries.status.replaceAll("_", " ") ?? "retry"}</span>
                  <strong>Retry Policy</strong>
                  <p>{runtimeKernel?.autonomyRuntime?.summary.activeRetryPolicies ?? 0} active retry policies.</p>
                  <small>{runtimeKernel?.autonomyRuntime?.summary.pendingActions ?? 0} pending action(s) across persisted runs.</small>
                </div>
                <div>
                  <span>{runtimeKernel?.autonomyRuntime?.resumes.status.replaceAll("_", " ") ?? "resume"}</span>
                  <strong>Resume Contracts</strong>
                  <p>{runtimeKernel?.autonomyRuntime?.summary.activeResumeContracts ?? 0} active resume contracts.</p>
                  <small>{runtimeKernel?.autonomyRuntime?.summary.activeRuns ?? 0} active paused/resumable run(s).</small>
                </div>
              </div>
              <div className="autonomyRuntimeLists">
                <div>
                  <strong>Event Types</strong>
                  {(runtimeKernel?.autonomyRuntime?.eventStream.events ?? []).map((event) => (
                    <span key={event.id}>{event.label} · {event.status.replaceAll("_", " ")} · durable: {event.durable ? "yes" : "no"}</span>
                  ))}
                </div>
                <div>
                  <strong>Latest Sequenced Events</strong>
                  {(runtimeKernel?.autonomyRuntime?.eventLedger.events ?? []).slice(0, 5).map((event) => (
                    <span key={event.id}>#{event.sequence} · {event.label} · {event.eventType.replaceAll("_", " ")}</span>
                  ))}
                </div>
                <div>
                  <strong>Stream Events</strong>
                  {(runtimeKernel?.autonomyRuntime?.eventStreamContract.events ?? []).map((event) => (
                    <span key={event.id}>{event.label} · {event.status.replaceAll("_", " ")} · {event.source.replaceAll("_", " ")}</span>
                  ))}
                </div>
                <div>
                  <strong>Lease Policies</strong>
                  {(runtimeKernel?.autonomyRuntime?.leases.policies ?? []).map((lease) => (
                    <span key={lease.id}>{lease.label} · {lease.status.replaceAll("_", " ")} · {lease.owner.replaceAll("_", " ")}</span>
                  ))}
                </div>
                <div>
                  <strong>Retries And Queues</strong>
                  {(runtimeKernel?.autonomyRuntime?.retries.policies ?? []).map((retry) => (
                    <span key={retry.id}>{retry.label} · {retry.status.replaceAll("_", " ")} · attempts: {retry.maxAttempts}</span>
                  ))}
                  {(runtimeKernel?.autonomyRuntime?.resumes.queueStates ?? []).map((queue) => (
                    <span key={queue.id}>{queue.label} · {queue.count} · {queue.action.replaceAll("_", " ")}</span>
                  ))}
                </div>
                <div>
                  <strong>Next Autonomy Steps</strong>
                  {(runtimeKernel?.autonomyRuntime?.nextAutonomySteps ?? []).map((step) => (
                    <span key={step}>{step}</span>
                  ))}
                </div>
              </div>
            </article>

            <article className="kernelPanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>Governance Runtime</h2>
                  <small>
                    {runtimeKernel
                      ? `${runtimeKernel.summary.auditEventTypes ?? 0} audit types · ${runtimeKernel.summary.policyPacks ?? 0} policy packs · ${runtimeKernel.summary.adminRoles ?? 0} roles`
                      : "Audit, admin, policy, and approval ownership"}
                  </small>
                </div>
                <History size={18} />
              </div>
              <div className="governanceRuntimeLead">
                <strong>{runtimeKernel?.governanceRuntime?.status.replaceAll("_", " ") ?? "governance contract loading"}</strong>
                <span>
                  {runtimeKernel?.governanceRuntime?.currentTruth ??
                    "Governance Runtime appears after Runtime Kernel loads."}
                </span>
              </div>
              <div className="governanceRuntimeGrid">
                <div>
                  <span>{runtimeKernel?.governanceRuntime?.audit.status.replaceAll("_", " ") ?? "audit"}</span>
                  <strong>Audit Model</strong>
                  <p>{runtimeKernel?.governanceRuntime?.audit.currentStorage.replaceAll("_", " ") ?? "Audit storage loading."}</p>
                  <small>{runtimeKernel?.governanceRuntime?.audit.futureExport.replaceAll("_", " ") ?? "Future export loading."}</small>
                </div>
                <div>
                  <span>{runtimeKernel?.governanceRuntime?.admin.status.replaceAll("_", " ") ?? "admin"}</span>
                  <strong>Admin Model</strong>
                  <p>{runtimeKernel?.governanceRuntime?.admin.currentModel ?? "Admin model loading."}</p>
                  <small>{runtimeKernel?.governanceRuntime?.admin.futureModel ?? "Future admin model loading."}</small>
                </div>
                <div>
                  <span>{runtimeKernel?.governanceRuntime?.policy.status.replaceAll("_", " ") ?? "policy"}</span>
                  <strong>Policy Packs</strong>
                  <p>{runtimeKernel?.governanceRuntime?.policy.packs.length ?? 0} policy packs mapped.</p>
                  <small>{runtimeKernel?.governanceRuntime?.summary.exportReadyTypes ?? 0} export-ready audit types in alpha.</small>
                </div>
              </div>
              <div className="governanceRuntimeLists">
                <div>
                  <strong>Audit Event Types</strong>
                  {(runtimeKernel?.governanceRuntime?.audit.eventTypes ?? []).map((event) => (
                    <span key={event.id}>{event.label} · {event.status.replaceAll("_", " ")} · export: {event.exportReady ? "yes" : "no"}</span>
                  ))}
                </div>
                <div>
                  <strong>Admin Roles</strong>
                  {(runtimeKernel?.governanceRuntime?.admin.roles ?? []).map((role) => (
                    <span key={role.id}>{role.label} · {role.status.replaceAll("_", " ")} · {role.scope.replaceAll("_", " ")}</span>
                  ))}
                </div>
                <div>
                  <strong>Policy And Retention</strong>
                  {(runtimeKernel?.governanceRuntime?.policy.packs ?? []).map((pack) => (
                    <span key={pack.id}>{pack.label} · {pack.status.replaceAll("_", " ")}</span>
                  ))}
                  {(runtimeKernel?.governanceRuntime?.policy.retentionRules ?? []).map((rule) => (
                    <span key={rule.id}>{rule.label} · {rule.status.replaceAll("_", " ")}</span>
                  ))}
                </div>
                <div>
                  <strong>Approval Ownership</strong>
                  {(runtimeKernel?.governanceRuntime?.policy.approvalOwnership ?? []).map((owner) => (
                    <span key={owner.id}>{owner.label} · {owner.status.replaceAll("_", " ")} · {owner.owner.replaceAll("_", " ")}</span>
                  ))}
                </div>
              </div>
            </article>

            <article className="kernelPanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>Runtime Proof And Next Upgrades</h2>
                  <small>{runtimeKernel?.latestProof ? `${runtimeKernel.latestProof.summary.passed}/${runtimeKernel.latestProof.summary.total} latest checks passing` : "Run automation to record latest proof"}</small>
                </div>
                <Radar size={18} />
              </div>
              <div className="kernelProofGrid">
                <div>
                  <strong>Latest proof</strong>
                  {(runtimeKernel?.latestProof?.checks ?? []).slice(0, 6).map((check) => (
                    <span className={check.status} key={check.id}>{check.label}</span>
                  ))}
                  {!runtimeKernel?.latestProof ? <span className="not_run">No proof run recorded yet</span> : null}
                </div>
                <div>
                  <strong>Next upgrades</strong>
                  {(runtimeKernel?.nextUpgrades ?? []).map((upgrade) => (
                    <span key={upgrade}>{upgrade}</span>
                  ))}
                </div>
              </div>
            </article>
          </div>
        </section>

        <section className="roadmapLayer" aria-label="RightHand OS product roadmap">
          <div className="roadmapHero">
            <div>
              <p className="eyebrow">Product Roadmap</p>
              <h2>
                {currentRoadmapPhase
                  ? `${currentRoadmapPhase.title} is the primary active phase.`
                  : "Alpha Product is now active."}
              </h2>
              <p>
                {productRoadmap?.vision ??
                  "RightHand OS is moving from MVP foundation into a usable, demo-ready personal AI operating system."}
                {supportingActivePhase
                  ? ` ${supportingActivePhase.title} is moving in parallel at ${supportingActivePhase.progress}%.`
                  : ""}
              </p>
            </div>
            <div className="phaseScore">
              <span>{productRoadmap?.productRoadmapRuntimeVersion ?? productRoadmapRuntimeVersion}</span>
              <strong>{currentRoadmapPhase?.progress ?? 0}%</strong>
              <small>{currentRoadmapPhase?.title ?? "Current phase"}</small>
            </div>
          </div>

          <div className="phaseTrack">
            {(productRoadmap?.phases ?? []).map((phase) => (
              <div
                className={`phaseCard ${phase.status} ${
                  phase.id === productRoadmap?.currentPhaseId ? "active" : ""
                }`}
                key={phase.id}
              >
                <div className="phaseCardHeader">
                  <div>
                    <strong>{phase.title}</strong>
                    <span>{roadmapStatusLabel(phase.status)}</span>
                  </div>
                  <small>{phase.progress}%</small>
                </div>
                <div className="phaseMiniBar" aria-hidden="true">
                  <span style={{ width: `${phase.progress}%` }} />
                </div>
                <p>{phase.promise}</p>
              </div>
            ))}
          </div>

          <div className="phaseDetailGrid">
            <article className="phaseDetail">
              <div className="cardHeader compact">
                <div>
                  <h2>{phaseOne?.title ?? "MVP Foundation"}</h2>
                  <small>Phase 1 locked</small>
                </div>
                <span className="phaseDone">100%</span>
              </div>
              {(phaseOne?.milestones ?? buildMilestones.slice(0, 4)).map((milestone) => (
                <div className="phaseMilestone done" key={milestone.label}>
                  <Check size={15} />
                  <div>
                    <strong>{milestone.label}</strong>
                    <span>{milestone.detail}</span>
                  </div>
                </div>
              ))}
            </article>

            <article className="phaseDetail">
              <div className="cardHeader compact">
                <div>
                  <h2>{currentRoadmapPhase?.title ?? "Alpha Product"}</h2>
                  <small>{currentRoadmapMilestone?.label ?? "Next work is being prepared"}</small>
                </div>
                <span className="phaseActive">{currentRoadmapPhase?.progress ?? 0}%</span>
              </div>
              {(currentRoadmapPhase?.milestones ?? []).map((milestone) => (
                <div className={`phaseMilestone ${milestone.status}`} key={milestone.label}>
                  {milestone.status === "done" ? (
                    <Check size={15} />
                  ) : milestone.status === "current" ? (
                    <CirclePlay size={15} />
                  ) : (
                    <ChevronRight size={15} />
                  )}
                  <div>
                    <strong>{milestone.label}</strong>
                    <span>{milestone.detail}</span>
                  </div>
                </div>
              ))}
            </article>
          </div>
        </section>

        <section className="portfolioPackLayer" aria-label="Portfolio demo pack">
          <div className="portfolioHero">
            <div>
              <p className="eyebrow">Portfolio Demo Pack</p>
              <h2>{portfolioPack?.title ?? "RightHand OS Portfolio Demo Pack"}</h2>
              <p>
                {portfolioPack?.elevatorPitch ??
                  "Packaging the alpha into a crisp demo narrative with proof stats, architecture, and next-phase clarity."}
              </p>
            </div>
            <div className="portfolioScore">
              <span>{portfolioPack?.portfolioPackRuntimeVersion ?? portfolioPackRuntimeVersion}</span>
              <strong>{portfolioPack?.proofStats.alphaProductProgress ?? 0}%</strong>
              <small>Alpha product</small>
            </div>
          </div>

          <div className="portfolioStats">
            <div>
              <span>MVP</span>
              <strong>{portfolioPack?.proofStats.mvpFoundationProgress ?? 100}%</strong>
              <small>foundation</small>
            </div>
            <div>
              <span>Current phase</span>
              <strong>{portfolioPack?.proofStats.currentPhaseProgress ?? currentRoadmapPhase?.progress ?? 0}%</strong>
              <small>{portfolioPack?.proofStats.currentPhase ?? productRoadmap?.currentPhase.title ?? "loading"}</small>
            </div>
            <div>
              <span>Proof checks</span>
              <strong>
                {portfolioPack
                  ? `${portfolioPack.proofStats.executableChecksPassing}/${portfolioPack.proofStats.executableChecks}`
                  : "0/0"}
              </strong>
              <small>passing</small>
            </div>
            <div>
              <span>Connectors</span>
              <strong>{portfolioPack?.proofStats.readyConnectors ?? readyConnectors.length}</strong>
              <small>{portfolioPack?.proofStats.lockedConnectors ?? lockedConnectors.length} staged next</small>
            </div>
          </div>

          <div className="portfolioGrid">
            <article className="portfolioPanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>Demo Narrative</h2>
                  <small>{portfolioPack?.tagline ?? "Prompt any operator, then show proof."}</small>
                </div>
                <FileText size={18} />
              </div>
              <div className="narrativeGrid">
                {portfolioPack
                  ? Object.entries(portfolioPack.interviewNarrative).map(([label, detail]) => (
                      <div className="narrativeItem" key={label}>
                        <strong>{label}</strong>
                        <span>{detail}</span>
                      </div>
                    ))
                  : null}
              </div>
            </article>

            <article className="portfolioPanel">
              <div className="cardHeader compact">
                <h2>Proof Loop</h2>
                <Activity size={18} />
              </div>
              <div className="portfolioList">
                {(portfolioPack?.proofLoop ?? []).map((item) => (
                  <div className="portfolioItem" key={item.label}>
                    <strong>{item.label}</strong>
                    <span>{item.detail}</span>
                    {item.proof ? <small>{item.proof}</small> : null}
                  </div>
                ))}
              </div>
            </article>

            <article className="portfolioPanel">
              <div className="cardHeader compact">
                <h2>Architecture Story</h2>
                <Layers3 size={18} />
              </div>
              <div className="portfolioList">
                {(portfolioPack?.architectureLayers ?? []).map((item) => (
                  <div className="portfolioItem" key={item.label}>
                    <strong>{item.label}</strong>
                    <span>{item.detail}</span>
                    {item.evidence ? <small>{item.evidence}</small> : null}
                  </div>
                ))}
              </div>
            </article>

            <article className="portfolioPanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>Demo Script</h2>
                  <small>Five-screen story for interviews, demos, and founder updates</small>
                </div>
                <CirclePlay size={18} />
              </div>
              <div className="demoScriptGrid">
                {(portfolioPack?.demoScript ?? []).map((step, index) => (
                  <div className="scriptStep" key={step.step}>
                    <span>{index + 1}</span>
                    <div>
                      <strong>{step.step}</strong>
                      <p>{step.action}</p>
                      <small>{step.proof}</small>
                    </div>
                  </div>
                ))}
              </div>
            </article>

            <article className="portfolioPanel">
              <div className="cardHeader compact">
                <h2>Honest Boundaries</h2>
                <ShieldCheck size={18} />
              </div>
              <div className="portfolioList">
                {(portfolioPack?.boundaries ?? []).map((item) => (
                  <div className={`boundaryItem ${item.status ?? ""}`} key={item.label}>
                    <strong>{item.label}</strong>
                    <span>{item.status?.replaceAll("_", " ")}</span>
                    <p>{item.detail}</p>
                  </div>
                ))}
              </div>
            </article>

            <article className="portfolioPanel">
              <div className="cardHeader compact">
                <h2>Demo Routes</h2>
                <ChevronRight size={18} />
              </div>
              <div className="routeGrid">
                {(portfolioPack?.routes ?? []).map((route) => (
                  <a className="portfolioRoute" href={route.route} key={route.route}>
                    <strong>{route.label}</strong>
                    <span>{route.detail}</span>
                  </a>
                ))}
              </div>
            </article>
          </div>
        </section>

        <section className="validationGrid" aria-label="MVP validation">
          <article className="aiProviderStatus">
            <div className="cardHeader compact">
              <h2>AI Provider Status</h2>
              <Sparkles size={18} />
            </div>
            <div className={`providerState ${aiProviderStatus?.connected ? "connected" : "fallback"}`}>
              <span>{aiProviderStatus?.aiProviderRuntimeVersion ?? aiProviderRuntimeVersion}</span>
              <strong>{aiProviderStatus?.statusLabel ?? "Checking AI provider"}</strong>
              <p>
                {aiProviderStatus?.testability ??
                  "RightHand OS will report whether blueprint generation is using OpenAI or local fallback."}
              </p>
            </div>
            <div className="providerMeta">
              <span>{aiProviderStatus?.provider ?? "OpenAI"}</span>
              <span>{aiProviderStatus?.model ?? "gpt-5.4-mini"}</span>
              <span>{aiProviderStatus?.generationMode.replaceAll("_", " ") ?? "checking"}</span>
            </div>
            {aiProviderStatus?.connected ? (
              <div className="providerReady">
                <Check size={16} />
                Real LLM blueprint generation is available.
              </div>
            ) : (
              <div className="providerSteps">
                {(aiProviderStatus?.setupSteps ?? [
                  "Set OPENAI_API_KEY in the API server environment.",
                  "Restart npm run api.",
                  "Reload the app and generate a blueprint.",
                ]).map((step) => (
                  <span key={step}>{step}</span>
                ))}
              </div>
            )}
          </article>

          <article className="aiProviderStatus openAiLivePath">
            <div className="cardHeader compact">
              <div>
                <h2>OpenAI Live Test Path</h2>
                <small>{openAiLiveTest?.openAiLiveTestRuntimeVersion ?? openAiLiveTestRuntimeVersion}</small>
              </div>
              <button
                className="secondaryButton compactButton"
                onClick={() => void runOpenAiLiveTest()}
                disabled={!openAiLiveTest?.connected || runningOpenAiLiveTest}
                title={
                  openAiLiveTest?.connected
                    ? "Run one explicit OpenAI blueprint comparison"
                    : "Add OPENAI_API_KEY to unlock live testing"
                }
              >
                <Sparkles size={16} />
                {runningOpenAiLiveTest
                  ? "Running..."
                  : openAiLiveTest?.connected
                    ? "Run Live Test"
                    : "Needs API Key"}
              </button>
            </div>
            <div className={`providerState ${openAiLiveTest?.connected ? "connected" : "fallback"}`}>
              <span>{openAiLiveTest?.provider ?? "OpenAI"} · {openAiLiveTest?.model ?? "gpt-5.4-mini"}</span>
              <strong>
                {openAiLiveTest?.connected ? "Ready for explicit live test" : "Live test safely locked"}
              </strong>
              <p>
                {openAiLiveTest?.safety.expectedCost ??
                  "A live test uses one small OpenAI request only when explicitly run."}
              </p>
            </div>
            <div className="liveChecklist">
              {(openAiLiveTest?.checklist ?? []).map((item) => (
                <div className={`liveCheck ${item.status}`} key={item.id}>
                  <strong>{item.label}</strong>
                  <span>{item.status.replaceAll("_", " ")}</span>
                  <p>{item.detail}</p>
                </div>
              ))}
            </div>
            {latestOpenAiLiveRun ? (
              <div className={`liveRunProof ${latestOpenAiLiveRun.status}`}>
                <span>{latestOpenAiLiveRun.status.replaceAll("_", " ")}</span>
                <strong>{latestOpenAiLiveRun.liveCallMade ? "OpenAI call made" : "No external call made"}</strong>
                <p>{latestOpenAiLiveRun.recommendation}</p>
              </div>
            ) : null}
          </article>

          <article className="testCenter">
            <div className="cardHeader compact">
              <div>
                <h2>MVP Test Center</h2>
                <small>{testCenter?.testCenterRuntimeVersion ?? testCenterRuntimeVersion}</small>
              </div>
              <button
                className="secondaryButton compactButton"
                onClick={() => void runMvpCheckup()}
                disabled={checkingTests}
              >
                <Radar size={16} />
                {checkingTests ? "Checking..." : "Run Checkup"}
              </button>
            </div>
            <div className="testSummary">
              <div>
                <span>Passed</span>
                <strong>{testCenter?.summary.passed ?? 0}</strong>
              </div>
              <div>
                <span>Fallback</span>
                <strong>{testCenter?.summary.localFallback ?? 0}</strong>
              </div>
              <div>
                <span>Needs key</span>
                <strong>{testCenter?.summary.needsKey ?? 0}</strong>
              </div>
              <div>
                <span>Failed</span>
                <strong>{testCenter?.summary.failed ?? 0}</strong>
              </div>
            </div>
            {testCenter ? (
              <>
                <p className="testRecommendation">{testCenter.recommendation}</p>
                <div className="testList">
                  {testCenter.tests.map((test) => (
                    <div className={`testItem ${test.status}`} key={test.id}>
                      <div className="testItemHeader">
                        <div>
                          <strong>{test.label}</strong>
                          <span>{test.area} · {test.evidence}</span>
                        </div>
                        <small>{testStatusLabel(test.status)}</small>
                      </div>
                      <p>{test.detail}</p>
                      <div className="testActions">
                        <span>{test.howToTest}</span>
                        <button onClick={() => void runMvpTest(test.id)}>{test.cta}</button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="emptyState">Test results will appear when the API is connected.</p>
            )}
          </article>

          <article className="testCenter executableRunner">
            <div className="cardHeader compact">
              <div>
                <h2>Executable Test Runner</h2>
                <small>
                  {testRunner?.testRunnerRuntimeVersion ?? testRunnerRuntimeVersion} ·{" "}
                  {executableScopeLabel(testRunner?.currentScope ?? "all")}
                </small>
              </div>
              <button
                className="secondaryButton compactButton"
                onClick={() => void runExecutableTestRunner(runnerScope === "all" ? "full" : runnerScope)}
                disabled={runningExecutableTests}
              >
                <CirclePlay size={16} />
                {runningExecutableTests ? "Running..." : "Run Automation"}
              </button>
            </div>
            <div className="runnerFilterBar">
              <button
                className={`filterPill ${runnerScope === "all" ? "active" : ""}`}
                onClick={() => setRunnerScope("all")}
              >
                All scopes
              </button>
              {(testRunner?.availableScopes ?? []).map((scope) => (
                <button
                  className={`filterPill ${runnerScope === scope.id ? "active" : ""}`}
                  key={scope.id}
                  onClick={() => setRunnerScope(scope.id)}
                >
                  {scope.label}
                </button>
              ))}
            </div>
            {automatedRunnerScopeCoverage ? (
              <div className="readinessBoardGrid">
                {automatedRunnerScopeCoverage.scopes.map((scope) => (
                  <div className={`readinessBoardCard ${scope.status}`} key={scope.id}>
                    <div className="journeyHeader">
                      <strong>{scope.label}</strong>
                      <span>{runnerScopeStatusLabel(scope.status)}</span>
                    </div>
                    <p>{scope.description}</p>
                    <small>
                      {scope.latestSummary
                        ? `${scope.latestSummary.passed}/${scope.latestSummary.total} passing · ${scope.latestPassRate}% pass rate`
                        : "No scoped proof recorded yet"}
                    </small>
                    <div className="connectorMeta">
                      <span>{scope.checks ?? 0} mapped checks</span>
                      <span>{scope.ownedSurfaceIds.length} product surfaces</span>
                      <span>{scope.ownedConnectorFamilyIds.length} connector families</span>
                    </div>
                    <div className="connectorBlockers compact">
                      <span>
                        {scope.ownedSurfaceIds.map((surface) => surfaceCtaLabel(surface).replace("Open ", "")).join(", ")}
                      </span>
                      <span>{scope.latestCompletedAt ? new Date(scope.latestCompletedAt).toLocaleString() : "Not run"}</span>
                    </div>
                    <div className="testActions">
                      <span>{scope.includesReleaseGates ? "Includes release gates" : "Contract checks only"}</span>
                      <button onClick={() => void runExecutableTestRunner(scope.id)}>Run scope</button>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
            <div className="testSummary">
              <div>
                <span>Passed</span>
                <strong>{selectedExecutableRun?.summary.passed ?? 0}</strong>
              </div>
              <div>
                <span>Failed</span>
                <strong>{selectedExecutableRun?.summary.failed ?? 0}</strong>
              </div>
              <div>
                <span>Total</span>
                <strong>{selectedExecutableRun?.summary.total ?? 0}</strong>
              </div>
              <div>
                <span>Duration</span>
                <strong>{selectedExecutableRun ? `${selectedExecutableRun.durationMs} ms` : "Not run"}</strong>
              </div>
            </div>
            <p className="testRecommendation">
              Triggering this runner from the app now executes the real local release gates: `npm test` and `npm run build`, alongside the in-process contract checks.
            </p>
            {automatedRunnerSummary ? (
              <div className="runnerDeltaBar">
                <span>Pass rate {automatedRunnerSummary.latestPassRate}%</span>
                <span>{automatedRunnerSummary.latestHealthyAreas} healthy areas</span>
                <span>Failed delta {deltaLabel(automatedRunnerSummary.failedDelta)}</span>
                <span>Duration delta {deltaLabel(automatedRunnerSummary.durationDeltaMs, " ms")}</span>
                <span>
                  Release gates {selectedRunnerReleaseGates.passed}/{selectedRunnerReleaseGates.total}
                </span>
              </div>
            ) : null}
            {latestExecutableRun ? (
              <>
                <p className="testRecommendation">{selectedExecutableRun?.recommendation}</p>
                <div className="runnerOverview">
                  <div className="runnerStatCard">
                    <span>{selectedRunnerIsLatest ? "Latest pass rate" : "Selected pass rate"}</span>
                    <strong>{runnerPassRate}%</strong>
                    <small>
                      {selectedExecutableRun?.summary.passed ?? 0} of {selectedExecutableRun?.summary.total ?? 0} checks
                    </small>
                  </div>
                  <div className={`runnerStatCard ${selectedRunnerFailures.length ? "warning" : "success"}`}>
                    <span>Attention</span>
                    <strong>{selectedRunnerFailures.length ? `${selectedRunnerFailures.length} issue` : "Green"}</strong>
                    <small>
                      {selectedRunnerFailures.length
                        ? "Address failed checks before expanding scope."
                        : "Selected automation run has no blocking failures."}
                    </small>
                  </div>
                  <div className="runnerStatCard">
                    <span>Green streak</span>
                    <strong>{automatedRunnerTrend?.greenStreak ?? 0}</strong>
                    <small>{automatedRunnerTrend?.healthyRuns ?? 0} healthy run(s) in recorded history</small>
                  </div>
                  <div className="runnerStatCard">
                    <span>Coverage</span>
                    <strong>{automatedRunnerCoverage?.areas ?? 0} areas</strong>
                    <small>{automatedRunnerCoverage?.checks ?? 0} checks in the latest proof run</small>
                  </div>
                  <div
                    className={`runnerStatCard ${
                      selectedRunnerReleaseGates.status === "needs_attention" ? "warning" : ""
                    }`}
                  >
                    <span>Release gates</span>
                    <strong>
                      {selectedRunnerReleaseGates.total
                        ? `${selectedRunnerReleaseGates.passed}/${selectedRunnerReleaseGates.total}`
                        : "Not run"}
                    </strong>
                    <small>{releaseGateStatusLabel(selectedRunnerReleaseGates.status)}</small>
                  </div>
                  <div className="runnerStatCard">
                    <span>Selection</span>
                    <strong>{selectedExecutableRun ? selectedExecutableRun.scopeLabel : "No proof"}</strong>
                    <small>
                      {selectedExecutableRun
                        ? `${selectedRunnerIsLatest ? "Latest proof" : "History run"} · ${new Date(selectedExecutableRun.completedAt).toLocaleString()}`
                        : "No proof selected"}
                    </small>
                  </div>
                </div>
                {automatedRunnerTrend ? (
                  <div className="runnerTrendBar">
                    <span>{runnerTrendLabel(automatedRunnerTrend.latestStatus)}</span>
                    <strong>
                      {automatedRunnerTrend.totalRuns} recorded run{automatedRunnerTrend.totalRuns === 1 ? "" : "s"}
                    </strong>
                    <small>Average duration {automatedRunnerTrend.averageDurationMs} ms</small>
                  </div>
                ) : null}
                {selectedRunnerReleaseGates.total ? (
                  <div className="runnerFailureList">
                    {selectedRunnerReleaseGates.checks.map((check) => (
                      <div
                        className={`runnerFailureItem ${check.status === "failed" ? "warning" : "success"}`}
                        key={check.id}
                      >
                        <strong>{check.label}</strong>
                        <span>{check.status === "failed" ? check.detail : check.evidence}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
                {automatedRunnerConnectorCoverage ? (
                  <div className="surfacePanel">
                    <div className="cardHeader compact">
                      <div>
                        <h2>Connector Family Coverage</h2>
                        <small>
                          {automatedRunnerConnectorCoverage.summary.ready} ready ·{" "}
                          {automatedRunnerConnectorCoverage.summary.partial} partial ·{" "}
                          {automatedRunnerConnectorCoverage.summary.blocked} blocked ·{" "}
                          {automatedRunnerConnectorCoverage.summary.notRun} not run
                        </small>
                      </div>
                      <PlugZap size={18} />
                    </div>
                    <div className="readinessBoardGrid">
                      {automatedRunnerConnectorCoverage.families.map((family) => (
                        <div className={`readinessBoardCard ${family.status}`} key={family.id}>
                          <div className="journeyHeader">
                            <strong>{family.label}</strong>
                            <span>{surfaceCoverageStatusLabel(family.status)}</span>
                          </div>
                          <p>{family.customerValue}</p>
                          <small>{family.detail}</small>
                          <div className="connectorMeta">
                            <span>
                              {family.passedChecks}/{family.checksMapped} checks passing
                            </span>
                            <span>
                              {family.readyConnectors}/{family.totalConnectors} connectors ready
                            </span>
                            <span>{family.stagedProviders} staged provider{family.stagedProviders === 1 ? "" : "s"}</span>
                          </div>
                          <div className="connectorBlockers compact">
                            <span>Next unlock: {family.nextUnlock}</span>
                            <span>{family.safetyBoundary}</span>
                          </div>
                          <button
                            className="secondaryButton compactButton"
                            onClick={() => navigateToSurface(family.recommendedSurface)}
                          >
                            <ChevronRight size={16} />
                            {surfaceCtaLabel(family.recommendedSurface)}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
                {automatedRunnerSurfaceCoverage ? (
                  <div className="surfacePanel">
                    <div className="cardHeader compact">
                      <div>
                        <h2>Product Surface Proof</h2>
                        <small>
                          {automatedRunnerSurfaceCoverage.summary.ready} ready ·{" "}
                          {automatedRunnerSurfaceCoverage.summary.partial} partial ·{" "}
                          {automatedRunnerSurfaceCoverage.summary.blocked} blocked ·{" "}
                          {automatedRunnerSurfaceCoverage.summary.notRun} not run
                        </small>
                      </div>
                      <Layers3 size={18} />
                    </div>
                    {automatedRunnerProductSeparation ? (
                      <div className="runnerTrendBar">
                        <span>{automatedRunnerProductSeparation.status.replaceAll("_", " ")}</span>
                        <strong>
                          {automatedRunnerProductSeparation.customerFacingSurfaces.length} product surfaces
                        </strong>
                        <small>
                          Internal: {automatedRunnerProductSeparation.internalSurfaces.join(", ")} ·{" "}
                          {automatedRunnerProductSeparation.detail}
                        </small>
                      </div>
                    ) : null}
                    <div className="readinessBoardGrid">
                      {automatedRunnerSurfaceCoverage.surfaces.map((surface) => (
                        <div className={`readinessBoardCard ${surface.status}`} key={surface.id}>
                          <div className="journeyHeader">
                            <strong>{surface.label}</strong>
                            <span>{surfaceCoverageStatusLabel(surface.status)}</span>
                          </div>
                          <p>{surface.purpose}</p>
                          <small>{surface.detail}</small>
                          <div className="connectorMeta">
                            <span>
                              {surface.passedChecks}/{surface.checksMapped} checks passing
                            </span>
                            <span>{surface.route}</span>
                          </div>
                          <button
                            className="secondaryButton compactButton"
                            onClick={() => navigateToSurface(surface.id)}
                          >
                            <ChevronRight size={16} />
                            {surfaceCtaLabel(surface.id)}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
                {automatedRunnerConnectorCoverage ? (
                  <div className="surfacePanel">
                    <div className="cardHeader compact">
                      <div>
                        <h2>Connector Readiness Proof</h2>
                        <small>
                          {automatedRunnerConnectorCoverage.summary.ready} ready ·{" "}
                          {automatedRunnerConnectorCoverage.summary.partial} partial ·{" "}
                          {automatedRunnerConnectorCoverage.summary.blocked} blocked ·{" "}
                          {automatedRunnerConnectorCoverage.summary.notRun} not run
                        </small>
                      </div>
                      <PlugZap size={18} />
                    </div>
                    <div className="readinessBoardGrid">
                      {automatedRunnerConnectorCoverage.families.map((family) => (
                        <div className={`readinessBoardCard ${family.status}`} key={family.id}>
                          <div className="journeyHeader">
                            <strong>{family.label}</strong>
                            <span>{surfaceCoverageStatusLabel(family.status)}</span>
                          </div>
                          <p>{family.customerValue}</p>
                          <small>{family.detail}</small>
                          <div className="connectorMeta">
                            <span>
                              {family.passedChecks}/{family.checksMapped} proof checks passing
                            </span>
                            <span>
                              {family.readyConnectors}/{family.totalConnectors} connectors ready
                            </span>
                            <span>{family.stagedProviders} staged providers</span>
                          </div>
                          <div className={`proofBadge ${family.proofStatus}`}>
                            <strong>{proofStatusLabel(family.proofStatus)}</strong>
                            <span>{family.nextUnlock}</span>
                          </div>
                          {family.blockers.length ? (
                            <div className="connectorBlockers compact">
                              {family.blockers.map((blocker) => (
                                <span key={blocker}>{blocker}</span>
                              ))}
                            </div>
                          ) : null}
                          <button
                            className="secondaryButton compactButton"
                            onClick={() => navigateToSurface(family.recommendedSurface)}
                          >
                            <ChevronRight size={16} />
                            {surfaceCtaLabel(family.recommendedSurface)}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
                {automatedRunHistory.length ? (
                  <div className="runnerHistoryList selectable">
                    {automatedRunHistory.slice(0, 6).map((run) => (
                      <button
                        className={`runnerHistoryItem ${selectedExecutableRun?.id === run.id ? "selected" : ""}`}
                        key={run.id}
                        onClick={() => setSelectedExecutableRunId(run.id)}
                      >
                        <strong>{new Date(run.completedAt).toLocaleString()}</strong>
                        <span>
                          {run.scopeLabel} · {run.summary.passed}/{run.summary.total} passed · {run.durationMs} ms
                        </span>
                      </button>
                    ))}
                  </div>
                ) : null}
                {selectedExecutableRun?.areas.length ? (
                  <div className="runnerAreaGrid">
                    {selectedExecutableRun.areas.map((area) => (
                      <button
                        className={`runnerAreaCard ${area.failed ? "warning" : "success"} ${
                          runnerAreaFilter === area.label ? "selected" : ""
                        }`}
                        key={area.id}
                        onClick={() => setRunnerAreaFilter((current) => (current === area.label ? "all" : area.label))}
                        title={`Filter proof checks by ${area.label}`}
                        aria-label={`Filter proof checks by ${area.label}; ${area.passed} of ${area.total} passing`}
                      >
                        <span>{area.label}</span>
                        <strong>
                          {area.passed}/{area.total}
                        </strong>
                        <small>{area.failed ? `${area.failed} failing` : "all green"}</small>
                      </button>
                    ))}
                  </div>
                ) : null}
                <div className="runnerFilterBar">
                  <button
                    className={`filterPill ${runnerAreaFilter === "all" ? "active" : ""}`}
                    onClick={() => setRunnerAreaFilter("all")}
                  >
                    All areas
                  </button>
                  {selectedRunnerAreaOptions.map((area) => (
                    <button
                      className={`filterPill ${runnerAreaFilter === area ? "active" : ""}`}
                      key={area}
                      onClick={() => setRunnerAreaFilter(area)}
                    >
                      {area}
                    </button>
                  ))}
                </div>
                <div className="runnerFilterBar">
                  {[
                    ["all", "All statuses"],
                    ["failed", "Failed"],
                    ["passed", "Passed"],
                  ].map(([status, label]) => (
                    <button
                      className={`filterPill ${runnerStatusFilter === status ? "active" : ""}`}
                      key={status}
                      onClick={() => setRunnerStatusFilter(status)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {selectedRunnerFailures.length ? (
                  <div className="runnerFailureList">
                    {selectedRunnerFailures.map((check) => (
                      <div className="runnerFailureItem" key={check.id}>
                        <strong>{check.label}</strong>
                        <span>{check.area} · {check.detail}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
                {selectedRunnerChanges.regressions.length || selectedRunnerChanges.recoveries.length ? (
                  <div className="runnerFailureList">
                    {selectedRunnerChanges.regressions.map((check) => (
                      <div className="runnerFailureItem" key={`regression-${check.id}`}>
                        <strong>Regression: {check.label}</strong>
                        <span>{check.area} · {check.detail}</span>
                      </div>
                    ))}
                    {selectedRunnerChanges.recoveries.map((check) => (
                      <div className="runnerFailureItem success" key={`recovery-${check.id}`}>
                        <strong>Recovered: {check.label}</strong>
                        <span>{check.area} · {check.detail}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
                {automatedRunnerTrend?.focusAreas.length ? (
                  <div className="runnerFocusList">
                    {automatedRunnerTrend.focusAreas.map((area) => (
                      <span key={area}>{area}</span>
                    ))}
                  </div>
                ) : null}
                <div className="testList">
                  {filteredExecutableChecks.length ? (
                    filteredExecutableChecks.map((check) => (
                      <div className={`testItem ${check.status}`} key={check.id}>
                        <div className="testItemHeader">
                          <div>
                            <strong>{check.label}</strong>
                            <span>{check.area} · {check.evidence}</span>
                          </div>
                          <small>{executableCheckStatusLabel(check.status)}</small>
                        </div>
                        <p>{check.detail}</p>
                        <div className="testActions">
                          <span>{check.durationMs} ms</span>
                          <button onClick={() => void runExecutableTestRunner()}>Re-run</button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="emptyState">No checks match the current area and status filters.</p>
                  )}
                </div>
              </>
            ) : (
              <p className="emptyState">
                Run the local automation suite to verify connector contracts, scenario boundaries,
                and roadmap alignment.
              </p>
            )}
          </article>
        </section>

        <section className="alphaDemoGrid" aria-label="Alpha demo readiness">
          <article className="guidedDemo">
            <div className="cardHeader compact">
              <div>
                <h2>{demoGuide?.guide.title ?? "Alpha Demo Mode"}</h2>
                <small>{demoGuide?.guidedDemoRuntimeVersion ?? guidedDemoRuntimeVersion}</small>
              </div>
              <button
                className="secondaryButton compactButton"
                onClick={() => void runGuidedDemoNext()}
                disabled={generating || running || resumingRunId !== null}
              >
                <CirclePlay size={16} />
                {guidedDemoActionLabel}
              </button>
            </div>
            <div className="demoPromise">
              <strong>{selectedScenario?.title ?? "Select a scenario"}</strong>
              <p>{demoGuide?.guide.purpose ?? "Load a scenario to start the guided demo."}</p>
              {selectedScenario ? (
                <div className="demoMeta">
                  <span>{scenarioStatusLabel(selectedScenario.status)}</span>
                  <span>{selectedScenario.runMode.replaceAll("_", " ")}</span>
                  <span>{selectedScenario.primaryConnector}</span>
                </div>
              ) : null}
            </div>
            <div className="guideSteps">
              {(demoGuide?.guide.steps ?? []).map((step, index) => {
                const status = demoStepStatus(step.id);
                return (
                  <div className={`guideStep ${status}`} key={step.id}>
                    <span>{index + 1}</span>
                    <div>
                      <strong>{step.label}</strong>
                      <p>{step.detail}</p>
                      <small>{step.proof}</small>
                    </div>
                  </div>
                );
              })}
            </div>
          </article>

          <article className="scenarioLibrary">
            <div className="cardHeader compact">
              <div>
                <h2>Scenario Library</h2>
                <small>{demoGuide?.scenarioLibraryRuntimeVersion ?? scenarioLibraryRuntimeVersion}</small>
              </div>
              <span className="scenarioCount">
                {demoGuide
                  ? `${demoGuide.summary.worksNow} works now · ${demoGuide.summary.needsConnector} need connector`
                  : "Loading scenarios"}
              </span>
            </div>
            {demoGuide ? (
              <>
                <p className="testRecommendation">{demoGuide.demoPromise}</p>
                <div className="scenarioGrid">
                  {demoGuide.scenarios.map((scenario) => (
                    <div
                      className={`scenarioCard ${scenario.status} ${
                        scenario.id === selectedScenarioId ? "selected" : ""
                      }`}
                      key={scenario.id}
                    >
                      <div className="scenarioHeader">
                        <div>
                          <strong>{scenario.title}</strong>
                          <span>{scenario.category} · {scenario.primaryConnector}</span>
                        </div>
                        <small>{scenarioStatusLabel(scenario.status)}</small>
                      </div>
                      <p>{scenario.promise}</p>
                      <div className="scenarioSignals">
                        {scenario.proofSignals.slice(0, 3).map((signal) => (
                          <span key={signal}>{signal}</span>
                        ))}
                      </div>
                      <div className="scenarioActions">
                        <button onClick={() => loadScenario(scenario)}>Load</button>
                        <button onClick={() => void generateScenario(scenario)}>Generate</button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="emptyState">Scenario library will appear when the API is connected.</p>
            )}
          </article>
        </section>

        <section className="buildConsoleNote" aria-label="Build console scope">
          <div>
            <strong>Internal surface</strong>
            <span>
              These panels are for founder visibility, demo readiness, and development governance. They can be
              hidden for customers when the core product is ready.
            </span>
          </div>
          <button className="secondaryButton" onClick={() => navigateToSurface("command")}>
            <Bot size={16} />
            Back to Product
          </button>
        </section>
          </>
        ) : activeSurface === "command" ? (
          <>
        <section className="builderBand">
          <div className="builderCopy">
            <div className="sectionKicker">
              <Wand2 size={16} />
              Agent Builder
            </div>
            <h2>Tell RightHand OS what you want handled.</h2>
            <p>
              It converts your request into a blueprint with trigger, tools, steps,
              approvals, and an execution trace.
            </p>
          </div>

          <div className="promptBox">
            <textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              aria-label="Describe the agent you want to create"
            />
            <div className="promptActions">
              <button className="primaryButton" onClick={generate} disabled={generating}>
                <Sparkles size={17} />
                {generating ? "Generating..." : "Generate Blueprint"}
              </button>
              <button className="secondaryButton" onClick={runTest} disabled={generating}>
                <CirclePlay size={17} />
                {running ? "Running..." : "Run Test"}
              </button>
              <button className="secondaryButton" onClick={saveDraft} disabled={generating}>
                <Save size={17} />
                Save Draft
              </button>
            </div>
            <div className="builderMeta">
              <span className={`sourceBadge ${generationSource}`}>{generationSource}</span>
              <p>{generationNote}</p>
            </div>
            {generationError ? <p className="errorText">{generationError}</p> : null}
          </div>
        </section>

        <section className="examples">
          {examples.map((item) => (
            <button
              key={item}
              onClick={() => {
                setPrompt(item);
                void generateForPrompt(item);
              }}
            >
              {item}
            </button>
          ))}
        </section>

        <section className="commandHeroGrid" aria-label="Command center overview">
          <article className="surfacePanel wide commandPulse">
            <div className="cardHeader compact">
              <div>
                <h2>Your Right Hand Today</h2>
                <small>One place to create work, review results, and route into the right product surface.</small>
              </div>
              <Bot size={18} />
            </div>
            <div className="commandStats">
              <div className="commandStat">
                <span>Active agents</span>
                <strong>{activeCount}</strong>
                <small>{pausedCount} paused</small>
              </div>
              <div className="commandStat">
                <span>Inbox</span>
                <strong>{unreadInboxCount}</strong>
                <small>{commandRecentInbox.length} recent items</small>
              </div>
              <div className="commandStat">
                <span>Approvals</span>
                <strong>{pendingApprovalCount}</strong>
                <small>{approvals.length} total queued</small>
              </div>
              <div className="commandStat">
                <span>Connectors</span>
                <strong>{readyConnectors.length}</strong>
                <small>{lockedConnectors.length} staged next</small>
              </div>
            </div>
            <div className="surfaceShortcutGrid">
              {commandShortcuts.map((shortcut) => (
                <button
                  className="surfaceShortcut"
                  key={shortcut.surface}
                  onClick={() => navigateToSurface(shortcut.surface, shortcut.focusId)}
                >
                  <strong>{shortcut.label}</strong>
                  <span>{shortcut.detail}</span>
                  <small>
                    {shortcut.proof
                      ? `${surfaceCoverageStatusLabel(shortcut.proof.status)} · ${shortcut.proof.passedChecks}/${shortcut.proof.proofCheckIds.length} checks`
                      : "No proof recorded yet"}
                  </small>
                </button>
              ))}
            </div>
          </article>

          <article className="surfacePanel">
            <div className="cardHeader compact">
              <div>
                <h2>Latest Proof</h2>
                <small>{latestRun ? latestRun.status.replaceAll("_", " ") : "No run yet"}</small>
              </div>
              <Activity size={18} />
            </div>
            {latestRun ? (
              <>
                <div className="commandProof">
                  <strong>{latestRun.agentName}</strong>
                  <span>{new Date(latestRun.startedAt).toLocaleString()}</span>
                  <p>{latestRun.finalOutput}</p>
                </div>
                {commandLatestArtifact ? (
                  <div className={`artifactItem ${commandLatestArtifact.status}`}>
                    <div className="artifactTitle">
                      {commandLatestArtifact.type === "calendar_invite" ? (
                        <CalendarClock size={17} />
                      ) : commandLatestArtifact.type === "browser_action_plan" ? (
                        <Globe2 size={17} />
                      ) : (
                        <FileText size={17} />
                      )}
                      <div>
                        <strong>{commandLatestArtifact.title}</strong>
                        <span>{commandLatestArtifact.status.replaceAll("_", " ")}</span>
                      </div>
                    </div>
                  </div>
                ) : null}
                {latestRun.status === "ready_to_resume" ? (
                  <button
                    className="secondaryButton fullWidth resumeButton"
                    onClick={() => void resumeRun(latestRun.id)}
                    disabled={resumingRunId === latestRun.id}
                  >
                    <CirclePlay size={16} />
                    {resumingRunId === latestRun.id ? "Resuming..." : "Resume Run"}
                  </button>
                ) : null}
                <button className="secondaryButton fullWidth" onClick={() => navigateToSurface("timeline")}>
                  <ChevronRight size={16} />
                  Open Timeline
                </button>
              </>
            ) : (
              <p className="emptyState">Run a test agent to populate proof, artifacts, and output.</p>
            )}
          </article>
        </section>

        {commandWorkspaceRoutes.length ? (
          <section className="surfacePanel wide">
            <div className="cardHeader compact">
              <div>
                <h2>Next Product Routes</h2>
                <small>Open the exact customer workspace that owns the next connector, account, or approval step.</small>
              </div>
              <ChevronRight size={18} />
            </div>
            <div className="scenarioGrid">
              {commandWorkspaceRoutes.map((route) => (
                <button
                  className={`scenarioCard ${route.proofStatus === "ready" ? "works_now" : "needs_connector"}`}
                  key={route.id}
                  onClick={() => navigateToSurface(route.surface, route.focusId)}
                >
                  <div className="scenarioHeader">
                    <div>
                      <strong>{route.label}</strong>
                      <span>{surfaceCtaLabel(route.surface).replace("Open ", "")}</span>
                    </div>
                    <small>{journeyStatusLabel(route.stage)}</small>
                  </div>
                  <p>{route.customerValue}</p>
                  <div className={`proofBadge ${route.proofStatus}`}>
                    <strong>{proofStatusLabel(route.proofStatus)}</strong>
                    <span>{route.proofLabel}</span>
                  </div>
                  <div className="connectorBlockers compact">
                    <span>{route.workspaceRoute}</span>
                    <span>Next unlock: {route.nextUnlock}</span>
                  </div>
                  <div className="scenarioSignals">
                    <span>{route.safetyBoundary}</span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {renderProductWorkspaceContract("command")}

        <section className="grid">
          <article className="blueprint">
            <div className="cardHeader">
              <div>
                <p className="eyebrow">Generated Blueprint</p>
                <h2>{blueprint.name}</h2>
              </div>
              <span className={`statusPill ${currentAgent?.status ?? "draft"}`}>
                {(currentAgent?.status ?? "draft").toUpperCase()} v{currentAgent?.version ?? 1}
              </span>
            </div>

            <p className="goal">{blueprint.goal}</p>

            <div className="trigger">
              <CalendarClock size={18} />
              <span>{blueprint.trigger}</span>
            </div>

            <div className="lifecycleActions">
              <button
                className="secondaryButton"
                onClick={() => void updateAgentStatus("active")}
                disabled={!currentAgentId || currentAgent?.status === "active"}
              >
                <Power size={16} />
                Activate
              </button>
              <button
                className="secondaryButton"
                onClick={() => void updateAgentStatus("paused")}
                disabled={!currentAgentId || currentAgent?.status === "paused"}
              >
                <Pause size={16} />
                Pause
              </button>
            </div>

            <div className="toolGrid">
              {blueprint.tools.map((tool) => (
                <div className="toolChip" key={tool}>
                  <ToolIcon name={tool} />
                  {tool}
                </div>
              ))}
            </div>

            <div className="steps">
              <h3>Execution Plan</h3>
              {blueprint.steps.map((step, index) => (
                <div className="step" key={step}>
                  <span>{index + 1}</span>
                  <p>{step}</p>
                </div>
              ))}
            </div>
          </article>

          <aside className="rightRail">
            <article className="savedAgents">
              <div className="cardHeader compact">
                <h2>Saved Drafts</h2>
                <Layers3 size={18} />
              </div>
              {commandRecentAgents.length === 0 ? (
                <p className="emptyState">Saved agents will appear here.</p>
              ) : (
                commandRecentAgents.map((agent) => (
                  <button
                    className="savedAgent"
                    key={agent.id}
                    onClick={() => loadAgent(agent)}
                  >
                    <strong>{agent.name}</strong>
                    <span>{agent.status} · {agent.trigger} · v{agent.version}</span>
                  </button>
                ))
              )}
            </article>

            <article className="inboxPanel">
              <div className="cardHeader compact">
                <h2>RightHand OS Inbox</h2>
                <Inbox size={18} />
              </div>
              {commandRecentInbox.length ? (
                commandRecentInbox.map((item) => (
                  <button
                    className={`inboxItem ${item.status} ${item.read ? "read" : "unread"}`}
                    key={item.id}
                    onClick={() => void openInboxItem(item)}
                  >
                    <div>
                      <strong>{item.title}</strong>
                      <span>
                        {item.status.replaceAll("_", " ")} · {new Date(item.updatedAt).toLocaleString()}
                      </span>
                    </div>
                    <p>{item.body}</p>
                    {item.artifactCount ? <small>{item.artifactCount} artifact</small> : null}
                  </button>
                ))
              ) : (
                <p className="emptyState">Agent results will arrive here.</p>
              )}
              <button className="secondaryButton fullWidth" onClick={() => navigateToSurface("inbox")}>
                <Inbox size={16} />
                Open Inbox
              </button>
            </article>

            <article className="refineAgent">
              <div className="cardHeader compact">
                <h2>Refine Agent</h2>
                <Wand2 size={18} />
              </div>
              <textarea
                className="refineInput"
                value={refinePrompt}
                onChange={(event) => setRefinePrompt(event.target.value)}
                placeholder="Tell this agent what to remember or change..."
                aria-label="Refine selected agent"
              />
              <button
                className="secondaryButton fullWidth"
                onClick={refineAgent}
                disabled={refining || !currentAgentId}
              >
                <Wand2 size={16} />
                {refining ? "Updating..." : "Update Selected Agent"}
              </button>
            </article>

            <article className="memoryPanel">
              <div className="cardHeader compact">
                <h2>Memory</h2>
                <MessageSquareText size={18} />
              </div>
              {currentAgent?.memory?.length ? (
                currentAgent.memory.slice(0, 4).map((memory) => (
                  <div className="memoryItem" key={memory}>
                    {memory}
                  </div>
                ))
              ) : (
                <p className="emptyState">Agent memory appears after refinements.</p>
              )}
            </article>

            <article className="versionPanel">
              <div className="cardHeader compact">
                <h2>Versions</h2>
                <History size={18} />
              </div>
              {versions.length ? (
                versions.slice(0, 4).map((version) => (
                  <div className="versionItem" key={version.id}>
                    <strong>v{version.version}</strong>
                    <span>{version.changeSummary}</span>
                  </div>
                ))
              ) : (
                <p className="emptyState">Save a draft to start version history.</p>
              )}
            </article>

            <article className="runHistory">
              <div className="cardHeader compact">
                <h2>Recent Runs</h2>
                <Activity size={18} />
              </div>
              {runHistory.length ? (
                runHistory.slice(0, 4).map((run) => (
                  <button
                    className="runHistoryItem"
                    key={run.id}
                    onClick={() => showRun(run)}
                  >
                    <strong>{run.agentName}</strong>
                    <span>{run.status} · {new Date(run.startedAt).toLocaleString()}</span>
                  </button>
                ))
              ) : (
                <p className="emptyState">Test runs will appear here.</p>
              )}
              <button className="secondaryButton fullWidth" onClick={() => navigateToSurface("timeline")}>
                <ChevronRight size={16} />
                Open Run Timeline
              </button>
            </article>

            <article className="approvalQueue">
              <div className="cardHeader compact">
                <h2>Approval Queue</h2>
                <ShieldQuestion size={18} />
              </div>
              {approvals.length ? (
                approvals.slice(0, 4).map((approval) => (
                  <div className={`approvalItem ${approval.status}`} key={approval.id}>
                    <div>
                      <strong>{approval.title}</strong>
                      <span>{approval.agentName} · {approval.status}</span>
                      <p>{approval.summary}</p>
                    </div>
                    {approval.status === "pending" ? (
                      <div className="approvalActions">
                        <button onClick={() => void resolveApproval(approval.id, "approved")}>
                          Approve
                        </button>
                        <button onClick={() => void resolveApproval(approval.id, "rejected")}>
                          Reject
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))
              ) : (
                <p className="emptyState">Risky actions will wait here.</p>
              )}
              <button
                className="secondaryButton fullWidth"
                onClick={() =>
                  navigateToSurface(
                    "permissions",
                    selectedPermissionWorkspaceRoute?.id ?? permissionReadinessRoutes[0]?.id ?? null,
                  )
                }
              >
                <ShieldCheck size={16} />
                Open Permissions
              </button>
            </article>

            <article className="permissions">
              <div className="cardHeader compact">
                <h2>Permissions</h2>
                <KeyRound size={18} />
              </div>
              {blueprint.approvals.map((approval) => (
                <div className="permission" key={approval}>
                  <ShieldCheck size={16} />
                  <span>{approval}</span>
                </div>
              ))}
              <button
                className="secondaryButton fullWidth"
                onClick={() => navigateToSurface("integrations", selectedIntegrationFamily?.id ?? integrationFamilies[0]?.id ?? null)}
              >
                <PlugZap size={16} />
                Open Integration Hub
              </button>
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Starter Scenarios</h2>
                <Sparkles size={18} />
              </div>
              {demoGuide?.scenarios?.length ? (
                <>
                  <div className="starterScenarioList">
                    {demoGuide.scenarios.slice(0, 4).map((scenario) => (
                      <button
                        className={`scenarioCard ${scenario.status}`}
                        key={scenario.id}
                        onClick={() => {
                          setSelectedScenarioId(scenario.id);
                          setPrompt(scenario.prompt);
                          navigateToSurface("command");
                        }}
                      >
                        <div className="scenarioHeader">
                          <div>
                            <strong>{scenario.title}</strong>
                            <span>{scenario.category}</span>
                          </div>
                          <small>{scenarioStatusLabel(scenario.status)}</small>
                        </div>
                        <p>{scenario.promise}</p>
                      </button>
                    ))}
                  </div>
                  <button className="secondaryButton fullWidth" onClick={() => navigateToSurface("agents")}>
                    <Layers3 size={16} />
                    Open Agents Workspace
                  </button>
                </>
              ) : (
                <p className="emptyState">Scenario starters appear when the API is connected.</p>
              )}
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Integration Snapshot</h2>
                <PlugZap size={18} />
              </div>
              <div className="runtimeSummary">
                <span>{integrationHub?.integrationHubRuntimeVersion ?? connectorRuntimeVersion}</span>
                <strong>{providerReadinessLabel}</strong>
                <small>{providerUnlockCount} unlock paths mapped</small>
              </div>
              {(integrationProviders.length ? integrationProviders.slice(0, 3) : []).map((provider) => (
                <div className={`connectorItem ${provider.status === "connected" ? "available" : "locked"}`} key={provider.id}>
                  <div className="connectorHeader">
                    <div>
                      <strong>{provider.displayName}</strong>
                      <span>{provider.connectorName} · {provider.authType}</span>
                    </div>
                    <small>{provider.status.replaceAll("_", " ")}</small>
                  </div>
                  <p>{provider.approvalGates[0] ?? provider.dataAccess}</p>
                </div>
              ))}
              {integrationProviders.length ? (
                <button
                  className="secondaryButton fullWidth"
                  onClick={() => navigateToSurface("integrations", selectedIntegrationFamily?.id ?? integrationFamilies[0]?.id ?? null)}
                >
                  <ChevronRight size={16} />
                  Review Connector Readiness
                </button>
              ) : (
                <p className="emptyState">Provider staging appears when the API is connected.</p>
              )}
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Build Console</h2>
                <Radar size={18} />
              </div>
              <p className="emptyState">
                Runtime contracts, SDK validation, night build rules, and executable test internals live in Build Console so the product surfaces stay user-facing.
              </p>
              <button className="secondaryButton fullWidth" onClick={() => navigateToSurface("build")}>
                <Radar size={16} />
                Open Build Console
              </button>
            </article>
          </aside>
        </section>
          </>
        ) : activeSurface === "agents" ? (
          <section className="surfaceGrid agentsSurface" aria-label="Agent management">
            {renderProductWorkspaceContract("agents")}
            <article className="surfacePanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>Saved Agents</h2>
                  <small>{savedAgents.length} total · {activeCount} active · {pausedCount} paused</small>
                </div>
                <button className="secondaryButton compactButton" onClick={() => navigateToSurface("command")}>
                  <Plus size={16} />
                  New Agent
                </button>
              </div>
              {savedAgents.length ? (
                <div className="agentList">
                  {savedAgents.map((agent) => (
                    <button
                      className={`agentRow ${agent.id === currentAgentId ? "selected" : ""}`}
                      key={agent.id}
                      onClick={() => loadAgent(agent)}
                    >
                      <div>
                        <strong>{agent.name}</strong>
                        <span>{agent.goal}</span>
                      </div>
                      <small>{agent.status} · v{agent.version}</small>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="emptyState">Create and save an agent from Command to start the agent workspace.</p>
              )}
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Selected Agent</h2>
                <Bot size={18} />
              </div>
              <div className="runtimeSummary">
                <span>{currentAgent?.status ?? "draft"}</span>
                <strong>{currentAgent?.name ?? blueprint.name}</strong>
                <small>{currentAgent?.trigger ?? blueprint.trigger}</small>
              </div>
              <div className="toolGrid compactTools">
                {blueprint.tools.map((tool) => (
                  <div className="toolChip" key={tool}>
                    <ToolIcon name={tool} />
                    {tool}
                  </div>
                ))}
              </div>
              <div className="lifecycleActions">
                <button
                  className="secondaryButton"
                  onClick={() => void updateAgentStatus("active")}
                  disabled={!currentAgentId || currentAgent?.status === "active"}
                >
                  <Power size={16} />
                  Activate
                </button>
                <button
                  className="secondaryButton"
                  onClick={() => void updateAgentStatus("paused")}
                  disabled={!currentAgentId || currentAgent?.status === "paused"}
                >
                  <Pause size={16} />
                  Pause
                </button>
              </div>
            </article>

            <article className="surfacePanel wide editorPanel">
              <div className="cardHeader compact">
                <div>
                  <h2>Visual Agent Editor</h2>
                  <small>Turn the selected agent into a real editable workspace, not just a prompt output</small>
                </div>
                <button
                  className="secondaryButton compactButton"
                  onClick={() => syncAgentEditor(currentAgent ?? blueprint)}
                >
                  <History size={16} />
                  Reset
                </button>
              </div>
              <div className="editorGrid">
                <label className="editorField">
                  <span>Name</span>
                  <input
                    value={agentEditor.name}
                    onChange={(event) => setAgentEditor((current) => ({ ...current, name: event.target.value }))}
                    placeholder="Agent name"
                  />
                </label>
                <label className="editorField">
                  <span>Trigger</span>
                  <input
                    value={agentEditor.trigger}
                    onChange={(event) => setAgentEditor((current) => ({ ...current, trigger: event.target.value }))}
                    placeholder="Manual run or schedule"
                  />
                </label>
                <label className="editorField full">
                  <span>Goal</span>
                  <textarea
                    value={agentEditor.goal}
                    onChange={(event) => setAgentEditor((current) => ({ ...current, goal: event.target.value }))}
                    placeholder="What outcome should this agent own?"
                  />
                </label>
                <label className="editorField full">
                  <span>Output</span>
                  <textarea
                    value={agentEditor.output}
                    onChange={(event) => setAgentEditor((current) => ({ ...current, output: event.target.value }))}
                    placeholder="What should RightHand OS deliver back?"
                  />
                </label>
                <label className="editorField">
                  <span>Tools</span>
                  <textarea
                    value={agentEditor.toolsText}
                    onChange={(event) =>
                      setAgentEditor((current) => ({ ...current, toolsText: event.target.value }))
                    }
                    placeholder="One tool per line"
                  />
                </label>
                <label className="editorField">
                  <span>Memory</span>
                  <textarea
                    value={agentEditor.memoryText}
                    onChange={(event) =>
                      setAgentEditor((current) => ({ ...current, memoryText: event.target.value }))
                    }
                    placeholder="One memory note per line"
                  />
                </label>
                <label className="editorField">
                  <span>Execution Steps</span>
                  <textarea
                    value={agentEditor.stepsText}
                    onChange={(event) =>
                      setAgentEditor((current) => ({ ...current, stepsText: event.target.value }))
                    }
                    placeholder="One step per line"
                  />
                </label>
                <label className="editorField">
                  <span>Approval Rules</span>
                  <textarea
                    value={agentEditor.approvalsText}
                    onChange={(event) =>
                      setAgentEditor((current) => ({ ...current, approvalsText: event.target.value }))
                    }
                    placeholder="One rule per line"
                  />
                </label>
              </div>
              <div className="editorActions">
                <button
                  className="primaryButton"
                  onClick={() => void saveEditedAgent()}
                  disabled={!currentAgentId || savingAgentEdit}
                >
                  <Save size={16} />
                  {savingAgentEdit ? "Saving..." : "Save Agent Edits"}
                </button>
                <span>
                  {currentAgentId
                    ? "Edits create a new saved version and keep the current runtime contract intact."
                    : "Save a draft first, then edit the agent structurally here."}
                </span>
              </div>
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Refine Agent</h2>
                <Wand2 size={18} />
              </div>
              <textarea
                className="refineInput"
                value={refinePrompt}
                onChange={(event) => setRefinePrompt(event.target.value)}
                placeholder="Tell this agent what to remember or change..."
                aria-label="Refine selected agent"
              />
              <button
                className="secondaryButton fullWidth"
                onClick={refineAgent}
                disabled={refining || !currentAgentId}
              >
                <Wand2 size={16} />
                {refining ? "Updating..." : "Update Selected Agent"}
              </button>
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Memory</h2>
                <MessageSquareText size={18} />
              </div>
              {currentAgent?.memory?.length ? (
                currentAgent.memory.map((memory) => (
                  <div className="memoryItem" key={memory}>
                    {memory}
                  </div>
                ))
              ) : (
                <p className="emptyState">Agent memory appears after refinements.</p>
              )}
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Versions</h2>
                <History size={18} />
              </div>
              {versions.length ? (
                versions.map((version) => (
                  <div className="versionItem" key={version.id}>
                    <strong>v{version.version}</strong>
                    <span>{version.changeSummary}</span>
                  </div>
                ))
              ) : (
                <p className="emptyState">Save a draft to start version history.</p>
              )}
            </article>
          </section>
        ) : activeSurface === "inbox" ? (
          <section className="surfaceGrid inboxSurface" aria-label="RightHand OS inbox">
            {renderProductWorkspaceContract("inbox")}
            <article className="surfacePanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>Inbox Queue</h2>
                  <small>Results, action requests, and blocked work land here first.</small>
                </div>
                <Inbox size={18} />
              </div>
              <div className="inboxSummaryGrid">
                <div className="inboxSummaryCard">
                  <span>Unread</span>
                  <strong>{unreadInboxCount}</strong>
                  <small>Fresh updates from the latest runs.</small>
                </div>
                <div className="inboxSummaryCard warning">
                  <span>Needs attention</span>
                  <strong>{actionRequiredInboxCount}</strong>
                  <small>Requests that likely need a human decision.</small>
                </div>
                <div className="inboxSummaryCard">
                  <span>Ready</span>
                  <strong>{readyInboxCount}</strong>
                  <small>Completed outputs you can review now.</small>
                </div>
                <div className="inboxSummaryCard muted">
                  <span>Blocked</span>
                  <strong>{blockedInboxCount}</strong>
                  <small>Work waiting on missing capability or approval.</small>
                </div>
              </div>
              {inboxItems.length ? (
                <div className="inboxList">
                  {inboxItems.map((item) => (
                    <button
                      className={`inboxItem ${item.status} ${item.read ? "read" : "unread"}`}
                      key={item.id}
                      onClick={() => {
                        void openInboxItem(item);
                        navigateToSurface("timeline");
                      }}
                    >
                      <div className="inboxItemTop">
                        <div>
                          <strong>{item.title}</strong>
                          <span>
                            {item.agentName} · {item.status.replaceAll("_", " ")}
                          </span>
                        </div>
                        <small>{new Date(item.updatedAt).toLocaleString()}</small>
                      </div>
                      <p>{item.body}</p>
                      <div className="inboxItemMeta">
                        <span>{item.read ? "read" : "unread"}</span>
                        <span>{item.artifactCount} artifact{item.artifactCount === 1 ? "" : "s"}</span>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="emptyState">Agent results will appear here after the first local run completes.</p>
              )}
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Need Attention</h2>
                <ShieldQuestion size={18} />
              </div>
              {approvals.length ? (
                approvals.slice(0, 4).map((approval) => (
                  <div className={`approvalItem ${approval.status}`} key={approval.id}>
                    <div>
                      <strong>{approval.title}</strong>
                      <span>{approval.agentName} · {approval.status}</span>
                      <p>{approval.summary}</p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="emptyState">Approvals that block agent work will appear here.</p>
              )}
              <button className="secondaryButton fullWidth" onClick={() => navigateToSurface("permissions")}>
                <ShieldCheck size={16} />
                Open Permissions
              </button>
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Latest Delivery</h2>
                <FileText size={18} />
              </div>
              {latestRun ? (
                <div className="commandProof">
                  <strong>{latestRun.agentName}</strong>
                  <span>{latestRun.status.replaceAll("_", " ")} · {new Date(latestRun.startedAt).toLocaleString()}</span>
                  <p>{latestRun.finalOutput}</p>
                </div>
              ) : (
                <p className="emptyState">The latest completed output will appear after a run finishes.</p>
              )}
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Proof Path</h2>
                <History size={18} />
              </div>
              <div className="runtimeSummary">
                <span>{testRunner?.testRunnerRuntimeVersion ?? testRunnerRuntimeVersion}</span>
                <strong>
                  {latestExecutableRun
                    ? `${latestExecutableRun.summary.passed}/${latestExecutableRun.summary.total} checks passing`
                    : "No executable proof recorded"}
                </strong>
                <small>
                  {automatedRunnerCoverage?.lastCompletedAt
                    ? `Last proof ${new Date(automatedRunnerCoverage.lastCompletedAt).toLocaleString()}`
                    : "Run automation from Build Console to refresh proof"}
                </small>
              </div>
              <button className="secondaryButton fullWidth" onClick={() => navigateToSurface("timeline")}>
                <ChevronRight size={16} />
                Open Timeline
              </button>
            </article>
          </section>
        ) : activeSurface === "timeline" ? (
          <section className="surfaceGrid timelineSurface" aria-label="Timeline and run proof">
            {renderProductWorkspaceContract("timeline")}
            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Recent Runs</h2>
                <Activity size={18} />
              </div>
              {runHistory.length ? (
                runHistory.map((run) => (
                  <button className="runHistoryItem" key={run.id} onClick={() => showRun(run)}>
                    <strong>{run.agentName}</strong>
                    <span>{run.status} · {new Date(run.startedAt).toLocaleString()}</span>
                  </button>
                ))
              ) : (
                <p className="emptyState">Test runs will appear here.</p>
              )}
            </article>

            <article className="surfacePanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>Run Workspace</h2>
                  <small>{latestRun ? `Selected run ${latestRun.id.slice(0, 12)}` : "Choose a run to inspect proof"}</small>
                </div>
                <History size={18} />
              </div>
              {latestRun ? (
                <>
                  <div className="timelineOverviewGrid">
                    <div className="timelineOverviewCard">
                      <span>Status</span>
                      <strong>{latestRun.status.replaceAll("_", " ")}</strong>
                      <small>{new Date(latestRun.startedAt).toLocaleString()}</small>
                    </div>
                    <div className="timelineOverviewCard">
                      <span>Events</span>
                      <strong>{latestRun.events.length}</strong>
                      <small>{selectedRunCompletedEvents} completed steps logged</small>
                    </div>
                    <div className="timelineOverviewCard">
                      <span>Approvals</span>
                      <strong>{selectedRunApprovals.length}</strong>
                      <small>{selectedRunPendingActions.length} runtime actions attached</small>
                    </div>
                    <div className="timelineOverviewCard">
                      <span>Tools</span>
                      <strong>{selectedRunToolCalls.length}</strong>
                      <small>{selectedRunPolicyChecks.length} policy decisions recorded</small>
                    </div>
                  </div>

                  <div className="timelineEventList">
                    {latestRun.events.map((event, index) => (
                      <div className="timelineEventItem" key={`${event.label}-${index}`}>
                        <div className="timelineEventIcon">
                          <EventIcon type={event.icon} />
                        </div>
                        <div>
                          <strong>{event.label}</strong>
                          <span>{event.detail}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="emptyState">Pick a run from the history rail to inspect the full execution story.</p>
              )}
            </article>

            <article className="surfacePanel wide">
              <div className="cardHeader compact">
                <h2>Execution Plan</h2>
                <Activity size={18} />
              </div>
              <div className="runtimeSummary">
                <span>{displayedExecutionPlan?.runtimeVersion ?? executionPlanRuntimeVersion}</span>
                <strong>
                  {displayedExecutionPlan
                    ? `${displayedExecutionPlan.summary.total} nodes · ${displayedExecutionPlan.summary.edges ?? displayedExecutionPlan.edges?.length ?? 0} links`
                    : "Run an agent to compile the graph"}
                </strong>
              </div>
              {displayedExecutionPlan?.nodes.length ? (
                displayedExecutionPlan.nodes.map((node) => (
                  <div
                    className={`planNode ${node.status} ${
                      node.id === displayedExecutionPlan.currentNodeId ? "current" : ""
                    }`}
                    key={node.id}
                  >
                    <div className="planNodeHeader">
                      <div>
                        <strong>{node.title}</strong>
                        <span>{node.phase} · {node.type}</span>
                      </div>
                      <small>{node.status}</small>
                    </div>
                    <p>{node.detail}</p>
                  </div>
                ))
              ) : (
                <p className="emptyState">The graph appears after a test run.</p>
              )}
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Policy Decisions</h2>
                <ShieldCheck size={18} />
              </div>
              {selectedRunPolicyChecks.length ? (
                <div className="policyDecisionList">
                  {selectedRunPolicyChecks.map((check) => (
                    <div className={`policyDecision ${check.decision}`} key={`${check.tool}-${check.displayName}`}>
                      <div className="policyDecisionHeader">
                        <div>
                          <strong>{check.displayName}</strong>
                          <span>{check.tool} · {check.risk} risk</span>
                        </div>
                        <small>{policyDecisionLabel(check.decision)}</small>
                      </div>
                      <p>{check.reason}</p>
                      {check.approvalRules.length ? (
                        <div className="connectorBlockers compact">
                          {check.approvalRules.map((rule) => (
                            <span key={rule}>{rule}</span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="emptyState">Runtime policy decisions appear after a selected run uses governed tools.</p>
              )}
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Tool Calls</h2>
                <Bot size={18} />
              </div>
              {selectedRunToolCalls.length ? (
                <div className="toolCallList">
                  {selectedRunToolCalls.map((call, index) => (
                    <div className={`toolCallItem ${call.status}`} key={`${call.tool}-${index}`}>
                      <div className="toolCallHeader">
                        <strong>{call.tool}</strong>
                        <small>{call.status.replaceAll("_", " ")}</small>
                      </div>
                      <span>{Object.keys(call.input ?? {}).length} input field(s)</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="emptyState">Tool execution detail appears here for the selected run.</p>
              )}
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Artifacts</h2>
                <FileText size={18} />
              </div>
              {selectedRunArtifacts.length ? (
                selectedRunArtifacts.map((artifact) => (
                  <div className={`artifactItem ${artifact.status}`} key={artifact.id}>
                    <div className="artifactTitle">
                      {artifact.type === "calendar_invite" ? (
                        <CalendarClock size={17} />
                      ) : artifact.type === "browser_action_plan" ? (
                        <Globe2 size={17} />
                      ) : (
                        <FileText size={17} />
                      )}
                      <div>
                        <strong>{artifact.title}</strong>
                        <span>{artifact.status.replaceAll("_", " ")}</span>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <p className="emptyState">Run artifacts will appear here.</p>
              )}
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Output</h2>
                <ChevronRight size={18} />
              </div>
              <p className="surfaceOutput">{runOutput}</p>
              {latestRun ? <span className="runId">Run {latestRun.id.slice(0, 12)}</span> : null}
            </article>
          </section>
        ) : activeSurface === "accounts" ? (
          <section className="surfaceGrid accountsSurface" aria-label="Accounts onboarding">
            {renderProductWorkspaceContract("accounts")}
            <article className="surfacePanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>Account Readiness</h2>
                  <small>Provider onboarding stays staged until local proof and approval contracts are green.</small>
                </div>
                <KeyRound size={18} />
              </div>
              <div className="inboxSummaryGrid">
                <div className="inboxSummaryCard">
                  <span>Providers</span>
                  <strong>{accountHub?.summary.totalProviders ?? accountConnections?.summary.total ?? 0}</strong>
                  <small>Visible onboarding paths.</small>
                </div>
                <div className="inboxSummaryCard">
                  <span>Staged</span>
                  <strong>{accountHub?.summary.stagedProviders ?? accountConnections?.summary.notConnected ?? 0}</strong>
                  <small>Expected while the alpha stays local-safe.</small>
                </div>
                <div className="inboxSummaryCard">
                  <span>OAuth</span>
                  <strong>{accountHub?.summary.oauthProviders ?? accountConnections?.summary.oauth ?? 0}</strong>
                  <small>Future real account paths.</small>
                </div>
                <div className="inboxSummaryCard muted">
                  <span>Proof-ready families</span>
                  <strong>{accountHub?.summary.readyFamilies ?? 0}</strong>
                  <small>Families with green onboarding proof.</small>
                </div>
              </div>
              <div className="accountFamilyGrid">
                {accountHubFamilies.length ? (
                  accountHubFamilies.map((family) => (
                    <div className="accountFamilyCard" key={family.id}>
                      <div className="readinessHeader">
                        <strong>{family.label}</strong>
                        <span>
                          {family.connected}/{family.total} connected
                        </span>
                      </div>
                      <div className="readinessBar" aria-hidden="true">
                        <span style={{ width: `${family.total ? Math.round((family.connected / family.total) * 100) : 0}%` }} />
                      </div>
                      <div className={`proofBadge ${family.proofStatus}`}>
                        <strong>{proofStatusLabel(family.proofStatus)}</strong>
                        <span>{family.proofLabel}</span>
                      </div>
                      <p>{family.promise}</p>
                      <small>{family.nextStep}</small>
                      {family.blockers.length ? (
                        <div className="connectorBlockers">
                          {family.blockers.map((blocker) => (
                            <span key={blocker}>{blocker}</span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ))
                ) : (
                  <p className="emptyState">Account onboarding families will appear when the API is connected.</p>
                )}
              </div>
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Safety Model</h2>
                <ShieldCheck size={18} />
              </div>
              <div className="runtimeSummary">
                <span>{accountHub?.accountHubRuntimeVersion ?? accountRuntimeVersion}</span>
                <strong>{accountConnections?.safetyModel.dataBoundary ?? "No real account is connected or read."}</strong>
                <small>{accountConnections?.safetyModel.writePolicy ?? "External writes stay approval-gated."}</small>
              </div>
              {accountConnections ? (
                <div className="accountSafety">
                  <span>{accountConnections.safetyModel.oauthStatus.replaceAll("_", " ")}</span>
                  <span>{accountConnections.safetyModel.tokenStorage.replaceAll("_", " ")}</span>
                  <span>{accountConnections.safetyModel.writePolicy}</span>
                </div>
              ) : null}
              <div className="proofChecklist">
                {accountHubChecklist.length ? (
                  accountHubChecklist.map((item) => (
                    <div className={`proofItem ${item.status}`} key={item.id}>
                      <strong>{item.label}</strong>
                      <span>{item.detail}</span>
                    </div>
                  ))
                ) : (
                  <p className="emptyState">Account safety checks will appear here.</p>
                )}
              </div>
            </article>

            <article className="surfacePanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>Connector Queue</h2>
                  <small>Accounts inherits the exact connector routes that still need staged provider onboarding.</small>
                </div>
                <PlugZap size={18} />
              </div>
              {accountConnectorCatalog.length ? (
                <div className="connectorCatalogGrid">
                  {accountConnectorCatalog.map((connector) => (
                    <div className={`connectorCatalogCard ${connector.stage}`} key={connector.id}>
                      <div className="connectorHeader">
                        <div>
                          <strong>{connector.displayName}</strong>
                          <span>
                            {connector.familyLabel} · {connector.auth.type.replaceAll("_", " ")} · {connector.risk} risk
                          </span>
                        </div>
                        <small>{journeyStatusLabel(connector.stage)}</small>
                      </div>
                      <p>{connector.safetyBoundary}</p>
                      <div className="connectorMeta">
                        <span>{connector.providerNames.length} provider path(s)</span>
                        <span>{connector.setupReadyProviders} setup ready</span>
                        <span>{connector.approvalReadyProviders} approval ready</span>
                      </div>
                      <div className={`proofBadge ${connector.proofStatus}`}>
                        <strong>{proofStatusLabel(connector.proofStatus)}</strong>
                        <span>{connector.proofLabel}</span>
                      </div>
                      <div className="connectorBlockers compact">
                        <span>{connector.recommendedRoute}</span>
                        <span>Next step: {connector.nextStep}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="emptyState">Connector-specific onboarding paths will appear when Integration Hub loads.</p>
              )}
            </article>

            <article className="surfacePanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>Workspace Routes</h2>
                  <small>Account onboarding mirrors the connector families that should send users here next.</small>
                </div>
                <Layers3 size={18} />
              </div>
              {accountWorkspaceRoutes.length ? (
                <div className="scenarioGrid">
                  {accountWorkspaceRoutes.map((route) => (
                    <button
                      className={`scenarioCard ${route.proofStatus === "ready" ? "works_now" : "needs_connector"} ${
                        focusedAccountWorkspaceRoute?.id === route.id ? "selected" : ""
                      }`}
                      key={route.id}
                      onClick={() => navigateToSurface("accounts", route.id)}
                    >
                      <div className="scenarioHeader">
                        <div>
                          <strong>{route.label}</strong>
                          <span>{journeyStatusLabel(route.stage)}</span>
                        </div>
                        <small>
                          {route.readyConnectors}/{route.totalConnectors} ready
                        </small>
                      </div>
                      <p>{route.customerValue}</p>
                      <div className={`proofBadge ${route.proofStatus}`}>
                        <strong>{proofStatusLabel(route.proofStatus)}</strong>
                        <span>{route.proofLabel}</span>
                      </div>
                      <div className="connectorBlockers compact">
                        <span>{route.safetyBoundary}</span>
                        <span>Next unlock: {route.nextUnlock}</span>
                      </div>
                      <div className="scenarioSignals">
                        <span>{route.workspaceRoute}</span>
                        <span>{route.stagedProviders} staged providers</span>
                        {route.unlockExamples.slice(0, 2).map((unlock) => (
                          <span key={unlock}>{unlock}</span>
                        ))}
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="emptyState">Account-focused connector routes will appear when the API is connected.</p>
              )}
            </article>

            {selectedAccountWorkspaceRoute ? (
              <article className="surfacePanel wide">
                <div className="cardHeader compact">
                  <div>
                    <h2>Focused Onboarding Path</h2>
                    <small>{selectedAccountWorkspaceRoute.workspaceRoute}</small>
                  </div>
                  <Layers3 size={18} />
                </div>
                <div className="integrationWorkspacePanel">
                  <div className="integrationWorkspaceHero">
                    <div>
                      <span>{journeyStatusLabel(selectedAccountWorkspaceRoute.stage)}</span>
                      <strong>{selectedAccountWorkspaceRoute.label}</strong>
                      <p>{selectedAccountWorkspaceRoute.customerValue}</p>
                    </div>
                    <div className={`proofBadge ${selectedAccountWorkspaceRoute.proofStatus}`}>
                      <strong>{proofStatusLabel(selectedAccountWorkspaceRoute.proofStatus)}</strong>
                      <span>{selectedAccountWorkspaceRoute.proofLabel}</span>
                    </div>
                  </div>
                  <div className="integrationWorkspaceGrid">
                    <div className="integrationWorkspaceColumn">
                      <div className="integrationWorkspaceStats">
                        <div>
                          <span>Workspace route</span>
                          <strong>{selectedAccountWorkspaceRoute.workspaceRoute}</strong>
                          <small>Deep link for this onboarding lane.</small>
                        </div>
                        <div>
                          <span>Next unlock</span>
                          <strong>{selectedAccountWorkspaceRoute.nextUnlock}</strong>
                          <small>Most important provider or capability step still ahead.</small>
                        </div>
                        <div>
                          <span>Staged providers</span>
                          <strong>{selectedAccountWorkspaceRoute.stagedProviders}</strong>
                          <small>Providers still intentionally local-only.</small>
                        </div>
                        <div>
                          <span>Ready connectors</span>
                          <strong>
                            {selectedAccountWorkspaceRoute.readyConnectors}/{selectedAccountWorkspaceRoute.totalConnectors}
                          </strong>
                          <small>Connector readiness already proved for this lane.</small>
                        </div>
                      </div>
                      <div className="integrationFocusGroup">
                        <strong>Safety Boundary</strong>
                        <p>{selectedAccountWorkspaceRoute.safetyBoundary}</p>
                      </div>
                    </div>
                    <div className="integrationWorkspaceColumn">
                      <div className="integrationFocusGroup">
                        <strong>Unlock Examples</strong>
                        {selectedAccountWorkspaceRoute.unlockExamples.length ? (
                          <div className="scenarioSignals">
                            {selectedAccountWorkspaceRoute.unlockExamples.map((unlock) => (
                              <span key={unlock}>{unlock}</span>
                            ))}
                          </div>
                        ) : (
                          <p>No provider unlock examples mapped yet.</p>
                        )}
                      </div>
                      <button className="secondaryButton compactButton" onClick={() => navigateToSurface("integrations", selectedAccountWorkspaceRoute.id)}>
                        <PlugZap size={16} />
                        Open Family Map
                      </button>
                    </div>
                  </div>
                  {selectedAccountRouteProof ? (
                    <div className="integrationFocusGroup">
                      <div className="cardHeader compact">
                        <div>
                          <strong>Focused Proof Lane</strong>
                          <small>{selectedAccountRouteProof.recommendedProofLabel}</small>
                        </div>
                        <div className={`proofBadge ${selectedAccountRouteProof.status}`}>
                          <strong>{surfaceCoverageStatusLabel(selectedAccountRouteProof.status)}</strong>
                          <span>
                            {selectedAccountRouteProof.passedChecks}/{selectedAccountRouteProof.proofCheckIds.length} checks
                          </span>
                        </div>
                      </div>
                      <p>{selectedAccountRouteProof.detail}</p>
                      <div className="proofChecklist">
                        {selectedAccountRouteProof.proofChecks.map((check) => (
                          <div
                            className={`proofItem ${
                              check.status === "passed"
                                ? "passed"
                                : check.status === "not_run"
                                  ? "pending"
                                  : "failed"
                            }`}
                            key={`accounts-proof-${check.id}`}
                          >
                            <strong>{check.label}</strong>
                            <span>{check.detail}</span>
                          </div>
                        ))}
                      </div>
                      <button
                        className="secondaryButton compactButton"
                        onClick={() => void runExecutableTestRunner(selectedAccountRouteProof.recommendedProofScope)}
                        disabled={runningExecutableTests}
                      >
                        <CirclePlay size={16} />
                        {runningExecutableTests ? "Running..." : `Run ${selectedAccountRouteProof.recommendedProofLabel}`}
                      </button>
                    </div>
                  ) : null}
                </div>
              </article>
            ) : null}

            <article className="surfacePanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>Provider Queue</h2>
                  <small>Every provider shows scopes, approval gates, and setup steps before any real connection exists.</small>
                </div>
                <Globe2 size={18} />
              </div>
              {accountHubProviders.length ? (
                accountHubProviders.map((provider) => (
                  <div className={`connectorItem ${provider.status === "connected" ? "available" : "locked"}`} key={provider.id}>
                    <div className="connectorHeader">
                      <div>
                        <strong>{provider.displayName}</strong>
                        <span>
                          {provider.connectorName} · {provider.authType} · {provider.readinessStage} · {provider.risk} risk
                        </span>
                      </div>
                      <small>{provider.status.replaceAll("_", " ")}</small>
                    </div>
                    <p>{provider.dataAccess}</p>
                    <div className="connectorMeta">
                      <span>{provider.scopes.length} scopes</span>
                      <span>{provider.unlocks.length} unlocks</span>
                      <span>{provider.approvalGates.length} approval gates</span>
                    </div>
                    <div className="phasePills">
                      <span>{provider.setupReady ? "setup ready" : "setup incomplete"}</span>
                      <span>{provider.approvalReady ? "approval ready" : "approval missing"}</span>
                      <span>{provider.mvpMode.replaceAll("_", " ")}</span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="emptyState">Staged providers will appear after the API loads.</p>
              )}
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Onboarding Proof</h2>
                <button
                  className="secondaryButton compactButton"
                  onClick={() => void runExecutableTestRunner("accounts")}
                  disabled={runningExecutableTests}
                >
                  <CirclePlay size={16} />
                  {runningExecutableTests ? "Running..." : "Run Account Proof"}
                </button>
              </div>
              <div className="runtimeSummary">
                <span>{testRunner?.testRunnerRuntimeVersion ?? testRunnerRuntimeVersion}</span>
                <strong>
                  {latestExecutableRun
                    ? `${latestExecutableRun.summary.passed}/${latestExecutableRun.summary.total} proof checks`
                    : "No proof run recorded yet"}
                </strong>
                <small>
                  {latestExecutableRun
                    ? `${automatedRunnerSummary?.latestHealthyAreas ?? 0} healthy areas in latest proof`
                    : "Run local automation before unlocking providers"}
                </small>
              </div>
              {latestExecutableRun ? (
                <div className="runnerFocusList">
                  <span>
                    Release gates {latestExecutableReleaseGates.passed}/{latestExecutableReleaseGates.total}
                  </span>
                  <span>{releaseGateStatusLabel(latestExecutableReleaseGates.status)}</span>
                </div>
              ) : null}
              {latestExecutableRun ? (
                <div className="proofChecklist">
                  {latestExecutableRun.checks
                    .filter((check) => ["account_safety", "provider_unlock_map", "account_hub_foundation"].includes(check.id))
                    .map((check) => (
                      <div className={`proofItem ${check.status === "passed" ? "passed" : "failed"}`} key={check.id}>
                        <strong>{check.label}</strong>
                        <span>{check.detail}</span>
                      </div>
                    ))}
                </div>
              ) : null}
              <button className="secondaryButton fullWidth" onClick={() => navigateToSurface("build")}>
                <Radar size={16} />
                Review Test Runner
              </button>
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Next Actions</h2>
                <ChevronRight size={18} />
              </div>
              <div className="actionContract">
                {(accountHub?.nextActions ?? []).map((action) => (
                  <div className="actionContractRow" key={action}>
                    <strong>{action}</strong>
                  </div>
                ))}
              </div>
              <button className="secondaryButton fullWidth" onClick={() => navigateToSurface("integrations")}>
                <PlugZap size={16} />
                Open Integration Hub
              </button>
            </article>
          </section>
        ) : activeSurface === "permissions" ? (
          <section className="surfaceGrid permissionsSurface" aria-label="Permissions and approvals">
            {renderProductWorkspaceContract("permissions")}
            <article className="surfacePanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>Approval Center</h2>
                  <small>
                    {approvalCenter?.summary.pendingApprovals ?? pendingApprovalCount} pending approvals ·{" "}
                    {approvalCenter?.summary.readyFamilies ?? 0} safety layers proof-ready
                  </small>
                </div>
                <ShieldCheck size={18} />
              </div>
              <div className="inboxSummaryGrid">
                <div className="inboxSummaryCard">
                  <span>Pending approvals</span>
                  <strong>{approvalCenter?.summary.pendingApprovals ?? pendingApprovalCount}</strong>
                  <small>Human decisions still blocking sensitive work.</small>
                </div>
                <div className="inboxSummaryCard">
                  <span>Approval-required actions</span>
                  <strong>{approvalCenter?.summary.approvalRequiredActions ?? selectedRunPendingActions.length}</strong>
                  <small>Queued runtime actions that still respect approval gates.</small>
                </div>
                <div className="inboxSummaryCard">
                  <span>Governed checks</span>
                  <strong>{approvalCenter?.summary.governedPolicyChecks ?? selectedRunPolicyChecks.length}</strong>
                  <small>Policy decisions recorded across local proof runs.</small>
                </div>
                <div className="inboxSummaryCard muted">
                  <span>Blocked actions</span>
                  <strong>{approvalCenter?.summary.blockedActions ?? 0}</strong>
                  <small>Actions intentionally held back by policy or missing readiness.</small>
                </div>
              </div>
              {approvalCenterFamilies.length ? (
                <div className="journeyGrid">
                  {approvalCenterFamilies.map((family) => (
                    <div className={`journeyCard ${family.proofStatus}`} key={family.id}>
                      <div className="journeyHeader">
                        <strong>{family.label}</strong>
                        <span>{proofStatusLabel(family.proofStatus)}</span>
                      </div>
                      <p>{family.detail}</p>
                      <small>{family.approvals} tracked approval signal(s)</small>
                      <div className="connectorBlockers compact">
                        <span>{family.proofLabel}</span>
                        <span>{family.nextStep}</span>
                      </div>
                      {family.blockers.length ? (
                        <div className="scenarioSignals">
                          {family.blockers.map((blocker) => (
                            <span key={blocker}>{blocker}</span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="emptyState">Approval layer readiness appears when the API is connected.</p>
              )}
              {approvals.length ? (
                approvals.map((approval) => (
                  <div className={`approvalItem ${approval.status}`} key={approval.id}>
                    <div>
                      <strong>{approval.title}</strong>
                      <span>{approval.agentName} · {approval.status}</span>
                      <p>{approval.summary}</p>
                    </div>
                    {approval.status === "pending" ? (
                      <div className="approvalActions">
                        <button onClick={() => void resolveApproval(approval.id, "approved")}>Approve</button>
                        <button onClick={() => void resolveApproval(approval.id, "rejected")}>Reject</button>
                      </div>
                    ) : null}
                  </div>
                ))
              ) : null}
            </article>

            <article className="surfacePanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>Approval Workspace</h2>
                  <small>
                    {approvalCenter?.latestRun
                      ? `Focused on ${approvalCenter.latestRun.agentName}`
                      : latestRun
                        ? `Focused on ${latestRun.agentName}`
                        : "Select a run to inspect its approval path"}
                  </small>
                </div>
                <ShieldCheck size={18} />
              </div>
              <div className="permissionsSummaryGrid">
                <div className="timelineOverviewCard">
                  <span>Pending</span>
                  <strong>{pendingApprovalCount}</strong>
                  <small>Decisions still blocking runtime work</small>
                </div>
                <div className="timelineOverviewCard">
                  <span>Selected run</span>
                  <strong>{selectedRunApprovals.length}</strong>
                  <small>Approval records attached to the focused run</small>
                </div>
                <div className="timelineOverviewCard">
                  <span>Policy checks</span>
                  <strong>{selectedRunPolicyChecks.length}</strong>
                  <small>Governed tool decisions for the focused run</small>
                </div>
                <div className="timelineOverviewCard">
                  <span>Action queue</span>
                  <strong>{selectedRunPendingActions.length}</strong>
                  <small>Runtime actions waiting, ready, or completed</small>
                </div>
              </div>

              <div className="approvalLaneGrid">
                <div className="approvalLane">
                  <strong>1. Agent rules</strong>
                  <span>Blueprint rules define what must pause before external or sensitive actions.</span>
                </div>
                <div className="approvalLane">
                  <strong>2. Runtime policy</strong>
                  <span>Tool permissions convert capability intent into allowed, approval, or blocked decisions.</span>
                </div>
                <div className="approvalLane">
                  <strong>3. Action state</strong>
                  <span>Pending actions stay local-safe until approval resolution moves them forward or stops them.</span>
                </div>
              </div>
              {approvalCenterChecklist.length ? (
                <div className="proofChecklist">
                  {approvalCenterChecklist.map((item) => (
                    <div className={`proofItem ${item.status === "ready" ? "passed" : "failed"}`} key={item.id}>
                      <strong>{item.label}</strong>
                      <span>{item.detail}</span>
                    </div>
                  ))}
                </div>
              ) : null}
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Permissions Proof</h2>
                <button
                  className="secondaryButton compactButton"
                  onClick={() => void runExecutableTestRunner("permissions")}
                  disabled={runningExecutableTests}
                >
                  <CirclePlay size={16} />
                  {runningExecutableTests ? "Running..." : "Run Permission Proof"}
                </button>
              </div>
              <div className="runtimeSummary">
                <span>{approvalCenter?.proofLane?.label ?? "Permissions workspace"}</span>
                <strong>
                  {approvalCenter?.proofLane?.latestSummary
                    ? `${approvalCenter.proofLane.latestSummary.passed}/${approvalCenter.proofLane.latestSummary.total} checks passing`
                    : "No permission proof recorded yet"}
                </strong>
                <small>
                  {approvalCenter?.proofLane
                    ? `${runnerScopeStatusLabel(approvalCenter.proofLane.status)} · ${approvalCenter.proofLane.description}`
                    : "Run the scoped proof lane from this workspace to verify approval routing."}
                </small>
              </div>
              {approvalCenter?.proofLane?.latestCompletedAt ? (
                <div className="runnerFocusList">
                  <span>{approvalCenter.proofLane.latestPassRate}% pass rate</span>
                  <span>{new Date(approvalCenter.proofLane.latestCompletedAt).toLocaleString()}</span>
                </div>
              ) : null}
              <button className="secondaryButton fullWidth" onClick={() => navigateToSurface("build")}>
                <Radar size={16} />
                Review Full Runner
              </button>
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Current Agent Rules</h2>
                <ShieldCheck size={18} />
              </div>
              {blueprint.approvals.map((approval) => (
                <div className="permission" key={approval}>
                  <ShieldCheck size={16} />
                  <span>{approval}</span>
                </div>
              ))}
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Action Queue</h2>
                <CirclePlay size={18} />
              </div>
              {latestRun?.pendingActions?.length ? (
                latestRun.pendingActions.map((action) => (
                  <div className={`queuedAction ${action.status}`} key={action.id}>
                    <div className="queuedActionHeader">
                      <div>
                        <strong>{action.title}</strong>
                        <span>{action.type} · {action.tool}</span>
                      </div>
                      <small>{action.status.replaceAll("_", " ")}</small>
                    </div>
                    <p>{action.result ?? action.description}</p>
                  </div>
                ))
              ) : (
                <p className="emptyState">Approved actions will appear here before execution.</p>
              )}
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Next Safety Moves</h2>
                <ChevronRight size={18} />
              </div>
              {approvalCenter?.nextActions?.length ? (
                <div className="connectorBlockers">
                  {approvalCenter.nextActions.map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </div>
              ) : (
                <p className="emptyState">Next approval-center steps appear when the API is connected.</p>
              )}
            </article>

            <article className="surfacePanel wide">
              <div className="cardHeader compact">
                <h2>Selected Run Decisions</h2>
                <History size={18} />
              </div>
              {latestRun ? (
                selectedRunApprovals.length || selectedRunPolicyChecks.length ? (
                  <div className="permissionsDecisionGrid">
                    <div className="permissionDecisionColumn">
                      <strong>Approvals</strong>
                      {selectedRunApprovals.length ? (
                        selectedRunApprovals.map((approval) => (
                          <div className={`approvalItem ${approval.status}`} key={approval.id}>
                            <div>
                              <strong>{approval.title}</strong>
                              <span>{approvalSourceLabel(approval.source)} · {approval.status}</span>
                              <p>{approval.summary}</p>
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="emptyState">No approval record is attached to this run.</p>
                      )}
                    </div>
                    <div className="permissionDecisionColumn">
                      <strong>Policy Reasoning</strong>
                      {selectedRunPolicyChecks.length ? (
                        selectedRunPolicyChecks.map((check) => (
                          <div className={`policyDecision ${check.decision}`} key={`${check.tool}-${check.displayName}-permission`}>
                            <div className="policyDecisionHeader">
                              <div>
                                <strong>{check.displayName}</strong>
                                <span>{policyDecisionLabel(check.decision)}</span>
                              </div>
                              <small>{check.permissions.length} permission(s)</small>
                            </div>
                            <p>{check.reason}</p>
                          </div>
                        ))
                      ) : (
                        <p className="emptyState">No governed tool decisions were recorded for this run.</p>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="emptyState">This run does not currently need approval work.</p>
                )
              ) : (
                <p className="emptyState">Open a run from Timeline or Inbox to inspect its approval path here.</p>
              )}
            </article>

            <article className="surfacePanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>Connector Approval Lanes</h2>
                  <small>Integration Hub routes gated connector families here before any live control or external write is unlocked.</small>
                </div>
                <PlugZap size={18} />
              </div>
              {permissionReadinessRoutes.length ? (
                <div className="journeyGrid">
                  {permissionReadinessRoutes.map((route) => (
                    (() => {
                      const readinessRoute = route as IntegrationHubReadinessCard;
                      return (
                        <button
                          className={`journeyCard ${readinessRoute.stage} ${
                            focusedPermissionWorkspaceRoute?.id === readinessRoute.id ? "selected" : ""
                          }`}
                          key={readinessRoute.id}
                          onClick={() => navigateToSurface("permissions", readinessRoute.id)}
                        >
                          <div className="journeyHeader">
                            <strong>{readinessRoute.label}</strong>
                            <span>{journeyStatusLabel(readinessRoute.stage)}</span>
                          </div>
                          <p>{readinessRoute.customerValue}</p>
                          <small>{readinessRoute.safetyBoundary}</small>
                          <div className="connectorBlockers compact">
                            <span>Next unlock: {readinessRoute.nextUnlock}</span>
                            <span>
                              {readinessRoute.readyConnectors}/{readinessRoute.totalConnectors} connectors ready
                            </span>
                          </div>
                          <div className={`proofBadge ${readinessRoute.proofStatus}`}>
                            <strong>{proofStatusLabel(readinessRoute.proofStatus)}</strong>
                            <span>{readinessRoute.proofLabel}</span>
                          </div>
                          <div
                            className={`proofBadge ${
                              readinessRoute.recommendedSurfaceStatus === "ready" ? "ready" : "blocked"
                            }`}
                          >
                            <strong>{readinessRoute.recommendedSurfaceLabel}</strong>
                            <span>
                              {surfaceCoverageStatusLabel(readinessRoute.recommendedSurfaceStatus)} ·{" "}
                              {readinessRoute.recommendedRoute}
                            </span>
                            <span>{readinessRoute.recommendedSurfaceDetail}</span>
                          </div>
                          {readinessRoute.unlockExamples.length ? (
                            <div className="scenarioSignals">
                              <span>{readinessRoute.workspaceRoute}</span>
                              {readinessRoute.unlockExamples.slice(0, 2).map((unlock) => (
                                <span key={unlock}>{unlock}</span>
                              ))}
                            </div>
                          ) : null}
                        </button>
                      );
                    })()
                  ))}
                </div>
              ) : (
                <p className="emptyState">Connector approval lanes will appear when a family routes through this workspace.</p>
              )}
            </article>

            {selectedPermissionWorkspaceRoute ? (
              <article className="surfacePanel wide">
                <div className="cardHeader compact">
                  <div>
                    <h2>Focused Approval Lane</h2>
                    <small>{selectedPermissionWorkspaceRoute.workspaceRoute}</small>
                  </div>
                  <ShieldCheck size={18} />
                </div>
                <div className="integrationWorkspacePanel">
                  <div className="integrationWorkspaceHero">
                    <div>
                      <span>{journeyStatusLabel(selectedPermissionWorkspaceRoute.stage)}</span>
                      <strong>{selectedPermissionWorkspaceRoute.label}</strong>
                      <p>{selectedPermissionWorkspaceRoute.customerValue}</p>
                    </div>
                    <div className={`proofBadge ${selectedPermissionWorkspaceRoute.proofStatus}`}>
                      <strong>{proofStatusLabel(selectedPermissionWorkspaceRoute.proofStatus)}</strong>
                      <span>{selectedPermissionWorkspaceRoute.proofLabel}</span>
                    </div>
                  </div>
                  <div className="integrationWorkspaceGrid">
                    <div className="integrationWorkspaceColumn">
                      <div className="integrationWorkspaceStats">
                        <div>
                          <span>Workspace route</span>
                          <strong>{selectedPermissionWorkspaceRoute.workspaceRoute}</strong>
                          <small>Default landing route for this approval lane.</small>
                        </div>
                        <div>
                          <span>Next unlock</span>
                          <strong>{selectedPermissionWorkspaceRoute.nextUnlock}</strong>
                          <small>Capability that stays blocked until approvals remain green.</small>
                        </div>
                        <div>
                          <span>Ready connectors</span>
                          <strong>
                            {selectedPermissionWorkspaceRoute.readyConnectors}/{selectedPermissionWorkspaceRoute.totalConnectors}
                          </strong>
                          <small>Connectors already safe enough to map here.</small>
                        </div>
                        <div>
                          <span>Staged providers</span>
                          <strong>{selectedPermissionWorkspaceRoute.stagedProviders}</strong>
                          <small>Provider paths still held at the boundary.</small>
                        </div>
                      </div>
                      <div className="integrationFocusGroup">
                        <strong>Safety Boundary</strong>
                        <p>{selectedPermissionWorkspaceRoute.safetyBoundary}</p>
                      </div>
                    </div>
                    <div className="integrationWorkspaceColumn">
                      <div className="integrationFocusGroup">
                        <strong>Approval Examples</strong>
                        {selectedPermissionWorkspaceRoute.unlockExamples.length ? (
                          <div className="scenarioSignals">
                            {selectedPermissionWorkspaceRoute.unlockExamples.map((unlock) => (
                              <span key={unlock}>{unlock}</span>
                            ))}
                          </div>
                        ) : (
                          <p>No approval examples mapped yet.</p>
                        )}
                      </div>
                      <button className="secondaryButton compactButton" onClick={() => navigateToSurface("integrations", selectedPermissionWorkspaceRoute.id)}>
                        <PlugZap size={16} />
                        Open Family Map
                      </button>
                    </div>
                  </div>
                  {selectedPermissionRouteProof ? (
                    <div className="integrationFocusGroup">
                      <div className="cardHeader compact">
                        <div>
                          <strong>Focused Proof Lane</strong>
                          <small>{selectedPermissionRouteProof.recommendedProofLabel}</small>
                        </div>
                        <div className={`proofBadge ${selectedPermissionRouteProof.status}`}>
                          <strong>{surfaceCoverageStatusLabel(selectedPermissionRouteProof.status)}</strong>
                          <span>
                            {selectedPermissionRouteProof.passedChecks}/{selectedPermissionRouteProof.proofCheckIds.length} checks
                          </span>
                        </div>
                      </div>
                      <p>{selectedPermissionRouteProof.detail}</p>
                      <div className="proofChecklist">
                        {selectedPermissionRouteProof.proofChecks.map((check) => (
                          <div
                            className={`proofItem ${
                              check.status === "passed"
                                ? "passed"
                                : check.status === "not_run"
                                  ? "pending"
                                  : "failed"
                            }`}
                            key={`permissions-proof-${check.id}`}
                          >
                            <strong>{check.label}</strong>
                            <span>{check.detail}</span>
                          </div>
                        ))}
                      </div>
                      <button
                        className="secondaryButton compactButton"
                        onClick={() => void runExecutableTestRunner(selectedPermissionRouteProof.recommendedProofScope)}
                        disabled={runningExecutableTests}
                      >
                        <CirclePlay size={16} />
                        {runningExecutableTests ? "Running..." : `Run ${selectedPermissionRouteProof.recommendedProofLabel}`}
                      </button>
                    </div>
                  ) : null}
                </div>
              </article>
            ) : null}

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Provider Gates</h2>
                <KeyRound size={18} />
              </div>
              {providerApprovalHighlights.length ? (
                providerApprovalHighlights.map((provider) => (
                  <div className="permission" key={provider.id}>
                    <ShieldCheck size={16} />
                    <span>
                      {provider.displayName}: {provider.approvalGates[0]} {provider.approvalGates.length > 1 ? `(+${provider.approvalGates.length - 1} more)` : ""}
                    </span>
                  </div>
                ))
              ) : (
                <p className="emptyState">Provider approval gates will appear once staged connectors are loaded.</p>
              )}
              <button
                className="secondaryButton fullWidth"
                onClick={() =>
                  navigateToSurface("accounts", selectedAccountWorkspaceRoute?.id ?? accountWorkspaceRoutes[0]?.id ?? null)
                }
              >
                <KeyRound size={16} />
                Open Accounts
              </button>
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Account Boundaries</h2>
                <KeyRound size={18} />
              </div>
              <div className="runtimeSummary">
                <span>{accountConnections?.accountRuntimeVersion ?? accountRuntimeVersion}</span>
                <strong>
                  {accountConnections
                    ? `${accountConnections.summary.connected} connected · ${accountConnections.summary.notConnected} not connected`
                    : "Account readiness will appear when the API is connected"}
                </strong>
                {accountConnections ? <small>{accountConnections.safetyModel.dataBoundary}</small> : null}
              </div>
              {accountConnections ? (
                <div className="accountSafety">
                  <span>{accountConnections.safetyModel.oauthStatus.replaceAll("_", " ")}</span>
                  <span>{accountConnections.safetyModel.tokenStorage.replaceAll("_", " ")}</span>
                  <span>{accountConnections.safetyModel.writePolicy}</span>
                </div>
              ) : null}
            </article>
          </section>
        ) : (
          <section className="surfaceGrid integrationsSurface" aria-label="Integration Hub">
            {renderProductWorkspaceContract("integrations")}
            <article className="surfacePanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>Integration Readiness</h2>
                  <small>RightHand OS grows by unlocking safe connector families, not hidden prompts</small>
                </div>
                <PlugZap size={18} />
              </div>
              <div className="testSummary">
                <div>
                  <span>Ready now</span>
                  <strong>{integrationHub?.summary.readyConnectors ?? readyConnectors.length}</strong>
                </div>
                <div>
                  <span>Ready families</span>
                  <strong>{integrationHub?.summary.readyFamilies ?? 0}</strong>
                </div>
                <div>
                  <span>Locked next</span>
                  <strong>{integrationHub?.summary.lockedConnectors ?? lockedConnectors.length}</strong>
                </div>
                <div>
                  <span>Unlocks mapped</span>
                  <strong>{providerUnlockCount}</strong>
                </div>
                <div>
                  <span>Staged providers</span>
                  <strong>{integrationHub?.summary.stagedProviders ?? 0}</strong>
                </div>
                <div>
                  <span>Latest proof</span>
                  <strong>
                    {integrationHub
                      ? `${integrationHub.summary.proofChecksPassing}/${integrationHub.summary.proofChecksTotal}`
                      : "0/0"}
                  </strong>
                </div>
                <div>
                  <span>Routes ready</span>
                  <strong>{integrationHub?.summary.readyProductSurfaces ?? integrationSurfaceCoverage?.summary.ready ?? 0}</strong>
                </div>
                <div>
                  <span>Routes blocked</span>
                  <strong>{integrationHub?.summary.blockedProductSurfaces ?? integrationSurfaceCoverage?.summary.blocked ?? 0}</strong>
                </div>
                <div>
                  <span>Connector map</span>
                  <strong>
                    {integrationHub
                      ? `${integrationHub.summary.connectorCatalogReadyNow}/${integrationConnectorCatalog.length}`
                      : "0/0"}
                  </strong>
                </div>
                <div>
                  <span>Connector next</span>
                  <strong>{integrationHub?.summary.connectorCatalogStagedNext ?? 0}</strong>
                </div>
              </div>
              <div className="connectorVisionGrid">
                {[
                  ["Ready now", "Public Web, Local Calendar Demo, Browser Planner Demo", "Use local-safe read and draft paths before touching live accounts."],
                  ["Communication", "Gmail, Outlook Mail, future messaging connectors", "Draft and summarize first, then send only with approval."],
                  ["Knowledge", "Sheets, Docs, Drive, Notion", "Turn connected files into memory, briefs, and structured artifacts."],
                  ["Browser", "Observe and plan today, full control later", "Any browser write path stays approval-gated until the control connector is ready."],
                ].map(([label, tools, promise]) => (
                  <div className="connectorVisionCard" key={label}>
                    <strong>{label}</strong>
                    <span>{tools}</span>
                    <p>{promise}</p>
                  </div>
                ))}
              </div>
              {selectedIntegrationFamily && selectedIntegrationReadinessCard && selectedIntegrationReadinessPlan ? (
                <div className="integrationWorkspacePanel">
                  <div className="cardHeader compact">
                    <div>
                      <h2>Connector Workspace</h2>
                      <small>Pick a family and see its route, proof, and staged provider path in one place.</small>
                    </div>
                    <button
                      className="secondaryButton compactButton"
                      onClick={() =>
                        navigateToSurface(
                          selectedIntegrationReadinessCard.recommendedSurface,
                          selectedIntegrationFamily.id,
                        )
                      }
                    >
                      <ChevronRight size={16} />
                      {surfaceCtaLabel(selectedIntegrationReadinessCard.recommendedSurface)}
                    </button>
                  </div>
                  <div className="integrationFamilyTabs" role="tablist" aria-label="Connector families">
                    {integrationFamilies.map((family) => (
                      <button
                        className={`integrationFamilyTab ${family.id === selectedIntegrationFamily.id ? "active" : ""}`}
                        key={family.id}
                        onClick={() => navigateToSurface("integrations", family.id)}
                        role="tab"
                        aria-selected={family.id === selectedIntegrationFamily.id}
                      >
                        <strong>{family.label}</strong>
                        <span>
                          {family.ready}/{family.total} ready
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="integrationWorkspaceHero">
                    <div>
                      <span>{journeyStatusLabel(selectedIntegrationReadinessCard.stage)}</span>
                      <strong>{selectedIntegrationFamily.label}</strong>
                      <p>{selectedIntegrationReadinessCard.customerValue}</p>
                    </div>
                    <div className={`proofBadge ${selectedIntegrationReadinessCard.proofStatus}`}>
                      <strong>{proofStatusLabel(selectedIntegrationReadinessCard.proofStatus)}</strong>
                      <span>{selectedIntegrationReadinessCard.proofLabel}</span>
                    </div>
                  </div>
                  <div className="integrationWorkspaceGrid">
                    <div className="integrationWorkspaceColumn">
                      <div className="integrationWorkspaceStats">
                        <div>
                          <span>Next route</span>
                          <strong>{selectedIntegrationReadinessCard.recommendedSurfaceLabel}</strong>
                          <small>{selectedIntegrationReadinessCard.recommendedRoute}</small>
                        </div>
                        <div>
                          <span>Workspace route</span>
                          <strong>{selectedIntegrationReadinessCard.workspaceRoute}</strong>
                          <small>Shareable customer-facing connector workspace</small>
                        </div>
                        <div>
                          <span>Connectors</span>
                          <strong>
                            {selectedIntegrationReadinessCard.readyConnectors}/{selectedIntegrationReadinessCard.totalConnectors}
                          </strong>
                          <small>ready now</small>
                        </div>
                        <div>
                          <span>Providers</span>
                          <strong>{selectedIntegrationReadinessCard.stagedProviders}</strong>
                          <small>staged</small>
                        </div>
                        <div>
                          <span>Next unlock</span>
                          <strong>{selectedIntegrationReadinessCard.nextUnlock}</strong>
                          <small>{selectedIntegrationReadinessCard.recommendedSurfaceDetail}</small>
                        </div>
                      </div>
                      <div className="readinessPathSteps">
                        {selectedIntegrationReadinessPlan.planSteps.map((step) => (
                          <div className={`readinessPathStep ${step.status}`} key={step.id}>
                            <div className="journeyHeader">
                              <strong>{step.label}</strong>
                              <span>{readinessStepStatusLabel(step.status)}</span>
                            </div>
                            <p>{step.detail}</p>
                            <div className="connectorBlockers compact">
                              <span>{step.route}</span>
                              <span>Proof source: {step.proofCheckId.replaceAll("_", " ")}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                      {selectedIntegrationRouteProof ? (
                        <div className="integrationFocusGroup">
                          <div className="cardHeader compact">
                            <div>
                              <strong>Focused Proof Lane</strong>
                              <small>{selectedIntegrationRouteProof.recommendedProofLabel}</small>
                            </div>
                            <div className={`proofBadge ${selectedIntegrationRouteProof.status}`}>
                              <strong>{surfaceCoverageStatusLabel(selectedIntegrationRouteProof.status)}</strong>
                              <span>
                                {selectedIntegrationRouteProof.passedChecks}/
                                {selectedIntegrationRouteProof.proofCheckIds.length} checks
                              </span>
                            </div>
                          </div>
                          <p>{selectedIntegrationRouteProof.detail}</p>
                          <div className="proofChecklist">
                            {selectedIntegrationRouteProof.proofChecks.map((check) => (
                              <div
                                className={`proofItem ${
                                  check.status === "passed"
                                    ? "passed"
                                    : check.status === "not_run"
                                      ? "pending"
                                      : "failed"
                                }`}
                                key={`integrations-proof-${check.id}`}
                              >
                                <strong>{check.label}</strong>
                                <span>{check.detail}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>
                    <div className="integrationWorkspaceColumn">
                      <div className="integrationFocusGroup">
                        <strong>Safety boundary</strong>
                        <p>{selectedIntegrationReadinessCard.safetyBoundary}</p>
                      </div>
                      <div className="integrationFocusGroup">
                        <strong>Related connectors</strong>
                        {selectedIntegrationConnectorCatalog.length ? (
                          selectedIntegrationConnectorCatalog.map((connector) => (
                            <div className={`connectorItem ${connector.status}`} key={connector.id}>
                              <div className="connectorHeader">
                                <div>
                                  <strong>{connector.displayName}</strong>
                                  <span>
                                    {connector.mode.replaceAll("_", " ")} · {connector.auth.state.replaceAll("_", " ")} ·{" "}
                                    {connector.familyLabel}
                                  </span>
                                </div>
                                <small>{journeyStatusLabel(connector.stage)}</small>
                              </div>
                              <p>{connector.description}</p>
                              <div className="connectorMeta">
                                <span>{connector.tools.length} tools</span>
                                <span>{connector.actions.length} actions</span>
                                <span>{connector.permissions.length} permissions</span>
                                <span>{connector.stagedProviders} staged providers</span>
                              </div>
                              <div className={`proofBadge ${connector.proofStatus}`}>
                                <strong>{proofStatusLabel(connector.proofStatus)}</strong>
                                <span>{connector.proofLabel}</span>
                                <span>{connector.recommendedSurfaceLabel} · {connector.workspaceRoute}</span>
                              </div>
                              <div className="connectorBlockers compact">
                                <span>Next unlock: {connector.nextUnlock}</span>
                                <span>Next step: {connector.nextStep}</span>
                              </div>
                            </div>
                          ))
                        ) : (
                          <p className="emptyState">Connector contracts will appear here when the runtime loads.</p>
                        )}
                      </div>
                      <div className="integrationFocusGroup">
                        <strong>Staged providers</strong>
                        {selectedIntegrationProviders.length ? (
                          selectedIntegrationProviders.map((provider) => (
                            <div className={`connectorItem ${provider.status === "connected" ? "available" : "locked"}`} key={provider.id}>
                              <div className="connectorHeader">
                                <div>
                                  <strong>{provider.displayName}</strong>
                                  <span>{provider.authType} · {provider.connectorName}</span>
                                </div>
                                <small>{provider.status.replaceAll("_", " ")}</small>
                              </div>
                              <p>{provider.setupSteps[0] ?? provider.dataAccess}</p>
                            </div>
                          ))
                        ) : (
                          <p className="emptyState">This family does not have a staged provider dependency yet.</p>
                        )}
                      </div>
                      <div className="integrationFocusGroup">
                        <strong>Proof sources</strong>
                        <div className="scenarioSignals">
                          {selectedIntegrationReadinessPlan.proofSources.map((source) => (
                            <span key={source.id}>
                              {source.label}: {executableCheckStatusLabel(source.status)}
                            </span>
                          ))}
                        </div>
                        <div className="testActions">
                          <span>
                            {selectedIntegrationReadinessPlan.recommendedProofLabel} ·{" "}
                            {runnerScopeStatusLabel(selectedIntegrationReadinessPlan.recommendedProofStatus)}
                          </span>
                          <button onClick={() => void runExecutableTestRunner(selectedIntegrationReadinessPlan.recommendedProofScope)}>
                            Run proof lane
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}
              {integrationReadinessBoard.length ? (
                <div className="readinessBoardGrid">
                  {integrationReadinessBoard.map((item) => (
                    <div
                      className={`readinessBoardCard ${item.stage} ${selectedIntegrationFamily?.id === item.id ? "selected" : ""}`}
                      key={item.id}
                      onClick={() => navigateToSurface("integrations", item.id)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          navigateToSurface("integrations", item.id);
                        }
                      }}
                      role="button"
                      tabIndex={0}
                    >
                      <div className="journeyHeader">
                        <strong>{item.label}</strong>
                        <span>{journeyStatusLabel(item.stage)}</span>
                      </div>
                      <p>{item.customerValue}</p>
                      <small>{item.safetyBoundary}</small>
                      <div className="connectorMeta">
                        <span>
                          {item.readyConnectors}/{item.totalConnectors} connectors ready
                        </span>
                        <span>{item.stagedProviders} staged provider{item.stagedProviders === 1 ? "" : "s"}</span>
                        <span>{item.manifestsReady ? "manifests ready" : "manifest gap"}</span>
                      </div>
                      <div className={`proofBadge ${item.proofStatus}`}>
                        <strong>{proofStatusLabel(item.proofStatus)}</strong>
                        <span>{item.proofLabel}</span>
                      </div>
                      <div className="connectorBlockers compact">
                        <span>Next unlock: {item.nextUnlock}</span>
                        <span>Next workspace: {surfaceCtaLabel(item.recommendedSurface).replace("Open ", "")}</span>
                      </div>
                      <div className={`proofBadge ${item.recommendedSurfaceStatus === "ready" ? "ready" : "blocked"}`}>
                        <strong>{item.recommendedSurfaceLabel}</strong>
                        <span>
                          {surfaceCoverageStatusLabel(item.recommendedSurfaceStatus)} · {item.recommendedRoute}
                        </span>
                        <span>{item.recommendedSurfaceDetail}</span>
                      </div>
                      {item.unlockExamples.length ? (
                        <div className="scenarioSignals">
                          <span>{item.workspaceRoute}</span>
                          {item.unlockExamples.map((unlock) => (
                            <span key={unlock}>{unlock}</span>
                          ))}
                        </div>
                      ) : null}
                      <button
                        className="secondaryButton compactButton"
                        onClick={(event) => {
                          event.stopPropagation();
                          navigateToSurface(item.recommendedSurface, item.id);
                        }}
                      >
                        <ChevronRight size={16} />
                        {surfaceCtaLabel(item.recommendedSurface)}
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
              {integrationConnectorCatalog.length ? (
                <div className="connectorCatalogGrid">
                  {integrationConnectorCatalog.map((connector) => (
                    <div className={`connectorCatalogCard ${connector.stage}`} key={connector.id}>
                      <div className="connectorHeader">
                        <div>
                          <strong>{connector.displayName}</strong>
                          <span>
                            {connector.familyLabel} · {connector.mode.replaceAll("_", " ")} · {connector.risk} risk
                          </span>
                        </div>
                        <small>{journeyStatusLabel(connector.stage)}</small>
                      </div>
                      <p>{connector.customerValue}</p>
                      <div className="connectorMeta">
                        <span>{connector.status}</span>
                        <span>{connector.auth.state.replaceAll("_", " ")}</span>
                        <span>{connector.stagedProviders} staged providers</span>
                        <span>{connector.tools.length} tools</span>
                      </div>
                      <div className={`proofBadge ${connector.proofStatus}`}>
                        <strong>{proofStatusLabel(connector.proofStatus)}</strong>
                        <span>{connector.proofLabel}</span>
                      </div>
                      <div className="connectorBlockers compact">
                        <span>{connector.recommendedSurfaceLabel} · {connector.workspaceRoute}</span>
                        <span>{connector.nextStep}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
              {integrationReadinessPlans.length ? (
                <div className="scenarioGrid">
                  {integrationReadinessPlans.map((plan) => (
                    <div
                      className={`scenarioCard ${plan.stage === "ready" ? "works_now" : "needs_connector"} ${
                        selectedIntegrationFamily?.id === plan.id ? "selected" : ""
                      }`}
                      key={plan.id}
                      onClick={() => navigateToSurface("integrations", plan.id)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          navigateToSurface("integrations", plan.id);
                        }
                      }}
                      role="button"
                      tabIndex={0}
                    >
                      <div className="scenarioHeader">
                        <div>
                          <strong>{plan.label} activation path</strong>
                          <span>{plan.recommendedRoute}</span>
                        </div>
                        <small>{proofStatusLabel(plan.stage)}</small>
                      </div>
                      <p>{plan.customerValue}</p>
                      <div className="proofChecklist">
                        {plan.planSteps.map((step) => (
                          <div
                            className={`proofItem ${step.status === "ready" ? "passed" : step.status === "blocked" ? "failed" : "pending"}`}
                            key={step.id}
                          >
                            <strong>
                              {step.label} · {planStepStatusLabel(step.status)}
                            </strong>
                            <span>{step.detail}</span>
                            <small>
                              {step.route} · proof {step.proofCheckId}
                            </small>
                          </div>
                        ))}
                      </div>
                      <div className="scenarioSignals">
                        {plan.proofSources.map((source) => (
                          <span key={source.id}>
                            {source.label}: {executableCheckStatusLabel(source.status)}
                          </span>
                        ))}
                      </div>
                      <div className="connectorBlockers compact">
                        <span>
                          Proof lane: {plan.recommendedProofLabel} · {runnerScopeStatusLabel(plan.recommendedProofStatus)}
                        </span>
                        <span>{plan.workspaceRoute}</span>
                        <span>Next unlock: {plan.nextUnlock}</span>
                      </div>
                      <button
                        className="secondaryButton compactButton"
                        onClick={(event) => {
                          event.stopPropagation();
                          navigateToSurface(plan.recommendedSurface, plan.id);
                        }}
                      >
                        <ChevronRight size={16} />
                        {surfaceCtaLabel(plan.recommendedSurface)}
                      </button>
                      <button
                        className="secondaryButton compactButton"
                        onClick={(event) => {
                          event.stopPropagation();
                          void runExecutableTestRunner(plan.recommendedProofScope);
                        }}
                      >
                        <CirclePlay size={16} />
                        Run {plan.recommendedProofLabel}
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
              {integrationSurfaceCoverage ? (
                <div className="surfaceRouteGrid">
                  {integrationSurfaceCoverage.surfaces.map((surface) => (
                    <button
                      className={`surfaceRouteCard ${surface.status}`}
                      key={surface.id}
                      onClick={() => navigateToSurface(surface.id as SurfaceId)}
                    >
                      <div className="surfaceRouteHeader">
                        <div>
                          <strong>{surface.label}</strong>
                          <span>{surface.route}</span>
                        </div>
                        <small>{surfaceCoverageStatusLabel(surface.status)}</small>
                      </div>
                      <p>{surface.purpose}</p>
                      <div className="connectorBlockers compact">
                        <span>
                          {surface.passedChecks}/{surface.checksMapped} mapped checks passing
                        </span>
                        <span>{surface.detail}</span>
                      </div>
                    </button>
                  ))}
                </div>
              ) : null}
              {integrationProductSeparation ? (
                <div className="productSeparationNote">
                  <strong>Customer-facing routes stay separate from Build Console</strong>
                  <span>{integrationProductSeparation.detail}</span>
                </div>
              ) : null}
              {integrationJourneys.length ? (
                <div className="journeyGrid">
                  {integrationJourneys.map((journey) => (
                    <div className={`journeyCard ${journey.status}`} key={journey.id}>
                      <div className="journeyHeader">
                        <strong>{journey.label}</strong>
                        <span>{journeyStatusLabel(journey.status)}</span>
                      </div>
                      <p>{journey.promise}</p>
                      <small>{journey.currentState}</small>
                      <div className="connectorBlockers compact">
                        <span>{journey.proof}</span>
                        <span>{journey.nextAction}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
              {integrationReadinessPlans.length ? (
                <div className="readinessPathGrid">
                  {integrationReadinessPlans.map((plan) => (
                    <div className={`readinessPathCard ${plan.stage}`} key={plan.id}>
                      <div className="journeyHeader">
                        <div>
                          <strong>{plan.label} Path</strong>
                          <span>{surfaceCtaLabel(plan.recommendedSurface).replace("Open ", "")}</span>
                        </div>
                        <span>{proofStatusLabel(plan.stage === "ready" ? "ready" : plan.stage === "partial" ? "blocked" : "not_run")}</span>
                      </div>
                      <p>{plan.customerValue}</p>
                      <div className="readinessPathSteps">
                        {plan.planSteps.map((step) => (
                          <div className={`readinessPathStep ${step.status}`} key={step.id}>
                            <div className="journeyHeader">
                              <strong>{step.label}</strong>
                              <span>{readinessStepStatusLabel(step.status)}</span>
                            </div>
                            <p>{step.detail}</p>
                            <div className="connectorBlockers compact">
                              <span>Proof source: {step.proofCheckId.replaceAll("_", " ")}</span>
                              <span>{step.route}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                      {plan.proofSources.length ? (
                        <div className="scenarioSignals">
                          {plan.proofSources.slice(0, 3).map((source) => (
                            <span key={source.id}>
                              {source.label} · {source.status === "passed" ? "passed" : "needs work"}
                            </span>
                          ))}
                        </div>
                      ) : null}
                      <div className="connectorBlockers compact">
                        <span>Next unlock: {plan.nextUnlock}</span>
                        <span>{plan.recommendedRoute}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="readinessGrid">
                {(integrationFamilies.length ? integrationFamilies : connectorFamilyReadiness).map((family) => (
                  <div className="readinessCard" key={family.label}>
                    {(() => {
                      const readyCount = "readiness" in family ? family.readiness : family.ready;
                      const totalCount = family.total || 1;
                      return (
                        <>
                          <div className="readinessHeader">
                            <strong>{family.label}</strong>
                            <span>
                              {readyCount}/{totalCount} ready
                            </span>
                          </div>
                          <div className="readinessBar" aria-hidden="true">
                            <span
                              style={{
                                width: `${family.total ? Math.round((readyCount / family.total) * 100) : 0}%`,
                              }}
                            />
                          </div>
                          {"proofLabel" in family ? (
                            <div className={`proofBadge ${family.proofStatus}`}>
                              <strong>{proofStatusLabel(family.proofStatus)}</strong>
                              <span>{family.proofLabel}</span>
                            </div>
                          ) : null}
                          <p>{"nextUnlock" in family ? `${family.detail} Next: ${family.nextUnlock}.` : family.detail}</p>
                          {"blockers" in family && family.blockers.length ? (
                            <div className="connectorBlockers">
                              {family.blockers.map((blocker) => (
                                <span key={blocker}>{blocker}</span>
                              ))}
                            </div>
                          ) : null}
                        </>
                      );
                    })()}
                  </div>
                ))}
              </div>
            </article>

            <article className="surfacePanel wide calendarSandbox">
              <div className="cardHeader compact">
                <div>
                  <h2>Google Calendar Read Sandbox</h2>
                  <small>{calendarReadSandbox?.calendarReadSandboxRuntimeVersion ?? "calendar-read-sandbox-v1"}</small>
                </div>
                <CalendarClock size={18} />
              </div>
              {calendarReadSandbox ? (
                <>
                  <div className="sandboxHero">
                    <div>
                      <span>{calendarReadSandbox.mode.replaceAll("_", " ")}</span>
                      <strong>{calendarReadSandbox.status === "ready" ? "Read-only connector path ready" : "Sandbox blocked"}</strong>
                      <p>{calendarReadSandbox.availabilityPreview.summary}</p>
                    </div>
                    <div>
                      <span>Selected slot</span>
                      <strong>{calendarReadSandbox.availabilityPreview.selectedSlot ?? "None"}</strong>
                      <small>{calendarReadSandbox.availabilityPreview.dateLabel}</small>
                    </div>
                  </div>

                  <div className="sandboxColumns">
                    <div className="sandboxPanel">
                      <strong>Least-Privilege Scope</strong>
                      <span>{calendarReadSandbox.scopePlan.selectedScope}</span>
                      <p>{calendarReadSandbox.scopePlan.selectedScopePurpose}</p>
                    </div>
                    <div className="sandboxPanel warning">
                      <strong>Writes Blocked</strong>
                      <span>{calendarReadSandbox.readContract.writeActionsEnabled ? "enabled" : "disabled"}</span>
                      <p>{calendarReadSandbox.scopePlan.blockedWritePurpose}</p>
                    </div>
                    <div className="sandboxPanel">
                      <strong>Data Retention</strong>
                      <span>{calendarReadSandbox.readContract.retention.replaceAll("_", " ")}</span>
                      <p>{calendarReadSandbox.readContract.requestedFields.join(", ")}</p>
                    </div>
                  </div>

                  <div className="sandboxPreviewGrid">
                    <div>
                      <strong>Busy blocks</strong>
                      {calendarReadSandbox.availabilityPreview.busyBlocks.map((block) => (
                        <span key={block}>{block}</span>
                      ))}
                    </div>
                    <div>
                      <strong>Free slots</strong>
                      {calendarReadSandbox.availabilityPreview.freeSlots.map((slot) => (
                        <span key={slot}>{slot}</span>
                      ))}
                    </div>
                    <div>
                      <strong>Checklist</strong>
                      {calendarReadSandbox.setupChecklist.map((item) => (
                        <span className={item.status} key={item.id}>{item.label}</span>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <p className="emptyState">Calendar read-only sandbox appears when Integration Hub loads.</p>
              )}
            </article>

            <article className="surfacePanel wide oauthSandbox">
              <div className="cardHeader compact">
                <div>
                  <h2>Google Calendar OAuth Sandbox</h2>
                  <small>{calendarOAuthSandbox?.calendarOAuthSandboxRuntimeVersion ?? "calendar-oauth-sandbox-v1"}</small>
                </div>
                <KeyRound size={18} />
              </div>
              {calendarOAuthSandbox ? (
                <>
                  <div className="sandboxHero">
                    <div>
                      <span>{calendarOAuthSandbox.mode.replaceAll("_", " ")}</span>
                      <strong>
                        {calendarOAuthSandbox.status === "configured_not_started"
                          ? "OAuth config present, not started"
                          : "OAuth boundary ready for config"}
                      </strong>
                      <p>
                        {calendarOAuthSandbox.config.configuredCount}/{calendarOAuthSandbox.config.totalRequired} env bindings present ·
                        live OAuth started: {calendarOAuthSandbox.liveOAuthStarted ? "yes" : "no"}
                      </p>
                    </div>
                    <div>
                      <span>Redirect URI</span>
                      <strong>{calendarOAuthSandbox.config.redirect.configured ? "Configured" : "Recommended"}</strong>
                      <small>{calendarOAuthSandbox.config.redirect.recommendedLocalUri}</small>
                    </div>
                  </div>

                  <div className="oauthBoundaryGrid">
                    <div className="sandboxPanel">
                      <strong>Selected Scope</strong>
                      <span>{calendarOAuthSandbox.scopeBoundary.selectedScope}</span>
                      <p>Read-only only: {calendarOAuthSandbox.scopeBoundary.readonlyOnly ? "yes" : "no"}</p>
                    </div>
                    <div className="sandboxPanel warning">
                      <strong>Secret Boundary</strong>
                      <span>{calendarOAuthSandbox.exposesSecretsToClient ? "exposed" : "not exposed"}</span>
                      <p>{calendarOAuthSandbox.config.serverKeeps}</p>
                    </div>
                    <div className="sandboxPanel warning">
                      <strong>Token Boundary</strong>
                      <span>{calendarOAuthSandbox.tokenStored ? "stored" : "not stored"}</span>
                      <p>{calendarOAuthSandbox.tokenBoundary.browserStorage.replaceAll("_", " ")}</p>
                    </div>
                    <div className="sandboxPanel">
                      <strong>Writes</strong>
                      <span>{calendarOAuthSandbox.scopeBoundary.writeActionsEnabled ? "enabled" : "locked"}</span>
                      <p>{calendarOAuthSandbox.scopeBoundary.blockedWriteScopes.join(", ")}</p>
                    </div>
                  </div>

                  <div className="oauthEnvList">
                    {calendarOAuthSandbox.config.envRequirements.map((env) => (
                      <div className={env.configured ? "ready" : "blocked"} key={env.id}>
                        <strong>{env.label}</strong>
                        <span>{env.envName}</span>
                        <small>{env.configured ? "configured" : "missing"} · value hidden</small>
                      </div>
                    ))}
                  </div>

                  <div className="oauthStageGrid">
                    {calendarOAuthSandbox.consentStages.map((stage) => (
                      <div className={stage.status} key={stage.id}>
                        <strong>{stage.label}</strong>
                        <span>{stage.detail}</span>
                      </div>
                    ))}
                  </div>

                  <div className="sandboxPreviewGrid">
                    <div>
                      <strong>Safety checks</strong>
                      {calendarOAuthSandbox.safetyChecklist.map((item) => (
                        <span className={item.status} key={item.id}>{item.label}</span>
                      ))}
                    </div>
                    <div>
                      <strong>Next implementation</strong>
                      {calendarOAuthSandbox.nextImplementation.slice(0, 4).map((item) => (
                        <span key={item}>{item}</span>
                      ))}
                    </div>
                    <div>
                      <strong>Server boundary</strong>
                      <span>{calendarOAuthSandbox.config.browserReceives}</span>
                      <span>{calendarOAuthSandbox.tokenBoundary.futureStorage.replaceAll("_", " ")}</span>
                      <span>external account touched: {calendarOAuthSandbox.externalAccountTouched ? "yes" : "no"}</span>
                    </div>
                  </div>
                </>
              ) : (
                <p className="emptyState">Calendar OAuth sandbox appears when Integration Hub loads.</p>
              )}
            </article>

            <article className="surfacePanel wide calendarSandbox">
              <div className="cardHeader compact">
                <div>
                  <h2>Calendar Write Approval Contract</h2>
                  <small>{calendarWriteSandbox?.calendarWriteSandboxRuntimeVersion ?? "calendar-write-sandbox-v1"}</small>
                </div>
                <ShieldCheck size={18} />
              </div>
              {calendarWriteSandbox ? (
                <>
                  <div className="sandboxHero">
                    <div>
                      <span>{calendarWriteSandbox.mode.replaceAll("_", " ")}</span>
                      <strong>
                        {calendarWriteSandbox.status === "contract_ready"
                          ? "Write path shaped, still locked"
                          : "Write contract blocked"}
                      </strong>
                      <p>{calendarWriteSandbox.writeScopePlan.purpose}</p>
                    </div>
                    <div>
                      <span>Draft event</span>
                      <strong>{calendarWriteSandbox.draftEventPreview.subject}</strong>
                      <small>
                        {calendarWriteSandbox.draftEventPreview.date} · {calendarWriteSandbox.draftEventPreview.time}
                      </small>
                    </div>
                  </div>

                  <div className="oauthBoundaryGrid">
                    <div className="sandboxPanel">
                      <strong>Current Scope</strong>
                      <span>{calendarWriteSandbox.writeScopePlan.currentScope}</span>
                      <p>allows write: {calendarWriteSandbox.writeScopePlan.currentScopeAllowsWrite ? "yes" : "no"}</p>
                    </div>
                    <div className="sandboxPanel warning">
                      <strong>Future Write Scope</strong>
                      <span>{calendarWriteSandbox.writeScopePlan.futureWriteScope}</span>
                      <p>requires approval: {calendarWriteSandbox.writeScopePlan.scopeEscalationRequiresApproval ? "yes" : "no"}</p>
                    </div>
                    <div className="sandboxPanel">
                      <strong>Approval Gate</strong>
                      <span>{calendarWriteSandbox.approvalContract.approvalRequired ? "required" : "missing"}</span>
                      <p>{calendarWriteSandbox.approvalContract.requiredBefore.replaceAll("_", " ")}</p>
                    </div>
                    <div className="sandboxPanel warning">
                      <strong>Token Vault</strong>
                      <span>{calendarWriteSandbox.tokenVaultReady ? "ready" : "required"}</span>
                      <p>tokens stored now: {calendarWriteSandbox.tokenStored ? "yes" : "no"}</p>
                    </div>
                  </div>

                  <div className="sandboxPreviewGrid">
                    <div>
                      <strong>Payload preview</strong>
                      {calendarWriteSandbox.draftEventPreview.payloadFields.map((field) => (
                        <span key={field}>{field}</span>
                      ))}
                    </div>
                    <div>
                      <strong>Blocked until</strong>
                      {calendarWriteSandbox.blockedUntil.slice(0, 4).map((item) => (
                        <span key={item}>{item}</span>
                      ))}
                    </div>
                    <div>
                      <strong>Safety checks</strong>
                      {calendarWriteSandbox.safetyChecklist.map((item) => (
                        <span className={item.status} key={item.id}>{item.label}</span>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <p className="emptyState">Calendar write approval contract appears when Integration Hub loads.</p>
              )}
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <div>
                  <h2>Local Connector Proof</h2>
                  <small>Connector families only move forward after local-safe proof stays green</small>
                </div>
                <button
                  className="secondaryButton compactButton"
                  onClick={() => void runExecutableTestRunner("integrations")}
                  disabled={runningExecutableTests}
                >
                  <CirclePlay size={16} />
                  {runningExecutableTests ? "Running..." : "Run Integration Proof"}
                </button>
              </div>
              <div className="runtimeSummary">
                <span>{testRunner?.testRunnerRuntimeVersion ?? testRunnerRuntimeVersion}</span>
                <strong>
                  {latestExecutableRun
                    ? `${latestExecutableRun.summary.passed}/${latestExecutableRun.summary.total} checks passing`
                    : "Run the automation suite from Build Console"}
                </strong>
                <small>
                  {latestExecutableRun
                    ? `${runnerPassRate}% pass rate · ${automatedRunnerSummary?.latestHealthyAreas ?? 0} healthy areas`
                    : "No executable run yet"}
                </small>
              </div>
              {latestExecutableRun ? (
                <>
                  <div className="runnerFocusList">
                    <span>Failed delta {deltaLabel(automatedRunnerSummary?.failedDelta ?? null)}</span>
                    <span>Pass delta {deltaLabel(automatedRunnerSummary?.passRateDelta ?? null, "%")}</span>
                    <span>Duration delta {deltaLabel(automatedRunnerSummary?.durationDeltaMs ?? null, " ms")}</span>
                    <span>
                      Release gates {latestExecutableReleaseGates.passed}/{latestExecutableReleaseGates.total}
                    </span>
                  </div>
                  <div className="proofChecklist">
                    {latestExecutableRun.checks
                      .filter((check) =>
                        [
                          "calendar_demo_flow",
                          "browser_plan_safety",
                          "connector_sdk",
                          "connector_readiness_catalog",
                          "account_safety",
                          "provider_unlock_map",
                        ].includes(check.id),
                      )
                      .map((check) => (
                        <div className={`proofItem ${check.status}`} key={check.id}>
                          <strong>{check.label}</strong>
                          <span>{check.detail}</span>
                        </div>
                      ))}
                  </div>
                </>
              ) : (
                <p className="emptyState">The latest connector proof will appear after the local automation suite runs.</p>
              )}
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Proof Source</h2>
                <History size={18} />
              </div>
              <div className="runtimeSummary">
                <span>{testRunner?.testRunnerRuntimeVersion ?? testRunnerRuntimeVersion}</span>
                <strong>
                  {latestExecutableRun
                    ? `${latestExecutableRun.summary.passed}/${latestExecutableRun.summary.total} checks passing`
                    : "Run the local proof suite from Build Console"}
                </strong>
                <small>
                  {latestExecutableRun
                    ? `Latest proof ${new Date(latestExecutableRun.completedAt).toLocaleString()}`
                    : "No proof run recorded yet"}
                </small>
              </div>
              {latestExecutableRun ? (
                <div className="runnerFocusList">
                  <span>
                    Release gates {latestExecutableReleaseGates.passed}/{latestExecutableReleaseGates.total}
                  </span>
                  <span>{releaseGateStatusLabel(latestExecutableReleaseGates.status)}</span>
                </div>
              ) : null}
              {automatedRunnerTrend?.focusAreas.length ? (
                <div className="runnerFocusList">
                  {automatedRunnerTrend.focusAreas.map((area) => (
                    <span key={area}>{area}</span>
                  ))}
                </div>
              ) : null}
              <button className="secondaryButton fullWidth" onClick={() => navigateToSurface("build")}>
                <Radar size={16} />
                Open Build Console
              </button>
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Provider Readiness</h2>
                <KeyRound size={18} />
              </div>
              <div className="runtimeSummary">
                <span>{accountConnections?.accountRuntimeVersion ?? accountRuntimeVersion}</span>
                <strong>{providerReadinessLabel}</strong>
                {accountConnections ? <small>{accountConnections.safetyModel.dataBoundary}</small> : null}
              </div>
              {integrationProviders.length ? (
                integrationProviders.slice(0, 6).map((provider) => (
                  <div className={`connectorItem ${provider.status === "connected" ? "available" : "locked"}`} key={provider.id}>
                    <div className="connectorHeader">
                      <div>
                        <strong>{provider.displayName}</strong>
                        <span>
                          {provider.connectorName} · {provider.authType} · {provider.risk} risk
                          {"readinessStage" in provider ? ` · ${provider.readinessStage}` : ""}
                        </span>
                      </div>
                      <small>{provider.status.replaceAll("_", " ")}</small>
                    </div>
                    <p>{provider.dataAccess}</p>
                    <div className="connectorMeta">
                      <span>{provider.unlocks.length} unlocks</span>
                      <span>{provider.scopes.length} scopes</span>
                      <span>{provider.mvpMode.replaceAll("_", " ")}</span>
                    </div>
                    <div className="connectorBlockers compact">
                      <span>{provider.setupSteps[0] ?? "Provider setup path will appear here."}</span>
                      <span>{provider.approvalGates[0] ?? "Approval model stays explicit before any real write."}</span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="emptyState">Provider readiness appears when the API is connected.</p>
              )}
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Readiness Checklist</h2>
                <Check size={18} />
              </div>
              {integrationChecklist.length ? (
                integrationChecklist.map((item) => (
                  <div className={`proofItem ${item.status === "ready" ? "passed" : "failed"}`} key={item.id}>
                    <strong>{item.label}</strong>
                    <span>{item.detail}</span>
                  </div>
                ))
              ) : (
                <p className="emptyState">Integration readiness checks will appear when the API is connected.</p>
              )}
            </article>

            <article className="surfacePanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>Current Connectors</h2>
                  <small>{connectorRuntimeVersion}</small>
                </div>
                <PlugZap size={18} />
              </div>
              {runtimeConnectors.length ? (
                runtimeConnectors.map((connector) => (
                  <div className={`connectorItem ${connector.status}`} key={connector.id}>
                    <div className="connectorHeader">
                      <div>
                        <strong>{connector.displayName}</strong>
                        <span>
                          {connector.mode.replaceAll("_", " ")} · {connector.risk} risk · {connector.auth.state.replaceAll("_", " ")}
                        </span>
                      </div>
                      <small>{connector.status}</small>
                    </div>
                    <p>{connector.description}</p>
                    <div className="connectorMeta">
                      <span>{connector.tools.length} tools</span>
                      <span>{connector.actions.length} actions</span>
                      <span>{connector.configured ? "configured" : "not connected"}</span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="emptyState">Connectors will appear when the API is connected.</p>
              )}
            </article>

            <article className="surfacePanel">
              <div className="cardHeader compact">
                <h2>Capability Match</h2>
                <Radar size={18} />
              </div>
              <div className="runtimeSummary">
                <span>{displayedCapabilityPlan?.runtimeVersion ?? capabilityRuntimeVersion}</span>
                <strong>
                  {displayedCapabilityPlan?.summary.available ?? 0} available ·{" "}
                  {displayedCapabilityPlan?.summary.locked ?? 0} locked
                </strong>
              </div>
              {displayedCapabilityPlan?.needs.length ? (
                displayedCapabilityPlan.needs.map((need) => (
                  <div className={`capabilityNeed ${need.runnableNow ? "available" : "locked"}`} key={need.id}>
                    <div className="connectorHeader">
                      <div>
                        <strong>{need.label}</strong>
                        <span>{need.connectorName} · {need.risk} risk</span>
                      </div>
                      <small>{need.runnableNow ? "ready" : "locked"}</small>
                    </div>
                    <p>{need.reason}</p>
                  </div>
                ))
              ) : (
                <p className="emptyState">Generate a blueprint to see which connectors the goal needs.</p>
              )}
            </article>

            <article className="surfacePanel wide">
              <div className="cardHeader compact">
                <div>
                  <h2>What Unlocks Next</h2>
                  <small>{integrationHub?.integrationHubRuntimeVersion ?? connectorSdk?.connectorSdkRuntimeVersion ?? connectorSdkRuntimeVersion}</small>
                </div>
                <ChevronRight size={18} />
              </div>
              {integrationProviders.length ? (
                <div className="scenarioGrid">
                  {integrationProviders.slice(0, 6).map((provider) => (
                    <div className="scenarioCard works_now" key={`${provider.id}-unlock`}>
                      <div className="scenarioHeader">
                        <div>
                          <strong>{provider.displayName}</strong>
                          <span>{provider.connectorName}</span>
                        </div>
                        <small>{provider.status.replaceAll("_", " ")}</small>
                      </div>
                      <p>{provider.approvalGates[0] ?? "Approval gates will be required before live writes."}</p>
                      <div className="scenarioSignals">
                        {provider.unlocks.slice(0, 3).map((unlock) => (
                          <span key={unlock}>{unlock}</span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="emptyState">Future unlock paths appear once provider manifests load.</p>
              )}
            </article>
          </section>
        )}
      </section>
    </main>
  );
}

type RightHandOSWindow = Window &
  typeof globalThis & {
    __rightHandOSRoot?: Root;
  };

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("RightHand OS root element was not found.");
}

const rightHandOSWindow = window as RightHandOSWindow;
const rightHandOSRoot = rightHandOSWindow.__rightHandOSRoot ?? createRoot(rootElement);
rightHandOSWindow.__rightHandOSRoot = rightHandOSRoot;

rightHandOSRoot.render(
  <StrictMode>
    <App />
  </StrictMode>,
);
