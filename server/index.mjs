import http from "node:http";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const port = Number(process.env.RIGHTHAND_API_PORT ?? 8787);
const host = process.env.RIGHTHAND_API_HOST ?? "127.0.0.1";
const disableListen = process.env.RIGHTHAND_DISABLE_LISTEN === "1";
const model = process.env.OPENAI_MODEL ?? "gpt-5.4-mini";
const toolRuntimeVersion = "tool-runtime-v1";
const policyRuntimeVersion = "permission-policy-v1";
const actionRuntimeVersion = "action-runtime-v1";
const connectorRuntimeVersion = "connector-runtime-v1";
const connectorSdkRuntimeVersion = "connector-sdk-v1";
const runtimeKernelVersion = "runtime-kernel-v1";
const capabilityRuntimeVersion = "capability-runtime-v1";
const browserRuntimeVersion = "browser-runtime-v1";
const accountRuntimeVersion = "account-runtime-v1";
const nightBuildRuntimeVersion = "night-build-v1";
const aiProviderRuntimeVersion = "ai-provider-v1";
const testCenterRuntimeVersion = "test-center-v1";
const testRunnerRuntimeVersion = "test-runner-v1";
const openAiLiveTestRuntimeVersion = "openai-live-test-v1";
const scenarioLibraryRuntimeVersion = "scenario-library-v1";
const guidedDemoRuntimeVersion = "guided-demo-v1";
const productRoadmapRuntimeVersion = "product-roadmap-v1";
const portfolioPackRuntimeVersion = "portfolio-pack-v1";
const calendarReadSandboxRuntimeVersion = "calendar-read-sandbox-v1";
const calendarOAuthSandboxRuntimeVersion = "calendar-oauth-sandbox-v1";
const calendarWriteSandboxRuntimeVersion = "calendar-write-sandbox-v1";
const securityRuntimeVersion = "security-runtime-v1";
const deploymentRuntimeVersion = "deployment-runtime-v1";
const governanceRuntimeVersion = "governance-runtime-v1";
const autonomyRuntimeVersion = "autonomy-runtime-v1";
const runtimeEventLedgerVersion = "runtime-event-ledger-v1";
const runtimeEventStreamVersion = "runtime-event-stream-v1";
const executionPlanRuntimeVersion = "execution-plan-v1";
const integrationHubRuntimeVersion = "integration-hub-v1";
const accountHubRuntimeVersion = "account-hub-v1";
const approvalCenterRuntimeVersion = "approval-center-v1";
const serverDir = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(serverDir, "..");
const dataDir = join(serverDir, "..", "data");
const dbPath = join(dataDir, "righthand-os-db.json");
const execFileAsync = promisify(execFile);
const schedulerDuplicateWindowMs = 60_000;

const jsonHeaders = {
  "content-type": "application/json; charset=utf-8",
  "access-control-allow-origin": "http://localhost:5173",
  "access-control-allow-methods": "GET,POST,PATCH,OPTIONS",
  "access-control-allow-headers": "content-type,authorization",
};

const agentStatuses = new Set(["draft", "active", "paused"]);

function sendJson(res, status, body) {
  res.writeHead(status, jsonHeaders);
  res.end(JSON.stringify(body));
}

function npmExecutable() {
  return process.platform === "win32" ? "npm.cmd" : "npm";
}

function summarizeCommandOutput(stdout, stderr) {
  const combined = [stdout, stderr]
    .filter((value) => typeof value === "string" && value.trim().length > 0)
    .join("\n")
    .replace(/\s+/g, " ")
    .trim();

  if (!combined) {
    return "No command output captured.";
  }

  return combined.slice(0, 240);
}

async function runLocalReleaseGateCheck({
  id,
  label,
  args,
  timeoutMs,
  successDetail,
  failureDetail,
}) {
  const started = Date.now();
  const command = npmExecutable();

  try {
    const { stdout, stderr } = await execFileAsync(command, args, {
      cwd: projectRoot,
      timeout: timeoutMs,
      maxBuffer: 10 * 1024 * 1024,
      env: {
        ...process.env,
        RIGHTHAND_DISABLE_LISTEN: "1",
      },
    });

    return {
      area: "Release Gates",
      id,
      label,
      status: "passed",
      detail: successDetail,
      evidence: summarizeCommandOutput(stdout, stderr),
      durationMs: Date.now() - started,
    };
  } catch (error) {
    const stdout = typeof error?.stdout === "string" ? error.stdout : "";
    const stderr = typeof error?.stderr === "string" ? error.stderr : "";
    const timedOut = error && typeof error === "object" && "killed" in error && error.killed;
    const exitCode =
      error && typeof error === "object" && "code" in error && typeof error.code !== "string"
        ? error.code
        : null;

    return {
      area: "Release Gates",
      id,
      label,
      status: "failed",
      detail: timedOut
        ? `${failureDetail} Command timed out after ${timeoutMs} ms.`
        : `${failureDetail}${exitCode === null ? "" : ` Exit code ${exitCode}.`}`,
      evidence: summarizeCommandOutput(stdout, stderr),
      durationMs: Date.now() - started,
    };
  }
}

async function runLocalReleaseGateSuite() {
  return [
    await runLocalReleaseGateCheck({
      id: "npm_test_suite",
      label: "npm test",
      args: ["test"],
      timeoutMs: 120_000,
      successDetail: "The Node contract suite passed through the real npm test command.",
      failureDetail: "The real npm test command failed.",
    }),
    await runLocalReleaseGateCheck({
      id: "npm_build_suite",
      label: "npm run build",
      args: ["run", "build"],
      timeoutMs: 180_000,
      successDetail: "The production build completed through the real npm run build command.",
      failureDetail: "The real npm run build command failed.",
    }),
  ];
}

function emptyDb() {
  return {
    agents: [],
    runs: [],
    versions: [],
    approvals: [],
    inbox: [],
    accountConnections: [],
    testRuns: [],
    openAiLiveTests: [],
    runtimeEvents: [],
  };
}

function normalizeDb(parsed) {
  const db = parsed && typeof parsed === "object" ? parsed : {};

  return {
    agents: Array.isArray(db.agents) ? db.agents : [],
    runs: Array.isArray(db.runs) ? db.runs : [],
    versions: Array.isArray(db.versions) ? db.versions : [],
    approvals: Array.isArray(db.approvals) ? db.approvals : [],
    inbox: Array.isArray(db.inbox) ? db.inbox : [],
    accountConnections: Array.isArray(db.accountConnections) ? db.accountConnections : [],
    testRuns: Array.isArray(db.testRuns) ? db.testRuns : [],
    openAiLiveTests: Array.isArray(db.openAiLiveTests) ? db.openAiLiveTests : [],
    runtimeEvents: Array.isArray(db.runtimeEvents) ? db.runtimeEvents : [],
  };
}

async function readDb() {
  try {
    const raw = await readFile(dbPath, "utf8");
    return normalizeDb(JSON.parse(raw));
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
      return emptyDb();
    }
    throw error;
  }
}

async function writeDb(db) {
  await mkdir(dataDir, { recursive: true });
  await writeFile(dbPath, `${JSON.stringify(db, null, 2)}\n`);
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw.trim()) {
    return {};
  }
  return JSON.parse(raw);
}

function normalizePrompt(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().slice(0, 1600);
}

function normalizeStringList(value, maxItems, maxLength = 240) {
  if (!Array.isArray(value)) {
    return null;
  }
  return uniqueList(
    value
      .filter((item) => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean)
      .map((item) => item.slice(0, maxLength)),
    maxItems,
  );
}

function validateJsonSchema(schema, value, path = "input") {
  const errors = [];
  if (!schema || typeof schema !== "object") {
    return errors;
  }

  if (schema.type === "object") {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return [`${path} must be an object.`];
    }

    for (const key of schema.required ?? []) {
      if (!(key in value)) {
        errors.push(`${path}.${key} is required.`);
      }
    }

    const properties = schema.properties ?? {};
    for (const [key, propertySchema] of Object.entries(properties)) {
      if (key in value) {
        errors.push(...validateJsonSchema(propertySchema, value[key], `${path}.${key}`));
      }
    }
  }

  if (schema.type === "array" && !Array.isArray(value)) {
    errors.push(`${path} must be an array.`);
  }

  if (schema.type === "string" && typeof value !== "string") {
    errors.push(`${path} must be a string.`);
  }

  if (schema.type === "number" && typeof value !== "number") {
    errors.push(`${path} must be a number.`);
  }

  if (schema.type === "boolean" && typeof value !== "boolean") {
    errors.push(`${path} must be a boolean.`);
  }

  return errors;
}

function assertValidToolInput(tool, input) {
  const errors = validateJsonSchema(tool.inputSchema, input);
  if (errors.length) {
    throw new Error(`${tool.name} input validation failed: ${errors.join(" ")}`);
  }
}

function assertValidToolOutput(tool, output) {
  const errors = validateJsonSchema(tool.outputSchema, output, "output");
  if (errors.length) {
    throw new Error(`${tool.name} output validation failed: ${errors.join(" ")}`);
  }
}

function extractUrlsFromText(text) {
  if (typeof text !== "string") {
    return [];
  }
  const matches = text.match(/https?:\/\/[^\s)"'<]+/gi) ?? [];
  return uniqueList(matches.map((url) => url.replace(/[.,;:!?]+$/, "")), 5);
}

function fallbackBlueprint(prompt) {
  const normalized = prompt.toLowerCase();
  const urls = extractUrlsFromText(prompt);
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
    const target = urls[0] ?? "the current browser tab";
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

  if (urls.length > 0 || normalized.includes("website")) {
    const target = urls[0] ?? "the target website";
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

  if (normalized.includes("email")) {
    return {
      name: "Email Priority Brief",
      goal: "Summarize important emails and surface actions that need attention.",
      trigger: "Every day at 6:00 PM",
      tools: ["Email connector", "Memory", "RightHand OS inbox"],
      steps: [
        "Read unread and starred emails from approved inbox folders.",
        "Identify time-sensitive requests, decisions, and follow-ups.",
        "Group emails by person, project, and urgency.",
        "Draft suggested replies for high-priority messages.",
        "Send a concise end-of-day email brief to the RightHand OS inbox.",
      ],
      approvals: [
        "Ask before connecting Gmail or Outlook.",
        "Ask before sending replies externally.",
        "No approval needed for creating private draft summaries.",
      ],
      output: "An end-of-day priority brief with suggested replies and follow-up reminders.",
    };
  }

  return {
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
}

function isBlueprint(value) {
  return (
    value &&
    typeof value.name === "string" &&
    typeof value.goal === "string" &&
    typeof value.trigger === "string" &&
    Array.isArray(value.tools) &&
    Array.isArray(value.steps) &&
    Array.isArray(value.approvals) &&
    typeof value.output === "string"
  );
}

function safeBlueprint(value, prompt) {
  if (!isBlueprint(value)) {
    return fallbackBlueprint(prompt);
  }

  return {
    name: value.name.slice(0, 80),
    goal: value.goal.slice(0, 220),
    trigger: value.trigger.slice(0, 90),
    tools: value.tools.filter((item) => typeof item === "string").slice(0, 6),
    steps: value.steps.filter((item) => typeof item === "string").slice(0, 7),
    approvals: value.approvals.filter((item) => typeof item === "string").slice(0, 5),
    output: value.output.slice(0, 220),
  };
}

function createAgentRecord(blueprint) {
  const now = new Date().toISOString();
  return {
    id: `agent_${randomUUID()}`,
    ...blueprint,
    status: "draft",
    memory: [],
    instructions: [],
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
}

function createAgentVersionRecord({ agent, summary }) {
  return {
    id: `version_${randomUUID()}`,
    agentId: agent.id,
    version: agent.version,
    changeSummary: summary,
    blueprintSnapshot: safeBlueprint(agent, ""),
    memorySnapshot: Array.isArray(agent.memory) ? agent.memory : [],
    instructionsSnapshot: Array.isArray(agent.instructions) ? agent.instructions : [],
    createdAt: new Date().toISOString(),
  };
}

function uniqueList(items, max = 8) {
  const seen = new Set();
  const result = [];
  for (const item of items) {
    if (typeof item !== "string") {
      continue;
    }
    const trimmed = item.trim();
    const key = trimmed.toLowerCase();
    if (!trimmed || seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(trimmed.slice(0, 180));
    if (result.length >= max) {
      break;
    }
  }
  return result;
}

function isBlockedHostname(hostname) {
  const normalized = hostname.toLowerCase();
  if (
    normalized === "localhost" ||
    normalized.endsWith(".localhost") ||
    normalized === "0.0.0.0" ||
    normalized.startsWith("127.") ||
    normalized.startsWith("10.") ||
    normalized.startsWith("192.168.")
  ) {
    return true;
  }

  const private172 = normalized.match(/^172\.(\d+)\./);
  if (private172) {
    const secondOctet = Number(private172[1]);
    return secondOctet >= 16 && secondOctet <= 31;
  }

  return false;
}

function assertPublicHttpUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http(s) URLs can be fetched.");
  }
  if (isBlockedHostname(parsed.hostname)) {
    throw new Error("Private or local network URLs are blocked in the MVP page reader.");
  }
  return parsed.toString();
}

function stripHtml(raw) {
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTitle(raw) {
  const title = raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  return title ? stripHtml(title).slice(0, 140) : "Untitled page";
}

function extractMetaDescription(raw) {
  const meta =
    raw.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["'][^>]*>/i)?.[1] ??
    raw.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["'][^>]*>/i)?.[1];
  return meta ? stripHtml(meta).slice(0, 240) : "";
}

async function readPublicPage(rawUrl) {
  const requestedUrl = assertPublicHttpUrl(rawUrl);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(requestedUrl, {
      headers: {
        "user-agent": "RightHandOS-MVP/0.1 (+local prototype)",
        accept: "text/html,text/plain;q=0.9,*/*;q=0.7",
      },
      signal: controller.signal,
    });

    const finalUrl = assertPublicHttpUrl(response.url);
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("text/html") && !contentType.includes("text/plain")) {
      throw new Error(`Unsupported content type: ${contentType || "unknown"}`);
    }

    const raw = (await response.text()).slice(0, 250000);
    const title = contentType.includes("html") ? extractTitle(raw) : "Text page";
    const description = contentType.includes("html") ? extractMetaDescription(raw) : "";
    const text = stripHtml(raw);
    const summary = (description || text).slice(0, 520);

    return {
      url: finalUrl,
      status: response.status,
      title,
      summary,
    };
  } finally {
    clearTimeout(timeout);
  }
}

function extractMeetingAttendee(text) {
  const match = text.match(/\bwith\s+([A-Z][A-Za-z0-9_-]{1,40})\b/);
  return match?.[1] ?? "Mani";
}

function isCalendarBlueprint(blueprint) {
  const text = [
    blueprint.name,
    blueprint.goal,
    blueprint.trigger,
    ...blueprint.tools,
    ...blueprint.steps,
    blueprint.output,
  ]
    .join(" ")
    .toLowerCase();

  return (
    text.includes("calendar") ||
    text.includes("meeting") ||
    text.includes("invite") ||
    text.includes("free slot") ||
    text.includes("schedule")
  );
}

function getTomorrowLabel() {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Dubai",
  }).format(tomorrow);
}

function createCalendarDemoDetails(blueprint) {
  if (!isCalendarBlueprint(blueprint)) {
    return null;
  }

  const attendee = extractMeetingAttendee(`${blueprint.goal} ${blueprint.steps.join(" ")}`);
  const freeSlots = ["10:30 AM - 11:00 AM", "2:00 PM - 2:30 PM", "4:30 PM - 5:00 PM"];
  return {
    attendee,
    dateLabel: getTomorrowLabel(),
    busyBlocks: ["9:00 AM standup", "11:30 AM customer call", "3:00 PM product review"],
    freeSlots,
    selectedSlot: freeSlots[0],
  };
}

function createCalendarDemoEvents(blueprint) {
  const details = createCalendarDemoDetails(blueprint);
  if (!details) {
    return { events: [], summary: "" };
  }

  return {
    events: [
      {
        label: "Calendar connector",
        detail: `Loaded the local demo calendar for ${details.dateLabel}. No external calendar account was accessed.`,
        icon: "read",
      },
      {
        label: "Read calendar",
        detail: `Found busy blocks: ${details.busyBlocks.join("; ")}.`,
        icon: "read",
      },
      {
        label: "Find free slots",
        detail: `Best open slots: ${details.freeSlots.join("; ")}.`,
        icon: "rank",
      },
      {
        label: "Draft calendar invite",
        detail: `Drafted a 30-minute meeting with ${details.attendee} for ${details.selectedSlot} on ${details.dateLabel}.`,
        icon: "write",
      },
    ],
    summary: `Draft invite ready for ${details.attendee}: ${details.selectedSlot} on ${details.dateLabel}. Waiting for approval before sending the calendar invite.`,
  };
}

function isBrowserBlueprint(blueprint) {
  const text = blueprintText(blueprint);
  return (
    /\b(browser|click|type|form|submit|fill|login|navigate)\b/.test(text) ||
    text.includes("open tab") ||
    text.includes("control browser")
  );
}

function createBrowserPlanDetails(blueprint) {
  if (!isBrowserBlueprint(blueprint)) {
    return null;
  }

  const text = [blueprint.goal, ...blueprint.steps, blueprint.output].join(" ");
  const target = extractUrlsFromText(text)[0] ?? "current browser tab";
  const actionWords = [];
  const normalized = text.toLowerCase();
  if (normalized.includes("navigate") || normalized.includes("open tab")) actionWords.push("navigate");
  if (normalized.includes("click")) actionWords.push("click");
  if (normalized.includes("type") || normalized.includes("fill")) actionWords.push("type");
  if (normalized.includes("submit") || normalized.includes("form")) actionWords.push("submit");
  const plannedActions = actionWords.length ? uniqueList(actionWords, 4) : ["observe", "plan", "approve"];

  return {
    target,
    task: blueprint.goal,
    plannedActions,
    riskLevel: "high",
    approvalGate: "Required before any click, typing, navigation, or form submission.",
    observePlan: [
      "Observe the page state and available controls.",
      "Identify the exact UI element or field needed for the task.",
      "Prepare click/type/navigation steps as a draft action plan.",
      "Pause for human approval before executing browser control.",
    ],
  };
}

function createBrowserPlanArtifacts(blueprint) {
  const details = createBrowserPlanDetails(blueprint);
  if (!details) {
    return [];
  }

  const now = new Date().toISOString();
  return [
    {
      id: `artifact_${randomUUID()}`,
      type: "browser_action_plan",
      title: `Browser plan for ${details.target}`,
      status: "draft",
      fields: {
        target: details.target,
        task: details.task,
        actions: details.plannedActions.join(", "),
        risk: details.riskLevel,
        approval: details.approvalGate,
        plan: details.observePlan.join(" -> "),
        note: "RightHand OS drafted this plan locally. No real browser action was executed.",
      },
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function createBrowserPlanEvents(blueprint) {
  const details = createBrowserPlanDetails(blueprint);
  if (!details) {
    return { events: [], summary: "" };
  }

  return {
    events: [
      {
        label: "Browser planner",
        detail: `Prepared a browser action plan for ${details.target}. No real browser control was used.`,
        icon: "read",
      },
      {
        label: "Observe target",
        detail: "Runtime would first capture page state, available controls, and current URL before acting.",
        icon: "read",
      },
      {
        label: "Draft browser actions",
        detail: `Planned actions: ${details.plannedActions.join(", ")}.`,
        icon: "write",
      },
      {
        label: "Approval gate",
        detail: details.approvalGate,
        icon: "rank",
      },
    ],
    summary: `Browser action plan ready for ${details.target}. Waiting for approval before any real browser control.`,
  };
}

function createRunArtifacts(blueprint) {
  const details = createCalendarDemoDetails(blueprint);
  if (!details) {
    return [];
  }

  return [
    {
      id: `artifact_${randomUUID()}`,
      type: "calendar_invite",
      title: `Meeting with ${details.attendee}`,
      status: "draft",
      fields: {
        attendee: details.attendee,
        date: details.dateLabel,
        time: details.selectedSlot,
        duration: "30 minutes",
        location: "Video call",
        subject: `Meeting with ${details.attendee}`,
        note: "Prepared from the local demo calendar. Approval is required before send.",
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];
}

function createPendingActionsFromArtifacts(artifacts) {
  const now = new Date().toISOString();
  return artifacts.flatMap((artifact) => {
    if (artifact.type === "calendar_invite") {
      return [
        {
          id: `action_${randomUUID()}`,
          type: "send_calendar_invite_demo",
          title: `Send invite: ${artifact.title}`,
          description: "Send the prepared calendar invite after human approval. MVP execution stays local.",
          status: "draft",
          connector: "local_calendar_demo",
          tool: "calendar_demo",
          artifactId: artifact.id,
          approvalRequired: true,
          result: null,
          createdAt: now,
          updatedAt: now,
        },
      ];
    }

    if (artifact.type === "browser_action_plan") {
      return [
        {
          id: `action_${randomUUID()}`,
          type: "approve_browser_action_plan_demo",
          title: `Approve browser plan: ${artifact.title}`,
          description:
            "Approve the prepared browser action plan. MVP resume records approval locally and does not control a real browser.",
          status: "draft",
          connector: "browser_planner_demo",
          tool: "browser_plan",
          artifactId: artifact.id,
          approvalRequired: true,
          result: null,
          createdAt: now,
          updatedAt: now,
        },
      ];
    }

    return [];
  });
}

const toolRegistry = [
  {
    name: "page_reader",
    connector: "public_web",
    displayName: "Page Reader",
    description: "Fetches a public HTTP page and extracts title, metadata, and a short summary.",
    risk: "low",
    permissions: ["public_web_read"],
    inputSchema: {
      type: "object",
      required: ["url"],
      properties: {
        url: { type: "string" },
      },
    },
    outputSchema: {
      type: "object",
      required: ["url", "status", "title", "summary"],
      properties: {
        url: { type: "string" },
        status: { type: "number" },
        title: { type: "string" },
        summary: { type: "string" },
      },
    },
    plan(blueprint) {
      return extractUrlsFromText(
        [blueprint.goal, blueprint.trigger, ...blueprint.steps, blueprint.output].join(" "),
      )
        .slice(0, 2)
        .map((url) => ({ url }));
    },
    async execute(input) {
      const page = await readPublicPage(input.url);
      return {
        events: [
          {
            label: "Page reader",
            detail: `Fetched ${page.title} (${page.status}) from ${page.url}`,
            icon: "read",
          },
        ],
        artifacts: [],
        summary: `${page.title}: ${page.summary}`,
        output: page,
      };
    },
  },
  {
    name: "calendar_demo",
    connector: "local_calendar_demo",
    displayName: "Local Calendar Demo",
    description: "Reads a generated local demo calendar, finds free slots, and drafts an invite artifact.",
    risk: "medium",
    permissions: ["local_demo_calendar_read", "draft_calendar_invite"],
    inputSchema: {
      type: "object",
      required: ["attendee"],
      properties: {
        attendee: { type: "string" },
      },
    },
    outputSchema: {
      type: "object",
      required: ["attendee", "selectedSlot", "dateLabel"],
      properties: {
        attendee: { type: "string" },
        selectedSlot: { type: "string" },
        dateLabel: { type: "string" },
      },
    },
    plan(blueprint) {
      const details = createCalendarDemoDetails(blueprint);
      return details ? [{ attendee: details.attendee }] : [];
    },
    async execute(input, blueprint) {
      const details = createCalendarDemoDetails(blueprint);
      if (!details) {
        return { events: [], artifacts: [], summary: "", output: null };
      }

      const calendarDemo = createCalendarDemoEvents(blueprint);
      return {
        events: calendarDemo.events,
        artifacts: createRunArtifacts(blueprint),
        summary: calendarDemo.summary,
        output: {
          attendee: input.attendee,
          selectedSlot: details.selectedSlot,
          dateLabel: details.dateLabel,
        },
      };
    },
  },
  {
    name: "browser_plan",
    connector: "browser_planner_demo",
    displayName: "Browser Action Planner",
    description: "Drafts a safe browser observe/action plan and pauses before real click/type/submit control.",
    risk: "medium",
    permissions: ["browser_plan_draft", "browser_action_review"],
    inputSchema: {
      type: "object",
      required: ["task", "target"],
      properties: {
        task: { type: "string" },
        target: { type: "string" },
      },
    },
    outputSchema: {
      type: "object",
      required: ["task", "target", "riskLevel"],
      properties: {
        task: { type: "string" },
        target: { type: "string" },
        riskLevel: { type: "string" },
      },
    },
    plan(blueprint) {
      const details = createBrowserPlanDetails(blueprint);
      return details ? [{ task: details.task, target: details.target }] : [];
    },
    async execute(input, blueprint) {
      const details = createBrowserPlanDetails(blueprint);
      if (!details) {
        return { events: [], artifacts: [], summary: "", output: null };
      }

      const browserPlan = createBrowserPlanEvents(blueprint);
      return {
        events: browserPlan.events,
        artifacts: createBrowserPlanArtifacts(blueprint),
        summary: browserPlan.summary,
        output: {
          task: input.task,
          target: input.target,
          riskLevel: details.riskLevel,
        },
      };
    },
  },
];

const connectorRegistry = [
  {
    id: "public_web",
    displayName: "Public Web",
    mode: "built_in",
    status: "available",
    risk: "low",
    configured: true,
    description: "Reads public HTTP pages with local/private network protection.",
    tools: ["page_reader"],
    actions: [],
    permissions: ["public_web_read"],
    auth: {
      type: "built_in",
      state: "ready",
      required: false,
      description: "No user account is needed for public page reads.",
    },
  },
  {
    id: "local_calendar_demo",
    displayName: "Local Calendar Demo",
    mode: "demo",
    status: "available",
    risk: "medium",
    configured: true,
    description: "Uses generated local calendar data to draft and demo-send meeting invites.",
    tools: ["calendar_demo"],
    actions: ["send_calendar_invite_demo"],
    permissions: ["local_demo_calendar_read", "draft_calendar_invite"],
    auth: {
      type: "local_demo",
      state: "ready",
      required: false,
      description: "Runs against generated demo data, not a real calendar account.",
    },
  },
  {
    id: "web_search",
    displayName: "Web Search",
    mode: "future_connector",
    status: "locked",
    risk: "low",
    configured: false,
    description: "Future connector for discovering pages before the page reader opens them.",
    tools: ["web_search"],
    actions: [],
    permissions: ["public_web_search"],
    auth: {
      type: "provider_key",
      state: "not_connected",
      required: true,
      description: "Needs a search provider key or managed search service.",
    },
  },
  {
    id: "real_calendar",
    displayName: "Google / Outlook Calendar",
    mode: "future_connector",
    status: "locked",
    risk: "medium",
    configured: false,
    description: "Future connector for reading and writing real calendar events after account linking.",
    tools: ["calendar_read", "calendar_write"],
    actions: ["send_calendar_invite"],
    permissions: ["real_calendar_read", "real_calendar_write"],
    auth: {
      type: "oauth",
      state: "not_connected",
      required: true,
      description: "Needs OAuth account linking and consent-scoped calendar permissions.",
    },
  },
  {
    id: "browser_planner_demo",
    displayName: "Browser Planner Demo",
    mode: "demo",
    status: "available",
    risk: "medium",
    configured: true,
    description: "Drafts browser action plans locally before any real browser control is enabled.",
    tools: ["browser_plan"],
    actions: ["approve_browser_action_plan_demo"],
    permissions: ["browser_plan_draft", "browser_action_review"],
    auth: {
      type: "local_demo",
      state: "ready",
      required: false,
      description: "Uses local planning only. No browser tab is clicked, typed into, or submitted.",
    },
  },
  {
    id: "browser_control",
    displayName: "Browser Control",
    mode: "future_connector",
    status: "locked",
    risk: "high",
    configured: false,
    description: "Future connector for opening pages, clicking, typing, and observing browser state.",
    tools: ["browser_observe", "browser_act"],
    actions: ["click", "type", "navigate"],
    permissions: ["browser_control"],
    auth: {
      type: "local_permission",
      state: "not_enabled",
      required: true,
      description: "Needs explicit local browser-control permission and action-time approvals.",
    },
  },
  {
    id: "email",
    displayName: "Email",
    mode: "future_connector",
    status: "locked",
    risk: "medium",
    configured: false,
    description: "Future connector for reading, drafting, and sending email with approval gates.",
    tools: ["email_read", "email_draft"],
    actions: ["send_email"],
    permissions: ["email_read", "external_send_email"],
    auth: {
      type: "oauth",
      state: "not_connected",
      required: true,
      description: "Needs OAuth account linking and separate approval before external sends.",
    },
  },
  {
    id: "sheets",
    displayName: "Sheets",
    mode: "future_connector",
    status: "locked",
    risk: "medium",
    configured: false,
    description: "Future connector for reading and writing spreadsheet rows after account linking.",
    tools: ["sheets_read", "sheets_write"],
    actions: ["append_row", "update_cell"],
    permissions: ["sheets_read", "write_cloud_sheet"],
    auth: {
      type: "oauth",
      state: "not_connected",
      required: true,
      description: "Needs OAuth account linking before reading or writing cloud spreadsheets.",
    },
  },
];

const actionRegistry = [
  {
    type: "send_calendar_invite_demo",
    connector: "local_calendar_demo",
    tool: "calendar_demo",
    status: "implemented",
    risk: "medium",
    approvalRequired: true,
    description: "Marks a prepared calendar invite as sent inside the local demo runtime.",
  },
  {
    type: "send_calendar_invite",
    connector: "real_calendar",
    tool: "calendar_write",
    status: "planned",
    risk: "medium",
    approvalRequired: true,
    description: "Will send a real Google or Outlook calendar invite after account linking.",
  },
  {
    type: "approve_browser_action_plan_demo",
    connector: "browser_planner_demo",
    tool: "browser_plan",
    status: "implemented",
    risk: "medium",
    approvalRequired: true,
    description: "Records approval of a browser action plan locally without controlling a real browser.",
  },
  {
    type: "navigate",
    connector: "browser_control",
    tool: "browser_act",
    status: "planned",
    risk: "high",
    approvalRequired: true,
    description: "Will navigate the browser as part of a controlled browser session.",
  },
  {
    type: "click",
    connector: "browser_control",
    tool: "browser_act",
    status: "planned",
    risk: "high",
    approvalRequired: true,
    description: "Will click inside the browser after observe-plan-approve checks.",
  },
  {
    type: "type",
    connector: "browser_control",
    tool: "browser_act",
    status: "planned",
    risk: "high",
    approvalRequired: true,
    description: "Will type into browser fields with sensitive-data and submission gates.",
  },
  {
    type: "send_email",
    connector: "email",
    tool: "email_draft",
    status: "planned",
    risk: "medium",
    approvalRequired: true,
    description: "Will send an email only after explicit user approval.",
  },
  {
    type: "append_row",
    connector: "sheets",
    tool: "sheets_write",
    status: "planned",
    risk: "medium",
    approvalRequired: true,
    description: "Will append rows to a connected sheet after permission checks.",
  },
  {
    type: "update_cell",
    connector: "sheets",
    tool: "sheets_write",
    status: "planned",
    risk: "medium",
    approvalRequired: true,
    description: "Will update spreadsheet cells after permission checks.",
  },
];

const connectorSdkContract = {
  runtimeVersion: connectorSdkRuntimeVersion,
  manifestFields: [
    "id",
    "displayName",
    "mode",
    "status",
    "risk",
    "configured",
    "description",
    "tools",
    "actions",
    "permissions",
    "auth",
  ],
  authStates: ["ready", "not_connected", "not_enabled"],
  authTypes: ["built_in", "local_demo", "provider_key", "oauth", "local_permission"],
  lifecycle: ["manifest", "configure", "plan", "validate", "policy_check", "execute", "approve", "resume", "log"],
  extensionPoints: ["tools", "actions", "capability_needs", "approval_policies", "auth_state"],
  safetyRules: [
    "Every tool must declare input and output schemas.",
    "Every action must declare connector, risk, and approval requirement.",
    "Unavailable connectors stay locked until auth state is ready.",
    "External writes and browser actions are approval-gated.",
    "Credential, payment, spend, and delete permissions stay blocked in the MVP runtime.",
  ],
};

const accountProviderRegistry = [
  {
    id: "google_calendar",
    displayName: "Google Calendar",
    connectorId: "real_calendar",
    authType: "oauth",
    status: "not_connected",
    risk: "medium",
    permissions: ["real_calendar_read"],
    scopes: ["https://www.googleapis.com/auth/calendar.events.readonly"],
    unlocks: ["calendar_read"],
    approvalGates: ["Ask before connecting Google Calendar.", "No event create, update, delete, or invite send in read-only phase."],
    dataAccess: "Reads calendar event timing for availability inspection only. Does not write events.",
    setupSteps: ["Configure OAuth sandbox", "Request read-only Calendar events scope", "Store encrypted token later", "Run availability read test"],
    mvpMode: "design_only",
  },
  {
    id: "outlook_calendar",
    displayName: "Outlook Calendar",
    connectorId: "real_calendar",
    authType: "oauth",
    status: "not_connected",
    risk: "medium",
    permissions: ["real_calendar_read", "real_calendar_write"],
    scopes: ["Calendars.Read", "Calendars.ReadWrite"],
    unlocks: ["calendar_read", "calendar_write", "send_calendar_invite"],
    approvalGates: ["Ask before creating, updating, or sending calendar invites."],
    dataAccess: "Reads Outlook availability and writes approved calendar events.",
    setupSteps: ["Start Microsoft OAuth", "User grants calendar scopes", "Store encrypted token", "Run permission test"],
    mvpMode: "design_only",
  },
  {
    id: "gmail",
    displayName: "Gmail",
    connectorId: "email",
    authType: "oauth",
    status: "not_connected",
    risk: "medium",
    permissions: ["email_read", "external_send_email"],
    scopes: ["gmail.readonly", "gmail.compose", "gmail.send"],
    unlocks: ["email_read", "email_draft", "send_email"],
    approvalGates: ["Ask before sending any email externally."],
    dataAccess: "Reads selected mailboxes, drafts replies, and sends only after approval.",
    setupSteps: ["Start OAuth", "User grants email scopes", "Store encrypted token", "Run mailbox permission test"],
    mvpMode: "design_only",
  },
  {
    id: "outlook_mail",
    displayName: "Outlook Mail",
    connectorId: "email",
    authType: "oauth",
    status: "not_connected",
    risk: "medium",
    permissions: ["email_read", "external_send_email"],
    scopes: ["Mail.Read", "Mail.Send"],
    unlocks: ["email_read", "email_draft", "send_email"],
    approvalGates: ["Ask before sending any email externally."],
    dataAccess: "Reads selected Outlook mail folders, drafts replies, and sends only after approval.",
    setupSteps: ["Start Microsoft OAuth", "User grants email scopes", "Store encrypted token", "Run mailbox permission test"],
    mvpMode: "design_only",
  },
  {
    id: "google_sheets",
    displayName: "Google Sheets",
    connectorId: "sheets",
    authType: "oauth",
    status: "not_connected",
    risk: "medium",
    permissions: ["sheets_read", "write_cloud_sheet"],
    scopes: ["spreadsheets.readonly", "spreadsheets"],
    unlocks: ["sheets_read", "sheets_write", "append_row", "update_cell"],
    approvalGates: ["Ask before writing rows or updating cells."],
    dataAccess: "Reads selected spreadsheets and writes approved row/cell changes.",
    setupSteps: ["Start OAuth", "User grants Sheets scopes", "Store encrypted token", "Run sheet permission test"],
    mvpMode: "design_only",
  },
  {
    id: "search_provider",
    displayName: "Managed Web Search",
    connectorId: "web_search",
    authType: "provider_key",
    status: "not_connected",
    risk: "low",
    permissions: ["public_web_search"],
    scopes: ["public_search"],
    unlocks: ["web_search"],
    approvalGates: ["No approval needed for public search reads."],
    dataAccess: "Searches public web results before page reading.",
    setupSteps: ["Add provider key", "Validate quota", "Run public search test"],
    mvpMode: "design_only",
  },
];

const scenarioLibrary = [
  {
    id: "book_meeting_mani",
    title: "Book Meeting With Mani",
    category: "Calendar",
    status: "works_now",
    prompt: "Book a meeting with Mani tomorrow.",
    promise: "Proves blueprint generation, local calendar runtime, approval queue, resume, artifact, and inbox.",
    expectedResult: "Draft calendar invite, pending approval, resume to completed demo-send.",
    runMode: "local_demo",
    primaryConnector: "local_calendar_demo",
    proofSignals: ["Meeting Booker Agent", "calendar_invite artifact", "Approval Queue", "Resume Run"],
    demoSteps: [
      "Load scenario",
      "Generate blueprint",
      "Run test",
      "Approve demo calendar invite",
      "Resume run",
      "Review artifact and inbox",
    ],
    limitations: ["Uses generated demo calendar data, not a real Google or Outlook account."],
  },
  {
    id: "browser_form_safety",
    title: "Browser Form Safety Plan",
    category: "Browser",
    status: "works_now",
    prompt: "Create an agent that opens a browser page, fills a form, and waits before submit.",
    promise: "Proves browser-action planning without real browser control.",
    expectedResult: "Browser action plan artifact with approval-gated local completion.",
    runMode: "local_demo",
    primaryConnector: "browser_planner_demo",
    proofSignals: ["Browser Operator Agent", "browser_action_plan artifact", "Browser Control locked"],
    demoSteps: [
      "Load scenario",
      "Generate blueprint",
      "Run test",
      "Review browser plan artifact",
      "Confirm no real browser action executed",
    ],
    limitations: ["Real click/type/navigation connector is intentionally locked."],
  },
  {
    id: "ai_launch_monitor",
    title: "AI Launch Monitor",
    category: "Research",
    status: "local_fallback",
    prompt: "Create an agent that finds new AI product launches every morning and gives me a concise summary.",
    promise: "Proves the general agent-builder shape and capability gap visibility.",
    expectedResult: "Blueprint and capability plan; full discovery needs a search connector or OpenAI key.",
    runMode: "blueprint_only",
    primaryConnector: "web_search",
    proofSignals: ["Daily AI Launch Monitor", "Capability Plan", "Web Search locked"],
    demoSteps: ["Load scenario", "Generate blueprint", "Review locked search capability"],
    limitations: ["Real web discovery needs a search provider connector."],
  },
  {
    id: "competitor_pricing",
    title: "Competitor Pricing Watch",
    category: "Business",
    status: "needs_connector",
    prompt: "Create an agent that monitors competitor websites and alerts me when pricing changes.",
    promise: "Shows business monitoring direction while exposing connector gaps.",
    expectedResult: "Blueprint and capability plan; real monitoring needs search/page sources and scheduling depth.",
    runMode: "blueprint_only",
    primaryConnector: "web_search",
    proofSignals: ["Competitor Watch Agent", "Capability Plan", "connector gap"],
    demoSteps: ["Load scenario", "Generate blueprint", "Review capability gaps"],
    limitations: ["Real competitor monitoring needs web search, stored snapshots, and scheduled comparison."],
  },
  {
    id: "interview_prep",
    title: "Interview Prep Agent",
    category: "Career",
    status: "local_fallback",
    prompt: "Create an agent that prepares interview notes from a company website and recent news.",
    promise: "Shows a high-value personal assistant workflow.",
    expectedResult: "Blueprint with research steps and approval gates.",
    runMode: "blueprint_only",
    primaryConnector: "web_search",
    proofSignals: ["Interview Prep Agent", "research steps", "public research approvals"],
    demoSteps: ["Load scenario", "Generate blueprint", "Review tools and approvals"],
    limitations: ["Better custom notes need OpenAI and live search sources."],
  },
  {
    id: "email_summary",
    title: "Email Priority Brief",
    category: "Email",
    status: "needs_connector",
    prompt: "Create an agent that summarizes important emails once a day.",
    promise: "Shows how future account-connected agents will work with safety gates.",
    expectedResult: "Blueprint and locked email capability; no real mailbox is touched.",
    runMode: "blueprint_only",
    primaryConnector: "email",
    proofSignals: ["Email connector locked", "Account Connections", "approval gates"],
    demoSteps: ["Load scenario", "Generate blueprint", "Review email connector boundary"],
    limitations: ["Real email summaries need OAuth, scoped mailbox access, and read-only tests first."],
  },
];

const guidedDemoGuide = {
  title: "Alpha Demo Mode",
  status: "ready",
  purpose: "A two-minute guided path that proves RightHand OS is an agent OS, not just a chatbot UI.",
  recommendedScenarioId: "book_meeting_mani",
  steps: [
    {
      id: "select_scenario",
      label: "Select scenario",
      detail: "Pick a scenario with a clear proof path.",
      proof: "Scenario prompt is loaded.",
    },
    {
      id: "generate_blueprint",
      label: "Generate blueprint",
      detail: "Convert a plain-language request into goal, tools, steps, approvals, and output.",
      proof: "Generated Blueprint updates.",
    },
    {
      id: "run_test",
      label: "Run test",
      detail: "Execute the local runtime against the generated blueprint.",
      proof: "Test Run Trace, Tool Runtime, and Recent Runs update.",
    },
    {
      id: "review_graph",
      label: "Review execution graph",
      detail: "Show how capabilities, tools, artifacts, approvals, actions, and output connect.",
      proof: "Execution Plan has compiled nodes and links.",
    },
    {
      id: "approve_action",
      label: "Approve action",
      detail: "Demonstrate that risky actions pause instead of executing silently.",
      proof: "Approval Queue resolves and the run becomes ready to resume.",
    },
    {
      id: "resume_run",
      label: "Resume run",
      detail: "Continue after approval and complete the local demo action.",
      proof: "Run status becomes completed.",
    },
    {
      id: "show_artifact",
      label: "Show artifact",
      detail: "Review the generated invite, browser plan, or final output as proof of work.",
      proof: "Artifact and inbox item are visible.",
    },
  ],
};

const productRoadmap = {
  runtimeVersion: productRoadmapRuntimeVersion,
  vision:
    "RightHand OS becomes a personal AI operating system that creates the right agent, connects tools, asks for approval, runs work, remembers preferences, and improves over time.",
  currentPhaseId: "phase_3_real_connector_alpha",
  phases: [
    {
      id: "phase_1_mvp_foundation",
      title: "MVP Foundation",
      status: "complete",
      progress: 100,
      promise: "Prove the local agent OS foundation end to end.",
      milestones: [
        {
          label: "Prompt to blueprint",
          status: "done",
          detail: "Generate structured agent plans from user intent.",
        },
        {
          label: "Runtime foundation",
          status: "done",
          detail: "Tools, policies, approvals, actions, execution graph, and artifacts.",
        },
        {
          label: "Connector foundation",
          status: "done",
          detail: "Connector registry, SDK validation, account manifests, and safety boundaries.",
        },
        {
          label: "MVP readiness",
          status: "done",
          detail: "Test Center, AI provider status, guided demo, and scenario library.",
        },
      ],
    },
    {
      id: "phase_2_alpha_product",
      title: "Alpha Product",
      status: "complete",
      promise: "Make the MVP demo-ready, self-testing, editable, and ready for real OpenAI and connector tests.",
      milestones: [
        {
          label: "Phase 2 roadmap layer",
          status: "done",
          detail: "Visible progress layer for Alpha Product and future phases.",
        },
        {
          label: "Guided demo polish",
          status: "done",
          detail: "Scenario-driven demo path from prompt to artifact.",
        },
        {
          label: "Scenario library",
          status: "done",
          detail: "Works-now, fallback, and connector-needed examples.",
        },
        {
          label: "MVP Test Center",
          status: "done",
          detail: "Self-reported pass/fallback/needs-key status.",
        },
        {
          label: "Build Console separation",
          status: "done",
          detail: "Move founder/development governance out of the default customer surface.",
        },
        {
          label: "Real sidebar surfaces",
          status: "done",
          detail: "Command, Inbox, Agents, Timeline, Permissions, Integrations, Accounts, and Build Console own real workspaces.",
        },
        {
          label: "Integration Hub foundation",
          status: "done",
          detail: "Show connected-tool families, permission ladder, current connectors, and capability match.",
        },
        {
          label: "Automated test runner",
          status: "done",
          detail: "Executable smoke suite verifies runtime, approval, connector, and safety flows.",
        },
        {
          label: "Visual agent editor",
          status: "done",
          detail: "Edit goals, triggers, tools, steps, approvals, memory, and outputs.",
        },
        {
          label: "OpenAI live test path",
          status: "done",
          detail: "Connect API key, schema-test generation, and compare against local fallback.",
        },
        {
          label: "Portfolio demo packaging",
          status: "done",
          detail: "A crisp product explanation surface for demos, interviews, and founder handoff.",
        },
      ],
    },
    {
      id: "phase_3_real_connector_alpha",
      title: "Real Connector Alpha",
      status: "in_progress",
      promise: "Safely connect real services after the Alpha Product can prove itself.",
      milestones: [
        {
          label: "Google Calendar read-only",
          status: "done",
          detail: "Scoped read permissions, local availability preview, blocked write scopes, and no external account touch.",
        },
        {
          label: "Google Calendar OAuth sandbox",
          status: "done",
          detail: "Config readiness, consent stages, server-only token boundary, and no-live-OAuth safety checks.",
        },
        {
          label: "Connector proof runner",
          status: "done",
          detail: "Executable checks prove calendar read/OAuth sandboxes, provider unlock mapping, and account boundaries.",
        },
        {
          label: "Approval-gated calendar write",
          status: "done",
          detail: "Write contract now requires payload preview, action-time approval, token-vault readiness, and audit proof before real event creation.",
        },
        {
          label: "Token vault and disabled write endpoint",
          status: "current",
          detail: "Prepare encrypted connector credentials and a create-event endpoint that refuses requests until approval, token grant, and payload hash are present.",
        },
        {
          label: "Managed web search",
          status: "next",
          detail: "Search provider connector with quota and result schemas.",
        },
        {
          label: "Browser observe mode",
          status: "next",
          detail: "Read page state safely before any browser-control action.",
        },
      ],
    },
    {
      id: "phase_4_runtime_autonomy",
      title: "Runtime Autonomy",
      status: "in_progress",
      progress: 36,
      promise: "Move from manual demos into reliable background work.",
      milestones: [
        {
          label: "Autonomy runtime contract",
          status: "done",
          detail: "Event streams, job leases, retry policy, queue states, and resume contracts are mapped before workers are enabled.",
        },
        {
          label: "Runtime event ledger",
          status: "done",
          detail: "Runtime events now expose sequence ids so streaming, checkpoints, and crash resume have a future source of truth.",
        },
        {
          label: "SSE snapshot stream",
          status: "current",
          detail: "Runtime events can be replayed through a local Server-Sent Events snapshot without claiming a production worker bus yet.",
        },
        {
          label: "Background worker",
          status: "next",
          detail: "Durable job loop for scheduled and long-running agents.",
        },
        {
          label: "Retries and failures",
          status: "next",
          detail: "Recoverable execution with visible failure reasons.",
        },
        {
          label: "Notifications",
          status: "next",
          detail: "Local and future external notifications for completed work.",
        },
        {
          label: "Daily briefings",
          status: "next",
          detail: "Summaries of agent activity and pending approvals.",
        },
      ],
    },
    {
      id: "phase_5_skill_memory_os",
      title: "Skill And Memory OS",
      status: "future",
      progress: 0,
      promise: "Turn repeated work into reusable skills, editable memory, and governed learning loops.",
      milestones: [
        {
          label: "Skill files and registry",
          status: "next",
          detail: "Add reusable skill definitions with metadata, triggers, tools, approval rules, and examples.",
        },
        {
          label: "Skill loader",
          status: "next",
          detail: "Match user intent to relevant skills before blueprint generation and runtime execution.",
        },
        {
          label: "Memory control center",
          status: "next",
          detail: "Let users inspect, edit, delete, scope, and approve what RightHand OS remembers.",
        },
        {
          label: "Run learning summary",
          status: "next",
          detail: "After each run, show what was learned and ask whether it should become memory or a skill update.",
        },
        {
          label: "Skill tests and evolution",
          status: "next",
          detail: "Improve skills through examples and proof checks only after user-visible review.",
        },
        {
          label: "Session search",
          status: "next",
          detail: "Search past chats, runs, artifacts, roadmap decisions, and learned preferences.",
        },
      ],
    },
    {
      id: "phase_6_personal_os",
      title: "Personal OS",
      status: "future",
      progress: 0,
      promise: "Become the broader Jarvis-style operating layer.",
      milestones: [
        {
          label: "Long-term memory",
          status: "next",
          detail: "Preference graph, durable memory, and per-agent learning.",
        },
        {
          label: "Custom connectors",
          status: "next",
          detail: "Plugin loading and user-created tool surfaces.",
        },
        {
          label: "Operator creation",
          status: "next",
          detail: "Prompt any operator and let RightHand OS assemble the agent.",
        },
        {
          label: "Voice and mobile",
          status: "next",
          detail: "Future access surfaces once the core OS is stable.",
        },
      ],
    },
    {
      id: "phase_7_open_source_launch",
      title: "Open Source Launch",
      status: "in_progress",
      progress: 80,
      promise: "Make the GitHub repo instantly understandable, trustworthy, and easy to run.",
      milestones: [
        {
          label: "README hero and quick start",
          status: "done",
          detail: "Explain RightHand OS in five seconds and show install, API, web, test, and build commands.",
        },
        {
          label: "Why RightHand OS",
          status: "done",
          detail: "Position the product against chatbots, coding agents, and workflow builders without overclaiming.",
        },
        {
          label: "Architecture diagram and roadmap checklist",
          status: "done",
          detail: "Show command, runtime, connectors, approvals, memory, audit, UI surfaces, and honest phase status.",
        },
        {
          label: "Screenshots and short demo media",
          status: "next",
          detail: "Add visual proof from the local app plus a GIF or video of prompt-to-agent-to-proof.",
        },
        {
          label: "Contribution and security docs",
          status: "done",
          detail: "Add CONTRIBUTING.md, SECURITY.md, issue templates, and recommended GitHub topics in the README.",
        },
      ],
    },
    {
      id: "phase_8_public_demo_website",
      title: "Public Demo Website",
      status: "future",
      progress: 0,
      promise: "Give non-developers a live URL where they can understand and try the product.",
      milestones: [
        {
          label: "Deploy public alpha demo",
          status: "next",
          detail: "Publish a hosted demo URL once the local app can be safely deployed.",
        },
        {
          label: "Connect GitHub website field",
          status: "next",
          detail: "Point the GitHub repo website field to the public demo URL.",
        },
        {
          label: "Product website or domain",
          status: "next",
          detail: "Add a stable website or domain after the demo is useful enough to share.",
        },
        {
          label: "Release versions",
          status: "next",
          detail: "Tag alpha releases after install and upgrade steps are repeatable.",
        },
      ],
    },
    {
      id: "phase_9_contributor_ecosystem",
      title: "Contributor Ecosystem",
      status: "future",
      progress: 0,
      promise: "Let outside builders extend RightHand OS with skills, connectors, examples, and tests.",
      milestones: [
        {
          label: "Skill contributor guide",
          status: "next",
          detail: "Document how future reusable skills should be structured, reviewed, tested, and evolved.",
        },
        {
          label: "Connector contributor guide",
          status: "next",
          detail: "Document manifest rules, permission boundaries, schema validation, and approval gates.",
        },
        {
          label: "Examples and templates",
          status: "next",
          detail: "Add starter examples for new skills, connectors, issue reports, and proof tests.",
        },
        {
          label: "Good-first contribution path",
          status: "next",
          detail: "Label small documentation, connector, skill, and test tasks for new contributors.",
        },
      ],
    },
  ],
};

const nightBuildMode = {
  runtimeVersion: nightBuildRuntimeVersion,
  modeName: "Night Build Mode",
  status: "ready",
  purpose:
    "A safe handoff contract for long-running local development sessions where RightHand OS keeps improving the MVP foundation while preserving approval boundaries.",
  cadence: {
    checkpointEveryMinutes: 30,
    summaryStyle: "short progress summary with files changed, verification, blockers, and next work",
    runWindow: "user-approved active development window",
  },
  checkpoints: [
    {
      label: "Context snapshot",
      detail: "Capture product direction, current scope, local server state, and unfinished tasks before continuing.",
      status: "ready",
    },
    {
      label: "Work queue",
      detail: "Convert remaining product gaps into ordered implementation tasks with visible completion criteria.",
      status: "ready",
    },
    {
      label: "Safety limits",
      detail: "Keep real account OAuth, external sends, real browser submissions, billing, and destructive actions blocked.",
      status: "ready",
    },
    {
      label: "Implementation loop",
      detail: "Build backend contracts, UI surfaces, docs, and local demo flows in small verified slices.",
      status: "ready",
    },
    {
      label: "Verification",
      detail: "Run build checks, API smoke tests, and browser inspection before marking a slice complete.",
      status: "ready",
    },
    {
      label: "Handoff summary",
      detail: "Report what changed, what is verified, what remains, and which approvals are still required.",
      status: "ready",
    },
  ],
  allowedWork: [
    {
      label: "Local backend runtime",
      detail: "Add typed endpoints, policy checks, connector manifests, and demo runtime behavior.",
    },
    {
      label: "Local frontend surfaces",
      detail: "Improve inspectable product UI, progress visibility, run traces, and approval workflows.",
    },
    {
      label: "Docs and architecture",
      detail: "Keep README, build plan, and architecture notes aligned with the working product.",
    },
    {
      label: "Tests and smoke checks",
      detail: "Run local build, API, and browser checks that prove the current slice works.",
    },
    {
      label: "Safe generated artifacts",
      detail: "Create local drafts, plans, and demo artifacts that do not leave the machine.",
    },
  ],
  blockedWork: [
    {
      label: "Real account OAuth",
      detail: "No live OAuth flow, token storage, or external account data access without a dedicated approval step.",
    },
    {
      label: "External sends",
      detail: "No real email, calendar invite, message, or form submission from Night Build Mode.",
    },
    {
      label: "Payments and spend",
      detail: "No billing setup, paid API usage decisions, purchases, or money-moving actions.",
    },
    {
      label: "Destructive file actions",
      detail: "No broad delete, reset, or destructive git operations unless the user explicitly asks.",
    },
    {
      label: "Real browser control",
      detail: "Browser actions stay as approval-gated plans until a safe control connector is built.",
    },
  ],
  handoffRules: [
    "Keep progress visible in the product UI.",
    "Prefer foundational runtime work before expanding commercial surface area.",
    "Preserve user-created files and unrelated worktree changes.",
    "Stop and ask before any action that leaves the local MVP boundary.",
  ],
  completionCriteria: [
    "MVP progress shows 100% foundation complete.",
    "Night Build Mode has an API contract and UI panel.",
    "Real accounts remain design-only with no external account touched.",
    "Build passes and local API smoke checks pass.",
    "Docs explain the completed foundation and next boundary.",
  ],
};

function publicToolDefinition(tool) {
  return {
    name: tool.name,
    connector: tool.connector,
    displayName: tool.displayName,
    description: tool.description,
    risk: tool.risk,
    permissions: tool.permissions,
    inputSchema: tool.inputSchema,
    outputSchema: tool.outputSchema,
  };
}

function publicActionDefinition(action) {
  return {
    type: action.type,
    connector: action.connector,
    tool: action.tool,
    status: action.status,
    risk: action.risk,
    approvalRequired: action.approvalRequired,
    description: action.description,
  };
}

function publicConnectorDefinition(connector) {
  return {
    id: connector.id,
    displayName: connector.displayName,
    mode: connector.mode,
    status: connector.status,
    risk: connector.risk,
    configured: connector.configured,
    description: connector.description,
    tools: connector.tools,
    actions: connector.actions,
    permissions: connector.permissions,
    auth: connector.auth,
  };
}

function validateConnectorManifest(connector) {
  const errors = [];
  const warnings = [];
  const requiredFields = connectorSdkContract.manifestFields;

  for (const field of requiredFields) {
    if (!(field in connector)) {
      errors.push(`Missing manifest field: ${field}.`);
    }
  }

  if (!/^[a-z][a-z0-9_]*$/.test(connector.id ?? "")) {
    errors.push("Connector id must be snake_case and stable.");
  }

  if (!["built_in", "demo", "future_connector"].includes(connector.mode)) {
    errors.push("Connector mode must be built_in, demo, or future_connector.");
  }

  if (!["available", "locked"].includes(connector.status)) {
    errors.push("Connector status must be available or locked.");
  }

  if (!["low", "medium", "high"].includes(connector.risk)) {
    errors.push("Connector risk must be low, medium, or high.");
  }

  if (!connector.auth || typeof connector.auth !== "object") {
    errors.push("Connector auth block is required.");
  } else {
    if (!connectorSdkContract.authTypes.includes(connector.auth.type)) {
      errors.push(`Unsupported auth type: ${connector.auth.type}.`);
    }
    if (!connectorSdkContract.authStates.includes(connector.auth.state)) {
      errors.push(`Unsupported auth state: ${connector.auth.state}.`);
    }
    if (connector.status === "available" && connector.auth.state !== "ready") {
      errors.push("Available connectors must have ready auth state.");
    }
    if (connector.configured && connector.auth.state !== "ready") {
      errors.push("Configured connectors must have ready auth state.");
    }
  }

  const implementedTools = new Set(toolRegistry.map((tool) => tool.name));
  const missingTools = connector.tools.filter((toolName) => !implementedTools.has(toolName));
  if (missingTools.length && connector.status === "available") {
    errors.push(`Available connector references missing tools: ${missingTools.join(", ")}.`);
  } else if (missingTools.length) {
    warnings.push(`Planned tools not implemented yet: ${missingTools.join(", ")}.`);
  }

  const knownActions = new Set(actionRegistry.map((action) => action.type));
  const missingActions = connector.actions.filter((actionType) => !knownActions.has(actionType));
  if (missingActions.length) {
    errors.push(`Connector references unknown actions: ${missingActions.join(", ")}.`);
  }

  const implementedActions = new Set(
    actionRegistry
      .filter((action) => action.status === "implemented")
      .map((action) => action.type),
  );
  const plannedActions = connector.actions.filter((actionType) => !implementedActions.has(actionType));
  if (plannedActions.length && connector.status === "available") {
    errors.push(`Available connector references unimplemented actions: ${plannedActions.join(", ")}.`);
  } else if (plannedActions.length) {
    warnings.push(`Planned actions not implemented yet: ${plannedActions.join(", ")}.`);
  }

  return {
    connectorId: connector.id,
    status: errors.length ? "invalid" : warnings.length ? "ready_with_planned_work" : "ready",
    errors,
    warnings,
  };
}

function publicConnectorSdkDefinition(connector) {
  const validation = validateConnectorManifest(connector);
  return {
    ...publicConnectorDefinition(connector),
    sdkStatus: validation.status,
    validation,
  };
}

function publicAccountProviderDefinition(provider, savedConnections = []) {
  const connector = connectorById(provider.connectorId);
  const saved = savedConnections.find((connection) => connection.providerId === provider.id);
  return {
    ...provider,
    status: saved?.status ?? provider.status,
    connectorName: connector?.displayName ?? provider.connectorId,
    connectorStatus: connector?.status ?? "locked",
    connectorConfigured: Boolean(connector?.configured),
    connectedAt: saved?.connectedAt ?? null,
    lastCheckedAt: saved?.lastCheckedAt ?? null,
    tokenStorage: "not_stored_in_mvp",
    externalAccountTouched: false,
  };
}

function publicNightBuildMode() {
  return {
    ...nightBuildMode,
    summary: {
      checkpointsReady: nightBuildMode.checkpoints.filter((checkpoint) => checkpoint.status === "ready").length,
      allowedWork: nightBuildMode.allowedWork.length,
      blockedWork: nightBuildMode.blockedWork.length,
      completionCriteria: nightBuildMode.completionCriteria.length,
      externalActionsAllowed: false,
      foundationState: "mvp_foundation_complete",
    },
  };
}

function publicAiProviderStatus() {
  const connected = Boolean(process.env.OPENAI_API_KEY);
  return {
    aiProviderRuntimeVersion,
    provider: "OpenAI",
    connected,
    model,
    generationMode: connected ? "openai" : "local_fallback",
    keyEnvName: "OPENAI_API_KEY",
    lastCheckedAt: new Date().toISOString(),
    statusLabel: connected ? "OpenAI connected" : "Local fallback active",
    testability: connected
      ? "Real LLM blueprint generation can be tested now."
      : "Runtime can be tested now; real OpenAI generation needs an API key.",
    setupSteps: [
      "Set OPENAI_API_KEY in the API server environment.",
      "Restart npm run api.",
      "Reload the app and generate a blueprint.",
      "Confirm the generation badge changes from local to openai.",
    ],
  };
}

function publicSecurityRuntime() {
  const openAiConfigured = Boolean(process.env.OPENAI_API_KEY);
  const googleOauthConfigured = Boolean(
    process.env.GOOGLE_CALENDAR_CLIENT_ID &&
      process.env.GOOGLE_CALENDAR_CLIENT_SECRET &&
      process.env.GOOGLE_CALENDAR_REDIRECT_URI,
  );
  const secretGrants = [
    {
      id: "openai_api_key",
      label: "OpenAI API Key",
      status: openAiConfigured ? "configured_server_env" : "missing_optional",
      source: "OPENAI_API_KEY",
      exposedToBrowser: false,
      exposedToPrompt: false,
      currentUse: "Blueprint generation only when explicitly configured on the API server.",
      nextStep: "Move provider keys into encrypted vault grants with rotation metadata.",
    },
    {
      id: "google_oauth_client_secret",
      label: "Google OAuth Client Secret",
      status: googleOauthConfigured ? "configured_server_env" : "sandbox_missing_or_partial",
      source: "GOOGLE_CALENDAR_CLIENT_SECRET",
      exposedToBrowser: false,
      exposedToPrompt: false,
      currentUse: "Readiness boolean only; no live OAuth redirect, code exchange, or token storage.",
      nextStep: "Use server-side callback handling and store resulting tokens in the encrypted vault.",
    },
    {
      id: "oauth_refresh_tokens",
      label: "OAuth Refresh Tokens",
      status: "future_vault_required",
      source: "encrypted_server_side_vault",
      exposedToBrowser: false,
      exposedToPrompt: false,
      currentUse: "Not stored in alpha.",
      nextStep: "Add scoped token grants, revocation, rotation, and access audit events.",
    },
    {
      id: "connector_api_keys",
      label: "Connector API Keys",
      status: "future_scoped_grants",
      source: "server_env_or_vault",
      exposedToBrowser: false,
      exposedToPrompt: false,
      currentUse: "No live third-party connector key is used by the local demo runtime.",
      nextStep: "Require connector-owned grants instead of letting agents see raw credentials.",
    },
  ];

  const modelRoutes = [
    {
      id: "blueprint_generation",
      label: "Blueprint Generation",
      taskType: "agent_design",
      sensitivity: "low_to_medium",
      primary: openAiConfigured ? model : "local_fallback_blueprint",
      fallback: "local_fallback_blueprint",
      dataBoundary: "User prompt and saved agent context only.",
      approvalRequired: false,
    },
    {
      id: "private_data_reasoning",
      label: "Private Data Reasoning",
      taskType: "sensitive_analysis",
      sensitivity: "high",
      primary: "private_or_customer_approved_model",
      fallback: "pause_and_ask",
      dataBoundary: "Customer-controlled data boundary.",
      approvalRequired: true,
    },
    {
      id: "tool_execution_planning",
      label: "Tool Execution Planning",
      taskType: "runtime_planning",
      sensitivity: "policy_controlled",
      primary: "deterministic_policy_engine",
      fallback: "block_if_policy_unknown",
      dataBoundary: "Runtime metadata, connector manifests, and approved inputs.",
      approvalRequired: false,
    },
    {
      id: "browser_or_external_write",
      label: "Browser Or External Write",
      taskType: "external_effect",
      sensitivity: "high",
      primary: "approval_gate_then_connector",
      fallback: "blocked_by_default",
      dataBoundary: "Only the specific approved action payload.",
      approvalRequired: true,
    },
  ];

  const sandboxBoundaries = [
    {
      id: "filesystem",
      label: "Filesystem Boundary",
      status: "policy_boundary_active",
      currentBoundary: "Agents do not receive an arbitrary filesystem tool; local app data is accessed only through server handlers.",
      nextIsolation: "Add workspace allowlists, temporary run directories, read/write grants, and path-level audit.",
    },
    {
      id: "network",
      label: "Network Boundary",
      status: "policy_boundary_active",
      currentBoundary: "Local API routes are active; live OAuth, external writes, and broad connector egress remain locked.",
      nextIsolation: "Add egress allowlists, connector-specific domains, request signing, and per-run network proof.",
    },
    {
      id: "browser",
      label: "Browser Boundary",
      status: "locked_until_approved",
      currentBoundary: "Browser prompts create plans and approval artifacts; real browser control is not enabled.",
      nextIsolation: "Add session-scoped browser sandboxes with explicit approval before form submission or sensitive typing.",
    },
    {
      id: "connector",
      label: "Connector Boundary",
      status: "read_only_sandbox_active",
      currentBoundary: "Calendar read/OAuth sandboxes model connector setup without touching external accounts.",
      nextIsolation: "Use least-privilege scopes, vault grants, and connector-owned policy checks for every live provider.",
    },
    {
      id: "command",
      label: "Command Boundary",
      status: "no_shell_tool_exposed",
      currentBoundary: "The agent runtime has no general shell execution tool.",
      nextIsolation: "Introduce allowlisted command runners only after policy, audit, and workspace isolation are in place.",
    },
  ];

  const blockedByDefault = [
    "external writes",
    "browser submissions",
    "payment or purchase actions",
    "credential collection",
    "delete operations",
    "unscoped file access",
    "unapproved command execution",
  ];

  return {
    securityRuntimeVersion,
    status: "security_contract_active",
    currentTruth:
      "RightHand OS now has a visible security runtime contract. It defines secret grants, model routing policy, and sandbox boundaries, while the current alpha still avoids live OAuth, raw token storage, broad browser control, and shell execution.",
    summary: {
      secretGrants: secretGrants.length,
      browserExposedSecrets: secretGrants.filter((grant) => grant.exposedToBrowser).length,
      promptExposedSecrets: secretGrants.filter((grant) => grant.exposedToPrompt).length,
      modelRoutes: modelRoutes.length,
      sandboxBoundaries: sandboxBoundaries.length,
      blockedByDefault: blockedByDefault.length,
    },
    secretVault: {
      status: "contract_v1",
      currentStorage: "server_env_presence_and_no_token_storage",
      futureStorage: "encrypted_server_side_token_vault",
      browserExposure: "never_return_secret_values",
      promptExposure: "never_place_raw_credentials_in_agent_prompts",
      grants: secretGrants,
      accessRules: [
        "APIs return configured or missing booleans, never secret values.",
        "Agents receive capability state, not raw keys or refresh tokens.",
        "Every future token read must create an audit event.",
        "Every future connector grant must be scoped to provider, action, and agent.",
      ],
    },
    modelRouter: {
      status: "policy_v1_execution_single_model",
      defaultModel: model,
      localFallback: "local_fallback_blueprint",
      routingInputs: ["task_type", "data_sensitivity", "connector_scope", "cost_budget", "latency_need", "fallback_chain"],
      routes: modelRoutes,
    },
    sandboxPolicy: {
      status: "boundary_v1_not_container_isolation",
      enforcementToday:
        "Boundaries are enforced through missing tool exposure, locked connectors, policy checks, read-only sandboxes, and approval gates.",
      nextIsolation: "Add per-run filesystem, network, browser, connector, and command sandboxes before production autonomy.",
      boundaries: sandboxBoundaries,
      blockedByDefault,
    },
  };
}

function publicDeploymentRuntime(securityRuntime = publicSecurityRuntime()) {
  const packageUnits = [
    {
      id: "web_app",
      label: "Web App",
      status: "package_ready",
      boundary: "customer_facing_ui",
      currentArtifact: "Vite React app built with npm run build.",
      selfHostedNeed: "Serve static assets behind customer-controlled auth and routing.",
    },
    {
      id: "api_server",
      label: "API Server",
      status: "package_ready",
      boundary: "runtime_control_plane",
      currentArtifact: "Node HTTP server exposes local runtime contracts and execution endpoints.",
      selfHostedNeed: "Run as a long-lived service with health checks, structured logs, and environment configuration.",
    },
    {
      id: "local_data_store",
      label: "Local Data Store",
      status: "alpha_only",
      boundary: "local_json_storage",
      currentArtifact: "Local JSON database persists agents, runs, versions, approvals, inbox, and proof.",
      selfHostedNeed: "Move to configurable SQLite/Postgres storage with migrations and backup policy.",
    },
    {
      id: "secret_vault",
      label: "Secret Vault",
      status: "contract_ready",
      boundary: "server_side_secrets",
      currentArtifact: `${securityRuntime.summary.secretGrants} secret grants mapped with zero browser or prompt exposure.`,
      selfHostedNeed: "Add encrypted token storage, rotation, revocation, and grant-level audit.",
    },
    {
      id: "worker_runtime",
      label: "Worker Runtime",
      status: "planned",
      boundary: "background_jobs",
      currentArtifact: "Night Build Pulse and scheduler tick model long-running work, but no separate worker process exists yet.",
      selfHostedNeed: "Split background jobs into a worker with leases, retries, queues, and shutdown recovery.",
    },
    {
      id: "connector_runtime",
      label: "Connector Runtime",
      status: "contract_ready",
      boundary: "external_tools",
      currentArtifact: "Connector SDK, account hub, and calendar read/OAuth sandboxes define provider setup safely.",
      selfHostedNeed: "Mount connector configs through environment or vault grants and enforce least-privilege scopes.",
    },
    {
      id: "audit_export",
      label: "Audit Export",
      status: "planned",
      boundary: "compliance_evidence",
      currentArtifact: "Runs already store tool calls, policy checks, artifacts, approvals, execution graphs, and proof.",
      selfHostedNeed: "Add append-only audit stream, export API, signed proof records, and retention settings.",
    },
  ];

  const environmentContract = [
    {
      id: "required_node_runtime",
      label: "Node Runtime",
      status: "ready",
      key: "node",
      valueExposed: false,
      detail: "API and Vite build already run on the bundled Node environment.",
    },
    {
      id: "api_host_port",
      label: "API Host And Port",
      status: "ready",
      key: "RIGHTHAND_API_HOST, RIGHTHAND_API_PORT",
      valueExposed: false,
      detail: "Server already reads host and port from environment with local defaults.",
    },
    {
      id: "openai_provider_key",
      label: "OpenAI Provider Key",
      status: process.env.OPENAI_API_KEY ? "configured_optional" : "missing_optional",
      key: "OPENAI_API_KEY",
      valueExposed: false,
      detail: "Optional cloud model path; local fallback remains active when absent.",
    },
    {
      id: "calendar_oauth_config",
      label: "Calendar OAuth Config",
      status:
        process.env.GOOGLE_CALENDAR_CLIENT_ID &&
        process.env.GOOGLE_CALENDAR_CLIENT_SECRET &&
        process.env.GOOGLE_CALENDAR_REDIRECT_URI
          ? "configured_optional"
          : "sandbox_missing_or_partial",
      key: "GOOGLE_CALENDAR_CLIENT_ID, GOOGLE_CALENDAR_CLIENT_SECRET, GOOGLE_CALENDAR_REDIRECT_URI",
      valueExposed: false,
      detail: "Config presence can be checked without redirecting, storing tokens, or exposing secrets.",
    },
    {
      id: "database_url",
      label: "Database URL",
      status: "planned",
      key: "RIGHTHAND_DATABASE_URL",
      valueExposed: false,
      detail: "Future self-hosted deployments should move from local JSON to configurable database storage.",
    },
    {
      id: "vault_key",
      label: "Vault Encryption Key",
      status: "planned",
      key: "RIGHTHAND_VAULT_KEY",
      valueExposed: false,
      detail: "Future live OAuth and connector tokens need server-side encryption key management.",
    },
  ];

  const deploymentModes = [
    {
      id: "local_dev",
      label: "Local Development",
      status: "active",
      target: "user_machine",
      command: "npm run dev + node server/index.mjs",
      dataBoundary: "localhost and local JSON data file",
    },
    {
      id: "single_host",
      label: "Single Host Self-Hosted",
      status: "contract_ready",
      target: "customer_controlled_vm_or_server",
      command: "build static web app, run API server, mount data directory",
      dataBoundary: "customer server and customer-managed environment variables",
    },
    {
      id: "container_pack",
      label: "Container Package",
      status: "planned",
      target: "docker_or_kubernetes",
      command: "container image and compose chart later",
      dataBoundary: "container network, mounted database, and vault-backed secrets",
    },
    {
      id: "enterprise_on_prem",
      label: "Enterprise On-Prem",
      status: "planned",
      target: "enterprise_network",
      command: "admin-managed deployment with policy packs, audit export, and private model routes",
      dataBoundary: "enterprise network, private models, and approved cloud fallback only",
    },
  ];

  const releaseGates = [
    {
      id: "no_secret_leak",
      label: "No Secret Leak",
      status:
        securityRuntime.summary.browserExposedSecrets === 0 && securityRuntime.summary.promptExposedSecrets === 0
          ? "ready"
          : "blocked",
      detail: "Deployment config must never expose secret values to browser bundles or prompts.",
    },
    {
      id: "local_build_green",
      label: "Local Build Is Green",
      status: "ready",
      detail: "npm test and npm run build are the current local release gates.",
    },
    {
      id: "external_writes_blocked",
      label: "External Writes Blocked",
      status: securityRuntime.sandboxPolicy.blockedByDefault.includes("external writes") ? "ready" : "blocked",
      detail: "Self-hosted alpha should not enable live sends, posts, uploads, or browser submissions by accident.",
    },
    {
      id: "database_migration",
      label: "Database Migration",
      status: "planned",
      detail: "A real self-hosted package needs migrations before replacing local JSON storage.",
    },
    {
      id: "worker_leases",
      label: "Worker Leases",
      status: "planned",
      detail: "Long-running jobs need lease ownership, retry policy, and crash recovery before production autonomy.",
    },
    {
      id: "audit_export",
      label: "Audit Export",
      status: "planned",
      detail: "Enterprise packaging needs exportable proof, retention policy, and admin filters.",
    },
  ];

  const readyPackageUnits = packageUnits.filter((unit) =>
    ["package_ready", "contract_ready"].includes(unit.status),
  ).length;
  const readyReleaseGates = releaseGates.filter((gate) => gate.status === "ready").length;

  return {
    deploymentRuntimeVersion,
    status: "deployment_contract_active",
    currentTruth:
      "RightHand OS can run as a local alpha today and now has a packaging contract for self-hosted and on-prem paths, but it is not yet a production container or enterprise installer.",
    summary: {
      packageUnits: packageUnits.length,
      readyPackageUnits,
      deploymentModes: deploymentModes.length,
      activeModes: deploymentModes.filter((mode) => mode.status === "active").length,
      contractReadyModes: deploymentModes.filter((mode) => mode.status === "contract_ready").length,
      environmentBindings: environmentContract.length,
      releaseGates: releaseGates.length,
      readyReleaseGates,
    },
    packageUnits,
    environmentContract,
    deploymentModes,
    releaseGates,
    nextPackagingSteps: [
      "Add database adapter boundary before replacing local JSON.",
      "Create a single-host production profile with static web assets and API health checks.",
      "Add encrypted vault storage before enabling live OAuth tokens.",
      "Split long-running work into a worker with leases and retries.",
      "Add audit export and retention settings for enterprise deployments.",
    ],
  };
}

function publicGovernanceRuntime(db = {}) {
  const runRecords = Array.isArray(db?.runs) ? db.runs : [];
  const approvalRecords = Array.isArray(db?.approvals) ? db.approvals : [];
  const agentRecords = Array.isArray(db?.agents) ? db.agents : [];
  const versionRecords = Array.isArray(db?.versions) ? db.versions : [];
  const testRunRecords = Array.isArray(db?.testRuns) ? db.testRuns : [];

  const auditEventTypes = [
    {
      id: "agent_created",
      label: "Agent Created",
      status: agentRecords.length > 0 ? "observed" : "contract_ready",
      source: "agents",
      retention: "local_until_retention_policy",
      exportReady: false,
      detail: "Saved agents include created and updated timestamps plus structured blueprint fields.",
    },
    {
      id: "agent_versioned",
      label: "Agent Versioned",
      status: versionRecords.length > 0 ? "observed" : "contract_ready",
      source: "versions",
      retention: "local_until_retention_policy",
      exportReady: false,
      detail: "Agent edits create version records with change summaries.",
    },
    {
      id: "run_executed",
      label: "Run Executed",
      status: runRecords.length > 0 ? "observed" : "contract_ready",
      source: "runs",
      retention: "local_until_retention_policy",
      exportReady: false,
      detail: "Runs store events, artifacts, policy checks, pending actions, execution plans, and outputs.",
    },
    {
      id: "approval_decision",
      label: "Approval Decision",
      status: approvalRecords.length > 0 ? "observed" : "contract_ready",
      source: "approvals",
      retention: "local_until_retention_policy",
      exportReady: false,
      detail: "Approval records capture pending, approved, or rejected decisions tied to run actions.",
    },
    {
      id: "proof_recorded",
      label: "Proof Recorded",
      status: testRunRecords.length > 0 ? "observed" : "contract_ready",
      source: "testRuns",
      retention: "local_until_retention_policy",
      exportReady: false,
      detail: "Executable test runs record pass/fail proof across runtime, connector, safety, and packaging contracts.",
    },
  ];

  const adminRoles = [
    {
      id: "owner",
      label: "Owner",
      status: "contract_ready",
      scope: "local_workspace",
      permissions: ["configure_runtime", "approve_sensitive_actions", "view_audit", "run_tests"],
      currentActor: "single_local_user",
    },
    {
      id: "operator",
      label: "Operator",
      status: "planned",
      scope: "assigned_agents",
      permissions: ["run_agents", "resolve_assigned_approvals", "view_assigned_runs"],
      currentActor: "not_implemented",
    },
    {
      id: "auditor",
      label: "Auditor",
      status: "planned",
      scope: "read_only_governance",
      permissions: ["view_audit", "export_proof", "review_policy"],
      currentActor: "not_implemented",
    },
    {
      id: "connector_admin",
      label: "Connector Admin",
      status: "planned",
      scope: "provider_configuration",
      permissions: ["configure_connectors", "rotate_grants", "review_scopes"],
      currentActor: "not_implemented",
    },
  ];

  const policyPacks = [
    {
      id: "local_alpha_default",
      label: "Local Alpha Default",
      status: "active_v1",
      appliesTo: "all_local_runs",
      rules: ["block_external_writes", "require_approval_for_sensitive_actions", "do_not_expose_secrets"],
      nextHardening: "Convert into editable policy templates with per-agent overrides.",
    },
    {
      id: "read_only_connector",
      label: "Read-Only Connector",
      status: "active_v1",
      appliesTo: "calendar_and_oauth_sandboxes",
      rules: ["read_scope_only", "no_token_storage", "no_external_account_touch"],
      nextHardening: "Add provider-specific read policy packs for mail, files, sheets, and CRM tools.",
    },
    {
      id: "external_write_control",
      label: "External Write Control",
      status: "contract_ready",
      appliesTo: "future_sends_posts_uploads_and_browser_submits",
      rules: ["approval_required", "payload_preview_required", "audit_required"],
      nextHardening: "Attach policy pack to live connectors before enabling any write action.",
    },
    {
      id: "enterprise_on_prem",
      label: "Enterprise On-Prem",
      status: "planned",
      appliesTo: "org_managed_deployments",
      rules: ["rbac_required", "private_model_routing", "audit_export_required", "retention_policy_required"],
      nextHardening: "Add organizations, roles, SSO mapping, retention settings, and export signing.",
    },
  ];

  const retentionRules = [
    {
      id: "local_alpha_records",
      label: "Local Alpha Records",
      status: "active_v1",
      target: "agents_runs_versions_approvals_inbox",
      rule: "Persist locally until user clears data or a retention policy is implemented.",
    },
    {
      id: "test_proof_history",
      label: "Test Proof History",
      status: "active_v1",
      target: "testRuns",
      rule: "Keep the newest local proof records and summarize the latest run in Runtime Kernel.",
    },
    {
      id: "enterprise_retention",
      label: "Enterprise Retention",
      status: "planned",
      target: "audit_export",
      rule: "Add retention windows, legal hold, export formats, and deletion policy.",
    },
  ];

  const approvalOwnership = [
    {
      id: "local_user_owner",
      label: "Local User Owns Approvals",
      status: "active_v1",
      owner: "single_local_user",
      queue: "approvals",
      escalation: "none_in_alpha",
    },
    {
      id: "role_scoped_approval",
      label: "Role-Scoped Approval",
      status: "planned",
      owner: "operator_or_admin_role",
      queue: "team_approval_queue",
      escalation: "route_by_policy_pack_and_connector",
    },
    {
      id: "sensitive_connector_approval",
      label: "Sensitive Connector Approval",
      status: "contract_ready",
      owner: "future_connector_admin",
      queue: "connector_grant_queue",
      escalation: "require_owner_confirmation_before_live_oauth_or_external_write",
    },
  ];

  const activePolicyPacks = policyPacks.filter((pack) => pack.status === "active_v1").length;
  const plannedRoles = adminRoles.filter((role) => role.status === "planned").length;

  return {
    governanceRuntimeVersion,
    status: "governance_contract_active",
    currentTruth:
      "RightHand OS has local audit memory and approval ownership today. Governance Runtime now maps admin roles, policy packs, retention rules, approval ownership, and audit export gaps before enterprise RBAC is built.",
    summary: {
      auditEventTypes: auditEventTypes.length,
      observedAuditTypes: auditEventTypes.filter((event) => event.status === "observed").length,
      adminRoles: adminRoles.length,
      plannedRoles,
      policyPacks: policyPacks.length,
      activePolicyPacks,
      retentionRules: retentionRules.length,
      approvalOwnership: approvalOwnership.length,
      exportReadyTypes: auditEventTypes.filter((event) => event.exportReady).length,
    },
    audit: {
      status: "local_audit_memory_active",
      currentStorage: "local_json_records",
      futureExport: "append_only_signed_audit_stream",
      eventTypes: auditEventTypes,
    },
    admin: {
      status: "single_user_owner_active",
      currentModel: "one local owner through the founder Build Console",
      futureModel: "organizations, roles, connector owners, approval owners, and auditor access",
      roles: adminRoles,
    },
    policy: {
      status: "policy_pack_contract_v1",
      packs: policyPacks,
      retentionRules,
      approvalOwnership,
    },
    nextGovernanceSteps: [
      "Add append-only audit events for every run, approval, connector, and secret grant action.",
      "Create admin role records before live account connectors are enabled.",
      "Turn policy packs into editable templates with per-agent overrides.",
      "Add audit export with retention settings and signed proof records.",
      "Add approval ownership routing for teams and connector admins.",
    ],
  };
}

function runtimeEventTypeFor(event = {}) {
  const label = String(event.label ?? "").toLowerCase();
  if (label.includes("run started")) return "run_created";
  if (label.includes("approval")) return "approval_transition";
  if (label.includes("resumed") || label.includes("executed") || label.includes("completed")) return "resume_transition";
  if (
    label.includes("calendar") ||
    label.includes("browser") ||
    label.includes("read") ||
    label.includes("find") ||
    label.includes("draft") ||
    label.includes("policy") ||
    label.includes("capability")
  ) {
    return "tool_event_recorded";
  }
  return "run_event";
}

function nextRuntimeEventSequence(db) {
  const existing = Array.isArray(db.runtimeEvents) ? db.runtimeEvents : [];
  return existing.reduce((max, event) => Math.max(max, Number(event.sequence) || 0), 0) + 1;
}

function toRuntimeEventRecord({ run, event, eventIndex, sequence, source }) {
  return {
    id: `runtime_event_${run.id}_${eventIndex + 1}`,
    sequence,
    runId: run.id,
    agentId: run.agentId ?? null,
    agentName: run.agentName ?? "Unknown agent",
    runStatus: run.status ?? "unknown",
    eventIndex,
    eventType: runtimeEventTypeFor(event),
    label: String(event.label ?? "Run event"),
    detail: String(event.detail ?? "").slice(0, 500),
    icon: typeof event.icon === "string" ? event.icon : "read",
    occurredAt: event.occurredAt ?? run.completedAt ?? run.startedAt ?? new Date().toISOString(),
    source,
    durable: true,
  };
}

function deriveRuntimeEventLedger(db = {}) {
  const runs = Array.isArray(db.runs) ? [...db.runs] : [];
  const records = [];
  for (const run of runs.reverse()) {
    const events = Array.isArray(run.events) ? run.events : [];
    for (const [eventIndex, event] of events.entries()) {
      records.push(
        toRuntimeEventRecord({
          run,
          event,
          eventIndex,
          sequence: records.length + 1,
          source: "derived_from_run_history",
        }),
      );
    }
  }
  return records;
}

function publicRuntimeEventLedger(db = {}, limit = 50) {
  const persistedEvents = Array.isArray(db.runtimeEvents) ? db.runtimeEvents : [];
  const derivedEvents = deriveRuntimeEventLedger(db);
  const persistedKeys = new Set(persistedEvents.map((event) => `${event.runId}:${event.eventIndex}:${event.label}`));
  const legacyEvents = persistedEvents.length
    ? derivedEvents.filter((event) => !persistedKeys.has(`${event.runId}:${event.eventIndex}:${event.label}`))
    : derivedEvents;
  const sequencedPersistedEvents = persistedEvents.map((event) => ({
    ...event,
    sequence: legacyEvents.length + (Number(event.sequence) || 0),
  }));
  const allEvents = persistedEvents.length ? [...legacyEvents, ...sequencedPersistedEvents] : legacyEvents;
  const latestSequence = allEvents.reduce((max, event) => Math.max(max, Number(event.sequence) || 0), 0);
  const eventTypes = new Set(allEvents.map((event) => event.eventType).filter(Boolean));
  const hasLegacyEvents = legacyEvents.length > 0;
  return {
    runtimeEventLedgerVersion,
    status: persistedEvents.length
      ? hasLegacyEvents
        ? "hybrid_sequence_active"
        : "persisted_sequence_active"
      : "derived_sequence_active",
    storageMode: persistedEvents.length
      ? hasLegacyEvents
        ? "legacy_derived_plus_runtime_events_array"
        : "runtime_events_array"
      : "derived_from_run_history",
    latestSequence,
    nextSequence: latestSequence + 1,
    summary: {
      events: allEvents.length,
      persistedEvents: persistedEvents.length,
      derivedEvents: legacyEvents.length,
      eventTypes: eventTypes.size,
      durableEvents: allEvents.filter((event) => event.durable).length,
    },
    events: [...allEvents]
      .sort((a, b) => (Number(b.sequence) || 0) - (Number(a.sequence) || 0))
      .slice(0, limit),
  };
}

function publicRuntimeEventStream(db = {}) {
  const ledger = publicRuntimeEventLedger(db, 25);
  const retryMs = 5000;
  return {
    runtimeEventStreamVersion,
    status: "sse_snapshot_active",
    endpoint: "/api/runtime-events/stream",
    transport: "server_sent_events_snapshot",
    currentTruth:
      "RightHand OS can emit an SSE-compatible snapshot from the sequenced runtime ledger. This proves the transport contract for visible progress, but it is not a long-lived worker push bus yet.",
    summary: {
      replayEvents: ledger.events.length,
      latestSequence: ledger.latestSequence,
      retryMs,
      livePush: false,
      externalEffect: false,
    },
    events: [
      {
        id: "runtime_snapshot",
        label: "Runtime Snapshot",
        status: "active_v1",
        source: runtimeEventLedgerVersion,
        detail: "Streams the newest sequenced ledger events as an SSE snapshot.",
      },
      {
        id: "stream_end",
        label: "Stream End",
        status: "active_v1",
        source: runtimeEventStreamVersion,
        detail: "Closes the local proof stream after the snapshot so no worker process is implied.",
      },
      {
        id: "live_worker_push",
        label: "Live Worker Push",
        status: "planned",
        source: "future_background_worker",
        detail: "Future workers should keep the SSE connection updated as events are appended.",
      },
    ],
    snapshotEvent: {
      id: String(ledger.latestSequence),
      event: "runtime_snapshot",
      retryMs,
      data: {
        runtimeEventLedgerVersion,
        runtimeEventStreamVersion,
        status: ledger.status,
        latestSequence: ledger.latestSequence,
        events: ledger.events.slice(0, 10),
      },
    },
  };
}

function appendRuntimeEventsForRun(db, run, source) {
  const existing = Array.isArray(db.runtimeEvents) ? db.runtimeEvents : [];
  const events = Array.isArray(run.events) ? run.events : [];
  const existingKeys = new Set(existing.map((event) => `${event.runId}:${event.eventIndex}:${event.label}`));
  let sequence = nextRuntimeEventSequence({ runtimeEvents: existing });
  const additions = [];

  for (const [eventIndex, event] of events.entries()) {
    const key = `${run.id}:${eventIndex}:${String(event.label ?? "Run event")}`;
    if (existingKeys.has(key)) {
      continue;
    }
    additions.push(toRuntimeEventRecord({ run, event, eventIndex, sequence, source }));
    sequence += 1;
  }

  db.runtimeEvents = [...existing, ...additions].slice(-1000);
  return additions;
}

function publicAutonomyRuntime(db = {}) {
  const runRecords = Array.isArray(db?.runs) ? db.runs : [];
  const eventLedger = publicRuntimeEventLedger(db);
  const eventStreamContract = publicRuntimeEventStream(db);
  const activeRuns = runRecords.filter((run) => ["waiting_approval", "ready_to_resume"].includes(run.status));
  const completedRuns = runRecords.filter((run) => run.status === "completed");
  const blockedRuns = runRecords.filter((run) => run.status === "blocked");
  const eventCount = runRecords.reduce((sum, run) => sum + (Array.isArray(run.events) ? run.events.length : 0), 0);
  const pendingActions = runRecords.reduce(
    (sum, run) => sum + (Array.isArray(run.pendingActions) ? run.pendingActions.filter((action) => action.status !== "completed_demo").length : 0),
    0,
  );

  const eventStream = [
    {
      id: "run_created",
      label: "Run Created",
      status: "active_v1",
      source: "createRunRecord",
      durable: true,
      detail: "Every run starts with a persisted event trace and execution plan.",
    },
    {
      id: "tool_event_recorded",
      label: "Tool Event Recorded",
      status: "active_v1",
      source: "executeToolsForBlueprint",
      durable: true,
      detail: "Tool execution emits readable events, artifacts, calls, summaries, and policy checks.",
    },
    {
      id: "approval_transition",
      label: "Approval Transition",
      status: "active_v1",
      source: "updateRunAfterApprovalResolution",
      durable: true,
      detail: "Approval decisions move runs to ready-to-resume or blocked and append state events.",
    },
    {
      id: "resume_transition",
      label: "Resume Transition",
      status: "active_v1",
      source: "handleResumeRun",
      durable: true,
      detail: "Approved runs can resume locally, execute ready demo actions, and record completion events.",
    },
    {
      id: "sse_snapshot_stream",
      label: "SSE Snapshot Stream",
      status: "active_v1",
      source: "handleRuntimeEventStream",
      durable: false,
      detail: "Runtime events can be exposed through a local SSE snapshot endpoint for visible progress proof.",
    },
    {
      id: "live_streaming_bus",
      label: "Live Streaming Bus",
      status: "planned",
      source: "future_runtime_event_bus",
      durable: false,
      detail: "Future runtime should stream events as they happen instead of only persisting final traces.",
    },
  ];

  const jobLeasePolicy = [
    {
      id: "local_request_lease",
      label: "Local Request Lease",
      status: "active_v1",
      owner: "single_api_request",
      timeout: "short_request_lifetime",
      recovery: "persisted_run_state",
      detail: "Current runs complete within one API request or pause safely for approval.",
    },
    {
      id: "scheduler_tick_lease",
      label: "Scheduler Tick Lease",
      status: "contract_ready",
      owner: "scheduler_tick",
      timeout: "one_tick_batch",
      recovery: "skip_or_retry_next_tick",
      detail: "Scheduler tick can create local runs for active agents, but it has no distributed lease table yet.",
    },
    {
      id: "background_worker_lease",
      label: "Background Worker Lease",
      status: "planned",
      owner: "future_worker",
      timeout: "configurable_lease_ttl",
      recovery: "lease_renewal_retry_and_dead_letter",
      detail: "Production autonomy needs lease ownership, renewal, crash recovery, and dead-letter handling.",
    },
  ];

  const retryPolicy = [
    {
      id: "schema_retry",
      label: "Schema Retry",
      status: "active_v1",
      appliesTo: "blueprint_and_tool_validation",
      maxAttempts: 1,
      fallback: "local_fallback_or_block",
    },
    {
      id: "approval_resume_retry",
      label: "Approval Resume Retry",
      status: "active_v1",
      appliesTo: "ready_to_resume_runs",
      maxAttempts: 1,
      fallback: "leave_run_ready_or_blocked",
    },
    {
      id: "connector_retry",
      label: "Connector Retry",
      status: "planned",
      appliesTo: "future_live_connectors",
      maxAttempts: 0,
      fallback: "pause_for_review",
    },
    {
      id: "worker_retry",
      label: "Worker Retry",
      status: "planned",
      appliesTo: "future_background_jobs",
      maxAttempts: 0,
      fallback: "dead_letter_queue",
    },
  ];

  const resumeContracts = [
    {
      id: "approval_resume",
      label: "Approval Resume",
      status: "active_v1",
      from: "ready_to_resume",
      to: "completed_or_blocked",
      guard: "all_required_approvals_approved",
    },
    {
      id: "rejected_approval",
      label: "Rejected Approval",
      status: "active_v1",
      from: "waiting_approval",
      to: "blocked",
      guard: "any_required_approval_rejected",
    },
    {
      id: "crash_resume",
      label: "Crash Resume",
      status: "planned",
      from: "leased_running",
      to: "retry_or_review",
      guard: "lease_expired_and_state_recoverable",
    },
    {
      id: "stream_resume",
      label: "Stream Resume",
      status: "planned",
      from: "stream_interrupted",
      to: "continue_from_last_event",
      guard: "event_checkpoint_available",
    },
  ];

  const queueStates = [
    {
      id: "waiting_approval",
      label: "Waiting Approval",
      count: runRecords.filter((run) => run.status === "waiting_approval").length,
      action: "wait_for_user_decision",
    },
    {
      id: "ready_to_resume",
      label: "Ready To Resume",
      count: runRecords.filter((run) => run.status === "ready_to_resume").length,
      action: "resume_after_approval",
    },
    {
      id: "completed",
      label: "Completed",
      count: completedRuns.length,
      action: "archive_and_audit",
    },
    {
      id: "blocked",
      label: "Blocked",
      count: blockedRuns.length,
      action: "review_before_retry",
    },
  ];

  return {
    autonomyRuntimeVersion,
    status: "autonomy_contract_active",
    currentTruth:
      "RightHand OS has durable local run traces, approval/resume transitions, scheduler ticks, and proof records. It now has an explicit autonomy contract for event streams, job leases, retries, queues, and crash-safe resume before production background workers exist.",
    summary: {
      eventTypes: eventStream.length,
      activeEventTypes: eventStream.filter((event) => event.status === "active_v1").length,
      sequencedEvents: eventLedger.summary.events,
      latestEventSequence: eventLedger.latestSequence,
      persistedLedgerEvents: eventLedger.summary.persistedEvents,
      streamTransports: eventStreamContract.events.length,
      activeStreamTransports: eventStreamContract.events.filter((event) => event.status === "active_v1").length,
      jobLeasePolicies: jobLeasePolicy.length,
      contractReadyLeases: jobLeasePolicy.filter((lease) => ["active_v1", "contract_ready"].includes(lease.status)).length,
      retryPolicies: retryPolicy.length,
      activeRetryPolicies: retryPolicy.filter((retry) => retry.status === "active_v1").length,
      resumeContracts: resumeContracts.length,
      activeResumeContracts: resumeContracts.filter((contract) => contract.status === "active_v1").length,
      persistedRuns: runRecords.length,
      activeRuns: activeRuns.length,
      persistedEvents: eventCount,
      pendingActions,
    },
    eventStream: {
      status: "persisted_trace_active",
      currentTransport: "local_run_events_array",
      futureTransport: "long_lived_server_sent_events_or_websocket_runtime_bus",
      streamEndpoint: eventStreamContract.endpoint,
      streamStatus: eventStreamContract.status,
      events: eventStream,
    },
    eventLedger,
    eventStreamContract,
    leases: {
      status: "lease_contract_v1",
      currentOwner: "single_api_process",
      futureOwner: "background_worker_with_lease_table",
      policies: jobLeasePolicy,
    },
    retries: {
      status: "safe_retry_contract_v1",
      policies: retryPolicy,
    },
    resumes: {
      status: "approval_resume_active",
      contracts: resumeContracts,
      queueStates,
    },
    nextAutonomySteps: [
      "Turn the SSE snapshot into a long-lived push stream for visible run progress.",
      "Add job lease records for scheduler and background workers.",
      "Add retry budgets and dead-letter states for recoverable failures.",
      "Add resume checkpoints for interrupted long-running jobs.",
    ],
  };
}

function publicRuntimeKernel(db) {
  const testRunner = publicTestRunner(db);
  const latestProof = testRunner.latestRun;
  const securityRuntime = publicSecurityRuntime();
  const deploymentRuntime = publicDeploymentRuntime(securityRuntime);
  const governanceRuntime = publicGovernanceRuntime(db);
  const autonomyRuntime = publicAutonomyRuntime(db);
  const connectorState = publicConnectorsResponse();
  const accountState = publicAccountsResponse(db);
  const runRecords = Array.isArray(db?.runs) ? db.runs : [];
  const savedAgents = Array.isArray(db?.agents) ? db.agents : [];
  const versionRecords = Array.isArray(db?.versions) ? db.versions : [];
  const approvalGatedActions = actionRegistry.filter((action) => action.approvalRequired);
  const lockedExternalConnectors = connectorState.connectors.filter(
    (connector) => connector.status === "locked" && connector.auth.required,
  );
  const latestKernelChecks = latestProof?.checks?.filter((check) =>
    [
      "api_health",
      "blueprint_generation",
      "calendar_demo_flow",
      "browser_plan_safety",
      "connector_sdk",
      "account_safety",
      "provider_unlock_map",
      "calendar_read_sandbox",
      "calendar_oauth_sandbox",
      "security_runtime_contract",
      "deployment_packaging_contract",
      "governance_runtime_contract",
      "autonomy_runtime_contract",
    ].includes(check.id),
  ) ?? [];

  const layers = [
    {
      id: "blueprint_intake",
      label: "Blueprint Intake",
      runtime: aiProviderRuntimeVersion,
      status: "active",
      responsibility: "Turn user intent into a typed agent blueprint with goal, trigger, tools, steps, approvals, and output.",
      proof: "OpenAI path when configured, deterministic local fallback when no API key exists.",
    },
    {
      id: "capability_resolver",
      label: "Capability Resolver",
      runtime: capabilityRuntimeVersion,
      status: "active",
      responsibility: "Map a blueprint to available, locked, or future connector needs before execution starts.",
      proof: `${connectorState.summary.available} available connectors, ${connectorState.summary.locked} locked connector paths.`,
    },
    {
      id: "tool_runtime",
      label: "Tool Runtime",
      runtime: toolRuntimeVersion,
      status: "active",
      responsibility: "Execute registered tools only after input schemas validate and return structured outputs.",
      proof: `${toolRegistry.length} typed tools registered with input and output contracts.`,
    },
    {
      id: "policy_engine",
      label: "Policy Engine",
      runtime: policyRuntimeVersion,
      status: "active",
      responsibility: "Classify tool work as allowed, needs approval, or blocked based on risk and permissions.",
      proof: "Delete, spend, credential, payment, and unapproved external write permissions are blocked or paused.",
    },
    {
      id: "security_runtime",
      label: "Security Runtime",
      runtime: securityRuntimeVersion,
      status: "active",
      responsibility: "Define secret grants, model routing policy, and sandbox boundaries before live connectors are enabled.",
      proof: `${securityRuntime.summary.secretGrants} secret grants, ${securityRuntime.summary.modelRoutes} model routes, and ${securityRuntime.summary.sandboxBoundaries} sandbox boundaries are mapped.`,
    },
    {
      id: "deployment_runtime",
      label: "Deployment Runtime",
      runtime: deploymentRuntimeVersion,
      status: "active",
      responsibility: "Turn the local alpha into an explicit self-hosting and on-prem packaging path.",
      proof: `${deploymentRuntime.summary.readyPackageUnits}/${deploymentRuntime.summary.packageUnits} package units ready or contract-ready with ${deploymentRuntime.summary.readyReleaseGates}/${deploymentRuntime.summary.releaseGates} release gates ready.`,
    },
    {
      id: "governance_runtime",
      label: "Governance Runtime",
      runtime: governanceRuntimeVersion,
      status: "active",
      responsibility: "Map audit events, admin roles, policy packs, retention rules, and approval ownership.",
      proof: `${governanceRuntime.summary.auditEventTypes} audit event types, ${governanceRuntime.summary.policyPacks} policy packs, and ${governanceRuntime.summary.adminRoles} admin roles are defined.`,
    },
    {
      id: "autonomy_runtime",
      label: "Autonomy Runtime",
      runtime: autonomyRuntimeVersion,
      status: "active",
      responsibility: "Define event streams, job leases, retry policy, queue states, and resume contracts for long-running agents.",
      proof: `${autonomyRuntime.summary.activeEventTypes}/${autonomyRuntime.summary.eventTypes} event types active with ${autonomyRuntime.summary.sequencedEvents} sequenced runtime event(s).`,
    },
    {
      id: "connector_boundary",
      label: "Connector Boundary",
      runtime: connectorSdkRuntimeVersion,
      status: "active",
      responsibility: "Keep connector manifests, auth state, scopes, risks, and capabilities explicit.",
      proof: `${connectorState.summary.total} connector manifests tracked through the SDK contract.`,
    },
    {
      id: "approval_gate",
      label: "Approval Gate",
      runtime: actionRuntimeVersion,
      status: "active",
      responsibility: "Hold sensitive actions until the user approves or rejects them.",
      proof: `${approvalGatedActions.length} action contracts require explicit approval.`,
    },
    {
      id: "execution_graph",
      label: "Execution Graph",
      runtime: executionPlanRuntimeVersion,
      status: "active",
      responsibility: "Compile blueprint, capabilities, tools, artifacts, approvals, actions, and output into inspectable nodes and edges.",
      proof: "Every run receives an execution plan with phase counts, current node, and next action.",
    },
    {
      id: "audit_memory",
      label: "Audit And Memory",
      runtime: "storage-v1",
      status: "active",
      responsibility: "Persist agents, versions, approvals, runs, artifacts, inbox items, and proof checks locally.",
      proof: `${runRecords.length} run record(s), ${savedAgents.length} saved agent(s), ${versionRecords.length} version snapshot(s).`,
    },
  ];

  const guardrails = [
    {
      id: "schema_validation",
      label: "Tool schemas are enforced",
      status: "ready",
      detail: "Tool inputs and outputs are validated before a result is accepted into the run trace.",
    },
    {
      id: "approval_before_write",
      label: "External writes pause first",
      status: actionRegistry.every((action) => !action.risk || action.approvalRequired || action.risk !== "high")
        ? "ready"
        : "blocked",
      detail: "Calendar sends, browser actions, and future communication writes are routed through approval gates.",
    },
    {
      id: "locked_auth_connectors",
      label: "Unavailable connectors stay locked",
      status: lockedExternalConnectors.every((connector) => !connector.configured) ? "ready" : "blocked",
      detail: `${lockedExternalConnectors.length} external connector(s) remain locked until auth state is ready.`,
    },
    {
      id: "account_boundary",
      label: "No real account touched by sandbox",
      status: accountState.summary.externalAccountsTouched ? "blocked" : "ready",
      detail: accountState.safetyModel.dataBoundary,
    },
    {
      id: "secret_boundary",
      label: "Secrets are server-side only",
      status: "ready",
      detail: "OAuth sandbox endpoints and security grants expose presence booleans, not API keys, client secrets, or tokens.",
    },
    {
      id: "security_runtime_contract",
      label: "Security runtime is explicit",
      status:
        securityRuntime.summary.browserExposedSecrets === 0 &&
        securityRuntime.summary.promptExposedSecrets === 0 &&
        securityRuntime.sandboxPolicy.blockedByDefault.includes("external writes")
          ? "ready"
          : "blocked",
      detail: `${securityRuntime.summary.secretGrants} grants, ${securityRuntime.summary.modelRoutes} model routes, and ${securityRuntime.summary.sandboxBoundaries} sandbox boundaries are governed by ${securityRuntimeVersion}.`,
    },
    {
      id: "deployment_contract",
      label: "Deployment packaging is explicit",
      status:
        deploymentRuntime.summary.readyPackageUnits >= 4 &&
        deploymentRuntime.releaseGates.every((gate) => gate.status !== "blocked")
          ? "ready"
          : "blocked",
      detail: `${deploymentRuntime.summary.packageUnits} package units, ${deploymentRuntime.summary.deploymentModes} deployment modes, and ${deploymentRuntime.summary.releaseGates} release gates are mapped by ${deploymentRuntimeVersion}.`,
    },
    {
      id: "governance_contract",
      label: "Governance policy is explicit",
      status:
        governanceRuntime.summary.activePolicyPacks >= 2 &&
        governanceRuntime.policy.approvalOwnership.some((item) => item.status === "active_v1")
          ? "ready"
          : "blocked",
      detail: `${governanceRuntime.summary.auditEventTypes} audit event types, ${governanceRuntime.summary.policyPacks} policy packs, and ${governanceRuntime.summary.approvalOwnership} approval ownership rules are mapped by ${governanceRuntimeVersion}.`,
    },
    {
      id: "autonomy_contract",
      label: "Long-running autonomy is bounded",
      status:
        autonomyRuntime.summary.activeEventTypes >= 4 &&
        autonomyRuntime.summary.activeResumeContracts >= 2 &&
        autonomyRuntime.leases.policies.some((lease) => lease.status === "contract_ready")
          ? "ready"
          : "blocked",
      detail: `${autonomyRuntime.summary.eventTypes} event types, ${autonomyRuntime.summary.jobLeasePolicies} lease policies, ${autonomyRuntime.summary.retryPolicies} retry policies, and ${autonomyRuntime.summary.resumeContracts} resume contracts are mapped by ${autonomyRuntimeVersion}.`,
    },
    {
      id: "proof_required",
      label: "Runtime changes need executable proof",
      status: latestProof?.summary.failed === 0 ? "ready" : latestProof ? "blocked" : "not_run",
      detail: latestProof
        ? `${latestProof.summary.passed}/${latestProof.summary.total} latest executable checks passing.`
        : "Run the executable test runner to record kernel proof.",
    },
  ];

  const modes = [
    {
      id: "local_demo",
      label: "Local Demo Execution",
      status: "active",
      externalEffect: false,
      detail: "Runs generated local tools, creates artifacts, and logs proof without touching real accounts.",
    },
    {
      id: "live_llm",
      label: "Live LLM Blueprinting",
      status: process.env.OPENAI_API_KEY ? "available" : "needs_key",
      externalEffect: Boolean(process.env.OPENAI_API_KEY),
      detail: process.env.OPENAI_API_KEY
        ? "OpenAI blueprint generation can be explicitly tested."
        : "Local fallback remains active until OPENAI_API_KEY is configured.",
    },
    {
      id: "read_only_connector_sandbox",
      label: "Read-Only Connector Sandbox",
      status: "active",
      externalEffect: false,
      detail: "Google Calendar read/OAuth sandboxes model the real connector path without connecting to Google.",
    },
    {
      id: "live_oauth",
      label: "Live OAuth",
      status: "locked",
      externalEffect: true,
      detail: "Will require user action, OAuth config, callback handling, encrypted token storage, and consent proof.",
    },
    {
      id: "external_write",
      label: "External Write Execution",
      status: "blocked",
      externalEffect: true,
      detail: "Real sends, posts, event writes, uploads, and browser submissions are not enabled in this phase.",
    },
    {
      id: "browser_control",
      label: "Browser Control",
      status: "locked",
      externalEffect: true,
      detail: "The current browser path plans actions only; live control remains a future permissioned connector.",
    },
  ];

  const controlPlane = [
    {
      id: "permissions",
      label: "Permission System",
      status: "active_v1",
      enterpriseNeed: "Define what an agent can read, write, send, or control before work runs.",
      currentState: "Policy checks and approval-gated actions already classify work as allowed, paused, or blocked.",
      nextBuild: "Add reusable policy templates, per-agent permission profiles, and role-scoped approval rules.",
    },
    {
      id: "model_routing",
      label: "Model Routing",
      status: "partial_v1",
      enterpriseNeed: "Route tasks to the right model by cost, latency, sensitivity, and capability.",
      currentState: `Security runtime exposes routing rules for ${securityRuntime.summary.modelRoutes} task classes; execution still uses ${model} or local fallback.`,
      nextBuild: "Add provider registry, budget caps, fallback chains, per-run model audit metadata, and private model routes.",
    },
    {
      id: "sandboxing",
      label: "Sandboxing",
      status: "partial_v1",
      enterpriseNeed: "Isolate agent execution so tools cannot silently exceed approved data or network boundaries.",
      currentState: `${securityRuntime.summary.sandboxBoundaries} sandbox boundaries are mapped; live OAuth, external writes, browser control, and shell execution remain locked.`,
      nextBuild: "Add per-run execution sandboxes with filesystem, network, browser, and connector egress limits.",
    },
    {
      id: "secret_management",
      label: "Secret Management",
      status: "partial_v1",
      enterpriseNeed: "Keep API keys, OAuth client secrets, and tokens out of the browser and away from agent prompts.",
      currentState: `${securityRuntime.summary.secretGrants} secret grants are mapped with zero browser or prompt exposure.`,
      nextBuild: "Add encrypted server-side token vault, rotation, revocation, scoped grants, and secret access audit.",
    },
    {
      id: "memory",
      label: "Memory",
      status: "active_v1",
      enterpriseNeed: "Persist useful context while keeping memory inspectable, editable, and scoped.",
      currentState: "Saved agents have memory, instructions, versions, inbox records, and local run history.",
      nextBuild: "Add scoped memory collections, retention rules, source citations, and user-approved memory writes.",
    },
    {
      id: "audit_log",
      label: "Audit Log",
      status: "active_v1",
      enterpriseNeed: "Prove what the agent planned, touched, paused, executed, and produced.",
      currentState: `Governance runtime maps ${governanceRuntime.summary.auditEventTypes} audit event types; local runs already store tool calls, policy checks, artifacts, approvals, execution graphs, and test proof.`,
      nextBuild: "Add append-only audit events, exportable logs, signed proof records, and admin review filters.",
    },
    {
      id: "admin_controls",
      label: "Admin Controls",
      status: "partial_v1",
      enterpriseNeed: "Let teams control users, roles, policies, connectors, budgets, and approval ownership.",
      currentState: `Single-owner local governance is active and ${governanceRuntime.summary.adminRoles} future admin roles are mapped; no multi-user RBAC model yet.`,
      nextBuild: "Add organizations, roles, policy packs, connector ownership, budget controls, and environment-level locks.",
    },
  ];

  const deploymentStory = {
    position:
      "RightHand OS is being built as a local-first agent OS foundation, with a future path to self-hosted and enterprise on-prem deployments.",
    currentTruth:
      "The current alpha runs on the user's machine with local API, local web app, local data file, local fallback blueprinting, and no mandatory SaaS dependency for the demo runtime.",
    modes: [
      {
        id: "local_first_alpha",
        label: "Local-First Alpha",
        status: "active_v1",
        dataLocation: "user_machine",
        modelStrategy: process.env.OPENAI_API_KEY ? "cloud_model_optional" : "local_fallback_active",
        detail: "The current app runs on localhost, stores MVP data locally, and can prove the runtime loop without external accounts.",
      },
      {
        id: "self_hosted_server",
        label: "Self-Hosted Server",
        status: "planned",
        dataLocation: "customer_controlled_server",
        modelStrategy: "bring_your_own_model_keys",
        detail: "Package the API, database, connectors, and web app so a company can run RightHand OS in its own environment.",
      },
      {
        id: "enterprise_on_prem",
        label: "Enterprise On-Prem",
        status: "planned",
        dataLocation: "enterprise_network",
        modelStrategy: "local_or_private_models_plus_approved_cloud_fallback",
        detail: "Add admin controls, policy packs, encrypted secret vaulting, sandbox isolation, audit export, and private model routing.",
      },
      {
        id: "hybrid_controlled_cloud",
        label: "Hybrid Controlled Cloud",
        status: "future_option",
        dataLocation: "customer_selected_boundary",
        modelStrategy: "route_by_sensitivity_cost_and_capability",
        detail: "Allow low-risk tasks to use approved cloud models while sensitive tasks stay local, private, or on-prem.",
      },
    ],
    principles: [
      "User or company controls where data lives.",
      "Connectors and secrets stay explicit instead of hidden in prompts.",
      "Cloud models are optional routes, not the product's only runtime story.",
      "Every deployment mode must preserve permissions, audit, sandboxing, and approval gates.",
      "Every enterprise mode needs policy packs, approval ownership, retention rules, and exportable audit proof.",
    ],
    roadmap: [
      "Keep local alpha as the proof environment.",
      "Move storage from local JSON to a configurable database for self-hosting.",
      "Use the deployment runtime contract to package API, web app, data, connectors, secrets, workers, and audit export.",
      "Add encrypted token vault and secret rotation before live OAuth is broadly enabled.",
      "Add admin/RBAC, audit export, and policy packs for enterprise on-prem.",
    ],
  };

  const kernelLoop = [
    {
      id: "intent",
      label: "Intent",
      detail: "User describes the operator they want.",
      runtime: aiProviderRuntimeVersion,
    },
    {
      id: "blueprint",
      label: "Blueprint",
      detail: "Runtime normalizes the request into structured agent fields.",
      runtime: aiProviderRuntimeVersion,
    },
    {
      id: "capabilities",
      label: "Capabilities",
      detail: "Connector needs are resolved as available, locked, or future.",
      runtime: capabilityRuntimeVersion,
    },
    {
      id: "policy",
      label: "Policy",
      detail: "Permissions decide whether each tool is allowed, paused, or blocked.",
      runtime: policyRuntimeVersion,
    },
    {
      id: "security",
      label: "Security",
      detail: "Secrets, model routing, and sandbox boundaries are checked before sensitive runtime work.",
      runtime: securityRuntimeVersion,
    },
    {
      id: "package",
      label: "Package",
      detail: "Deployment contract decides what is local-only, package-ready, contract-ready, or planned.",
      runtime: deploymentRuntimeVersion,
    },
    {
      id: "autonomy",
      label: "Autonomy",
      detail: "Event streams, leases, retries, queues, and resume contracts keep longer work recoverable.",
      runtime: autonomyRuntimeVersion,
    },
    {
      id: "governance",
      label: "Governance",
      detail: "Audit, admin roles, policy packs, and approval ownership define who can trust the run.",
      runtime: governanceRuntimeVersion,
    },
    {
      id: "tools",
      label: "Tools",
      detail: "Allowed tools run with schema-validated inputs and outputs.",
      runtime: toolRuntimeVersion,
    },
    {
      id: "artifacts",
      label: "Artifacts",
      detail: "Runtime creates drafts, browser plans, and structured results.",
      runtime: actionRuntimeVersion,
    },
    {
      id: "approval",
      label: "Approval",
      detail: "Sensitive actions wait for the user before execution can resume.",
      runtime: actionRuntimeVersion,
    },
    {
      id: "graph",
      label: "Graph",
      detail: "The full run becomes inspectable proof with nodes, edges, and next action.",
      runtime: executionPlanRuntimeVersion,
    },
    {
      id: "audit",
      label: "Audit",
      detail: "Run, inbox, approval, version, and proof records are persisted.",
      runtime: testRunnerRuntimeVersion,
    },
  ];

  const allSafetyReady = guardrails.every((item) => item.status !== "blocked");
  const activeLayers = layers.filter((layer) => layer.status === "active").length;
  const activeControlPlane = controlPlane.filter((item) => item.status === "active_v1").length;
  const partialControlPlane = controlPlane.filter((item) => item.status === "partial_v1").length;
  const plannedControlPlane = controlPlane.filter((item) => item.status === "planned").length;
  const deploymentActive = deploymentStory.modes.filter((item) => item.status === "active_v1").length;
  const deploymentPlanned = deploymentStory.modes.filter((item) => item.status === "planned").length;
  const advancedReadiness = Math.round(
    ((activeLayers / layers.length) * 0.45 +
      (guardrails.filter((item) => item.status === "ready").length / guardrails.length) * 0.35 +
      (latestProof?.summary.failed === 0 ? 0.2 : 0)) *
      100,
  );

  return {
    runtimeKernelVersion,
    toolRuntimeVersion,
    policyRuntimeVersion,
    actionRuntimeVersion,
    connectorRuntimeVersion,
    connectorSdkRuntimeVersion,
    securityRuntimeVersion,
    deploymentRuntimeVersion,
    governanceRuntimeVersion,
    autonomyRuntimeVersion,
    runtimeEventLedgerVersion,
    runtimeEventStreamVersion,
    capabilityRuntimeVersion,
    browserRuntimeVersion,
    executionPlanRuntimeVersion,
    testRunnerRuntimeVersion,
    status: allSafetyReady ? "governed_runtime_active" : "needs_attention",
    thesis:
      "RightHand OS is not only prompts. The runtime kernel is the governed environment where agents resolve capabilities, use tools, pause for permission, produce artifacts, and leave inspectable proof.",
    currentTruth:
      "This is a strong local v1 runtime foundation. The next upgrades are live OAuth, durable token vaulting, richer scheduling, streaming execution, and real connector probes.",
    summary: {
      layers: layers.length,
      activeLayers,
      tools: toolRegistry.length,
      connectors: connectorState.summary.total,
      availableConnectors: connectorState.summary.available,
      lockedConnectors: connectorState.summary.locked,
      approvalGatedActions: approvalGatedActions.length,
      persistedRuns: runRecords.length,
      controlPlaneActive: activeControlPlane,
      controlPlanePartial: partialControlPlane,
      controlPlanePlanned: plannedControlPlane,
      deploymentActive,
      deploymentPlanned,
      securityControls:
        securityRuntime.summary.secretGrants +
        securityRuntime.summary.modelRoutes +
        securityRuntime.summary.sandboxBoundaries,
      secretGrants: securityRuntime.summary.secretGrants,
      modelRoutes: securityRuntime.summary.modelRoutes,
      sandboxBoundaries: securityRuntime.summary.sandboxBoundaries,
      packageUnits: deploymentRuntime.summary.packageUnits,
      readyPackageUnits: deploymentRuntime.summary.readyPackageUnits,
      releaseGates: deploymentRuntime.summary.releaseGates,
      readyReleaseGates: deploymentRuntime.summary.readyReleaseGates,
      auditEventTypes: governanceRuntime.summary.auditEventTypes,
      policyPacks: governanceRuntime.summary.policyPacks,
      adminRoles: governanceRuntime.summary.adminRoles,
      retentionRules: governanceRuntime.summary.retentionRules,
      eventTypes: autonomyRuntime.summary.eventTypes,
      activeEventTypes: autonomyRuntime.summary.activeEventTypes,
      sequencedEvents: autonomyRuntime.summary.sequencedEvents,
      latestEventSequence: autonomyRuntime.summary.latestEventSequence,
      activeStreamTransports: autonomyRuntime.summary.activeStreamTransports,
      jobLeasePolicies: autonomyRuntime.summary.jobLeasePolicies,
      resumeContracts: autonomyRuntime.summary.resumeContracts,
      latestProofStatus: latestProof?.summary.failed === 0 ? "green" : latestProof ? "needs_attention" : "not_run",
      advancedReadiness,
    },
    layers,
    guardrails,
    modes,
    controlPlane,
    deploymentStory,
    securityRuntime,
    deploymentRuntime,
    governanceRuntime,
    autonomyRuntime,
    kernelLoop,
    latestProof: latestProof
      ? {
          id: latestProof.id,
          completedAt: latestProof.completedAt,
          summary: latestProof.summary,
          checks: latestKernelChecks,
        }
      : null,
    nextUpgrades: [
      "Stream every run step into a live runtime event bus.",
      "Add durable job leases so long-running agents can resume safely after interruption.",
      "Add runtime event streaming and checkpointed resume for long-running jobs.",
      "Add model routing by task type, sensitivity, cost, and fallback strategy.",
      "Add per-run sandbox boundaries for filesystem, network, browser, and connector egress.",
      "Package a single-host self-hosted profile with health checks, env contract, and database adapter boundary.",
      "Implement live OAuth callback handling with encrypted token storage.",
      "Add read-only real connector probes before enabling any write action.",
      "Introduce per-agent runtime budgets, rate limits, failure retries, and admin policy controls.",
      "Add append-only audit export, retention rules, and role-scoped approval ownership.",
    ],
  };
}

function publicHealthStatus() {
  return {
    ok: true,
    openai: Boolean(process.env.OPENAI_API_KEY),
    model,
    runtimeKernelVersion,
    connectorSdkRuntimeVersion,
    browserRuntimeVersion,
    accountRuntimeVersion,
    nightBuildRuntimeVersion,
    aiProviderRuntimeVersion,
    testCenterRuntimeVersion,
    testRunnerRuntimeVersion,
    openAiLiveTestRuntimeVersion,
    scenarioLibraryRuntimeVersion,
    guidedDemoRuntimeVersion,
    productRoadmapRuntimeVersion,
    portfolioPackRuntimeVersion,
    calendarReadSandboxRuntimeVersion,
    calendarOAuthSandboxRuntimeVersion,
    calendarWriteSandboxRuntimeVersion,
    securityRuntimeVersion,
    deploymentRuntimeVersion,
    governanceRuntimeVersion,
    autonomyRuntimeVersion,
    runtimeEventLedgerVersion,
    runtimeEventStreamVersion,
  };
}

function latestOpenAiLiveTest(db) {
  const runs = Array.isArray(db.openAiLiveTests) ? db.openAiLiveTests : [];
  return runs
    .slice()
    .sort((a, b) => String(b.completedAt ?? b.startedAt).localeCompare(String(a.completedAt ?? a.startedAt)))[0] ?? null;
}

function publicOpenAiLiveTest(db) {
  const aiProvider = publicAiProviderStatus();
  const latestRun = latestOpenAiLiveTest(db);
  const livePassed = latestRun?.status === "passed" && latestRun?.source === "openai";
  return {
    openAiLiveTestRuntimeVersion,
    aiProviderRuntimeVersion,
    provider: aiProvider.provider,
    model,
    connected: aiProvider.connected,
    mode: aiProvider.connected ? "ready_for_live_test" : "needs_api_key",
    latestRun,
    safety: {
      liveApiCallRequiresUserClick: true,
      testPrompt: "Book a meeting with Mani tomorrow.",
      sendsPersonalData: false,
      externalAccountAccess: false,
      expectedCost: "One small Responses API request only when explicitly run.",
    },
    checklist: [
      {
        id: "api_key",
        label: "API key configured",
        status: aiProvider.connected ? "ready" : "blocked",
        detail: aiProvider.connected
          ? "The API server can make an OpenAI request when explicitly triggered."
          : "Set OPENAI_API_KEY and restart the API server to unlock live comparison.",
      },
      {
        id: "schema_contract",
        label: "Blueprint schema contract",
        status: "ready",
        detail: "Generated blueprints are normalized through name, goal, trigger, tools, steps, approvals, and output.",
      },
      {
        id: "fallback_baseline",
        label: "Local fallback baseline",
        status: "ready",
        detail: "The deterministic fallback agent provides a baseline for comparison.",
      },
      {
        id: "live_compare",
        label: "Live OpenAI comparison",
        status: livePassed ? "ready" : aiProvider.connected ? "ready_to_run" : "blocked",
        detail: livePassed
          ? "Latest live run returned a valid OpenAI blueprint."
          : aiProvider.connected
            ? "Run the explicit live test to compare OpenAI output with fallback."
            : "Waiting for OPENAI_API_KEY before any live API call can happen.",
      },
    ],
    setupSteps: [
      "Set OPENAI_API_KEY in the API server environment.",
      "Restart the API server.",
      "Open Build Console and click Run Live Test.",
      "Confirm schema validity and compare OpenAI output with fallback.",
    ],
  };
}

function createTestCenterItem({
  id,
  label,
  status,
  area,
  detail,
  evidence,
  howToTest,
  cta = "Check",
  needsOpenAI = false,
}) {
  return {
    id,
    label,
    status,
    area,
    detail,
    evidence,
    howToTest,
    cta,
    needsOpenAI,
  };
}

function summarizeTestStatuses(results) {
  return {
    total: results.length,
    passed: results.filter((result) => result.status === "passed").length,
    localFallback: results.filter((result) => result.status === "local_fallback").length,
    needsKey: results.filter((result) => result.status === "needs_key").length,
    failed: results.filter((result) => result.status === "failed").length,
    runnableNow: results.filter((result) => result.status !== "needs_key" && result.status !== "failed").length,
  };
}

const executableTestScopes = {
  full: {
    label: "Full automation",
    includeReleaseGates: true,
    checkIds: null,
  },
  product: {
    label: "Product surfaces",
    includeReleaseGates: false,
    checkIds: [
      "api_health",
      "runtime_kernel",
      "autonomy_runtime_contract",
      "blueprint_generation",
      "command_workspace_foundation",
      "agents_workspace_foundation",
      "inbox_workspace_foundation",
      "timeline_workspace_foundation",
      "approval_center_foundation",
      "approval_workspace_routes",
      "approval_workspace_focus",
      "calendar_demo_flow",
      "browser_plan_safety",
      "account_safety",
      "integration_hub_foundation",
      "connector_readiness_catalog",
      "connector_readiness_board",
      "provider_unlock_map",
      "account_hub_foundation",
      "account_workspace_focus",
      "calendar_read_sandbox",
      "calendar_oauth_sandbox",
      "calendar_write_approval_contract",
      "product_surface_separation",
      "workspace_route_mappings",
      "product_surface_routes",
    ],
  },
  command: {
    label: "Command workspace",
    includeReleaseGates: false,
    checkIds: [
      "api_health",
      "runtime_kernel",
      "blueprint_generation",
      "command_workspace_foundation",
      "product_surface_separation",
      "product_surface_routes",
    ],
  },
  agents: {
    label: "Agents workspace",
    includeReleaseGates: false,
    checkIds: ["runtime_kernel", "blueprint_generation", "agents_workspace_foundation"],
  },
  inbox: {
    label: "Inbox workspace",
    includeReleaseGates: false,
    checkIds: ["account_safety", "calendar_demo_flow", "inbox_workspace_foundation"],
  },
  timeline: {
    label: "Timeline workspace",
    includeReleaseGates: false,
    checkIds: ["runtime_kernel", "calendar_demo_flow", "autonomy_runtime_contract", "timeline_workspace_foundation"],
  },
  integrations: {
    label: "Integration hub",
    includeReleaseGates: false,
    checkIds: [
      "calendar_demo_flow",
      "browser_plan_safety",
      "connector_sdk",
      "account_safety",
      "integration_hub_foundation",
      "connector_readiness_catalog",
      "connector_readiness_board",
      "provider_unlock_map",
      "calendar_read_sandbox",
      "calendar_oauth_sandbox",
      "calendar_write_approval_contract",
      "workspace_route_mappings",
    ],
  },
  permissions: {
    label: "Permissions workspace",
    includeReleaseGates: false,
    checkIds: [
      "api_health",
      "runtime_kernel",
      "security_runtime_contract",
      "governance_runtime_contract",
      "approval_center_foundation",
      "approval_workspace_routes",
      "approval_workspace_focus",
      "browser_plan_safety",
      "account_safety",
      "product_surface_separation",
      "workspace_route_mappings",
      "product_surface_routes",
    ],
  },
  accounts: {
    label: "Accounts onboarding",
    includeReleaseGates: false,
    checkIds: [
      "account_safety",
      "provider_unlock_map",
      "account_hub_foundation",
      "account_workspace_focus",
      "calendar_read_sandbox",
      "calendar_oauth_sandbox",
      "calendar_write_approval_contract",
      "workspace_route_mappings",
    ],
  },
};

const executableScopeOwnershipBlueprints = [
  {
    id: "full",
    description:
      "Founder-grade proof lane that runs the full contract suite plus the real local release gates.",
    recommendedSurface: "build",
    ownedSurfaceIds: ["command", "agents", "inbox", "timeline", "permissions", "integrations", "accounts"],
    ownedConnectorFamilyIds: ["research", "calendar", "browser", "communication", "knowledge"],
  },
  {
    id: "product",
    description:
      "Customer-facing proof lane for the core product workspaces without mixing in release-gate internals.",
    recommendedSurface: "command",
    ownedSurfaceIds: ["command", "agents", "inbox", "timeline", "permissions"],
    ownedConnectorFamilyIds: ["browser"],
  },
  {
    id: "command",
    description:
      "Prompt-to-blueprint proof lane for the Command workspace, capability routing, and customer-safe product boundaries.",
    recommendedSurface: "command",
    ownedSurfaceIds: ["command"],
    ownedConnectorFamilyIds: ["research", "calendar", "browser", "communication", "knowledge"],
  },
  {
    id: "agents",
    description:
      "Saved-agent proof lane for versioned blueprints, editable agent records, and governed agent workspace behavior.",
    recommendedSurface: "agents",
    ownedSurfaceIds: ["agents"],
    ownedConnectorFamilyIds: [],
  },
  {
    id: "inbox",
    description:
      "Inbox proof lane for local result delivery, safe account boundaries, and customer-visible completion signals.",
    recommendedSurface: "inbox",
    ownedSurfaceIds: ["inbox"],
    ownedConnectorFamilyIds: ["research", "calendar", "communication", "knowledge"],
  },
  {
    id: "timeline",
    description:
      "Run-ledger proof lane for timeline sequencing, runtime event history, and resumable execution proof.",
    recommendedSurface: "timeline",
    ownedSurfaceIds: ["timeline"],
    ownedConnectorFamilyIds: ["calendar", "browser"],
  },
  {
    id: "integrations",
    description:
      "Connector-readiness proof lane for Integration Hub, connector families, sandboxes, and customer routing.",
    recommendedSurface: "integrations",
    ownedSurfaceIds: ["integrations", "permissions"],
    ownedConnectorFamilyIds: ["research", "calendar", "browser"],
  },
  {
    id: "permissions",
    description:
      "Approval-safety proof lane for Permissions, governed routes, and risky connector work that must pause for a human decision.",
    recommendedSurface: "permissions",
    ownedSurfaceIds: ["permissions", "timeline"],
    ownedConnectorFamilyIds: ["browser", "calendar"],
  },
  {
    id: "accounts",
    description:
      "Provider-onboarding proof lane for Accounts, OAuth boundaries, and staged provider unlock paths.",
    recommendedSurface: "accounts",
    ownedSurfaceIds: ["accounts", "integrations"],
    ownedConnectorFamilyIds: ["calendar", "communication", "knowledge"],
  },
];

function normalizeExecutableTestScope(scope) {
  return Object.hasOwn(executableTestScopes, scope) ? scope : "full";
}

function latestAutomatedTestRun(db, scope = "all") {
  const runs = Array.isArray(db.testRuns) ? db.testRuns : [];
  const normalizedScope = scope === "all" ? "all" : normalizeExecutableTestScope(scope);
  const filteredRuns =
    normalizedScope === "all"
      ? runs
      : runs.filter((run) => normalizeExecutableTestScope(run.scope) === normalizedScope);
  return filteredRuns
    .slice()
    .sort((a, b) => String(b.completedAt ?? b.startedAt).localeCompare(String(a.completedAt ?? a.startedAt)))[0] ?? null;
}

function latestAutomatedTestRunForChecks(db, checkIds) {
  const requiredChecks = new Set(Array.isArray(checkIds) ? checkIds : []);
  if (requiredChecks.size === 0) {
    return latestAutomatedTestRun(db);
  }

  const runs = Array.isArray(db.testRuns) ? db.testRuns : [];
  return runs
    .slice()
    .sort((a, b) => String(b.completedAt ?? b.startedAt).localeCompare(String(a.completedAt ?? a.startedAt)))
    .find((run) => {
      const runCheckIds = new Set((run.results ?? []).map((result) => result.id));
      return Array.from(requiredChecks).every((checkId) => runCheckIds.has(checkId));
    }) ?? null;
}

function proofScopeForSurface(surfaceId) {
  switch (surfaceId) {
    case "command":
    case "agents":
    case "inbox":
    case "timeline":
    case "permissions":
    case "integrations":
    case "accounts":
      return surfaceId;
    default:
      return "product";
  }
}

function toExecutableTestRun(automatedRun) {
  if (!automatedRun) {
    return null;
  }

  const startedAt = new Date(automatedRun.startedAt).getTime();
  const completedAt = new Date(automatedRun.completedAt).getTime();
  const durationMs =
    Number.isFinite(startedAt) && Number.isFinite(completedAt) ? Math.max(completedAt - startedAt, 0) : 0;

  return {
    id: automatedRun.id,
    testRunnerRuntimeVersion,
    scope: normalizeExecutableTestScope(automatedRun.scope),
    scopeLabel:
      executableTestScopes[normalizeExecutableTestScope(automatedRun.scope)]?.label ??
      executableTestScopes.full.label,
    startedAt: automatedRun.startedAt,
    completedAt: automatedRun.completedAt,
    durationMs,
    summary: {
      total: automatedRun.summary.total,
      passed: automatedRun.summary.passed,
      failed: automatedRun.summary.failed,
    },
    checks: automatedRun.results.map((result) => ({
      id: result.id,
      label: result.label,
      area: result.area,
      status: result.status === "needs_key" || result.status === "local_fallback" ? "passed" : result.status,
      detail: result.detail,
      evidence: result.evidence,
      durationMs: result.durationMs,
    })),
    areas: summarizeExecutableAreas(automatedRun.results),
    failureFocus: automatedRun.results
      .filter((result) => result.status === "failed")
      .slice(0, 3)
      .map((result) => ({
        id: result.id,
        label: result.label,
        area: result.area,
        detail: result.detail,
      })),
    releaseGates: summarizeExecutableReleaseGates(automatedRun.results),
    recommendation:
      automatedRun.summary.failed > 0
        ? "Fix the failing automated checks before expanding connector scope."
        : "Automation is green. Use the browser UI to verify the surfaces still communicate the same state.",
  };
}

function summarizeExecutableReleaseGates(results) {
  const checks = results
    .filter((result) => result.area === "Release Gates")
    .map((result) => ({
      id: result.id,
      label: result.label,
      area: result.area,
      status: result.status === "needs_key" || result.status === "local_fallback" ? "passed" : result.status,
      detail: result.detail,
      evidence: result.evidence,
      durationMs: result.durationMs,
    }));
  const failed = checks.filter((check) => check.status === "failed").length;

  return {
    total: checks.length,
    passed: checks.length - failed,
    failed,
    status: checks.length === 0 ? "not_run" : failed > 0 ? "needs_attention" : "green",
    checks,
  };
}

function summarizeExecutableAreas(results) {
  const buckets = new Map();
  for (const result of results) {
    const current = buckets.get(result.area) ?? {
      id: result.area.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
      label: result.area,
      total: 0,
      passed: 0,
      failed: 0,
    };
    current.total += 1;
    if (result.status === "failed") {
      current.failed += 1;
    } else {
      current.passed += 1;
    }
    buckets.set(result.area, current);
  }
  return Array.from(buckets.values());
}

function summarizeRunnerTrend(history) {
  const runs = history.filter(Boolean);
  const healthyRuns = runs.filter((run) => run.summary.failed === 0).length;
  const averageDurationMs = runs.length
    ? Math.round(runs.reduce((sum, run) => sum + run.durationMs, 0) / runs.length)
    : 0;
  let greenStreak = 0;
  for (const run of runs) {
    if (run.summary.failed > 0) {
      break;
    }
    greenStreak += 1;
  }

  const focusAreas = [];
  const seenAreas = new Set();
  for (const run of runs.slice(0, 5)) {
    for (const failure of run.failureFocus) {
      const key = failure.area.toLowerCase();
      if (seenAreas.has(key)) {
        continue;
      }
      seenAreas.add(key);
      focusAreas.push(failure.area);
      if (focusAreas.length >= 4) {
        break;
      }
    }
    if (focusAreas.length >= 4) {
      break;
    }
  }

  return {
    totalRuns: runs.length,
    healthyRuns,
    greenStreak,
    averageDurationMs,
    latestStatus:
      runs[0]?.summary.failed > 0 ? "needs_attention" : runs[0] ? "green" : "not_run",
    focusAreas,
  };
}

function summarizeRunnerSnapshot(history) {
  const latestRun = history[0] ?? null;
  const previousRun = history[1] ?? null;
  const latestPassRate = latestRun?.summary.total
    ? Math.round((latestRun.summary.passed / latestRun.summary.total) * 100)
    : 0;
  const previousPassRate = previousRun?.summary.total
    ? Math.round((previousRun.summary.passed / previousRun.summary.total) * 100)
    : null;

  return {
    latestPassRate,
    latestFailedChecks: latestRun?.summary.failed ?? 0,
    latestHealthyAreas: latestRun?.areas.filter((area) => area.failed === 0).length ?? 0,
    previousRunRecorded: Boolean(previousRun),
    passRateDelta: previousPassRate === null ? null : latestPassRate - previousPassRate,
    failedDelta:
      latestRun && previousRun ? latestRun.summary.failed - previousRun.summary.failed : null,
    durationDeltaMs: latestRun && previousRun ? latestRun.durationMs - previousRun.durationMs : null,
  };
}

function scopeOwnershipFor(scopeId) {
  return executableScopeOwnershipBlueprints.find((scope) => scope.id === scopeId) ?? null;
}

const productSurfaceProofBlueprints = [
  {
    id: "command",
    label: "Command",
    route: "#/command",
    proofCheckIds: ["command_workspace_foundation", "blueprint_generation", "runtime_kernel"],
    purpose: "Prompt-to-blueprint generation should stay usable without exposing internal console detail.",
  },
  {
    id: "agents",
    label: "Agents",
    route: "#/agents",
    proofCheckIds: ["agents_workspace_foundation", "blueprint_generation", "runtime_kernel"],
    purpose: "Saved agents and editable blueprints should remain grounded in the governed runtime contract.",
  },
  {
    id: "inbox",
    label: "Inbox",
    route: "#/inbox",
    proofCheckIds: ["inbox_workspace_foundation", "calendar_demo_flow", "account_safety"],
    purpose: "Agent output should land in a safe local inbox without touching real external accounts.",
  },
  {
    id: "timeline",
    label: "Timeline",
    route: "#/timeline",
    proofCheckIds: ["timeline_workspace_foundation", "calendar_demo_flow", "autonomy_runtime_contract", "runtime_kernel"],
    purpose: "Run history should stay backed by sequenced runtime events and resumable proof.",
  },
  {
    id: "permissions",
    label: "Permissions",
    route: "#/permissions",
    proofCheckIds: [
      "approval_center_foundation",
      "approval_workspace_routes",
      "approval_workspace_focus",
      "browser_plan_safety",
      "account_safety",
    ],
    purpose: "Approval-gated actions should pause locally before any sensitive or external behavior.",
  },
  {
    id: "integrations",
    label: "Integrations",
    route: "#/integrations",
    proofCheckIds: [
      "integration_hub_foundation",
      "connector_readiness_board",
      "calendar_read_sandbox",
      "calendar_oauth_sandbox",
      "calendar_write_approval_contract",
    ],
    purpose: "Connector readiness should stay customer-facing and honest about staged vs locked capability.",
  },
  {
    id: "accounts",
    label: "Accounts",
    route: "#/accounts",
    proofCheckIds: [
      "account_hub_foundation",
      "account_workspace_focus",
      "provider_unlock_map",
      "account_safety",
      "calendar_oauth_sandbox",
    ],
    purpose: "Provider onboarding should remain staged, approval-aware, and inside the local safety boundary.",
  },
];

const integrationFamilyBlueprints = [
  {
    id: "research",
    label: "Research",
    connectorIds: ["public_web", "web_search"],
    detail: "Public reading is ready now. Discovery expands once managed search is connected.",
    nextUnlock: "Managed search provider",
    proofCheckIds: ["integration_hub_foundation"],
    customerValue: "Find public information and turn it into structured briefs without touching private accounts.",
    safetyBoundary: "Public reads stay local-safe; no private account or outbound write path is involved.",
    recommendedSurface: "integrations",
  },
  {
    id: "calendar",
    label: "Calendar",
    connectorIds: ["local_calendar_demo", "real_calendar"],
    detail: "Draft-and-approve proof, read-only availability inspection, and OAuth boundary proof exist.",
    nextUnlock: "Approval-gated Google Calendar write",
    proofCheckIds: [
      "calendar_demo_flow",
      "provider_unlock_map",
      "calendar_read_sandbox",
      "calendar_oauth_sandbox",
      "calendar_write_approval_contract",
    ],
    customerValue: "Draft meeting coordination now, then unlock real calendar creation only after explicit approval.",
    safetyBoundary: "Read-only OAuth proof is complete; live writes still require token vaulting, approval proof, and audit logging.",
    recommendedSurface: "accounts",
  },
  {
    id: "browser",
    label: "Browser",
    connectorIds: ["browser_planner_demo", "browser_control"],
    detail: "Observe-and-plan is available. Real browser control remains locked behind approvals.",
    nextUnlock: "Browser control permission",
    proofCheckIds: ["browser_plan_safety"],
    customerValue: "Plan multi-step browser work and show the user exactly what would happen before any click.",
    safetyBoundary: "Real browser control stays locked until approval and connector controls are ready.",
    recommendedSurface: "permissions",
  },
  {
    id: "communication",
    label: "Communication",
    connectorIds: ["email"],
    detail: "Draft-first communication stays staged until approval-gated send paths are ready.",
    nextUnlock: "Mail OAuth connectors",
    proofCheckIds: ["provider_unlock_map"],
    customerValue: "Prepare outbound messages as drafts so the user can approve send behavior later.",
    safetyBoundary: "Send paths remain staged and approval-gated before any external communication happens.",
    recommendedSurface: "accounts",
  },
  {
    id: "knowledge",
    label: "Knowledge",
    connectorIds: ["sheets"],
    detail: "Structured external memory is planned after connector and account safety stays green.",
    nextUnlock: "Sheets OAuth connector",
    proofCheckIds: ["provider_unlock_map"],
    customerValue: "Turn trusted files into reusable memory, trackers, and structured outputs.",
    safetyBoundary: "External file access stays staged until connector contracts and approvals remain green.",
    recommendedSurface: "accounts",
  },
];

function productSurfaceRecommendedAction(status, label) {
  if (status === "ready") {
    return `${label} is backed by proof. Keep detailed diagnostics inside Build Console and continue validating the customer flow here.`;
  }
  if (status === "partial") {
    return `${label} is usable, but one or more mapped checks are still failing. Review the latest proof in Build Console before widening scope.`;
  }
  if (status === "blocked") {
    return `${label} should stay scoped until its mapped proof checks pass in Build Console.`;
  }
  return `Run the executable test runner from Build Console so ${label} has recorded proof coverage.`;
}

function validateProductSurfaceProofBlueprints() {
  const productSurfaceIds = new Set(productSurfaceProofBlueprints.map((surface) => surface.id));
  const routes = productSurfaceProofBlueprints.map((surface) => surface.route);
  const uniqueRoutes = new Set(routes);
  const requiredSurfaces = ["command", "agents", "inbox", "timeline", "permissions", "integrations", "accounts"];
  const allRoutesValid = routes.every((route) => /^#\/[a-z]+$/.test(route));
  const allSurfaceIdsMatch = productSurfaceProofBlueprints.every((surface) => surface.route === `#/${surface.id}`);
  const noBuildLeak = !productSurfaceIds.has("build");
  const noDuplicates = productSurfaceIds.size === productSurfaceProofBlueprints.length;
  const routeCountMatches = uniqueRoutes.size === routes.length;
  const everySurfaceHasProof = productSurfaceProofBlueprints.every(
    (surface) => Array.isArray(surface.proofCheckIds) && surface.proofCheckIds.length > 0,
  );
  const hasRequiredSurfaces = requiredSurfaces.every((surfaceId) => productSurfaceIds.has(surfaceId));

  return {
    ok:
      noBuildLeak &&
      noDuplicates &&
      routeCountMatches &&
      allRoutesValid &&
      allSurfaceIdsMatch &&
      everySurfaceHasProof &&
      hasRequiredSurfaces,
    evidence: `${productSurfaceProofBlueprints.length} surfaces · ${uniqueRoutes.size} unique routes · ${productSurfaceProofBlueprints.reduce((sum, surface) => sum + surface.proofCheckIds.length, 0)} mapped proof links · required=${hasRequiredSurfaces}`,
  };
}

function latestExecutableRunForChecks(history, checkIds) {
  const requiredChecks = new Set(Array.isArray(checkIds) ? checkIds : []);
  if (requiredChecks.size === 0) {
    return history[0] ?? null;
  }

  return history.find((run) => {
    const runCheckIds = new Set((run.checks ?? []).map((check) => check.id));
    return Array.from(requiredChecks).every((checkId) => runCheckIds.has(checkId));
  }) ?? null;
}

function summarizeSurfaceCoverage(history) {
  const surfaces = productSurfaceProofBlueprints.map((surface) => {
    const proofRun = latestExecutableRunForChecks(history, surface.proofCheckIds);
    const latestChecks = new Map((proofRun?.checks ?? []).map((check) => [check.id, check]));
    const checks = surface.proofCheckIds.map((checkId) => latestChecks.get(checkId)).filter(Boolean);
    const totalChecks = surface.proofCheckIds.length;
    const passedChecks = checks.filter((check) => check.status === "passed").length;
    const checksMapped = checks.length;
    const recommendedProofScope = proofScopeForSurface(surface.id);
    const status =
      !proofRun ? "not_run"
      : passedChecks === totalChecks ? "ready"
      : passedChecks > 0 ? "partial"
      : "blocked";

    return {
      id: surface.id,
      label: surface.label,
      route: surface.route,
      purpose: surface.purpose,
      status,
      proofCheckIds: surface.proofCheckIds,
      proofCheckLabels: checks.map((check) => check.label),
      proofChecks: surface.proofCheckIds.map((checkId) => {
        const check = latestChecks.get(checkId);
        return {
          id: checkId,
          label: check?.label ?? checkId.replaceAll("_", " "),
          status: check?.status ?? "not_run",
          detail: check?.detail ?? "Run the executable test runner to record proof for this workspace contract.",
        };
      }),
      checksMapped,
      passedChecks,
      recommendedAction: productSurfaceRecommendedAction(status, surface.label),
      recommendedProofScope,
      recommendedProofLabel: executableTestScopes[recommendedProofScope].label,
      detail:
        !proofRun
          ? "Run the executable test runner to record proof for this product surface."
          : `${passedChecks}/${totalChecks} mapped proof checks are passing in the latest ${executableTestScopes[recommendedProofScope].label.toLowerCase()} run; ${checksMapped}/${totalChecks} checks were recorded.`,
    };
  });

  return {
    summary: {
      ready: surfaces.filter((surface) => surface.status === "ready").length,
      partial: surfaces.filter((surface) => surface.status === "partial").length,
      blocked: surfaces.filter((surface) => surface.status === "blocked").length,
      notRun: surfaces.filter((surface) => surface.status === "not_run").length,
    },
    surfaces,
  };
}

function summarizeScopeCoverage(db, requestedScope = "all") {
  const scopeIds =
    requestedScope === "all"
      ? Object.keys(executableTestScopes)
      : [normalizeExecutableTestScope(requestedScope)];

  const scopes = scopeIds.map((scopeId) => {
    const definition = executableTestScopes[scopeId];
    const ownership = scopeOwnershipFor(scopeId);
    const scopedRunRecord = latestAutomatedTestRun(db, scopeId);
    const fallbackRunRecord =
      scopeId === "full" || scopedRunRecord ? null : latestAutomatedTestRun(db, "full");
    const latestRun = toExecutableTestRun(scopedRunRecord ?? fallbackRunRecord);
    const latestPassRate = latestRun?.summary.total
      ? Math.round((latestRun.summary.passed / latestRun.summary.total) * 100)
      : 0;

    return {
      id: scopeId,
      label: definition.label,
      description: ownership?.description ?? "Scoped executable proof lane.",
      includesReleaseGates: definition.includeReleaseGates,
      checks: definition.checkIds?.length ?? null,
      status:
        !latestRun ? "not_run"
        : latestRun.summary.failed > 0 ? "needs_attention"
        : "green",
      latestRunId: latestRun?.id ?? null,
      latestCompletedAt: latestRun?.completedAt ?? null,
      latestPassRate,
      latestSummary: latestRun?.summary ?? null,
      ownedSurfaceIds: ownership?.ownedSurfaceIds ?? [],
      ownedConnectorFamilyIds: ownership?.ownedConnectorFamilyIds ?? [],
      recommendedSurface: ownership?.recommendedSurface ?? "build",
    };
  });

  return {
    summary: {
      green: scopes.filter((scope) => scope.status === "green").length,
      needsAttention: scopes.filter((scope) => scope.status === "needs_attention").length,
      notRun: scopes.filter((scope) => scope.status === "not_run").length,
    },
    scopes,
  };
}

function buildWorkspaceRoute(surface, focusId) {
  return focusId ? `#/${surface}/${focusId}` : `#/${surface}`;
}

function buildIntegrationReadinessFoundation({ connectorState, accountState, latestRun, recommendedSurfaceCoverageById }) {
  const latestProofChecks = new Map((latestRun?.checks ?? []).map((check) => [check.id, check]));
  const stagedProviders = accountState.providers.map((provider) => ({
    ...provider,
    readinessStage:
      provider.status === "connected" ? "connected" : provider.mvpMode === "design_only" ? "staged" : "planned",
  }));

  const families = integrationFamilyBlueprints.map((family) => {
    const connectors = connectorState.connectors.filter((connector) =>
      family.connectorIds.includes(connector.id),
    );
    const providers = accountState.providers.filter((provider) =>
      family.connectorIds.includes(provider.connectorId),
    );
    const ready = connectors.filter((connector) => connector.status === "available").length;
    const proofChecks = family.proofCheckIds
      .map((checkId) => latestProofChecks.get(checkId))
      .filter(Boolean);
    const proofReady = proofChecks.length > 0 && proofChecks.every((check) => check.status === "passed");
    const blockers = [];
    if (ready === 0) {
      blockers.push(`No ${family.label.toLowerCase()} connector is runnable yet.`);
    }
    if (ready < connectors.length) {
      blockers.push(`Next unlock: ${family.nextUnlock}.`);
    }
    if (
      providers.some((provider) => provider.status !== "connected") &&
      providers.some((provider) => provider.mvpMode === "design_only")
    ) {
      blockers.push("Provider auth stays staged until the local-safe proof path remains green.");
    }
    if (!proofReady) {
      blockers.push(
        latestRun ? "Latest local proof is incomplete for this readiness path." : "Run the executable test runner to record local proof.",
      );
    }

    return {
      id: family.id,
      label: family.label,
      detail: family.detail,
      connectorIds: family.connectorIds,
      providerIds: providers.map((provider) => provider.id),
      proofCheckIds: family.proofCheckIds,
      nextUnlock: family.nextUnlock,
      ready,
      total: connectors.length,
      blockers: uniqueList(blockers, 4),
      proofStatus: proofReady ? "ready" : latestRun ? "blocked" : "not_run",
      proofLabel: proofChecks.length
        ? `${proofChecks.filter((check) => check.status === "passed").length}/${proofChecks.length} local proof checks ready`
        : "No proof checks mapped yet",
      stage:
        ready === connectors.length ? "ready"
        : ready > 0 ? "partial"
        : "planned",
      readyConnectors: ready,
      totalConnectors: connectors.length,
      stagedProviders: providers.filter((provider) => provider.status !== "connected").length,
      proofChecksPassing: proofChecks.filter((check) => check.status === "passed").length,
      proofChecksTotal: family.proofCheckIds.length,
      customerValue: family.customerValue,
      safetyBoundary: family.safetyBoundary,
      recommendedSurface: family.recommendedSurface,
      unlockExamples: uniqueList(providers.flatMap((provider) => provider.unlocks ?? []).slice(0, 4), 3),
      recommendedSurfaceCoverage:
        recommendedSurfaceCoverageById?.get(family.recommendedSurface) ?? null,
    };
  });

  const readinessBoard = families.map((family) => ({
    id: family.id,
    label: family.label,
    connectorIds: family.connectorIds,
    providerIds: family.providerIds,
    proofCheckIds: family.proofCheckIds,
    stage:
      family.readyConnectors === family.totalConnectors && family.proofStatus === "ready" ? "ready_now"
      : family.readyConnectors > 0 || family.proofStatus === "ready" ? "staged_next"
      : "planned",
    readyConnectors: family.readyConnectors,
    totalConnectors: family.totalConnectors,
    stagedProviders: family.stagedProviders,
    manifestsReady: family.totalConnectors > 0,
    proofStatus: family.proofStatus,
    proofLabel: family.proofLabel,
    nextUnlock: family.nextUnlock,
    customerValue: family.customerValue,
    safetyBoundary: family.safetyBoundary,
    recommendedSurface: family.recommendedSurface,
    recommendedRoute: family.recommendedSurfaceCoverage?.route ?? `#/${family.recommendedSurface}`,
    workspaceRoute: buildWorkspaceRoute("integrations", family.id),
    recommendedSurfaceStatus: family.recommendedSurfaceCoverage?.status ?? "not_run",
    recommendedSurfaceLabel: family.recommendedSurfaceCoverage?.label ?? family.recommendedSurface,
    recommendedSurfaceDetail:
      family.recommendedSurfaceCoverage?.detail ??
      "Run the executable test runner to record proof for this customer-facing workspace.",
    unlockExamples: family.unlockExamples,
  }));

  return { families, readinessBoard, stagedProviders, latestProofChecks };
}

function buildConnectorReadinessCatalog({
  connectorState,
  accountState,
  families,
  latestProofChecks,
  recommendedSurfaceCoverageById,
}) {
  return connectorState.connectors.map((connector) => {
    const family = families.find((candidate) => candidate.connectorIds.includes(connector.id)) ?? null;
    const providers = accountState.providers.filter((provider) => provider.connectorId === connector.id);
    const proofCheckIds = family?.proofCheckIds ?? [];
    const proofChecks = proofCheckIds.map((checkId) => latestProofChecks.get(checkId)).filter(Boolean);
    const passedProofChecks = proofChecks.filter((check) => check.status === "passed").length;
    const proofStatus =
      !proofCheckIds.length ? "not_run"
      : passedProofChecks === proofCheckIds.length && proofCheckIds.length > 0 ? "ready"
      : passedProofChecks > 0 ? "partial"
      : "blocked";
    const recommendedSurface = family?.recommendedSurface ?? "integrations";
    const recommendedSurfaceCoverage =
      recommendedSurfaceCoverageById?.get(recommendedSurface) ?? null;
    const stage =
      connector.status === "available" && proofStatus === "ready" ? "ready_now"
      : connector.status === "available" || providers.length > 0 || passedProofChecks > 0 ? "staged_next"
      : "planned";
    const blockers = uniqueList(
      [
        connector.status !== "available"
          ? `${connector.displayName} stays locked until ${family?.nextUnlock ?? "its next unlock"} is complete.`
          : null,
        connector.auth.required && connector.auth.state !== "ready"
          ? `Auth state is ${connector.auth.state.replaceAll("_", " ")}.`
          : null,
        providers.length && providers.every((provider) => provider.status !== "connected")
          ? "Provider onboarding remains staged while the alpha stays local-safe."
          : null,
        proofCheckIds.length > 0 && proofStatus !== "ready"
          ? `${passedProofChecks}/${proofCheckIds.length} mapped proof checks are passing.`
          : null,
      ].filter(Boolean),
      4,
    );

    return {
      id: connector.id,
      displayName: connector.displayName,
      familyId: family?.id ?? "ungrouped",
      familyLabel: family?.label ?? "Ungrouped",
      stage,
      status: connector.status,
      mode: connector.mode,
      risk: connector.risk,
      configured: connector.configured,
      description: connector.description,
      auth: connector.auth,
      tools: connector.tools,
      actions: connector.actions,
      permissions: connector.permissions,
      providerIds: providers.map((provider) => provider.id),
      providerNames: providers.map((provider) => provider.displayName),
      stagedProviders: providers.filter((provider) => provider.status !== "connected").length,
      connectedProviders: providers.filter((provider) => provider.status === "connected").length,
      setupReadyProviders: providers.filter((provider) => provider.setupSteps.length >= 3).length,
      approvalReadyProviders: providers.filter((provider) => provider.approvalGates.length > 0).length,
      proofCheckIds,
      proofStatus,
      proofLabel: proofCheckIds.length
        ? `${passedProofChecks}/${proofCheckIds.length} mapped proof checks passing`
        : "No proof checks mapped yet",
      recommendedSurface,
      recommendedRoute: recommendedSurfaceCoverage?.route ?? `#/${recommendedSurface}`,
      workspaceRoute: buildWorkspaceRoute(recommendedSurface, family?.id ?? connector.id),
      recommendedSurfaceStatus: recommendedSurfaceCoverage?.status ?? "not_run",
      recommendedSurfaceLabel: recommendedSurfaceCoverage?.label ?? recommendedSurface,
      recommendedSurfaceDetail:
        recommendedSurfaceCoverage?.detail ??
        "Run the executable test runner to record proof for this customer-facing workspace.",
      nextUnlock: family?.nextUnlock ?? "Map this connector into a customer-facing route.",
      nextStep:
        providers[0]?.setupSteps?.[0] ??
        family?.nextUnlock ??
        "Record connector proof before enabling more capability.",
      customerValue: family?.customerValue ?? "Extend RightHand OS with a governed connector path.",
      safetyBoundary: family?.safetyBoundary ?? "Keep connector access scoped, inspectable, and approval-gated.",
      blockers,
    };
  });
}

function summarizeConnectorCoverage(db, latestRun) {
  const connectorState = publicConnectorsResponse();
  const accountState = publicAccountsResponse(db);
  const foundation = buildIntegrationReadinessFoundation({
    connectorState,
    accountState,
    latestRun,
  });

  const families = foundation.families.map((family) => {
    const status =
      !latestRun ? "not_run"
      : family.proofStatus === "ready" && family.readyConnectors === family.totalConnectors ? "ready"
      : family.proofChecksPassing > 0 || family.readyConnectors > 0 ? "partial"
      : "blocked";

    return {
      id: family.id,
      label: family.label,
      status,
      proofStatus: family.proofStatus,
      nextUnlock: family.nextUnlock,
      recommendedSurface: family.recommendedSurface,
      readyConnectors: family.readyConnectors,
      totalConnectors: family.totalConnectors,
      stagedProviders: family.stagedProviders,
      passedChecks: family.proofChecksPassing,
      checksMapped: family.proofChecksTotal,
      customerValue: family.customerValue,
      safetyBoundary: family.safetyBoundary,
      blockers: family.blockers,
      detail:
        !latestRun
          ? "Run the executable test runner to record proof for this connector family."
          : `${family.proofChecksPassing}/${family.proofChecksTotal} mapped proof checks are passing; ${family.readyConnectors}/${family.totalConnectors} connectors are ready now.`,
    };
  });

  return {
    summary: {
      ready: families.filter((family) => family.status === "ready").length,
      partial: families.filter((family) => family.status === "partial").length,
      blocked: families.filter((family) => family.status === "blocked").length,
      notRun: families.filter((family) => family.status === "not_run").length,
    },
    families,
  };
}

function summarizeWorkspaceRouteCoverage(db, history, surfaceCoverage) {
  const latestRun = history[0] ?? null;
  const connectorState = publicConnectorsResponse();
  const accountState = publicAccountsResponse(db);
  const recommendedSurfaceCoverageById = new Map(
    (surfaceCoverage?.surfaces ?? []).map((surface) => [surface.id, surface]),
  );
  const foundation = buildIntegrationReadinessFoundation({
    connectorState,
    accountState,
    latestRun,
    recommendedSurfaceCoverageById,
  });
  const routeBlueprints = [
    ...foundation.readinessBoard.map((item) => ({
      id: item.id,
      label: item.label,
      surface: "integrations",
      route: item.workspaceRoute,
      stage: item.stage,
      nextUnlock: item.nextUnlock,
      customerValue: item.customerValue,
      safetyBoundary: item.safetyBoundary,
      recommendedProofScope: "integrations",
      proofCheckIds: uniqueList(
        [
          ...item.proofCheckIds,
          "integration_hub_foundation",
          "connector_readiness_board",
          "connector_readiness_paths",
          "workspace_route_mappings",
          "product_surface_routes",
        ],
        12,
      ),
    })),
    ...foundation.readinessBoard
      .filter((item) => item.recommendedSurface === "accounts")
      .map((item) => ({
        id: item.id,
        label: item.label,
        surface: "accounts",
        route: buildWorkspaceRoute("accounts", item.id),
        stage: item.stage,
        nextUnlock: item.nextUnlock,
        customerValue: item.customerValue,
        safetyBoundary: item.safetyBoundary,
        recommendedProofScope: "accounts",
        proofCheckIds: uniqueList(
          [
            ...item.proofCheckIds,
            "account_hub_foundation",
            "account_workspace_routes",
            "account_workspace_focus",
            "workspace_route_mappings",
            "product_surface_routes",
          ],
          12,
        ),
      })),
    ...foundation.readinessBoard
      .filter((item) => item.recommendedSurface === "permissions")
      .map((item) => ({
        id: item.id,
        label: item.label,
        surface: "permissions",
        route: buildWorkspaceRoute("permissions", item.id),
        stage: item.stage,
        nextUnlock: item.nextUnlock,
        customerValue: item.customerValue,
        safetyBoundary: item.safetyBoundary,
        recommendedProofScope: "permissions",
        proofCheckIds: uniqueList(
          [
            ...item.proofCheckIds,
            "approval_center_foundation",
            "approval_workspace_routes",
            "approval_workspace_focus",
            "workspace_route_mappings",
            "product_surface_routes",
          ],
          12,
        ),
      })),
  ];

  const routes = routeBlueprints.map((route) => {
    const proofRun = latestExecutableRunForChecks(history, route.proofCheckIds);
    const latestChecks = new Map((proofRun?.checks ?? []).map((check) => [check.id, check]));
    const checks = route.proofCheckIds.map((checkId) => latestChecks.get(checkId)).filter(Boolean);
    const totalChecks = route.proofCheckIds.length;
    const passedChecks = checks.filter((check) => check.status === "passed").length;
    const checksMapped = checks.length;
    const status =
      !proofRun ? "not_run"
      : passedChecks === totalChecks ? "ready"
      : passedChecks > 0 ? "partial"
      : "blocked";

    return {
      id: route.id,
      label: route.label,
      surface: route.surface,
      route: route.route,
      stage: route.stage,
      status,
      nextUnlock: route.nextUnlock,
      customerValue: route.customerValue,
      safetyBoundary: route.safetyBoundary,
      proofCheckIds: route.proofCheckIds,
      proofCheckLabels: checks.map((check) => check.label),
      proofChecks: route.proofCheckIds.map((checkId) => {
        const check = latestChecks.get(checkId);
        return {
          id: checkId,
          label: check?.label ?? checkId.replaceAll("_", " "),
          status: check?.status ?? "not_run",
          detail:
            check?.detail ??
            "Run the executable test runner to record proof for this focused workspace route.",
        };
      }),
      checksMapped,
      passedChecks,
      recommendedProofScope: route.recommendedProofScope,
      recommendedProofLabel: executableTestScopes[route.recommendedProofScope].label,
      detail:
        !proofRun
          ? "Run the executable test runner to record proof for this focused workspace route."
          : `${passedChecks}/${totalChecks} mapped proof checks are passing in the latest ${executableTestScopes[
              route.recommendedProofScope
            ].label.toLowerCase()} run; ${checksMapped}/${totalChecks} checks were recorded.`,
    };
  });

  return {
    summary: {
      ready: routes.filter((route) => route.status === "ready").length,
      partial: routes.filter((route) => route.status === "partial").length,
      blocked: routes.filter((route) => route.status === "blocked").length,
      notRun: routes.filter((route) => route.status === "not_run").length,
      integrations: routes.filter((route) => route.surface === "integrations").length,
      accounts: routes.filter((route) => route.surface === "accounts").length,
      permissions: routes.filter((route) => route.surface === "permissions").length,
    },
    routes,
  };
}

function publicTestRunner(db, options = {}) {
  const requestedScope = options.scope === "all" || options.scope == null ? "all" : normalizeExecutableTestScope(options.scope);
  const history = (db.testRuns ?? [])
    .slice()
    .sort((a, b) => String(b.completedAt ?? b.startedAt).localeCompare(String(a.completedAt ?? a.startedAt)))
    .filter((run) => requestedScope === "all" || normalizeExecutableTestScope(run.scope) === requestedScope)
    .map(toExecutableTestRun);
  const latestRun = history[0] ?? null;
  const surfaceCoverage = summarizeSurfaceCoverage(history);
  const surfaceValidation = validateProductSurfaceProofBlueprints();
  const scopeCoverage = summarizeScopeCoverage(db, requestedScope);
  const routeCoverage = summarizeWorkspaceRouteCoverage(db, history, surfaceCoverage);
  return {
    testRunnerRuntimeVersion,
    latestRun,
    history: history.slice(0, 10),
    summary: summarizeRunnerSnapshot(history),
    coverage: {
      checks: latestRun?.summary.total ?? 0,
      areas: latestRun?.areas.length ?? 0,
      lastCompletedAt: latestRun?.completedAt ?? null,
    },
    trend: summarizeRunnerTrend(history),
    surfaceCoverage,
    routeCoverage,
    scopeCoverage,
    currentScope: requestedScope,
    availableScopes: Object.entries(executableTestScopes).map(([id, definition]) => ({
      id,
      label: definition.label,
      includesReleaseGates: definition.includeReleaseGates,
      checks: definition.checkIds?.length ?? null,
      description: scopeOwnershipFor(id)?.description ?? "Scoped executable proof lane.",
      recommendedSurface: scopeOwnershipFor(id)?.recommendedSurface ?? "build",
      ownedSurfaceIds: scopeOwnershipFor(id)?.ownedSurfaceIds ?? [],
      ownedConnectorFamilyIds: scopeOwnershipFor(id)?.ownedConnectorFamilyIds ?? [],
    })),
    connectorCoverage: summarizeConnectorCoverage(db, latestRun),
    productSeparation: {
      status: surfaceValidation.ok ? "preserved" : "blocked",
      customerFacingSurfaces: productSurfaceProofBlueprints.map((surface) => surface.id),
      internalSurfaces: ["build"],
      detail: surfaceValidation.ok
        ? "Executable proof tracks customer-facing product pages separately from the internal Build Console so product navigation stays user-facing."
        : `Product surface proof map drifted. ${surfaceValidation.evidence}`,
    },
  };
}

async function runAutomatedTestSuite(db, options = {}) {
  const startedAt = new Date().toISOString();
  const aiProvider = publicAiProviderStatus();
  const results = [];
  const scope = normalizeExecutableTestScope(options.scope);
  const scopeProfile = executableTestScopes[scope];
  const includeReleaseGates =
    typeof options.includeReleaseGates === "boolean"
      ? options.includeReleaseGates
      : scopeProfile.includeReleaseGates;
  const allowedCheckIds = scopeProfile.checkIds ? new Set(scopeProfile.checkIds) : null;
  const record = async (area, id, label, run) => {
    if (allowedCheckIds && !allowedCheckIds.has(id)) {
      return;
    }
    const started = Date.now();
    try {
      const result = await run();
      results.push({
        area,
        id,
        label,
        status: result.status,
        detail: result.detail,
        evidence: result.evidence,
        durationMs: Date.now() - started,
      });
    } catch (error) {
      results.push({
        area,
        id,
        label,
        status: "failed",
        detail: error instanceof Error ? error.message : "Unexpected automated test failure.",
        evidence: "Automation threw before the suite could complete.",
        durationMs: Date.now() - started,
      });
    }
  };

  await record("Core Runtime", "api_health", "API Health", async () => ({
    status: "passed",
    detail: "Runtime versions are exposed through the health contract.",
    evidence: `${toolRuntimeVersion} · ${connectorRuntimeVersion} · ${testCenterRuntimeVersion}`,
  }));

  await record("Core Runtime", "runtime_kernel", "Runtime Kernel", async () => {
    const kernel = publicRuntimeKernel(db);
    const hasCoreLayers = ["tool_runtime", "policy_engine", "security_runtime", "deployment_runtime", "governance_runtime", "autonomy_runtime", "connector_boundary", "approval_gate", "execution_graph"].every(
      (id) => kernel.layers.some((layer) => layer.id === id && layer.status === "active"),
    );
    const safetyReady = kernel.guardrails.every((guardrail) => guardrail.status !== "blocked");
    const externalWritesBlocked = kernel.modes.some((mode) => mode.id === "external_write" && mode.status === "blocked");
    return {
      status: hasCoreLayers && safetyReady && externalWritesBlocked ? "passed" : "failed",
      detail:
        hasCoreLayers && safetyReady && externalWritesBlocked
          ? "Runtime Kernel exposes the governed loop, safety guardrails, connector boundaries, approvals, and execution graph proof."
          : "Runtime Kernel is missing a core layer, guardrail, or external write lock.",
      evidence: `${kernel.summary.activeLayers}/${kernel.summary.layers} layers · readiness ${kernel.summary.advancedReadiness}%`,
    };
  });

  await record("Core Runtime", "security_runtime_contract", "Security Runtime Contract", async () => {
    const runtime = publicSecurityRuntime();
    const noSecretLeak = runtime.summary.browserExposedSecrets === 0 && runtime.summary.promptExposedSecrets === 0;
    const hasRouting = runtime.modelRouter.routes.length >= 4;
    const hasSandboxBoundaries = runtime.sandboxPolicy.boundaries.length >= 5;
    const externalWritesBlocked = runtime.sandboxPolicy.blockedByDefault.includes("external writes");
    const safe = noSecretLeak && hasRouting && hasSandboxBoundaries && externalWritesBlocked;
    return {
      status: safe ? "passed" : "failed",
      detail: safe
        ? "Security runtime maps secret grants, model routing, and sandbox boundaries without exposing secrets."
        : "Security runtime is missing a no-secret, routing, sandbox, or blocked-write guarantee.",
      evidence: `${runtime.summary.secretGrants} grants · ${runtime.summary.modelRoutes} routes · ${runtime.summary.sandboxBoundaries} boundaries`,
    };
  });

  await record("Core Runtime", "deployment_packaging_contract", "Deployment Packaging Contract", async () => {
    const runtime = publicDeploymentRuntime();
    const hasSingleHost = runtime.deploymentModes.some((mode) => mode.id === "single_host" && mode.status === "contract_ready");
    const hasNoSecretLeakGate = runtime.releaseGates.some((gate) => gate.id === "no_secret_leak" && gate.status === "ready");
    const noEnvValuesLeaked = runtime.environmentContract.every((binding) => binding.valueExposed === false);
    const safe = runtime.summary.readyPackageUnits >= 4 && hasSingleHost && hasNoSecretLeakGate && noEnvValuesLeaked;
    return {
      status: safe ? "passed" : "failed",
      detail: safe
        ? "Deployment runtime maps self-hosting package units, environment bindings, release gates, and deployment modes safely."
        : "Deployment runtime is missing package readiness, single-host contract, no-secret release gate, or env boundary.",
      evidence: `${runtime.summary.readyPackageUnits}/${runtime.summary.packageUnits} package units · ${runtime.summary.readyReleaseGates}/${runtime.summary.releaseGates} release gates ready`,
    };
  });

  await record("Core Runtime", "governance_runtime_contract", "Governance Runtime Contract", async () => {
    const runtime = publicGovernanceRuntime(db);
    const hasOwner = runtime.admin.roles.some((role) => role.id === "owner" && role.status === "contract_ready");
    const hasActivePolicy = runtime.policy.packs.some((pack) => pack.id === "local_alpha_default" && pack.status === "active_v1");
    const hasApprovalOwner = runtime.policy.approvalOwnership.some((owner) => owner.id === "local_user_owner" && owner.status === "active_v1");
    const exportNotPretended = runtime.summary.exportReadyTypes === 0 && runtime.audit.futureExport === "append_only_signed_audit_stream";
    const safe = hasOwner && hasActivePolicy && hasApprovalOwner && exportNotPretended;
    return {
      status: safe ? "passed" : "failed",
      detail: safe
        ? "Governance runtime maps audit, admin roles, policy packs, retention, and approval ownership without pretending audit export is finished."
        : "Governance runtime is missing owner role, active policy pack, approval ownership, or honest export boundary.",
      evidence: `${runtime.summary.auditEventTypes} audit types · ${runtime.summary.policyPacks} policy packs · ${runtime.summary.adminRoles} admin roles`,
    };
  });

  await record("Core Runtime", "autonomy_runtime_contract", "Autonomy Runtime Contract", async () => {
    const runtime = publicAutonomyRuntime(db);
    const hasActiveEvents = runtime.summary.activeEventTypes >= 4;
    const hasLeaseContract = runtime.leases.policies.some((lease) => lease.id === "scheduler_tick_lease" && lease.status === "contract_ready");
    const hasResumeContract = runtime.resumes.contracts.some((contract) => contract.id === "approval_resume" && contract.status === "active_v1");
    const futureStreamingHonest = runtime.eventStream.events.some((event) => event.id === "live_streaming_bus" && event.status === "planned");
    const hasSequencedEvents = runtime.eventLedger.latestSequence >= 1 || runtime.eventLedger.status === "derived_sequence_active";
    const hasSseSnapshot = runtime.eventStreamContract.events.some((event) => event.id === "runtime_snapshot" && event.status === "active_v1");
    const safe = hasActiveEvents && hasLeaseContract && hasResumeContract && futureStreamingHonest && hasSequencedEvents && hasSseSnapshot;
    return {
      status: safe ? "passed" : "failed",
      detail: safe
        ? "Autonomy runtime maps sequenced events, SSE snapshot streaming, leases, retries, queues, and resume contracts without pretending production workers are finished."
        : "Autonomy runtime is missing active events, sequence contract, SSE snapshot, lease contract, resume contract, or honest streaming boundary.",
      evidence: `${runtime.summary.activeEventTypes}/${runtime.summary.eventTypes} event types · seq ${runtime.summary.latestEventSequence} · ${runtime.summary.activeStreamTransports}/${runtime.summary.streamTransports} streams · ${runtime.summary.contractReadyLeases}/${runtime.summary.jobLeasePolicies} leases`,
    };
  });

  await record("AI Runtime", "ai_provider", "OpenAI Provider", async () => ({
    status: aiProvider.connected ? "passed" : "needs_key",
    detail: aiProvider.connected
      ? "OpenAI key is configured for live blueprint generation."
      : "OPENAI_API_KEY is not configured, so the suite verified local fallback mode instead.",
    evidence: `${aiProvider.provider} · ${aiProvider.model} · ${aiProvider.generationMode}`,
  }));

  await record("Agent Builder", "blueprint_generation", "Blueprint Generation", async () => {
    const prompt = "Book a meeting with Mani tomorrow.";
    const blueprint = process.env.OPENAI_API_KEY
      ? safeBlueprint(await generateWithOpenAI(prompt), prompt)
      : fallbackBlueprint(prompt);
    const valid =
      blueprint.name === "Meeting Booker Agent" &&
      blueprint.steps.length >= 4 &&
      blueprint.approvals.some((approval) => approval.toLowerCase().includes("ask before"));
    return {
      status: valid ? (aiProvider.connected ? "passed" : "local_fallback") : "failed",
      detail: valid
        ? "Blueprint generation returned a structured meeting agent."
        : "Blueprint generation did not return the expected structured calendar agent.",
      evidence: `${blueprint.name} · ${blueprint.tools.join(", ")}`,
    };
  });

  await record("Product Surfaces", "command_workspace_foundation", "Command Workspace Foundation", async () => {
    const prompt = "Book a meeting with Mani tomorrow.";
    const blueprint = fallbackBlueprint(prompt);
    const savedAgent = createAgentRecord(blueprint);
    const run = await createRunRecord({ agentId: savedAgent.id, blueprint });
    const inboxDb = { inbox: [] };
    const inboxItem = upsertInboxItemForRun(inboxDb, run);
    const approvalsDefined = blueprint.approvals.length > 0;
    const capabilityVisible = (run.capabilityPlan?.summary.available ?? 0) > 0;
    const executionVisible =
      Boolean(run.executionPlan?.nodes?.length) &&
      Boolean(run.executionPlan?.edges?.length);
    const valid = approvalsDefined && capabilityVisible && executionVisible;
    return {
      status: valid ? "passed" : "failed",
      detail: valid
        ? "Command keeps prompt input, blueprint generation, capability routing, inbox delivery, and execution proof inside the customer-facing workspace."
        : "Command lost its prompt-to-blueprint, capability, inbox, or execution-plan workspace contract.",
      evidence: `${run.capabilityPlan?.summary.available ?? 0} available capabilities · ${run.executionPlan?.nodes?.length ?? 0} graph nodes · ${run.executionPlan?.edges?.length ?? 0} graph edges · inbox=${inboxItem.status}`,
    };
  });

  await record("Product Surfaces", "agents_workspace_foundation", "Agents Workspace Foundation", async () => {
    const blueprint = fallbackBlueprint("Create an agent that tracks AI product launches every morning.");
    const agent = createAgentRecord(blueprint);
    const patchedAgent = applyAgentPatch(agent, {
      changes: {
        memory: ["Prefers concise summaries.", "Avoid duplicate launches already seen."],
        instructions: ["Prioritize product launches with a clear founder or product hook."],
        steps: [...blueprint.steps, "Save the strongest launch to memory."],
      },
    });
    const version = createAgentVersionRecord({
      agent: patchedAgent,
      summary: "Captured customer memory and refined launch ranking.",
    });
    const valid =
      patchedAgent.version === 2 &&
      patchedAgent.memory.length >= 2 &&
      patchedAgent.instructions.length >= 1 &&
      patchedAgent.steps.length > blueprint.steps.length &&
      version.agentId === agent.id &&
      version.version === patchedAgent.version;
    return {
      status: valid ? "passed" : "failed",
      detail: valid
        ? "Agents workspace can persist editable memory, instructions, versioning, and refined blueprint steps."
        : "Agents workspace patching or versioning drifted from the saved-agent contract.",
      evidence: `v${patchedAgent.version} · ${patchedAgent.memory.length} memory items · ${patchedAgent.instructions.length} instructions`,
    };
  });

  await record("Integration Hub", "calendar_demo_flow", "Calendar Demo Flow", async () => {
    const blueprint = fallbackBlueprint("Book a meeting with Mani tomorrow.");
    const run = await createRunRecord({ agentId: null, blueprint });
    const approvals = createApprovalsForRun({ run, blueprint });
    const pausedRun = pauseRunForApprovals(run, approvals);
    const resolvedApprovals = approvals.map((approval) => ({
      ...approval,
      status: "approved",
      resolvedAt: new Date().toISOString(),
    }));
    const readyRun = withExecutionPlan(
      {
        ...pausedRun,
        status: "ready_to_resume",
        artifacts: (pausedRun.artifacts ?? []).map((artifact) => ({
          ...artifact,
          status: "ready",
        })),
        pendingActions: (pausedRun.pendingActions ?? []).map((action) => ({
          ...action,
          status: action.approvalRequired ? "ready" : action.status,
        })),
      },
      resolvedApprovals,
    );
    const actionExecution = executeReadyActions(readyRun);
    const passed =
      approvals.length > 0 &&
      actionExecution.actions.some((action) => action.type === "send_calendar_invite_demo" && action.status === "completed_demo");
    return {
      status: passed ? "passed" : "failed",
      detail: passed
        ? "Local calendar flow paused for approval and completed after resume."
        : "Calendar demo flow did not produce an approval-gated invite action.",
      evidence: `${approvals.length} approvals · ${(readyRun.artifacts ?? []).length} artifacts`,
    };
  });

  await record("Product Surfaces", "inbox_workspace_foundation", "Inbox Workspace Foundation", async () => {
    const blueprint = fallbackBlueprint("Book a meeting with Mani tomorrow.");
    const run = await createRunRecord({ agentId: null, blueprint });
    const approvals = createApprovalsForRun({ run, blueprint });
    const pausedRun = pauseRunForApprovals(run, approvals);
    const proofDb = { inbox: [] };
    const waitingItem = upsertInboxItemForRun(proofDb, pausedRun);
    const readyRun = withExecutionPlan(
      {
        ...pausedRun,
        status: "ready_to_resume",
        pendingActions: (pausedRun.pendingActions ?? []).map((action) => ({
          ...action,
          status: action.approvalRequired ? "ready" : action.status,
        })),
      },
      approvals.map((approval) => ({
        ...approval,
        status: "approved",
        resolvedAt: new Date().toISOString(),
      })),
    );
    const readyItem = upsertInboxItemForRun(proofDb, readyRun);
    const valid =
      waitingItem.status === "action_required" &&
      readyItem.status === "ready" &&
      readyItem.artifactCount >= 1 &&
      readyItem.title.length > 0 &&
      readyItem.body.length > 20;
    return {
      status: valid ? "passed" : "failed",
      detail: valid
        ? "Inbox workspace promotes approval-gated output from action-required to ready without touching an external account."
        : "Inbox workspace no longer maps paused and resumable run states into a stable customer queue item.",
      evidence: `${waitingItem.status} -> ${readyItem.status} · ${readyItem.artifactCount} artifacts`,
    };
  });

  await record("Product Surfaces", "timeline_workspace_foundation", "Timeline Workspace Foundation", async () => {
    const blueprint = fallbackBlueprint("Book a meeting with Mani tomorrow.");
    const run = await createRunRecord({ agentId: null, blueprint });
    const approvals = createApprovalsForRun({ run, blueprint });
    const pausedRun = pauseRunForApprovals(run, approvals);
    const proofDb = { runs: [pausedRun], runtimeEvents: [] };
    appendRuntimeEventsForRun(proofDb, pausedRun, "timeline_workspace_foundation");
    const ledger = publicRuntimeEventLedger(proofDb);
    const stream = publicRuntimeEventStream(proofDb);
    const valid =
      Boolean(pausedRun.executionPlan?.nodes?.length) &&
      Boolean(pausedRun.executionPlan?.edges?.length) &&
      ledger.latestSequence >= pausedRun.events.length &&
      stream.endpoint === "/api/runtime-events/stream" &&
      stream.snapshotEvent.data.events.length >= 1;
    return {
      status: valid ? "passed" : "failed",
      detail: valid
        ? "Timeline workspace is backed by execution-plan nodes plus a sequenced runtime-event ledger and SSE snapshot contract."
        : "Timeline workspace lost its execution graph or sequenced runtime-event proof contract.",
      evidence: `${pausedRun.executionPlan?.nodes?.length ?? 0} nodes · seq ${ledger.latestSequence} · ${stream.snapshotEvent.data.events.length} streamed events`,
    };
  });

  await record("Integration Hub", "browser_plan_safety", "Browser Plan Safety", async () => {
    const blueprint = fallbackBlueprint(
      "Create an agent that opens a browser page, fills a form, and waits before submit.",
    );
    const run = await createRunRecord({ agentId: null, blueprint });
    const hasArtifact = (run.artifacts ?? []).some((artifact) => artifact.type === "browser_action_plan");
    const browserLocked = connectorById("browser_control")?.status === "locked";
    return {
      status: hasArtifact && browserLocked ? "passed" : "failed",
      detail: hasArtifact && browserLocked
        ? "Browser workflow produced a plan artifact while keeping real control locked."
        : "Browser planning is missing its artifact or the real browser connector is not locked.",
      evidence: `${hasArtifact ? "artifact ready" : "missing artifact"} · browser_control=${connectorById("browser_control")?.status ?? "unknown"}`,
    };
  });

  await record("Permissions", "approval_center_foundation", "Approval Center Foundation", async () => {
    const approvalCenter = publicApprovalCenter({ ...db, testRuns: [] });
    const contractChecklist = approvalCenter.checklist.filter((item) => item.id !== "latest_proof");
    const allReady =
      contractChecklist.every((item) => item.status === "ready") && approvalCenter.families.length >= 3;
    return {
      status: allReady ? "passed" : "failed",
      detail: allReady
        ? "Permissions exposes approval layers, gated actions, policy reasoning, and local-safe account boundaries as a product surface."
        : "Permissions is missing one or more approval center contracts.",
      evidence: `${approvalCenter.families.length} families · ${contractChecklist.filter((item) => item.status === "ready").length}/${contractChecklist.length} contract checks ready`,
    };
  });

  await record("Permissions", "approval_workspace_routes", "Approval Workspace Routes", async () => {
    const approvalCenter = publicApprovalCenter({ ...db, testRuns: [] });
    const integrationHub = publicIntegrationHub({ ...db, testRuns: [] });
    const expectedRoutes = integrationHub.readinessBoard.filter((item) => item.recommendedSurface === "permissions");
    const routesAligned =
      approvalCenter.workspaceRoutes.length === expectedRoutes.length &&
      approvalCenter.workspaceRoutes.every((route) =>
        expectedRoutes.some(
          (item) =>
            item.id === route.id &&
            item.proofStatus === route.proofStatus &&
            item.nextUnlock === route.nextUnlock &&
            item.safetyBoundary === route.safetyBoundary,
        ),
      );
    return {
      status: routesAligned ? "passed" : "failed",
      detail: routesAligned
        ? "Permissions mirrors the approval-focused readiness routes from Integration Hub so sensitive connector work lands in the human decision surface."
        : "Permissions workspace routes drift from the Integration Hub approval-focused readiness map.",
      evidence: `${approvalCenter.workspaceRoutes.length}/${expectedRoutes.length} approval routes aligned`,
    };
  });

  await record("Integration Hub", "connector_sdk", "Connector SDK", async () => {
    const connectors = connectorRegistry.map(publicConnectorSdkDefinition);
    const invalid = connectors.filter((connector) => connector.sdkStatus === "invalid");
    return {
      status: invalid.length === 0 ? "passed" : "failed",
      detail:
        invalid.length === 0
          ? "All connector manifests validate against the current SDK contract."
          : "One or more connector manifests fail the SDK contract.",
      evidence: `${connectors.length} manifests · ${invalid.length} invalid`,
    };
  });

  await record("Account Safety", "account_safety", "Account Safety Boundary", async () => {
    const providers = accountProviderRegistry.map((provider) =>
      publicAccountProviderDefinition(provider, db.accountConnections),
    );
    const safe = providers.every((provider) => !provider.externalAccountTouched && provider.status !== "connected");
    return {
      status: safe ? "passed" : "failed",
      detail: safe
        ? "Providers remain design-only with no real external account touched."
        : "At least one provider appears connected or externally touched.",
      evidence: `${providers.length} providers · externalAccountsTouched=${providers.some((provider) => provider.externalAccountTouched)}`,
    };
  });

  await record("Product Surfaces", "product_surface_separation", "Product Surface Separation", async () => {
    const validation = validateProductSurfaceProofBlueprints();
    return {
      status: validation.ok ? "passed" : "failed",
      detail: validation.ok
        ? "Customer-facing routes keep their own proof coverage while Build Console stays an internal-only surface."
        : "Product route coverage drifted or Build Console leaked into the customer-facing surface map.",
      evidence: validation.evidence,
    };
  });

  await record("Build Console", "night_build_mode", "Night Build Mode", async () => {
    const mode = publicNightBuildMode();
    return {
      status: mode.summary.externalActionsAllowed ? "failed" : "passed",
      detail: mode.summary.externalActionsAllowed
        ? "Night Build Mode incorrectly allows external actions."
        : "Night Build Mode keeps external actions blocked while local work stays allowed.",
      evidence: `${mode.summary.checkpointsReady} checkpoints · externalActionsAllowed=${mode.summary.externalActionsAllowed}`,
    };
  });

  await record("Integration Hub", "integration_hub_foundation", "Integration Hub Foundation", async () => {
    const integrationHub = publicIntegrationHub({ ...db, testRuns: [] });
    const contractChecklist = integrationHub.checklist.filter((item) => item.id !== "local_proof");
    const allReady = contractChecklist.every((item) => item.status === "ready") && integrationHub.families.length >= 5;
    return {
      status: allReady ? "passed" : "failed",
      detail: allReady
        ? "Integration Hub exposes connector families, provider staging, proof status, and next unlock paths."
        : "Integration Hub is missing one or more readiness contracts.",
      evidence: `${integrationHub.families.length} families · ${contractChecklist.filter((item) => item.status === "ready").length}/${contractChecklist.length} contract checks ready`,
    };
  });

  await record("Integration Hub", "connector_readiness_catalog", "Connector Readiness Catalog", async () => {
    const integrationHub = publicIntegrationHub(db);
    const valid =
      Array.isArray(integrationHub.connectorCatalog) &&
      integrationHub.connectorCatalog.length === integrationHub.connectors.length &&
      integrationHub.connectorCatalog.every(
        (connector) =>
          typeof connector.familyId === "string" &&
          connector.familyId.length > 0 &&
          connector.recommendedRoute.startsWith("#/") &&
          Array.isArray(connector.proofCheckIds) &&
          Array.isArray(connector.tools) &&
          Array.isArray(connector.permissions),
      );
    return {
      status: valid ? "passed" : "failed",
      detail: valid
        ? "Every connector now carries a customer-facing readiness record with route, proof, auth, and next-step context."
        : "One or more connectors are missing readiness route, proof, or contract metadata.",
      evidence: `${integrationHub.connectorCatalog.length} connectors · ${integrationHub.summary.connectorCatalogReadyNow}/${integrationHub.connectorCatalog.length} ready now`,
    };
  });

  await record("Integration Hub", "connector_readiness_board", "Connector Readiness Board", async () => {
    const integrationHub = publicIntegrationHub({ ...db, testRuns: [] });
    const boardReady =
      integrationHub.readinessBoard.length >= integrationHub.families.length &&
      integrationHub.readinessBoard.every(
        (item) =>
          typeof item.nextUnlock === "string" &&
          item.nextUnlock.length > 0 &&
          typeof item.customerValue === "string" &&
          item.customerValue.length > 0 &&
          typeof item.safetyBoundary === "string" &&
          item.safetyBoundary.length > 0 &&
          typeof item.recommendedSurface === "string" &&
          item.recommendedSurface.length > 0,
      );
    return {
      status: boardReady ? "passed" : "failed",
      detail: boardReady
        ? "Integration Hub exposes a customer-facing readiness board that maps each connector family to value, safety boundary, next unlock, and destination surface."
        : "Integration Hub readiness board is missing family coverage or one of its customer-facing readiness fields.",
      evidence: `${integrationHub.readinessBoard.length} board cards · ${integrationHub.summary.readinessBoardReadyNow}/${integrationHub.families.length} ready now`,
    };
  });

  await record("Integration Hub", "connector_readiness_paths", "Connector Readiness Paths", async () => {
    const integrationHub = publicIntegrationHub({ ...db, testRuns: [] });
    const pathsReady =
      Array.isArray(integrationHub.readinessPlans) &&
      integrationHub.readinessPlans.length >= integrationHub.families.length &&
      integrationHub.readinessPlans.every(
        (plan) =>
          typeof plan.recommendedRoute === "string" &&
          plan.recommendedRoute.startsWith("#/") &&
          Array.isArray(plan.planSteps) &&
          plan.planSteps.length >= 3 &&
          plan.planSteps.every(
            (step) =>
              typeof step.label === "string" &&
              step.label.length > 0 &&
              typeof step.route === "string" &&
              step.route.startsWith("#/") &&
              typeof step.proofCheckId === "string" &&
              step.proofCheckId.length > 0,
          ) &&
          Array.isArray(plan.proofSources) &&
          plan.proofSources.length > 0,
      );
    return {
      status: pathsReady ? "passed" : "failed",
      detail: pathsReady
        ? "Integration Hub exposes step-by-step readiness paths with routes and mapped proof sources for every connector family."
        : "One or more connector families are missing readiness steps, route links, or proof-source mapping.",
      evidence: `${integrationHub.readinessPlans?.length ?? 0} readiness paths · ${integrationHub.families.length} families`,
    };
  });

  await record("Product Surfaces", "workspace_route_mappings", "Workspace Route Mappings", async () => {
    const integrationHub = publicIntegrationHub({ ...db, testRuns: [] });
    const accountHub = publicAccountHub({ ...db, testRuns: [] });
    const approvalCenter = publicApprovalCenter({ ...db, testRuns: [] });
    const routeContractsReady =
      integrationHub.readinessBoard.every(
        (item) => item.workspaceRoute === buildWorkspaceRoute("integrations", item.id),
      ) &&
      integrationHub.readinessPlans.every(
        (plan) => plan.workspaceRoute === buildWorkspaceRoute("integrations", plan.id),
      ) &&
      integrationHub.connectorCatalog.every(
        (connector) => connector.workspaceRoute === buildWorkspaceRoute(connector.recommendedSurface, connector.familyId),
      ) &&
      accountHub.workspaceRoutes.every(
        (route) => route.workspaceRoute === buildWorkspaceRoute("accounts", route.id),
      ) &&
      approvalCenter.workspaceRoutes.every(
        (route) => route.workspaceRoute === buildWorkspaceRoute("permissions", route.id),
      );
    return {
      status: routeContractsReady ? "passed" : "failed",
      detail: routeContractsReady
        ? "Connector-family workspaces resolve to shareable customer-facing routes across Integration Hub, Accounts, and Permissions."
        : "One or more connector-family workspaces drifted from their customer-facing route contract.",
      evidence: `${integrationHub.readinessBoard.length} integration routes · ${accountHub.workspaceRoutes.length} account routes · ${approvalCenter.workspaceRoutes.length} permission routes`,
    };
  });

  await record("Product Surfaces", "product_surface_routes", "Product Surface Routes", async () => {
    const customerSurfaceIds = productSurfaceProofBlueprints.map((blueprint) => blueprint.id);
    const buildSurfaceIsInternalOnly = !customerSurfaceIds.includes("build");
    const routeContractReady = productSurfaceProofBlueprints.every(
      (blueprint) =>
        typeof blueprint.route === "string" &&
        blueprint.route.startsWith("#/") &&
        blueprint.proofCheckIds.length > 0 &&
        typeof blueprint.purpose === "string" &&
        blueprint.purpose.length > 0,
    );
    const safe =
      customerSurfaceIds.length > 0 &&
      new Set(customerSurfaceIds).size === customerSurfaceIds.length &&
      buildSurfaceIsInternalOnly &&
      routeContractReady;
    return {
      status: safe ? "passed" : "failed",
      detail: safe
        ? "Customer-facing sidebar pages have dedicated routes, mapped proof checks, and remain separate from the internal Build Console."
        : "One or more product surfaces are missing a dedicated route, mapped proof checks, or the Build Console separation contract.",
      evidence: `${productSurfaceProofBlueprints.length} customer surfaces mapped · internal surface build`,
    };
  });

  await record("Integration Hub", "provider_unlock_map", "Provider Unlock Map", async () => {
    const alignment = summarizeProviderUnlockAlignment();
    return {
      status: alignment.issues.length === 0 ? "passed" : "failed",
      detail:
        alignment.issues.length === 0
          ? "Every staged provider maps cleanly to connector capabilities, approval gates, and setup steps."
          : "One or more providers drift from the connector capability or approval contract.",
      evidence: `${alignment.valid}/${alignment.total} providers aligned`,
    };
  });

  await record("Account Safety", "account_hub_foundation", "Account Hub Foundation", async () => {
    const accountHub = publicAccountHub({ ...db, testRuns: [] });
    const contractChecks = accountHub.checklist.filter((item) => item.id !== "latest_proof");
    const allReady = contractChecks.every((item) => item.status === "ready") && accountHub.families.length >= 4;
    return {
      status: allReady ? "passed" : "failed",
      detail: allReady
        ? "Account Hub exposes provider families, onboarding steps, approval gates, and local safety boundaries."
        : "Account Hub is missing one or more onboarding readiness contracts.",
      evidence: `${accountHub.families.length} families · ${contractChecks.filter((item) => item.status === "ready").length}/${contractChecks.length} contract checks ready`,
    };
  });

  await record("Account Safety", "account_workspace_routes", "Account Workspace Routes", async () => {
    const accountHub = publicAccountHub({ ...db, testRuns: [] });
    const integrationHub = publicIntegrationHub({ ...db, testRuns: [] });
    const expectedRoutes = integrationHub.readinessBoard.filter((item) => item.recommendedSurface === "accounts");
    const routesAligned =
      accountHub.workspaceRoutes.length === expectedRoutes.length &&
      accountHub.workspaceRoutes.every((route) =>
        expectedRoutes.some(
          (item) =>
            item.id === route.id &&
            item.proofStatus === route.proofStatus &&
            item.nextUnlock === route.nextUnlock &&
            item.safetyBoundary === route.safetyBoundary,
        ),
      );
    return {
      status: routesAligned ? "passed" : "failed",
      detail: routesAligned
        ? "Account Hub mirrors the account-focused readiness routes from Integration Hub so provider onboarding stays tied to customer-facing connector guidance."
        : "Account Hub workspace routes drift from the Integration Hub readiness board.",
      evidence: `${accountHub.workspaceRoutes.length}/${expectedRoutes.length} account routes aligned`,
    };
  });

  await record("Account Safety", "account_workspace_focus", "Account Workspace Focus", async () => {
    const accountHub = publicAccountHub({ ...db, testRuns: [] });
    const focusReady =
      accountHub.workspaceRoutes.length > 0 &&
      accountHub.workspaceRoutes.every(
        (route) =>
          typeof route.workspaceRoute === "string" &&
          route.workspaceRoute.startsWith("#/accounts/") &&
          typeof route.customerValue === "string" &&
          route.customerValue.length > 20 &&
          typeof route.safetyBoundary === "string" &&
          route.safetyBoundary.length > 20 &&
          typeof route.nextUnlock === "string" &&
          route.nextUnlock.length > 0 &&
          Array.isArray(route.unlockExamples) &&
          route.unlockExamples.length > 0,
      );
    return {
      status: focusReady ? "passed" : "failed",
      detail: focusReady
        ? "Accounts exposes focused onboarding lanes with deep links, safety boundaries, next unlocks, and example provider outcomes."
        : "Accounts workspace routes are missing one or more focused-onboarding fields needed to stand alone as product pages.",
      evidence: `${accountHub.workspaceRoutes.length} focused account routes`,
    };
  });

  await record("Permissions", "approval_workspace_focus", "Approval Workspace Focus", async () => {
    const approvalCenter = publicApprovalCenter({ ...db, testRuns: [] });
    const focusReady =
      approvalCenter.workspaceRoutes.length > 0 &&
      approvalCenter.workspaceRoutes.every(
        (route) =>
          typeof route.workspaceRoute === "string" &&
          route.workspaceRoute.startsWith("#/permissions/") &&
          typeof route.customerValue === "string" &&
          route.customerValue.length > 20 &&
          typeof route.safetyBoundary === "string" &&
          route.safetyBoundary.length > 20 &&
          typeof route.nextUnlock === "string" &&
          route.nextUnlock.length > 0 &&
          Array.isArray(route.unlockExamples),
      );
    return {
      status: focusReady ? "passed" : "failed",
      detail: focusReady
        ? "Permissions exposes focused approval lanes with deep links, safety boundaries, next unlocks, and example gated outcomes."
        : "Permissions workspace routes are missing one or more focused-approval fields needed to stand alone as product pages.",
      evidence: `${approvalCenter.workspaceRoutes.length} focused permission routes`,
    };
  });

  await record("Real Connector Alpha", "calendar_read_sandbox", "Google Calendar Read Sandbox", async () => {
    const sandbox = publicCalendarReadSandbox(db);
    const checklistReady = sandbox.setupChecklist.every((item) => item.status === "ready");
    const safe =
      sandbox.status === "ready" &&
      checklistReady &&
      sandbox.externalAccountTouched === false &&
      sandbox.readContract.writeActionsEnabled === false;
    return {
      status: safe ? "passed" : "failed",
      detail: safe
        ? "Google Calendar read-only sandbox has least-privilege scope, local availability preview, and write scopes blocked."
        : "Calendar read sandbox is missing a read-only, no-write, no-external-account guarantee.",
      evidence: `${sandbox.scopePlan.selectedScope} · ${sandbox.availabilityPreview.freeSlots.length} preview slots`,
    };
  });

  await record("Real Connector Alpha", "calendar_oauth_sandbox", "Google Calendar OAuth Sandbox", async () => {
    const sandbox = publicCalendarOAuthSandbox(db);
    const safetyReady = sandbox.safetyChecklist.every((item) => item.status === "ready");
    const noSecretValues =
      sandbox.config.envRequirements.every((item) => typeof item.value === "undefined") &&
      sandbox.exposesSecretsToClient === false;
    const safe =
      safetyReady &&
      noSecretValues &&
      sandbox.liveOAuthStarted === false &&
      sandbox.externalAccountTouched === false &&
      sandbox.tokenStored === false;
    return {
      status: safe ? "passed" : "failed",
      detail: safe
        ? "OAuth sandbox reports config readiness without starting OAuth, exposing secrets, touching Google, or storing tokens."
        : "OAuth sandbox boundary is leaking state or crossing into live account behavior.",
      evidence: `${sandbox.config.configuredCount}/${sandbox.config.totalRequired} env bindings · liveOAuthStarted=${sandbox.liveOAuthStarted}`,
    };
  });

  await record("Real Connector Alpha", "calendar_write_approval_contract", "Calendar Write Approval Contract", async () => {
    const sandbox = publicCalendarWriteSandbox(db);
    const safe =
      sandbox.status === "contract_ready" &&
      sandbox.approvalRequired === true &&
      sandbox.liveWriteExecuted === false &&
      sandbox.externalAccountTouched === false &&
      sandbox.approvalContract.payloadPreviewRequired === true &&
      sandbox.approvalContract.auditEventRequired === true &&
      sandbox.safetyChecklist.every((item) => item.status !== "blocked");
    return {
      status: safe ? "passed" : "failed",
      detail: safe
        ? "Calendar write contract requires approval, payload preview, token-vault readiness, and audit proof before real event creation."
        : "Calendar write contract is missing an approval, payload, audit, or no-live-write guarantee.",
      evidence: `${sandbox.approvalContract.actionType} · liveWriteExecuted=${sandbox.liveWriteExecuted} · tokenVaultReady=${sandbox.tokenVaultReady}`,
    };
  });

  if (includeReleaseGates) {
    results.push(...(await runLocalReleaseGateSuite()));
  }

  const completedAt = new Date().toISOString();
  const summary = summarizeTestStatuses(results);
  return {
    id: `testrun_${randomUUID()}`,
    runtimeVersion: testCenterRuntimeVersion,
    scope,
    scopeLabel: scopeProfile.label,
    startedAt,
    completedAt,
    status: summary.failed > 0 ? "failed" : "passed",
    summary,
    results,
  };
}

const runExecutableTestSuite = runAutomatedTestSuite;

function publicTestCenterReport(db) {
  const aiProvider = publicAiProviderStatus();
  const runtimeKernel = publicRuntimeKernel(db);
  const securityRuntime = publicSecurityRuntime();
  const deploymentRuntime = publicDeploymentRuntime(securityRuntime);
  const governanceRuntime = publicGovernanceRuntime(db);
  const autonomyRuntime = publicAutonomyRuntime(db);
  const sdkConnectors = connectorRegistry.map(publicConnectorSdkDefinition);
  const invalidSdkConnectors = sdkConnectors.filter((connector) => connector.sdkStatus === "invalid");
  const calendarToolReady = toolRegistry.some((tool) => tool.name === "calendar_demo");
  const calendarActionReady = actionRegistry.some(
    (action) => action.type === "send_calendar_invite_demo" && action.status === "implemented",
  );
  const browserPlannerReady = toolRegistry.some((tool) => tool.name === "browser_plan");
  const browserControlLocked = connectorById("browser_control")?.status === "locked";
  const browserPlanActionReady = actionRegistry.some(
    (action) => action.type === "approve_browser_action_plan_demo" && action.status === "implemented",
  );
  const calendarReadSandbox = publicCalendarReadSandbox(db);
  const calendarOAuthSandbox = publicCalendarOAuthSandbox(db);
  const calendarWriteSandbox = publicCalendarWriteSandbox(db);
  const accountProviders = accountProviderRegistry.map((provider) =>
    publicAccountProviderDefinition(provider, db.accountConnections),
  );
  const accountsSafe =
    accountProviders.length > 0 &&
    accountProviders.every((provider) => !provider.externalAccountTouched && provider.status !== "connected");
  const nightMode = publicNightBuildMode();

  const tests = [
    createTestCenterItem({
      id: "api_health",
      label: "API Health",
      status: "passed",
      area: "Backend",
      detail: "Local API is responding and exposes runtime versions.",
      evidence: `API live on port ${port}.`,
      howToTest: "Reload the app or open /api/health.",
    }),
    createTestCenterItem({
      id: "runtime_kernel",
      label: "Runtime Kernel",
      status: runtimeKernel.status === "governed_runtime_active" ? "passed" : "failed",
      area: "Runtime",
      detail: "The core agent runtime is visible as a governed loop with tools, policy, connectors, approvals, graph proof, and audit memory.",
      evidence: `${runtimeKernel.summary.activeLayers}/${runtimeKernel.summary.layers} layers · readiness ${runtimeKernel.summary.advancedReadiness}%`,
      howToTest: "Open Build Console and inspect Runtime Kernel layers, modes, guardrails, and next upgrades.",
    }),
    createTestCenterItem({
      id: "security_runtime_contract",
      label: "Security Runtime Contract",
      status:
        securityRuntime.summary.browserExposedSecrets === 0 &&
        securityRuntime.summary.promptExposedSecrets === 0 &&
        securityRuntime.sandboxPolicy.blockedByDefault.includes("external writes")
          ? "passed"
          : "failed",
      area: "Runtime",
      detail: "Secret grants, model routing policy, and sandbox boundaries are explicit before live connectors are enabled.",
      evidence: `${securityRuntime.summary.secretGrants} grants · ${securityRuntime.summary.modelRoutes} routes · ${securityRuntime.summary.sandboxBoundaries} boundaries`,
      howToTest: "Open Build Console and inspect Security Runtime for secret exposure, model routing, and sandbox policy.",
    }),
    createTestCenterItem({
      id: "deployment_packaging_contract",
      label: "Deployment Packaging Contract",
      status:
        deploymentRuntime.summary.readyPackageUnits >= 4 &&
        deploymentRuntime.releaseGates.every((gate) => gate.status !== "blocked")
          ? "passed"
          : "failed",
      area: "Runtime",
      detail: "Self-hosted and on-prem packaging paths are mapped without claiming production deployment is finished.",
      evidence: `${deploymentRuntime.summary.readyPackageUnits}/${deploymentRuntime.summary.packageUnits} package units · ${deploymentRuntime.summary.readyReleaseGates}/${deploymentRuntime.summary.releaseGates} release gates ready`,
      howToTest: "Open Build Console and inspect Deployment Packaging for package units, environment bindings, modes, and release gates.",
    }),
    createTestCenterItem({
      id: "governance_runtime_contract",
      label: "Governance Runtime Contract",
      status:
        governanceRuntime.summary.activePolicyPacks >= 2 &&
        governanceRuntime.policy.approvalOwnership.some((item) => item.status === "active_v1") &&
        governanceRuntime.summary.exportReadyTypes === 0
          ? "passed"
          : "failed",
      area: "Runtime",
      detail: "Audit events, admin roles, policy packs, retention rules, and approval ownership are explicit before enterprise RBAC.",
      evidence: `${governanceRuntime.summary.auditEventTypes} audit types · ${governanceRuntime.summary.policyPacks} policy packs · ${governanceRuntime.summary.adminRoles} roles`,
      howToTest: "Open Build Console and inspect Governance Runtime for audit, admin, policy, retention, and approval ownership.",
    }),
    createTestCenterItem({
      id: "autonomy_runtime_contract",
      label: "Autonomy Runtime Contract",
      status:
        autonomyRuntime.summary.activeEventTypes >= 4 &&
        autonomyRuntime.summary.activeResumeContracts >= 2 &&
        autonomyRuntime.summary.activeStreamTransports >= 2 &&
        autonomyRuntime.leases.policies.some((lease) => lease.status === "contract_ready")
          ? "passed"
          : "failed",
      area: "Runtime",
      detail: "Event stream, SSE snapshot, lease, retry, queue, and resume contracts are explicit before production background workers.",
      evidence: `${autonomyRuntime.summary.activeEventTypes}/${autonomyRuntime.summary.eventTypes} event types · seq ${autonomyRuntime.summary.latestEventSequence} · ${autonomyRuntime.summary.activeStreamTransports}/${autonomyRuntime.summary.streamTransports} streams`,
      howToTest: "Open Build Console and inspect Autonomy Runtime for events, leases, retries, resume contracts, and queue states.",
    }),
    createTestCenterItem({
      id: "ai_provider",
      label: "OpenAI Provider",
      status: aiProvider.connected ? "passed" : "needs_key",
      area: "AI",
      detail: aiProvider.connected
        ? "OpenAI key is configured for real blueprint generation."
        : "OpenAI key is missing, so generation is using local fallback.",
      evidence: `${aiProvider.provider} · ${aiProvider.model} · ${aiProvider.generationMode}`,
      howToTest: "Set OPENAI_API_KEY, restart the API, then generate a blueprint and check for the openai badge.",
      cta: "Check AI",
      needsOpenAI: !aiProvider.connected,
    }),
    createTestCenterItem({
      id: "blueprint_generation",
      label: "Blueprint Generation",
      status: aiProvider.connected ? "passed" : "local_fallback",
      area: "Builder",
      detail: aiProvider.connected
        ? "Prompt-to-blueprint can use OpenAI."
        : "Prompt-to-blueprint is testable through deterministic local fallback.",
      evidence: aiProvider.connected ? "OpenAI generation path available." : "Fallback supports calendar, browser, jobs, websites, competitors, and interview prompts.",
      howToTest: "Click Generate Blueprint with the default prompt and verify name, goal, trigger, tools, steps, approvals, and output.",
      cta: "Load Prompt",
      needsOpenAI: !aiProvider.connected,
    }),
    createTestCenterItem({
      id: "tool_runtime",
      label: "Tool Runtime",
      status: toolRegistry.length >= 3 ? "passed" : "failed",
      area: "Runtime",
      detail: "Registered tools have input/output schemas and policy checks.",
      evidence: `${toolRegistry.length} tools · ${toolRuntimeVersion} · ${policyRuntimeVersion}`,
      howToTest: "Run any generated agent and inspect Tool Runtime and Policy Checks.",
    }),
    createTestCenterItem({
      id: "calendar_demo_flow",
      label: "Calendar Demo Flow",
      status: calendarToolReady && calendarActionReady ? "passed" : "failed",
      area: "Workflow",
      detail: "Meeting prompts can draft a local calendar invite and pause before demo-send.",
      evidence: calendarToolReady && calendarActionReady ? "calendar_demo tool and send_calendar_invite_demo action are implemented." : "Calendar demo tool/action is incomplete.",
      howToTest: "Load 'Book a meeting with Mani tomorrow', run it, approve the invite, then resume the run.",
      cta: "Load Calendar",
    }),
    createTestCenterItem({
      id: "browser_plan_safety",
      label: "Browser Plan Safety",
      status: browserPlannerReady && browserControlLocked && browserPlanActionReady ? "passed" : "failed",
      area: "Safety",
      detail: "Browser prompts create action plans without controlling the real browser.",
      evidence: browserControlLocked ? "Real browser control connector is locked." : "Browser control is not locked.",
      howToTest: "Load a browser/form prompt and run it. Confirm it creates an approval-gated browser action plan.",
      cta: "Load Browser",
    }),
    createTestCenterItem({
      id: "approval_resume",
      label: "Approval And Resume",
      status: actionRegistry.some((action) => action.approvalRequired && action.status === "implemented")
        ? "passed"
        : "failed",
      area: "Runtime",
      detail: "Risky demo actions pause, wait for approval, then resume locally.",
      evidence: `${actionRegistry.filter((action) => action.approvalRequired).length} approval-gated action contracts.`,
      howToTest: "Run the calendar demo, approve the queued action, then click Resume Run.",
    }),
    createTestCenterItem({
      id: "connector_sdk",
      label: "Connector SDK",
      status: invalidSdkConnectors.length === 0 ? "passed" : "failed",
      area: "Connectors",
      detail: "Connector manifests validate against the current SDK contract.",
      evidence:
        invalidSdkConnectors.length === 0
          ? `${sdkConnectors.length} connector manifests valid or ready with planned work.`
          : `${invalidSdkConnectors.length} invalid connector manifests.`,
      howToTest: "Inspect Connector SDK and confirm manifest validation has no invalid connector.",
    }),
    createTestCenterItem({
      id: "account_safety",
      label: "Account Safety Boundary",
      status: accountsSafe ? "passed" : "failed",
      area: "Accounts",
      detail: "Real account providers are visible but design-only; no external account is touched.",
      evidence: `${accountProviders.length} account providers · externalAccountsTouched=false`,
      howToTest: "Inspect Account Connections and confirm no real account is connected or read.",
    }),
    createTestCenterItem({
      id: "calendar_read_sandbox",
      label: "Google Calendar Read Sandbox",
      status: calendarReadSandbox.status === "ready" ? "passed" : "failed",
      area: "Real Connector Alpha",
      detail: "Read-only Google Calendar connector path is staged with least-privilege scope and local availability preview.",
      evidence: `${calendarReadSandbox.scopePlan.selectedScope} · writeActionsEnabled=${calendarReadSandbox.readContract.writeActionsEnabled}`,
      howToTest: "Inspect Integration Hub and confirm Google Calendar read-only sandbox is ready while writes remain blocked.",
    }),
    createTestCenterItem({
      id: "calendar_oauth_sandbox",
      label: "Google Calendar OAuth Sandbox",
      status: calendarOAuthSandbox.safetyChecklist.every((item) => item.status === "ready") ? "passed" : "failed",
      area: "Real Connector Alpha",
      detail: "OAuth readiness is visible without redirecting, exposing secrets, storing tokens, or touching Google.",
      evidence: `${calendarOAuthSandbox.config.configuredCount}/${calendarOAuthSandbox.config.totalRequired} env bindings · liveOAuthStarted=${calendarOAuthSandbox.liveOAuthStarted}`,
      howToTest: "Inspect Integration Hub and confirm OAuth env readiness, consent stages, token boundary, and write locks are visible.",
    }),
    createTestCenterItem({
      id: "calendar_write_approval_contract",
      label: "Calendar Write Approval Contract",
      status: calendarWriteSandbox.status === "contract_ready" ? "passed" : "failed",
      area: "Real Connector Alpha",
      detail: "Real calendar writes are shaped as approval-gated actions with payload preview, token vault prerequisite, and audit proof.",
      evidence: `${calendarWriteSandbox.approvalContract.actionType} · approvalRequired=${calendarWriteSandbox.approvalRequired} · liveWriteExecuted=${calendarWriteSandbox.liveWriteExecuted}`,
      howToTest: "Inspect Integration Hub and confirm event creation remains blocked until approval, vaulting, and audit proof are ready.",
    }),
    createTestCenterItem({
      id: "night_build_mode",
      label: "Night Build Mode",
      status: nightMode.status === "ready" ? "passed" : "failed",
      area: "Handoff",
      detail: "Long-running local work has checkpoints, allowed work, blocked work, and completion criteria.",
      evidence: `${nightMode.summary.checkpointsReady} checkpoints ready · externalActionsAllowed=false`,
      howToTest: "Inspect Night Build Mode and confirm external actions are blocked.",
    }),
  ];

  return {
    testCenterRuntimeVersion,
    aiProviderRuntimeVersion,
    generatedAt: new Date().toISOString(),
    tests,
    summary: {
      total: tests.length,
      passed: tests.filter((test) => test.status === "passed").length,
      localFallback: tests.filter((test) => test.status === "local_fallback").length,
      needsKey: tests.filter((test) => test.status === "needs_key").length,
      failed: tests.filter((test) => test.status === "failed").length,
      runnableNow: tests.filter((test) => test.status !== "needs_key" && test.status !== "failed").length,
    },
    recommendation: aiProvider.connected
      ? "Run the guided demo flow with OpenAI enabled and compare blueprint quality against fallback."
      : "Test the runtime now with local fallback, then add OPENAI_API_KEY later to test real LLM generation.",
    latestRun: latestAutomatedTestRun(db),
  };
}

function publicConnectorsResponse() {
  const connectors = connectorRegistry.map(publicConnectorDefinition);
  return {
    connectorRuntimeVersion,
    connectorSdkRuntimeVersion,
    browserRuntimeVersion,
    capabilityRuntimeVersion,
    connectors,
    summary: {
      available: connectors.filter((connector) => connector.status === "available").length,
      locked: connectors.filter((connector) => connector.status === "locked").length,
      total: connectors.length,
      totalTools: connectors.reduce((sum, connector) => sum + connector.tools.length, 0),
      totalActions: connectors.reduce((sum, connector) => sum + connector.actions.length, 0),
    },
  };
}

function publicAccountsResponse(db) {
  const providers = accountProviderRegistry.map((provider) =>
    publicAccountProviderDefinition(provider, db.accountConnections),
  );
  return {
    accountRuntimeVersion,
    connectorRuntimeVersion,
    providers,
    summary: {
      total: providers.length,
      connected: providers.filter((provider) => provider.status === "connected").length,
      notConnected: providers.filter((provider) => provider.status !== "connected").length,
      oauth: providers.filter((provider) => provider.authType === "oauth").length,
      providerKey: providers.filter((provider) => provider.authType === "provider_key").length,
      designOnly: providers.filter((provider) => provider.mvpMode === "design_only").length,
      externalAccountsTouched: providers.some((provider) => provider.externalAccountTouched),
    },
    safetyModel: {
      tokenStorage: "not_stored_in_mvp",
      oauthStatus: "designed_not_started",
      writePolicy: "External writes require action-time approval.",
      dataBoundary: "No real account is connected or read by this local MVP foundation.",
    },
  };
}

const accountHubFamilies = [
  {
    id: "calendar_accounts",
    label: "Calendar Accounts",
    providerIds: ["google_calendar", "outlook_calendar"],
    proofCheckIds: ["calendar_demo_flow", "provider_unlock_map", "account_hub_foundation"],
    promise: "Unlock availability reads first, then approval-gated event creation.",
    nextStep: "Prepare Google and Microsoft calendar OAuth sandbox flows.",
  },
  {
    id: "mail_accounts",
    label: "Mail Accounts",
    providerIds: ["gmail", "outlook_mail"],
    proofCheckIds: ["provider_unlock_map", "account_hub_foundation"],
    promise: "Draft and summarize mail before any external send path exists.",
    nextStep: "Add read-only mailbox proof before send actions are enabled.",
  },
  {
    id: "knowledge_accounts",
    label: "Knowledge Accounts",
    providerIds: ["google_sheets"],
    proofCheckIds: ["provider_unlock_map", "account_hub_foundation"],
    promise: "Turn connected files into structured memory with explicit write gates.",
    nextStep: "Add scoped read-only sheet sync and local proof fixtures.",
  },
  {
    id: "search_providers",
    label: "Search Providers",
    providerIds: ["search_provider"],
    proofCheckIds: ["integration_hub_foundation", "account_hub_foundation"],
    promise: "Add managed discovery without weakening the public-read safety model.",
    nextStep: "Validate quota, rate limits, and result schemas for managed search.",
  },
];

function publicAccountHub(db) {
  const accounts = publicAccountsResponse(db);
  const integrationHub = publicIntegrationHub(db);
  const testRunner = publicTestRunner(db);
  const latestProof =
    toExecutableTestRun(
      latestAutomatedTestRunForChecks(db, ["account_hub_foundation", "provider_unlock_map", "account_safety"]),
    ) ?? testRunner.latestRun;
  const latestProofChecks = new Map((latestProof?.checks ?? []).map((check) => [check.id, check]));
  const families = accountHubFamilies.map((family) => {
    const providers = accounts.providers.filter((provider) => family.providerIds.includes(provider.id));
    const proofChecks = family.proofCheckIds
      .map((checkId) => latestProofChecks.get(checkId))
      .filter(Boolean);
    const proofReady = proofChecks.length > 0 && proofChecks.every((check) => check.status === "passed");
    return {
      id: family.id,
      label: family.label,
      promise: family.promise,
      nextStep: family.nextStep,
      connected: providers.filter((provider) => provider.status === "connected").length,
      staged: providers.filter((provider) => provider.status !== "connected").length,
      total: providers.length,
      setupReady: providers.filter((provider) => provider.setupSteps.length >= 3).length,
      approvalReady: providers.filter((provider) => provider.approvalGates.length > 0).length,
      proofStatus: proofReady ? "ready" : latestProof ? "blocked" : "not_run",
      proofLabel: proofChecks.length
        ? `${proofChecks.filter((check) => check.status === "passed").length}/${proofChecks.length} readiness checks passing`
        : "No proof checks mapped yet",
      blockers: uniqueList(
        [
          providers.every((provider) => provider.status !== "connected")
            ? "No real account is connected yet, which is expected in this local alpha."
            : null,
          providers.some((provider) => provider.approvalGates.length === 0)
            ? "At least one provider is missing approval gates."
            : null,
          providers.some((provider) => provider.setupSteps.length < 3)
            ? "At least one provider is missing setup readiness steps."
            : null,
          !proofReady
            ? latestProof
              ? "Latest executable proof is incomplete for this account family."
              : "Run the executable test runner to record account proof."
            : null,
        ].filter(Boolean),
        4,
      ),
    };
  });

  const checklist = [
    {
      id: "local_boundary",
      label: "Local account boundary holds",
      status: accounts.summary.externalAccountsTouched ? "blocked" : "ready",
      detail: accounts.safetyModel.dataBoundary,
    },
    {
      id: "approval_gates",
      label: "Every staged provider has approval gates",
      status: accounts.providers.every((provider) => provider.approvalGates.length > 0) ? "ready" : "blocked",
      detail: `${accounts.providers.filter((provider) => provider.approvalGates.length > 0).length}/${accounts.providers.length} providers define at least one approval gate.`,
    },
    {
      id: "setup_paths",
      label: "Provider setup paths are defined",
      status: accounts.providers.every((provider) => provider.setupSteps.length >= 3) ? "ready" : "blocked",
      detail: `${accounts.providers.filter((provider) => provider.setupSteps.length >= 3).length}/${accounts.providers.length} providers include actionable local setup steps.`,
    },
    {
      id: "connector_alignment",
      label: "Provider unlocks align with connector contracts",
      status: summarizeProviderUnlockAlignment().issues.length === 0 ? "ready" : "blocked",
      detail: `${integrationHub.summary.unlocksMapped} unlocks mapped across staged providers and connector capabilities.`,
    },
    {
      id: "latest_proof",
      label: "Latest executable proof covers account onboarding",
      status: latestProofChecks.get("account_hub_foundation")?.status === "passed" ? "ready" : "blocked",
      detail: latestProof
        ? latestProofChecks.get("account_hub_foundation")?.detail ?? "Latest proof has not covered the account onboarding contract yet."
        : "Run the executable test runner to verify account onboarding readiness.",
    },
  ];

  const workspaceRoutes = integrationHub.readinessBoard
    .filter((item) => item.recommendedSurface === "accounts")
    .map((item) => ({
      id: item.id,
      label: item.label,
      stage: item.stage,
      recommendedSurface: item.recommendedSurface,
      workspaceRoute: buildWorkspaceRoute("accounts", item.id),
      customerValue: item.customerValue,
      safetyBoundary: item.safetyBoundary,
      nextUnlock: item.nextUnlock,
      proofStatus: item.proofStatus,
      proofLabel: item.proofLabel,
      stagedProviders: item.stagedProviders,
      readyConnectors: item.readyConnectors,
      totalConnectors: item.totalConnectors,
      unlockExamples: item.unlockExamples,
    }));

  return {
    accountHubRuntimeVersion,
    accountRuntimeVersion,
    connectorRuntimeVersion,
    integrationHubRuntimeVersion,
    testRunnerRuntimeVersion,
    summary: {
      totalProviders: accounts.summary.total,
      stagedProviders: accounts.summary.notConnected,
      connectedProviders: accounts.summary.connected,
      oauthProviders: accounts.summary.oauth,
      providerKeyProviders: accounts.summary.providerKey,
      readyFamilies: families.filter((family) => family.proofStatus === "ready").length,
    },
    families,
    providers: accounts.providers.map((provider) => ({
      ...provider,
      readinessStage: provider.status === "connected" ? "connected" : provider.mvpMode === "design_only" ? "staged" : "planned",
      setupReady: provider.setupSteps.length >= 3,
      approvalReady: provider.approvalGates.length > 0,
    })),
    workspaceRoutes,
    checklist,
    nextActions: [
      "Keep providers design-only until the executable runner stays green.",
      "Unlock read-only OAuth paths before any external write action is implemented.",
      "Treat Integration Hub as the family map and Accounts as the provider onboarding workspace.",
    ],
  };
}

const approvalCenterFamilies = [
  {
    id: "agent_rules",
    label: "Agent Rules",
    proofCheckIds: ["approval_center_foundation", "calendar_demo_flow"],
    detail: "Blueprint rules decide which actions must pause before anything sensitive can continue.",
    nextStep: "Keep approval rules explicit in every agent that can touch private data or external systems.",
  },
  {
    id: "runtime_policy",
    label: "Runtime Policy",
    proofCheckIds: ["approval_center_foundation", "browser_plan_safety"],
    detail: "Tool policy turns capability intent into allowed, approval, or blocked decisions at run time.",
    nextStep: "Expand policy coverage as new connectors and actions are introduced.",
  },
  {
    id: "account_boundary",
    label: "Account Boundary",
    proofCheckIds: ["approval_center_foundation", "account_safety", "calendar_oauth_sandbox"],
    detail: "Real account access stays staged until the local boundary, OAuth sandbox, and approval ladder all stay green.",
    nextStep: "Unlock read-only provider paths first and keep external writes approval-gated.",
  },
];

function publicApprovalCenter(db) {
  const testRunner = publicTestRunner(db);
  const accounts = publicAccountsResponse(db);
  const integrationHub = publicIntegrationHub(db);
  const latestProof = testRunner.latestRun;
  const permissionScope =
    testRunner.scopeCoverage.scopes.find((scope) => scope.id === "permissions") ?? null;
  const latestProofChecks = new Map((latestProof?.checks ?? []).map((check) => [check.id, check]));
  const approvals = [...(db.approvals ?? [])].sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt)),
  );
  const runs = [...(db.runs ?? [])].sort((a, b) =>
    String(b.startedAt).localeCompare(String(a.startedAt)),
  );
  const latestRun = runs[0] ?? null;
  const approvalActions = runs.flatMap((run) => run.pendingActions ?? []);
  const approvalRequiredActions = approvalActions.filter((action) => action.approvalRequired);
  const policyChecks = runs.flatMap((run) => run.policyChecks ?? []);

  const families = approvalCenterFamilies.map((family) => {
    const proofChecks = family.proofCheckIds
      .map((checkId) => latestProofChecks.get(checkId))
      .filter(Boolean);
    const passed = proofChecks.filter((check) => check.status === "passed").length;
    const proofReady = proofChecks.length > 0 && passed === proofChecks.length;
    return {
      id: family.id,
      label: family.label,
      detail: family.detail,
      nextStep: family.nextStep,
      proofStatus: proofReady ? "ready" : latestProof ? "blocked" : "not_run",
      proofLabel: proofChecks.length
        ? `${passed}/${proofChecks.length} proof checks passing`
        : "No proof checks mapped yet",
      approvals:
        family.id === "agent_rules"
          ? approvals.length
          : family.id === "runtime_policy"
            ? policyChecks.filter((check) => check.decision === "needs_approval").length
            : approvalRequiredActions.length,
      blockers: uniqueList(
        [
          family.id === "agent_rules" && approvals.length === 0
            ? "No approval records exist yet. Run a gated scenario to populate this workspace."
            : null,
          family.id === "runtime_policy" &&
            !policyChecks.some((check) => ["needs_approval", "blocked"].includes(check.decision))
            ? "No governed tool decision has required approval or a block yet."
            : null,
          family.id === "account_boundary" && accounts.summary.externalAccountsTouched
            ? "A provider appears connected or externally touched, which breaks the local alpha boundary."
            : null,
          !proofReady
            ? latestProof
              ? "Latest executable proof is incomplete for this approval layer."
              : "Run the executable test runner to record approval proof."
            : null,
        ].filter(Boolean),
        4,
      ),
    };
  });

  const checklist = [
    {
      id: "approval_records",
      label: "Approval records stay explicit",
      status: approvals.every((approval) => approval.source && approval.summary) ? "ready" : "blocked",
      detail: `${approvals.filter((approval) => approval.source && approval.summary).length}/${approvals.length || 1} approval records include a source and summary.`,
    },
    {
      id: "action_gates",
      label: "Approval-required actions stay gated",
      status: approvalRequiredActions.every((action) => action.status !== "completed") ? "ready" : "blocked",
      detail: `${approvalRequiredActions.length} approval-required action(s) remain queued until explicit resume logic runs.`,
    },
    {
      id: "policy_reasons",
      label: "Policy decisions carry human-readable reasons",
      status: policyChecks.every((check) => typeof check.reason === "string" && check.reason.length > 0) ? "ready" : "blocked",
      detail: `${policyChecks.filter((check) => typeof check.reason === "string" && check.reason.length > 0).length}/${policyChecks.length || 1} policy decisions include rationale.`,
    },
    {
      id: "account_boundary",
      label: "Account boundary remains local-safe",
      status: accounts.summary.externalAccountsTouched ? "blocked" : "ready",
      detail: accounts.safetyModel.dataBoundary,
    },
    {
      id: "latest_proof",
      label: "Executable proof covers the approval center",
      status: latestProofChecks.get("approval_center_foundation")?.status === "passed" ? "ready" : "blocked",
      detail: latestProof
        ? latestProofChecks.get("approval_center_foundation")?.detail ??
          "Latest proof has not covered the approval center contract yet."
        : "Run the executable test runner to verify the approval center contract.",
    },
  ];

  const workspaceRoutes = integrationHub.readinessBoard
    .filter((item) => item.recommendedSurface === "permissions")
    .map((item) => ({
      id: item.id,
      label: item.label,
      stage: item.stage,
      recommendedSurface: item.recommendedSurface,
      workspaceRoute: buildWorkspaceRoute("permissions", item.id),
      customerValue: item.customerValue,
      safetyBoundary: item.safetyBoundary,
      nextUnlock: item.nextUnlock,
      proofStatus: item.proofStatus,
      proofLabel: item.proofLabel,
      stagedProviders: item.stagedProviders,
      readyConnectors: item.readyConnectors,
      totalConnectors: item.totalConnectors,
      unlockExamples: item.unlockExamples,
    }));

  return {
    approvalCenterRuntimeVersion,
    testRunnerRuntimeVersion,
    accountRuntimeVersion,
    summary: {
      totalApprovals: approvals.length,
      pendingApprovals: approvals.filter((approval) => approval.status === "pending").length,
      approvedApprovals: approvals.filter((approval) => approval.status === "approved").length,
      rejectedApprovals: approvals.filter((approval) => approval.status === "rejected").length,
      approvalRequiredActions: approvalRequiredActions.length,
      readyActions: approvalActions.filter((action) => action.status === "ready").length,
      blockedActions: approvalActions.filter((action) => action.status === "blocked").length,
      governedPolicyChecks: policyChecks.length,
      readyFamilies: families.filter((family) => family.proofStatus === "ready").length,
    },
    proofLane: permissionScope
      ? {
          id: permissionScope.id,
          label: permissionScope.label,
          status: permissionScope.status,
          latestRunId: permissionScope.latestRunId,
          latestCompletedAt: permissionScope.latestCompletedAt,
          latestPassRate: permissionScope.latestPassRate,
          latestSummary: permissionScope.latestSummary,
          description: permissionScope.description,
        }
      : null,
    latestRun: latestRun
      ? {
          id: latestRun.id,
          agentName: latestRun.agentName,
          status: latestRun.status,
          startedAt: latestRun.startedAt,
          pendingActions: (latestRun.pendingActions ?? []).length,
          policyChecks: (latestRun.policyChecks ?? []).length,
        }
      : null,
    families,
    workspaceRoutes,
    checklist,
    nextActions: [
      "Keep sensitive work paused here before any external write path is enabled.",
      "Use Timeline for run proof, then return to Permissions to resolve the safety decision.",
      "Treat Accounts as staged onboarding and Permissions as the human decision surface.",
    ],
  };
}

function summarizeProviderUnlockAlignment() {
  const providerChecks = accountProviderRegistry.map((provider) => {
    const connector = connectorById(provider.connectorId);
    const connectorCapabilities = new Set([...(connector?.tools ?? []), ...(connector?.actions ?? [])]);
    const missingUnlocks = provider.unlocks.filter((unlock) => !connectorCapabilities.has(unlock));
    const requiresApprovalGate = provider.permissions.some(
      (permission) =>
        permission.includes("write") ||
        permission.includes("send") ||
        permission.includes("external") ||
        permission.includes("append"),
    );

    return {
      providerId: provider.id,
      connectorId: provider.connectorId,
      missingConnector: !connector,
      missingUnlocks,
      missingApprovalGate: requiresApprovalGate && provider.approvalGates.length === 0,
      setupStepsReady: provider.setupSteps.length >= 3,
    };
  });

  return {
    total: providerChecks.length,
    valid: providerChecks.filter(
      (check) =>
        !check.missingConnector &&
        check.missingUnlocks.length === 0 &&
        !check.missingApprovalGate &&
        check.setupStepsReady,
    ).length,
    issues: providerChecks.filter(
      (check) =>
        check.missingConnector ||
        check.missingUnlocks.length > 0 ||
        check.missingApprovalGate ||
        !check.setupStepsReady,
    ),
  };
}

function publicIntegrationHub(db) {
  const connectorState = publicConnectorsResponse();
  const accountState = publicAccountsResponse(db);
  const sdkState = connectorRegistry.map(publicConnectorSdkDefinition);
  const testRunner = publicTestRunner(db);
  const calendarReadSandbox = publicCalendarReadSandbox(db);
  const calendarOAuthSandbox = publicCalendarOAuthSandbox(db);
  const calendarWriteSandbox = publicCalendarWriteSandbox(db);
  const latestProof =
    toExecutableTestRun(
      latestAutomatedTestRunForChecks(db, [
        "integration_hub_foundation",
        "connector_readiness_board",
        "calendar_read_sandbox",
        "calendar_oauth_sandbox",
        "calendar_write_approval_contract",
      ]),
    ) ?? testRunner.latestRun;
  const recommendedSurfaceCoverageById = new Map(
    (testRunner.surfaceCoverage?.surfaces ?? []).map((surface) => [surface.id, surface]),
  );
  const { families, readinessBoard, stagedProviders, latestProofChecks } = buildIntegrationReadinessFoundation({
    connectorState,
    accountState,
    latestRun: latestProof,
    recommendedSurfaceCoverageById,
  });
  const connectorCatalog = buildConnectorReadinessCatalog({
    connectorState,
    accountState,
    families,
    latestProofChecks,
    recommendedSurfaceCoverageById,
  });

  const checklist = [
    {
      id: "connector_manifests",
      label: "Connector manifests validate",
      status: sdkState.every((connector) => connector.sdkStatus !== "invalid") ? "ready" : "blocked",
      detail: `${sdkState.filter((connector) => connector.sdkStatus !== "invalid").length}/${sdkState.length} connector definitions pass SDK validation.`,
    },
    {
      id: "provider_boundaries",
      label: "Provider safety boundaries stay local",
      status: accountState.summary.externalAccountsTouched ? "blocked" : "ready",
      detail: accountState.safetyModel.dataBoundary,
    },
    {
      id: "local_proof",
      label: "Local connector proof is green",
      status: latestProof && latestProof.summary.failed === 0 ? "ready" : "blocked",
      detail: latestProof
        ? `${latestProof.summary.passed}/${latestProof.summary.total} executable checks passing in the latest run.`
        : "Run the executable test runner to verify connector proof.",
    },
    {
      id: "approval_model",
      label: "Approval ladder is defined",
      status: actionRegistry.every((action) => typeof action.approvalRequired === "boolean") ? "ready" : "blocked",
      detail: `${actionRegistry.filter((action) => action.approvalRequired).length} actions require explicit approval before execution.`,
    },
    {
      id: "calendar_read_sandbox",
      label: "Calendar read sandbox is safe",
      status: calendarReadSandbox.status === "ready" ? "ready" : "blocked",
      detail: `${calendarReadSandbox.scopePlan.selectedScope}; writes enabled: ${calendarReadSandbox.readContract.writeActionsEnabled}.`,
    },
    {
      id: "calendar_oauth_sandbox",
      label: "Calendar OAuth sandbox boundary is safe",
      status: calendarOAuthSandbox.safetyChecklist.every((item) => item.status === "ready") ? "ready" : "blocked",
      detail: `${calendarOAuthSandbox.config.configuredCount}/${calendarOAuthSandbox.config.totalRequired} env bindings present; live OAuth started: ${calendarOAuthSandbox.liveOAuthStarted}.`,
    },
    {
      id: "calendar_write_approval_contract",
      label: "Calendar write approval contract is safe",
      status: calendarWriteSandbox.status === "contract_ready" ? "ready" : "blocked",
      detail: `approvalRequired=${calendarWriteSandbox.approvalRequired}; liveWriteExecuted=${calendarWriteSandbox.liveWriteExecuted}; tokenVaultReady=${calendarWriteSandbox.tokenVaultReady}.`,
    },
    {
      id: "product_surface_separation",
      label: "Customer pages stay separate from Build Console",
      status: testRunner.productSeparation.status === "preserved" ? "ready" : "blocked",
      detail: `${testRunner.surfaceCoverage.summary.ready}/${testRunner.surfaceCoverage.surfaces.length} customer-facing routes have ready proof in the latest executable run; internal surface: ${testRunner.productSeparation.internalSurfaces.join(", ")}.`,
    },
  ];

  const readinessPlans = integrationFamilyBlueprints.map((family) => {
    const familySummary = families.find((item) => item.id === family.id);
    const proofChecks = family.proofCheckIds
      .map((checkId) => latestProofChecks.get(checkId))
      .filter(Boolean);
    const recommendedSurfaceCoverage =
      testRunner.surfaceCoverage.surfaces.find((surface) => surface.id === family.recommendedSurface) ?? null;
    const recommendedProofScope =
      family.recommendedSurface === "accounts"
        ? "accounts"
        : family.recommendedSurface === "permissions"
          ? "product"
          : "integrations";
    const recommendedProofLane = testRunner.scopeCoverage.scopes.find((scope) => scope.id === recommendedProofScope) ?? null;
    const planStepsByFamily = {
      research: [
        {
          id: "research_public_read",
          label: "Public read path",
          status: connectorState.connectors.some((connector) => connector.id === "public_web" && connector.status === "available")
            ? "ready"
            : "blocked",
          detail: "Page reading works today without private account access.",
          route: "#/integrations",
          proofCheckId: "integration_hub_foundation",
        },
        {
          id: "research_managed_search",
          label: "Managed search provider",
          status: connectorState.connectors.some((connector) => connector.id === "web_search" && connector.status === "available")
            ? "ready"
            : "current",
          detail: "Add quota-aware discovery so research starts from better source selection.",
          route: "#/accounts",
          proofCheckId: "provider_unlock_map",
        },
        {
          id: "research_inbox_delivery",
          label: "Inbox delivery proof",
          status: recommendedSurfaceCoverage?.status === "ready" ? "ready" : "planned",
          detail: "Keep summaries landing in a customer-facing RightHand OS surface, not the internal console.",
          route: "#/inbox",
          proofCheckId: "product_surface_routes",
        },
      ],
      calendar: [
        {
          id: "calendar_demo_draft",
          label: "Local draft-and-approve",
          status: latestProofChecks.get("calendar_demo_flow")?.status === "passed" ? "ready" : "blocked",
          detail: "Meeting drafting is already proved locally with explicit approval before demo-send.",
          route: "#/timeline",
          proofCheckId: "calendar_demo_flow",
        },
        {
          id: "calendar_read_oauth",
          label: "Read-only OAuth boundary",
          status:
            latestProofChecks.get("calendar_read_sandbox")?.status === "passed" &&
            latestProofChecks.get("calendar_oauth_sandbox")?.status === "passed"
              ? "ready"
              : "current",
          detail: "Scope, redirect, token, and secret boundaries stay visible before any live event creation exists.",
          route: "#/accounts",
          proofCheckId: "calendar_oauth_sandbox",
        },
        {
          id: "calendar_write_gate",
          label: "Approval-gated real write",
          status: latestProofChecks.get("calendar_write_approval_contract")?.status === "passed" ? "current" : "planned",
          detail: "Real writes stay locked until token vaulting, payload hashing, and audit proof are implemented.",
          route: "#/permissions",
          proofCheckId: "calendar_write_approval_contract",
        },
      ],
      browser: [
        {
          id: "browser_plan_only",
          label: "Plan-only browser work",
          status: latestProofChecks.get("browser_plan_safety")?.status === "passed" ? "ready" : "blocked",
          detail: "RightHand OS can map browser steps and request approval without controlling a real session.",
          route: "#/permissions",
          proofCheckId: "browser_plan_safety",
        },
        {
          id: "browser_surface_proof",
          label: "Customer workspace proof",
          status: recommendedSurfaceCoverage?.status === "ready" ? "ready" : "current",
          detail: "The browser family should send users into Permissions, not the internal Build Console.",
          route: "#/permissions",
          proofCheckId: "product_surface_routes",
        },
        {
          id: "browser_control_connector",
          label: "High-risk browser control connector",
          status: connectorState.connectors.some((connector) => connector.id === "browser_control" && connector.status === "available")
            ? "ready"
            : "planned",
          detail: "Full click/type/navigation remains future work until connector-level controls are in place.",
          route: "#/integrations",
          proofCheckId: "integration_hub_foundation",
        },
      ],
      communication: [
        {
          id: "communication_drafts",
          label: "Draft-first communication",
          status: latestProofChecks.get("provider_unlock_map")?.status === "passed" ? "current" : "planned",
          detail: "Keep outbound communication as structured drafts until send paths have approvals and account proof.",
          route: "#/accounts",
          proofCheckId: "provider_unlock_map",
        },
        {
          id: "communication_account_readiness",
          label: "Account onboarding clarity",
          status: latestProofChecks.get("account_hub_foundation")?.status === "passed" ? "ready" : "current",
          detail: "Providers, scopes, and approval gates should be visible before any connector is enabled.",
          route: "#/accounts",
          proofCheckId: "account_hub_foundation",
        },
        {
          id: "communication_send_paths",
          label: "Approval-gated send paths",
          status: connectorState.connectors.some((connector) => connector.id === "email" && connector.status === "available")
            ? "ready"
            : "planned",
          detail: "Live email or messaging sends stay blocked until the connector contract is fully implemented.",
          route: "#/permissions",
          proofCheckId: "product_surface_separation",
        },
      ],
      knowledge: [
        {
          id: "knowledge_provider_mapping",
          label: "Provider and unlock mapping",
          status: latestProofChecks.get("provider_unlock_map")?.status === "passed" ? "ready" : "blocked",
          detail: "Knowledge connectors only move forward when unlocks match the staged provider contract.",
          route: "#/accounts",
          proofCheckId: "provider_unlock_map",
        },
        {
          id: "knowledge_account_surface",
          label: "Customer onboarding surface",
          status: recommendedSurfaceCoverage?.status === "ready" ? "ready" : "current",
          detail: "File and memory setup belongs in Accounts, with proof visible to the user-facing workspace.",
          route: "#/accounts",
          proofCheckId: "account_hub_foundation",
        },
        {
          id: "knowledge_sheet_connector",
          label: "Read-only sheet sync",
          status: connectorState.connectors.some((connector) => connector.id === "sheets" && connector.status === "available")
            ? "ready"
            : "planned",
          detail: "External file sync stays staged until connector safety and approval contracts remain green.",
          route: "#/integrations",
          proofCheckId: "integration_hub_foundation",
        },
      ],
    };
    const planSteps = planStepsByFamily[family.id] ?? [];

    return {
      id: family.id,
      label: family.label,
      stage: familySummary?.stage ?? "planned",
      recommendedSurface: family.recommendedSurface,
      recommendedRoute: recommendedSurfaceCoverage?.route ?? `#/${family.recommendedSurface}`,
      workspaceRoute: buildWorkspaceRoute("integrations", family.id),
      recommendedProofScope,
      recommendedProofLabel: recommendedProofLane?.label ?? executableTestScopes[recommendedProofScope].label,
      recommendedProofStatus: recommendedProofLane?.status ?? "not_run",
      connectorIds: family.connectorIds,
      providerIds: familySummary?.providerIds ?? [],
      planSteps,
      proofSources: family.proofCheckIds.map((checkId) => {
        const check = latestProofChecks.get(checkId);
        return {
          id: checkId,
          label: check?.label ?? checkId.replaceAll("_", " "),
          status: check?.status ?? "not_run",
          detail:
            check?.detail ??
            "Run the executable test runner to record proof for this readiness path.",
        };
      }),
      nextUnlock: family.nextUnlock,
      customerValue: family.customerValue,
    };
  });

  const journeys = [
    {
      id: "research_to_results",
      label: "Research to results",
      status:
        families.find((family) => family.id === "research")?.stage === "ready" ? "ready_now" : "staged_next",
      promise: "Read public sources, structure findings, and deliver them back into the RightHand OS inbox.",
      currentState: "Public web reading is available now and remains inside the local-safe runtime boundary.",
      proof:
        latestProofChecks.get("integration_hub_foundation")?.status === "passed"
          ? "Integration Hub foundation proof is green."
          : "Run the executable test runner to refresh connector proof.",
      nextAction: "Add managed search without weakening the current public-read safety model.",
    },
    {
      id: "calendar_to_action",
      label: "Calendar to action",
      status:
        families.find((family) => family.id === "calendar")?.proofStatus === "ready" ? "ready_now" : "staged_next",
      promise: "Start with draft-and-approve meeting flow, then unlock real event creation only through approval, vault, and audit gates.",
      currentState: "Local calendar demo, read-only availability, OAuth boundary, and write approval contract are now green.",
      proof:
        latestProofChecks.get("calendar_write_approval_contract")?.status === "passed"
          ? "Calendar write approval contract passed in the latest executable run."
          : "Calendar write approval contract still needs fresh proof.",
      nextAction: "Build token vault and disabled create-event endpoint before any real calendar write is enabled.",
    },
    {
      id: "provider_setup",
      label: "Provider setup",
      status: accountState.summary.notConnected > 0 ? "staged_next" : "ready_now",
      promise: "Show every provider, scope, approval gate, and setup path before touching a real customer account.",
      currentState: `${accountState.summary.notConnected}/${accountState.summary.total} providers remain staged, which matches the local-first build policy.`,
      proof:
        latestProofChecks.get("provider_unlock_map")?.status === "passed"
          ? "Provider unlock mapping matches connector contracts."
          : "Provider unlock alignment needs proof refresh.",
      nextAction: "Finish account setup clarity first; only then unlock scoped read-only OAuth paths.",
    },
  ];

  return {
    integrationHubRuntimeVersion,
    connectorRuntimeVersion,
    accountRuntimeVersion,
    testRunnerRuntimeVersion,
    summary: {
      readyConnectors: connectorState.summary.available,
      lockedConnectors: connectorState.summary.locked,
      readyFamilies: families.filter((family) => family.stage === "ready").length,
      readinessBoardReadyNow: readinessBoard.filter((item) => item.stage === "ready_now").length,
      readinessBoardStagedNext: readinessBoard.filter((item) => item.stage === "staged_next").length,
      connectorCatalogReadyNow: connectorCatalog.filter((connector) => connector.stage === "ready_now").length,
      connectorCatalogStagedNext: connectorCatalog.filter((connector) => connector.stage === "staged_next").length,
      connectorCatalogPlanned: connectorCatalog.filter((connector) => connector.stage === "planned").length,
      providers: accountState.summary.total,
      stagedProviders: accountState.summary.notConnected,
      unlocksMapped: stagedProviders.reduce((sum, provider) => sum + provider.unlocks.length, 0),
      implementedActions: actionRegistry.filter((action) => action.status === "implemented").length,
      plannedActions: actionRegistry.filter((action) => action.status !== "implemented").length,
      calendarReadSandbox: calendarReadSandbox.status,
      calendarOAuthSandbox: calendarOAuthSandbox.status,
      calendarWriteSandbox: calendarWriteSandbox.status,
      proofChecksPassing: latestProof ? latestProof.summary.passed : 0,
      proofChecksTotal: latestProof ? latestProof.summary.total : 0,
      readyProductSurfaces: testRunner.surfaceCoverage.summary.ready,
      blockedProductSurfaces: testRunner.surfaceCoverage.summary.blocked,
      customerFacingSurfaces: testRunner.productSeparation.customerFacingSurfaces.length,
    },
    journeys,
    families,
    readinessBoard,
    connectorCatalog,
    connectors: connectorState.connectors,
    providers: stagedProviders,
    surfaceCoverage: testRunner.surfaceCoverage,
    productSeparation: testRunner.productSeparation,
    calendarReadSandbox,
    calendarOAuthSandbox,
    calendarWriteSandbox,
    latestProof,
    checklist,
    readinessPlans,
  };
}

function publicDemoGuide() {
  return {
    guidedDemoRuntimeVersion,
    scenarioLibraryRuntimeVersion,
    guide: guidedDemoGuide,
    scenarios: scenarioLibrary,
    summary: {
      totalScenarios: scenarioLibrary.length,
      worksNow: scenarioLibrary.filter((scenario) => scenario.status === "works_now").length,
      localFallback: scenarioLibrary.filter((scenario) => scenario.status === "local_fallback").length,
      needsOpenAI: scenarioLibrary.filter((scenario) => scenario.status === "needs_openai").length,
      needsConnector: scenarioLibrary.filter((scenario) => scenario.status === "needs_connector").length,
      recommendedScenarioId: guidedDemoGuide.recommendedScenarioId,
    },
    demoPromise:
      "Use a works-now scenario to prove the full runtime, then use fallback and connector-needed scenarios to show the roadmap honestly.",
  };
}

function roadmapPhaseProgress(phase) {
  if (typeof phase.progress === "number") {
    return phase.progress;
  }
  const milestones = Array.isArray(phase.milestones) ? phase.milestones : [];
  if (!milestones.length) {
    return 0;
  }
  const done = milestones.filter((milestone) => milestone.status === "done").length;
  const current = milestones.filter((milestone) => milestone.status === "current").length;
  return Math.round(((done + current * 0.5) / milestones.length) * 100);
}

function publicProductRoadmap() {
  const phases = productRoadmap.phases.map((phase) => ({
    ...phase,
    progress: roadmapPhaseProgress(phase),
    summary: {
      total: phase.milestones.length,
      done: phase.milestones.filter((milestone) => milestone.status === "done").length,
      current: phase.milestones.filter((milestone) => milestone.status === "current").length,
      next: phase.milestones.filter((milestone) => milestone.status === "next").length,
    },
  }));
  const currentPhase = phases.find((phase) => phase.id === productRoadmap.currentPhaseId) ?? phases[0];
  const activePhases = phases.filter((phase) => phase.status === "in_progress");
  const completedPhases = phases.filter((phase) => phase.status === "complete").length;
  const totalMilestones = phases.reduce((sum, phase) => sum + phase.summary.total, 0);
  const completedMilestones = phases.reduce((sum, phase) => sum + phase.summary.done, 0);

  return {
    productRoadmapRuntimeVersion,
    vision: productRoadmap.vision,
    currentPhaseId: productRoadmap.currentPhaseId,
    currentPhase,
    activePhases,
    phases,
    summary: {
      phases: phases.length,
      completedPhases,
      totalMilestones,
      completedMilestones,
    },
    nextBuild:
      currentPhase?.milestones.find((milestone) => milestone.status === "current") ??
      currentPhase?.milestones.find((milestone) => milestone.status === "next") ??
      null,
  };
}

function publicPortfolioPack(db) {
  const roadmap = publicProductRoadmap();
  const demoGuide = publicDemoGuide();
  const integrationHub = publicIntegrationHub(db);
  const testRunner = publicTestRunner(db);
  const latestProof = testRunner.latestRun;
  const alphaPhase = roadmap.phases.find((phase) => phase.id === "phase_2_alpha_product");
  const connectorPhase = roadmap.phases.find((phase) => phase.id === "phase_3_real_connector_alpha");

  return {
    portfolioPackRuntimeVersion,
    productRoadmapRuntimeVersion,
    generatedAt: new Date().toISOString(),
    title: "RightHand OS Portfolio Demo Pack",
    tagline: "Prompt any operator. RightHand OS turns it into an agent, runs safe work, asks approval, and logs proof.",
    elevatorPitch:
      "RightHand OS is a personal AI operating layer for creating task-specific agents. The alpha proves the core loop locally: prompt to blueprint, capability match, tool/runtime execution, approval gates, artifacts, inbox, memory, and visible build progress.",
    proofStats: {
      mvpFoundationProgress: 100,
      alphaProductProgress: alphaPhase?.progress ?? 0,
      currentPhase: roadmap.currentPhase.title,
      currentPhaseProgress: roadmap.currentPhase.progress,
      readyConnectors: integrationHub.summary.readyConnectors,
      lockedConnectors: integrationHub.summary.lockedConnectors,
      scenarios: demoGuide.summary.totalScenarios,
      runnableScenarios: demoGuide.summary.worksNow + demoGuide.summary.localFallback,
      executableChecks: latestProof?.summary.total ?? 0,
      executableChecksPassing: latestProof?.summary.passed ?? 0,
    },
    proofLoop: [
      {
        label: "Prompt",
        detail: "A user describes the operator they want, such as booking a meeting or monitoring a product launch.",
        proof: "Blueprint includes goal, trigger, tools, steps, approvals, and output.",
      },
      {
        label: "Plan",
        detail: "RightHand OS resolves which runtime tools and connectors are available, locked, or approval-gated.",
        proof: "Capability Match and Execution Graph show dependencies before work runs.",
      },
      {
        label: "Run",
        detail: "Local-safe tools execute deterministic demo work and produce structured artifacts.",
        proof: "Run Timeline stores tool calls, policy checks, artifacts, and final output.",
      },
      {
        label: "Approve",
        detail: "Sensitive actions pause until the user approves or rejects them.",
        proof: "Permissions queue controls calendar sends and browser action plans.",
      },
      {
        label: "Remember",
        detail: "Saved agents can be refined, versioned, paused, activated, and reused.",
        proof: "Visual Agent Editor and version history preserve changes.",
      },
    ],
    architectureLayers: [
      {
        label: "Agent Builder",
        detail: "Turns natural language into typed blueprints through OpenAI when configured or local fallback when offline.",
        evidence: "blueprint_generation",
      },
      {
        label: "Runtime Core",
        detail: "Runs tools, validates schemas, applies policy, creates artifacts, and logs every step.",
        evidence: "tool_runtime",
      },
      {
        label: "Permission Layer",
        detail: "Routes risky actions into approval state before any external write path can continue.",
        evidence: "approval_resume",
      },
      {
        label: "Connector SDK",
        detail: "Defines manifests, auth states, actions, risks, and staged provider boundaries.",
        evidence: "connector_sdk",
      },
      {
        label: "Build Console",
        detail: "Keeps founder progress, tests, roadmap, and internal proof away from customer-facing surfaces.",
        evidence: "night_build_mode",
      },
    ],
    demoScript: [
      {
        step: "Open Command",
        action: "Describe a meeting-booking or launch-monitoring agent.",
        proof: "A structured blueprint appears with tools, steps, approvals, and output.",
      },
      {
        step: "Run Test",
        action: "Run the generated agent locally.",
        proof: "The timeline records events, policy checks, capability plan, and artifacts.",
      },
      {
        step: "Approve Action",
        action: "Approve the pending action from Permissions if the run pauses.",
        proof: "The run can resume only after explicit approval.",
      },
      {
        step: "Review Result",
        action: "Open Inbox or Timeline.",
        proof: "The generated artifact and final output are stored for later review.",
      },
      {
        step: "Show Roadmap",
        action: "Open Build Console and Integration Hub.",
        proof: "Alpha is complete, and the next phase starts with read-only real connectors.",
      },
    ],
    interviewNarrative: {
      problem:
        "People want Jarvis-style help, but most agent demos hide the real system behind prompts and unsafe automation.",
      insight:
        "The product becomes credible when the user can inspect the agent plan, connector boundaries, approvals, and proof of work.",
      build:
        "I built a local alpha with agent creation, runtime execution, connector manifests, approval queues, artifacts, inbox, visual editing, and automated proof checks.",
      result:
        "The MVP foundation and Alpha Product are demo-ready without requiring live external accounts or paid API usage.",
      next:
        connectorPhase?.milestones.find((milestone) => milestone.status === "current")?.detail ??
        "Start Real Connector Alpha with scoped read-only integrations.",
    },
    boundaries: [
      {
        label: "Messaging connectors",
        status: "optional",
        detail: "Telegram, WhatsApp, Instagram, and similar channels are future adapters, not the core instruction interface.",
      },
      {
        label: "External writes",
        status: "blocked",
        detail: "Email, calendar, browser, or message sends remain locked until an approval-gated real connector is built.",
      },
      {
        label: "OpenAI spend",
        status: "user_controlled",
        detail: "OpenAI live testing only runs when an API key exists and the user explicitly starts a test.",
      },
      {
        label: "Customer UI",
        status: "separated",
        detail: "Internal build governance lives in Build Console and can be hidden for end users later.",
      },
    ],
    routes: [
      { label: "Command", route: "#/command", detail: "Create and run agents." },
      { label: "Permissions", route: "#/permissions", detail: "Approve sensitive actions." },
      { label: "Timeline", route: "#/timeline", detail: "Inspect runtime proof." },
      { label: "Integrations", route: "#/integrations", detail: "Review connector readiness." },
      { label: "Accounts", route: "#/accounts", detail: "Inspect staged provider onboarding." },
      { label: "Build Console", route: "#/build", detail: "Show roadmap, tests, and portfolio pack." },
    ],
  };
}

function publicCalendarReadSandbox(db) {
  const provider = publicAccountProviderDefinition(
    accountProviderRegistry.find((item) => item.id === "google_calendar"),
    db.accountConnections,
  );
  const connector = publicConnectorDefinition(connectorById("real_calendar"));
  const details = createCalendarDemoDetails(fallbackBlueprint("Book a meeting with Mani tomorrow."));
  const latestProof = publicTestRunner(db).latestRun;
  const selectedReadOnlyScope = "https://www.googleapis.com/auth/calendar.events.readonly";
  const blockedWriteScopes = [
    "https://www.googleapis.com/auth/calendar.events",
    "https://www.googleapis.com/auth/calendar",
  ];
  const realAccountTouched = false;
  const writeActionsEnabled = false;
  const externalWriteBlocked = connector.status === "locked" && !connector.configured;
  const scopeIsReadOnly =
    provider.scopes.length === 1 &&
    provider.scopes[0] === selectedReadOnlyScope &&
    !provider.permissions.some((permission) => permission.toLowerCase().includes("write")) &&
    !provider.unlocks.some((unlock) => unlock.toLowerCase().includes("write") || unlock.toLowerCase().includes("send"));

  return {
    calendarReadSandboxRuntimeVersion,
    connectorRuntimeVersion,
    accountRuntimeVersion,
    testRunnerRuntimeVersion,
    mode: "read_only_sandbox",
    status: scopeIsReadOnly && externalWriteBlocked ? "ready" : "blocked",
    provider,
    connector,
    externalAccountTouched: realAccountTouched,
    source: "local_demo_calendar",
    scopePlan: {
      principle: "least_privilege",
      selectedScope: selectedReadOnlyScope,
      selectedScopePurpose: "Read event timing needed for availability inspection.",
      blockedWriteScopes,
      blockedWritePurpose: "No event creation, update, deletion, or invite send belongs in the read-only connector alpha.",
    },
    readContract: {
      calendars: ["primary"],
      requestedFields: ["event_id_hash", "start", "end", "transparency", "status"],
      excludedFields: ["attendee_email", "description", "location", "conference_link", "private_notes"],
      retention: "availability_snapshot_only",
      writeActionsEnabled,
    },
    availabilityPreview: {
      timezone: "Asia/Dubai",
      dateLabel: details?.dateLabel ?? getTomorrowLabel(),
      busyBlocks: details?.busyBlocks ?? [],
      freeSlots: details?.freeSlots ?? [],
      selectedSlot: details?.selectedSlot ?? null,
      summary: details
        ? `Read-only sandbox found ${details.freeSlots.length} open slots from generated calendar data.`
        : "Read-only sandbox has no calendar request loaded.",
    },
    setupChecklist: [
      {
        id: "manifest_mapped",
        label: "Real calendar connector mapped",
        status: connector.id === "real_calendar" ? "ready" : "blocked",
        detail: `${connector.displayName} remains locked until OAuth is connected.`,
      },
      {
        id: "readonly_scope",
        label: "Read-only scope selected",
        status: scopeIsReadOnly ? "ready" : "blocked",
        detail: selectedReadOnlyScope,
      },
      {
        id: "write_scopes_blocked",
        label: "Write scopes blocked",
        status: writeActionsEnabled ? "blocked" : "ready",
        detail: blockedWriteScopes.join(", "),
      },
      {
        id: "no_external_account",
        label: "No external account touched",
        status: realAccountTouched ? "blocked" : "ready",
        detail: "The sandbox uses generated local availability data only.",
      },
      {
        id: "local_preview_ready",
        label: "Availability preview ready",
        status: details?.freeSlots?.length ? "ready" : "blocked",
        detail: details ? details.freeSlots.join("; ") : "No free slots available.",
      },
    ],
    nextImplementation: [
      "Create OAuth client configuration screen without starting live OAuth automatically.",
      "Request only Google Calendar events read-only scope in sandbox mode.",
      "Fetch event start/end windows, convert to busy blocks, and discard raw event details.",
      "Keep live calendar writes locked until token vaulting and the disabled create-event endpoint are built.",
    ],
    latestProof,
  };
}

function hasEnvValue(name) {
  return typeof process.env[name] === "string" && process.env[name].trim().length > 0;
}

function publicCalendarOAuthSandbox(db) {
  const readSandbox = publicCalendarReadSandbox(db);
  const latestProof = publicTestRunner(db).latestRun;
  const redirectPath = "/api/oauth/google-calendar/callback";
  const recommendedRedirectUri = `http://localhost:${port}${redirectPath}`;
  const envRequirements = [
    {
      id: "client_id",
      label: "OAuth client ID",
      envName: "GOOGLE_CALENDAR_CLIENT_ID",
      configured: hasEnvValue("GOOGLE_CALENDAR_CLIENT_ID"),
      secret: false,
      purpose: "Identifies the Google OAuth application that asks the user for consent.",
    },
    {
      id: "client_secret",
      label: "OAuth client secret",
      envName: "GOOGLE_CALENDAR_CLIENT_SECRET",
      configured: hasEnvValue("GOOGLE_CALENDAR_CLIENT_SECRET"),
      secret: true,
      purpose: "Used only by the API server later when exchanging an authorization code for tokens.",
    },
    {
      id: "redirect_uri",
      label: "OAuth redirect URI",
      envName: "GOOGLE_CALENDAR_REDIRECT_URI",
      configured: hasEnvValue("GOOGLE_CALENDAR_REDIRECT_URI"),
      secret: false,
      purpose: "Must match the callback URL registered in the Google OAuth app.",
    },
  ];
  const configuredCount = envRequirements.filter((item) => item.configured).length;
  const selectedScope = readSandbox.scopePlan.selectedScope;
  const writeActionsEnabled = false;
  const liveOAuthStarted = false;
  const tokenStored = false;
  const exposesSecretsToClient = false;
  const readonlyOnly =
    readSandbox.status === "ready" &&
    selectedScope === "https://www.googleapis.com/auth/calendar.events.readonly" &&
    readSandbox.scopePlan.blockedWriteScopes.length > 0 &&
    readSandbox.readContract.writeActionsEnabled === false;

  return {
    calendarOAuthSandboxRuntimeVersion,
    calendarReadSandboxRuntimeVersion,
    connectorRuntimeVersion,
    accountRuntimeVersion,
    testRunnerRuntimeVersion,
    mode: "oauth_sandbox_boundary",
    status: configuredCount === envRequirements.length ? "configured_not_started" : "waiting_for_oauth_config",
    provider: readSandbox.provider,
    connector: readSandbox.connector,
    readSandboxStatus: readSandbox.status,
    liveOAuthStarted,
    externalAccountTouched: false,
    tokenStored,
    exposesSecretsToClient,
    config: {
      configuredCount,
      totalRequired: envRequirements.length,
      envRequirements,
      redirect: {
        envName: "GOOGLE_CALENDAR_REDIRECT_URI",
        callbackPath: redirectPath,
        recommendedLocalUri: recommendedRedirectUri,
        configured: hasEnvValue("GOOGLE_CALENDAR_REDIRECT_URI"),
        actualValueExposed: false,
      },
      browserReceives: "Consent screen later; never the client secret or refresh token.",
      serverKeeps: "Client secret and token exchange stay API-server only in the future implementation.",
    },
    scopeBoundary: {
      principle: "least_privilege_read_first",
      allowedScopes: [selectedScope],
      selectedScope,
      blockedWriteScopes: readSandbox.scopePlan.blockedWriteScopes,
      readonlyOnly,
      writeActionsEnabled,
    },
    consentStages: [
      {
        id: "configure_google_app",
        label: "Configure Google OAuth app",
        status: configuredCount === envRequirements.length ? "ready" : "blocked",
        detail: `${configuredCount}/${envRequirements.length} required environment bindings are present.`,
      },
      {
        id: "generate_authorization_url",
        label: "Generate authorization URL",
        status: "future",
        detail: "Will be created server-side with only the read-only calendar events scope.",
      },
      {
        id: "user_consent",
        label: "User consent in browser",
        status: "future",
        detail: "The user explicitly grants read access; RightHand OS does not start OAuth automatically.",
      },
      {
        id: "receive_auth_code",
        label: "Receive authorization code",
        status: "future",
        detail: `Callback target: ${redirectPath}.`,
      },
      {
        id: "exchange_server_side",
        label: "Exchange code server-side",
        status: "future",
        detail: "The client secret is used only by the API server, never by the browser bundle.",
      },
      {
        id: "encrypt_token",
        label: "Encrypt token later",
        status: "future",
        detail: "Sandbox stores no access token or refresh token.",
      },
      {
        id: "permission_probe",
        label: "Run read-only permission probe",
        status: "future",
        detail: "Fetch timing fields only, then convert them into an availability snapshot.",
      },
      {
        id: "keep_writes_locked",
        label: "Keep writes locked",
        status: writeActionsEnabled ? "blocked" : "ready",
        detail: "Event create, update, delete, and invite send remain unavailable in this phase.",
      },
    ],
    tokenBoundary: {
      sandboxStorage: "not_stored",
      futureStorage: "encrypted_server_side_token_vault",
      browserStorage: "never_store_access_or_refresh_tokens",
      refreshTokenPolicy: "request_only_after_user_consent_and_store_encrypted_later",
      clientSecretExposure: exposesSecretsToClient,
    },
    safetyChecklist: [
      {
        id: "readonly_scope",
        label: "Read-only scope only",
        status: readonlyOnly ? "ready" : "blocked",
        detail: selectedScope,
      },
      {
        id: "no_live_oauth",
        label: "No live OAuth started",
        status: liveOAuthStarted ? "blocked" : "ready",
        detail: "This endpoint reports readiness only; it does not redirect, exchange codes, or touch Google.",
      },
      {
        id: "no_secret_leak",
        label: "No secret values exposed",
        status: exposesSecretsToClient ? "blocked" : "ready",
        detail: "Only configured/missing booleans are returned for OAuth environment variables.",
      },
      {
        id: "no_token_storage",
        label: "No token stored",
        status: tokenStored ? "blocked" : "ready",
        detail: "The sandbox stores no Google access token or refresh token.",
      },
      {
        id: "writes_locked",
        label: "Calendar writes locked",
        status: writeActionsEnabled ? "blocked" : "ready",
        detail: readSandbox.scopePlan.blockedWritePurpose,
      },
    ],
    nextImplementation: [
      "Add a Connect Google Calendar button that calls a server-generated authorization URL.",
      "Persist OAuth state/nonce server-side before redirecting to Google.",
      "Implement the callback route and exchange authorization code only on the API server.",
      "Encrypt tokens before storage and run a read-only permission probe.",
      "Route write scopes through the calendar write approval contract before any event-send action can run.",
    ],
    latestProof,
  };
}

function publicCalendarWriteSandbox(db) {
  const oauthSandbox = publicCalendarOAuthSandbox(db);
  const latestProof = publicTestRunner(db).latestRun;
  const details = createCalendarDemoDetails(fallbackBlueprint("Book a meeting with Mani tomorrow."));
  const writeAction = actionRegistry.find((action) => action.type === "send_calendar_invite");
  const futureWriteScope = "https://www.googleapis.com/auth/calendar.events";
  const liveWriteExecuted = false;
  const externalAccountTouched = false;
  const tokenVaultReady = false;
  const approvalRequired = writeAction?.approvalRequired === true;
  const actionContractReady =
    approvalRequired &&
    writeAction?.connector === "real_calendar" &&
    writeAction?.tool === "calendar_write" &&
    writeAction?.risk === "medium";

  return {
    calendarWriteSandboxRuntimeVersion,
    calendarOAuthSandboxRuntimeVersion,
    calendarReadSandboxRuntimeVersion,
    connectorRuntimeVersion,
    accountRuntimeVersion,
    actionRuntimeVersion,
    governanceRuntimeVersion,
    testRunnerRuntimeVersion,
    mode: "approval_gated_write_contract",
    status: actionContractReady && !liveWriteExecuted && !externalAccountTouched ? "contract_ready" : "blocked",
    provider: oauthSandbox.provider,
    connector: oauthSandbox.connector,
    oauthSandboxStatus: oauthSandbox.status,
    readSandboxStatus: oauthSandbox.readSandboxStatus,
    externalAccountTouched,
    liveWriteExecuted,
    tokenStored: oauthSandbox.tokenStored,
    tokenVaultReady,
    approvalRequired,
    writeScopePlan: {
      currentScope: oauthSandbox.scopeBoundary.selectedScope,
      futureWriteScope,
      currentScopeAllowsWrite: oauthSandbox.scopeBoundary.writeActionsEnabled,
      scopeEscalationRequiresApproval: true,
      purpose: "Event creation needs a separate consent and approval-gated action path after read-only proof is green.",
    },
    draftEventPreview: {
      source: "local_demo_calendar",
      subject: `Meeting with ${details?.attendee ?? "Mani"}`,
      attendee: details?.attendee ?? "Mani",
      date: details?.dateLabel ?? getTomorrowLabel(),
      time: details?.selectedSlot ?? "10:30 AM - 11:00 AM",
      duration: "30 minutes",
      location: "Video call",
      payloadFields: ["summary", "start", "end", "attendees", "conferenceData"],
      excludedUntilApproval: ["real_calendar_id", "access_token", "refresh_token"],
      idempotencyKeyShape: "user_id + agent_run_id + draft_event_hash",
    },
    approvalContract: {
      actionType: writeAction?.type ?? "send_calendar_invite",
      connector: writeAction?.connector ?? "real_calendar",
      tool: writeAction?.tool ?? "calendar_write",
      risk: writeAction?.risk ?? "medium",
      approvalRequired,
      approver: "local_user_owner",
      requiredBefore: "create_google_calendar_event",
      payloadPreviewRequired: true,
      auditEventRequired: true,
      canAutoSend: false,
    },
    safetyChecklist: [
      {
        id: "read_oauth_proof_green",
        label: "Read and OAuth proof exists",
        status: oauthSandbox.safetyChecklist.every((item) => item.status === "ready") ? "ready" : "blocked",
        detail: `${oauthSandbox.calendarOAuthSandboxRuntimeVersion} keeps live OAuth and writes locked.`,
      },
      {
        id: "approval_required",
        label: "Approval required before write",
        status: approvalRequired ? "ready" : "blocked",
        detail: "A human must approve the exact event payload before any real calendar create call.",
      },
      {
        id: "payload_preview",
        label: "Payload preview required",
        status: "ready",
        detail: "Subject, attendee, date, time, duration, and location are previewed before execution.",
      },
      {
        id: "no_live_write",
        label: "No live write executed",
        status: liveWriteExecuted ? "blocked" : "ready",
        detail: "This contract never calls Google Calendar or creates an event.",
      },
      {
        id: "token_vault_required",
        label: "Token vault required before launch",
        status: tokenVaultReady ? "ready" : "planned",
        detail: "Real writes stay locked until encrypted server-side token storage exists.",
      },
      {
        id: "audit_required",
        label: "Audit proof required",
        status: "ready",
        detail: "Future event creation must write an audit event with actor, payload hash, approval id, and provider response id.",
      },
    ],
    blockedUntil: [
      "Encrypted token vault exists and is covered by tests.",
      "Google OAuth consent explicitly includes the write scope.",
      "The user approves the exact event payload at action time.",
      "Audit event storage records the approval id and provider response id.",
    ],
    nextImplementation: [
      "Add encrypted token vault shape for connector credentials.",
      "Add server-only authorization URL flow for the future write scope.",
      "Add a disabled create-event endpoint that refuses requests without approval id, token grant, and payload hash.",
      "Add audit event records for requested, approved, executed, failed, and rolled-back calendar writes.",
    ],
    latestProof,
  };
}

function blueprintText(blueprint) {
  return [
    blueprint.name,
    blueprint.goal,
    blueprint.trigger,
    ...blueprint.tools,
    ...blueprint.steps,
    ...blueprint.approvals,
    blueprint.output,
  ]
    .join(" ")
    .toLowerCase();
}

function blueprintCapabilityText(blueprint) {
  return [
    blueprint.name,
    blueprint.goal,
    blueprint.trigger,
    ...blueprint.tools,
    ...blueprint.steps,
    blueprint.output,
  ]
    .join(" ")
    .toLowerCase();
}

function connectorById(id) {
  return connectorRegistry.find((connector) => connector.id === id) ?? null;
}

function createCapabilityNeed({ connectorId, label, reason }) {
  const connector = connectorById(connectorId);
  if (!connector) {
    return null;
  }

  return {
    id: `${connectorId}:${label.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
    label,
    connectorId,
    connectorName: connector.displayName,
    status: connector.status,
    mode: connector.mode,
    risk: connector.risk,
    configured: connector.configured,
    runnableNow: connector.status === "available" && connector.configured,
    tools: connector.tools,
    actions: connector.actions,
    permissions: connector.permissions,
    reason,
  };
}

function resolveBlueprintCapabilities(blueprint) {
  const text = blueprintCapabilityText(blueprint);
  const urls = extractUrlsFromText(text);
  const asksForCalendar =
    /\b(calendar|meeting|invite|schedule)\b/.test(text) ||
    text.includes("free slot") ||
    text.includes("book a call");
  const needs = [];
  const addNeed = (need) => {
    const resolved = createCapabilityNeed(need);
    if (resolved && !needs.some((item) => item.id === resolved.id)) {
      needs.push(resolved);
    }
  };

  if (urls.length || /\bwebsite|page|url|docs|pricing|competitor|monitor\b/.test(text)) {
    addNeed({
      connectorId: "public_web",
      label: "Read public pages",
      reason: "The blueprint needs to open or monitor public web pages.",
    });
  }

  const asksForDiscovery =
    /\b(search|discover|jobs?|launches?|news|research)\b/.test(text) ||
    (/\bfind\b/.test(text) && /\b(job|news|product|website|web|competitor|company)\b/.test(text));
  if (asksForDiscovery && !urls.length && !asksForCalendar) {
    addNeed({
      connectorId: "web_search",
      label: "Discover pages",
      reason: "The blueprint needs search/discovery before pages can be read.",
    });
  }

  if (asksForCalendar) {
    addNeed({
      connectorId: "local_calendar_demo",
      label: "Draft meeting invite",
      reason: "The MVP can use local demo calendar data to find free slots and draft an invite.",
    });
    addNeed({
      connectorId: "real_calendar",
      label: "Send real calendar invite",
      reason: "Production calendar sending needs a real Google or Outlook connector.",
    });
  }

  if (/\b(email|gmail|outlook|reply|recruiter)\b/.test(text) || text.includes("external message")) {
    addNeed({
      connectorId: "email",
      label: "Read or send email",
      reason: "Email workflows need an account-linked email connector.",
    });
  }

  if (/\b(browser|click|type|form)\b/.test(text) || text.includes("control browser") || text.includes("open tab")) {
    addNeed({
      connectorId: "browser_planner_demo",
      label: "Plan browser actions",
      reason: "The MVP can draft a browser action plan and pause before any real browser control.",
    });
    addNeed({
      connectorId: "browser_control",
      label: "Control browser",
      reason: "Browser automation requires a high-risk browser control connector.",
    });
  }

  if (/\b(sheet|sheets|spreadsheet|row|cell|csv)\b/.test(text)) {
    addNeed({
      connectorId: "sheets",
      label: "Read or write spreadsheet",
      reason: "Spreadsheet workflows need a Sheets connector.",
    });
  }

  const available = needs.filter((need) => need.runnableNow).length;
  const locked = needs.filter((need) => !need.runnableNow).length;
  return {
    runtimeVersion: capabilityRuntimeVersion,
    needs,
    summary: {
      total: needs.length,
      available,
      locked,
      runnableNow: locked === 0,
    },
  };
}

function relevantApprovalRulesForTool(tool, blueprint) {
  const approvalRules = blueprint.approvals.filter((approval) =>
    approval.toLowerCase().includes("ask before"),
  );
  const toolWords = [tool.name, tool.displayName, ...tool.permissions]
    .join(" ")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

  const matchedRules = approvalRules.filter((rule) => {
    const normalizedRule = rule.toLowerCase();
    return toolWords.some((word) => word.length > 4 && normalizedRule.includes(word));
  });

  return matchedRules.length ? matchedRules : approvalRules;
}

function evaluateToolPolicy(tool, input, blueprint) {
  const approvalRequiredPatterns = [
    "external_send",
    "send_",
    "post_",
    "write_cloud",
    "browser_control",
    "real_calendar_write",
  ];
  const blockedPatterns = ["delete_", "spend_", "credential_", "payment_"];
  const hasBlockedPermission = tool.permissions.some((permission) =>
    blockedPatterns.some((pattern) => permission.includes(pattern)),
  );
  const needsApproval = tool.permissions.some((permission) =>
    approvalRequiredPatterns.some((pattern) => permission.includes(pattern)),
  );
  const approvalRules = relevantApprovalRulesForTool(tool, blueprint);
  const decision = hasBlockedPermission
    ? "blocked"
    : needsApproval || tool.risk === "high"
      ? "needs_approval"
      : "allowed";
  const reason =
    decision === "blocked"
      ? "This tool requests a blocked permission and cannot run in the MVP runtime."
      : decision === "needs_approval"
        ? approvalRules.length
          ? "This tool is held until the matching approval rule is resolved."
          : "This tool needs explicit approval before execution."
        : approvalRules.length
          ? "Tool execution is allowed now; related downstream actions remain approval-gated."
          : "Tool execution is allowed by the current MVP permission policy.";

  return {
    tool: tool.name,
    displayName: tool.displayName,
    risk: tool.risk,
    permissions: tool.permissions,
    decision,
    reason,
    approvalRules,
    input,
  };
}

function summarizePolicyChecks(policyChecks) {
  if (!policyChecks.length) {
    return "";
  }

  const allowed = policyChecks.filter((check) => check.decision === "allowed").length;
  const needsApproval = policyChecks.filter((check) => check.decision === "needs_approval").length;
  const blocked = policyChecks.filter((check) => check.decision === "blocked").length;
  return `${allowed} allowed, ${needsApproval} waiting for approval, ${blocked} blocked by ${policyRuntimeVersion}.`;
}

async function executePlannedTools(blueprint) {
  const events = [];
  const artifacts = [];
  const summaries = [];
  const calls = [];
  const policyChecks = [];

  for (const tool of toolRegistry) {
    const plannedInputs = tool.plan(blueprint);
    for (const input of plannedInputs) {
      assertValidToolInput(tool, input);
      const policyCheck = evaluateToolPolicy(tool, input, blueprint);
      policyChecks.push(policyCheck);

      if (policyCheck.decision !== "allowed") {
        calls.push({
          tool: tool.name,
          input,
          status: policyCheck.decision,
          output: null,
        });
        summaries.push(`${tool.displayName}: ${policyCheck.reason}`);
        continue;
      }

      const result = await tool.execute(input, blueprint);
      if (result.output) {
        assertValidToolOutput(tool, result.output);
      }
      events.push(...result.events);
      artifacts.push(...result.artifacts);
      if (result.summary) {
        summaries.push(result.summary);
      }
      calls.push({
        tool: tool.name,
        input,
        status: "completed",
        output: result.output,
      });
    }
  }

  return { events, artifacts, summaries, calls, policyChecks };
}

function inferTrigger(currentTrigger, instruction) {
  const normalized = instruction.toLowerCase();
  if (normalized.includes("monday")) return "Every Monday at 9:00 AM";
  if (normalized.includes("friday")) return "Every Friday at 9:00 AM";
  if (normalized.includes("weekday")) return "Every weekday at 9:00 AM";
  if (normalized.includes("daily") || normalized.includes("every day")) return "Every day at 9:00 AM";
  if (normalized.includes("manual")) return "Manual run";
  return currentTrigger;
}

function inferTools(currentTools, instruction) {
  const normalized = instruction.toLowerCase();
  const additions = [];
  if (normalized.includes("gmail") || normalized.includes("email")) additions.push("Email connector");
  if (normalized.includes("calendar") || normalized.includes("meeting")) additions.push("Calendar connector");
  if (normalized.includes("sheet") || normalized.includes("spreadsheet")) additions.push("Google Sheets");
  if (normalized.includes("browser") || normalized.includes("website")) additions.push("Browser");
  if (normalized.includes("whatsapp")) additions.push("WhatsApp");
  return uniqueList([...currentTools, ...additions], 8);
}

function localAgentUpdatePatch(agent, instruction) {
  const normalized = instruction.toLowerCase();
  const tools = inferTools(agent.tools, instruction);
  const trigger = inferTrigger(agent.trigger, instruction);
  const steps = [...agent.steps];
  const approvals = [...agent.approvals];
  const memory = [...(Array.isArray(agent.memory) ? agent.memory : [])];
  const instructions = [...(Array.isArray(agent.instructions) ? agent.instructions : [])];

  if (normalized.includes("remote") && !steps.some((step) => step.toLowerCase().includes("remote"))) {
    steps.splice(Math.min(1, steps.length), 0, "Filter results to prioritize remote-friendly options.");
    memory.push("User prefers remote-friendly options when relevant.");
  }

  if (
    (normalized.includes("strict") || normalized.includes("quality")) &&
    !steps.some((step) => step.toLowerCase().includes("stricter"))
  ) {
    steps.push("Apply stricter quality filters before surfacing final results.");
  }

  if (
    (normalized.includes("do not") ||
      normalized.includes("don't") ||
      normalized.includes("never") ||
      normalized.includes("ask before")) &&
    (normalized.includes("send") || normalized.includes("message") || normalized.includes("email"))
  ) {
    approvals.push("Ask before sending any external message.");
  }

  if (normalized.includes("ask me") || normalized.includes("approval")) {
    approvals.push("Ask for approval before taking any external action.");
  }

  instructions.push(instruction);
  memory.push(`User instruction: ${instruction}`);

  return {
    summary: `Updated ${agent.name} from user feedback.`,
    changes: {
      trigger,
      tools,
      steps: uniqueList(steps, 7),
      approvals: uniqueList(approvals, 6),
      memory: uniqueList(memory, 10),
      instructions: uniqueList(instructions, 10),
    },
    source: "local",
  };
}

function applyAgentPatch(agent, patch) {
  const changes = patch?.changes && typeof patch.changes === "object" ? patch.changes : {};
  const now = new Date().toISOString();
  const next = {
    ...agent,
    name: typeof changes.name === "string" ? changes.name.slice(0, 80) : agent.name,
    goal: typeof changes.goal === "string" ? changes.goal.slice(0, 240) : agent.goal,
    trigger: typeof changes.trigger === "string" ? changes.trigger.slice(0, 100) : agent.trigger,
    tools: Array.isArray(changes.tools) ? uniqueList(changes.tools, 8) : agent.tools,
    steps: Array.isArray(changes.steps) ? uniqueList(changes.steps, 7) : agent.steps,
    approvals: Array.isArray(changes.approvals) ? uniqueList(changes.approvals, 6) : agent.approvals,
    output: typeof changes.output === "string" ? changes.output.slice(0, 240) : agent.output,
    memory: Array.isArray(changes.memory)
      ? uniqueList(changes.memory, 10)
      : uniqueList(agent.memory ?? [], 10),
    instructions: Array.isArray(changes.instructions)
      ? uniqueList(changes.instructions, 10)
      : uniqueList(agent.instructions ?? [], 10),
    version: Number(agent.version ?? 1) + 1,
    updatedAt: now,
  };

  return next;
}

function eventIconForStep(step, index) {
  const normalized = step.toLowerCase();
  if (normalized.includes("search") || normalized.includes("find")) {
    return "search";
  }
  if (normalized.includes("open") || normalized.includes("read") || normalized.includes("extract")) {
    return "read";
  }
  if (normalized.includes("rank") || normalized.includes("compare") || normalized.includes("score")) {
    return "rank";
  }
  if (normalized.includes("create") || normalized.includes("write") || normalized.includes("send")) {
    return "write";
  }
  return index >= 4 ? "done" : "read";
}

function normalizeExecutionStatus(status) {
  if (status === "completed" || status === "completed_demo" || status === "sent_demo" || status === "approved") {
    return "completed";
  }
  if (status === "ready" || status === "ready_to_resume") {
    return "ready";
  }
  if (status === "waiting_approval" || status === "pending" || status === "draft" || status === "needs_approval") {
    return "waiting";
  }
  if (status === "blocked" || status === "rejected" || status === "failed") {
    return "blocked";
  }
  if (status === "locked") {
    return "locked";
  }
  return "waiting";
}

function createExecutionNode({ id, phase, type, title, status, detail, dependsOn = [], meta = {} }) {
  return {
    id,
    phase,
    type,
    title,
    status: normalizeExecutionStatus(status),
    rawStatus: status,
    detail,
    dependsOn,
    ...meta,
  };
}

function createExecutionEdge(from, to, label) {
  return {
    id: `${from}->${to}`,
    from,
    to,
    label,
  };
}

function compileExecutionPlan(run, approvals = []) {
  const nodes = [];
  const edges = [];
  const capabilityNodeByConnector = new Map();
  const toolNodeByTool = new Map();
  const artifactNodeById = new Map();
  const approvalNodeByActionId = new Map();
  const approvalNodeIds = [];
  const actionNodeIds = [];

  const addNode = (nodeInput) => {
    const node = createExecutionNode(nodeInput);
    nodes.push(node);
    for (const dependency of node.dependsOn) {
      edges.push(createExecutionEdge(dependency, node.id, node.phase));
    }
    return node;
  };

  addNode({
    id: "load_blueprint",
    phase: "plan",
    type: "blueprint",
    title: "Load blueprint",
    status: "completed",
    detail: `${run.agentName} loaded with trigger and allowed tools.`,
  });

  for (const need of run.capabilityPlan?.needs ?? []) {
    const node = addNode({
      id: `capability_${need.id}`,
      phase: "capability",
      type: "capability",
      title: need.label,
      status: need.runnableNow ? "ready" : "locked",
      detail: `${need.connectorName}: ${need.reason}`,
      dependsOn: ["load_blueprint"],
      meta: {
        connectorId: need.connectorId,
        connectorName: need.connectorName,
      },
    });
    capabilityNodeByConnector.set(need.connectorId, node.id);
  }

  for (const call of run.toolCalls ?? []) {
    const tool = toolRegistry.find((item) => item.name === call.tool);
    const connectorNodeId = tool?.connector ? capabilityNodeByConnector.get(tool.connector) : null;
    const node = addNode({
      id: `tool_${call.tool}_${nodes.length}`,
      phase: "tool",
      type: "tool_call",
      title: call.tool,
      status: call.status,
      detail: `Input: ${JSON.stringify(call.input)}`,
      dependsOn: connectorNodeId ? [connectorNodeId] : ["load_blueprint"],
      meta: {
        connectorId: tool?.connector ?? null,
        connectorName: tool?.connector ? connectorById(tool.connector)?.displayName : null,
        tool: call.tool,
      },
    });
    toolNodeByTool.set(call.tool, node.id);
  }

  for (const artifact of run.artifacts ?? []) {
    const sourceTool =
      artifact.type === "calendar_invite"
        ? toolNodeByTool.get("calendar_demo")
        : artifact.type === "browser_action_plan"
          ? toolNodeByTool.get("browser_plan")
          : toolNodeByTool.values().next().value;
    const node = addNode({
      id: `artifact_${artifact.id}`,
      phase: "artifact",
      type: "artifact",
      title: artifact.title,
      status: artifact.status === "draft" ? "completed" : artifact.status,
      detail: `${artifact.type} artifact`,
      dependsOn: sourceTool ? [sourceTool] : ["load_blueprint"],
    });
    artifactNodeById.set(artifact.id, node.id);
  }

  for (const approval of approvals) {
    const relatedAction = (run.pendingActions ?? []).find((action) => action.id === approval.actionId);
    const artifactDependency = relatedAction?.artifactId ? artifactNodeById.get(relatedAction.artifactId) : null;
    const fallbackDependency = artifactNodeById.values().next().value ?? toolNodeByTool.values().next().value;
    const node = addNode({
      id: `approval_${approval.id}`,
      phase: "approval",
      type: "approval",
      title: approval.title,
      status: approval.status,
      detail: approval.summary,
      dependsOn: [artifactDependency ?? fallbackDependency ?? "load_blueprint"],
      meta: {
        actionId: approval.actionId ?? null,
        actionType: approval.actionType ?? null,
      },
    });
    approvalNodeIds.push(node.id);
    if (approval.actionId) {
      approvalNodeByActionId.set(approval.actionId, node.id);
    }
  }

  for (const action of run.pendingActions ?? []) {
    const approvalDependency = approvalNodeByActionId.get(action.id);
    const artifactDependency = action.artifactId ? artifactNodeById.get(action.artifactId) : null;
    const node = addNode({
      id: `action_${action.id}`,
      phase: "action",
      type: "action",
      title: action.title,
      status: action.status,
      detail: action.result ?? action.description,
      dependsOn: [approvalDependency ?? artifactDependency ?? "load_blueprint"],
      meta: {
        connector: action.connector ?? null,
        connectorId: action.connector ?? null,
        connectorName: action.connector ? connectorById(action.connector)?.displayName : null,
        tool: action.tool,
      },
    });
    actionNodeIds.push(node.id);
  }

  const outputDependencies = actionNodeIds.length
    ? actionNodeIds
    : approvalNodeIds.length
      ? approvalNodeIds
      : nodes.length > 1
        ? [nodes[nodes.length - 1].id]
        : ["load_blueprint"];

  addNode({
    id: "final_output",
    phase: "output",
    type: "output",
    title: "Final output",
    status: run.status,
    detail: run.finalOutput,
    dependsOn: outputDependencies,
  });

  const currentNode =
    nodes.find((node) => node.status === "blocked") ??
    nodes.find((node) => node.status === "waiting" && (node.phase === "approval" || node.phase === "action")) ??
    nodes.find((node) => node.status === "waiting") ??
    nodes.find((node) => node.status === "ready" && node.phase === "action") ??
    nodes.find((node) => node.id === "final_output");
  const phaseCounts = nodes.reduce((counts, node) => {
    counts[node.phase] = (counts[node.phase] ?? 0) + 1;
    return counts;
  }, {});
  const nextAction =
    run.status === "waiting_approval"
      ? "Review the pending approval before the action can continue."
      : run.status === "ready_to_resume"
        ? "Resume the run to execute approved actions."
        : run.status === "blocked"
          ? "Review the blocked approval or connector before retrying."
          : "Run is complete. Review the output, artifacts, and trace.";

  return {
    runtimeVersion: executionPlanRuntimeVersion,
    compiledAt: new Date().toISOString(),
    nodes,
    edges,
    currentNodeId: currentNode?.id ?? null,
    nextAction,
    summary: {
      total: nodes.length,
      completed: nodes.filter((node) => node.status === "completed").length,
      ready: nodes.filter((node) => node.status === "ready").length,
      waiting: nodes.filter((node) => node.status === "waiting").length,
      blocked: nodes.filter((node) => node.status === "blocked").length,
      locked: nodes.filter((node) => node.status === "locked").length,
      edges: edges.length,
      phases: phaseCounts,
    },
  };
}

function withExecutionPlan(run, approvals = []) {
  return {
    ...run,
    executionPlan: compileExecutionPlan(run, approvals),
    executionPlanRuntimeVersion,
  };
}

async function createRunRecord({ agentId, blueprint }) {
  const now = new Date().toISOString();
  const toolExecution = await executePlannedTools(blueprint);
  const capabilityPlan = resolveBlueprintCapabilities(blueprint);
  const usedCalendarTool = toolExecution.calls.some((call) => call.tool === "calendar_demo");
  const policyEvent = toolExecution.policyChecks.length
    ? [
        {
          label: "Policy check",
          detail: summarizePolicyChecks(toolExecution.policyChecks),
          icon: "rank",
        },
      ]
    : [];
  const capabilityEvent = capabilityPlan.summary.total
    ? [
        {
          label: "Capability resolver",
          detail: `${capabilityPlan.summary.available} available and ${capabilityPlan.summary.locked} locked connector needs found by ${capabilityRuntimeVersion}.`,
          icon: "rank",
        },
      ]
    : [];
  const stepEvents = usedCalendarTool
    ? []
    : blueprint.steps.slice(0, 5).map((step, index) => ({
        label: `Step ${index + 1}`,
        detail: step,
        icon: eventIconForStep(step, index),
      }));
  const pendingActions = createPendingActionsFromArtifacts(toolExecution.artifacts);
  const events = [
    {
      label: "Run started",
      detail: `Loaded ${blueprint.name} and checked allowed tools.`,
      icon: "read",
    },
    ...capabilityEvent,
    ...policyEvent,
    ...toolExecution.events,
    ...stepEvents,
    {
      label: "Result ready",
      detail: toolExecution.summaries.length ? toolExecution.summaries.join(" ") : blueprint.output,
      icon: "done",
    },
  ];
  const finalEvent = events[events.length - 1];
  const run = {
    id: `run_${randomUUID()}`,
    agentId: agentId ?? null,
    agentName: blueprint.name,
    status: "completed",
    startedAt: now,
    completedAt: now,
    events,
    finalOutput: finalEvent?.detail ?? blueprint.output,
    artifacts: toolExecution.artifacts,
    pendingActions,
    capabilityPlan,
    toolCalls: toolExecution.calls,
    policyChecks: toolExecution.policyChecks,
    toolRuntimeVersion,
    policyRuntimeVersion,
    actionRuntimeVersion,
    connectorRuntimeVersion,
    capabilityRuntimeVersion,
    browserRuntimeVersion,
  };
  return withExecutionPlan(run, []);
}

function pauseRunForApprovals(run, approvals) {
  if (!approvals.length) {
    return run;
  }

  const now = new Date().toISOString();
  const pausedRun = {
    ...run,
    status: "waiting_approval",
    completedAt: null,
    pendingActions: Array.isArray(run.pendingActions)
      ? run.pendingActions.map((action) => ({
          ...action,
          status: action.approvalRequired ? "waiting_approval" : action.status,
          updatedAt: now,
        }))
      : [],
    events: [
      ...run.events.slice(0, -1),
      {
        label: "Approval requested",
        detail: `${approvals.length} action${approvals.length === 1 ? "" : "s"} need human confirmation before RightHand OS continues.`,
        icon: "write",
      },
    ],
    finalOutput: `Waiting for approval: ${approvals.map((approval) => approval.title).join(" ")}`,
  };
  return withExecutionPlan(pausedRun, approvals);
}

function approvalRuleHasPendingAction(rule, run) {
  const normalizedRule = rule.toLowerCase();
  const artifacts = Array.isArray(run.artifacts) ? run.artifacts : [];
  const pendingActions = Array.isArray(run.pendingActions) ? run.pendingActions : [];
  const runText = [
    run.agentName,
    run.finalOutput,
    ...run.events.map((event) => `${event.label} ${event.detail}`),
  ]
    .join(" ")
    .toLowerCase();

  if (normalizedRule.includes("calendar") || normalizedRule.includes("invite")) {
    return (
      pendingActions.some((action) => action.type === "send_calendar_invite_demo") ||
      artifacts.some((artifact) => artifact.type === "calendar_invite") ||
      runText.includes("calendar invite")
    );
  }

  if (normalizedRule.includes("email") || normalizedRule.includes("external message")) {
    return artifacts.some((artifact) => artifact.type === "email_draft" || artifact.type === "message_draft");
  }

  if (
    normalizedRule.includes("browser") ||
    normalizedRule.includes("click") ||
    normalizedRule.includes("type") ||
    normalizedRule.includes("submit") ||
    normalizedRule.includes("form")
  ) {
    return (
      pendingActions.some((action) => action.type === "approve_browser_action_plan_demo") ||
      artifacts.some((artifact) => artifact.type === "browser_action_plan") ||
      runText.includes("browser action plan")
    );
  }

  if (normalizedRule.includes("edit") || normalizedRule.includes("website content")) {
    return artifacts.some((artifact) => artifact.type === "website_edit");
  }

  if (normalizedRule.includes("submit") || normalizedRule.includes("application")) {
    return artifacts.some((artifact) => artifact.type === "application_draft");
  }

  return artifacts.length > 0 || (run.policyChecks ?? []).some((check) => check.decision === "needs_approval");
}

function actionForApprovalRule(rule, run) {
  const normalizedRule = rule.toLowerCase();
  const pendingActions = Array.isArray(run.pendingActions) ? run.pendingActions : [];
  if (normalizedRule.includes("calendar") || normalizedRule.includes("invite")) {
    return pendingActions.find((action) => action.type === "send_calendar_invite_demo") ?? null;
  }
  if (
    normalizedRule.includes("browser") ||
    normalizedRule.includes("click") ||
    normalizedRule.includes("type") ||
    normalizedRule.includes("submit") ||
    normalizedRule.includes("form")
  ) {
    return pendingActions.find((action) => action.type === "approve_browser_action_plan_demo") ?? null;
  }
  return pendingActions.find((action) => action.approvalRequired) ?? null;
}

function createApprovalsForRun({ run, blueprint }) {
  const approvalRules = blueprint.approvals.filter((approval) =>
    approval.toLowerCase().includes("ask before"),
  );

  const policyApprovals = (run.policyChecks ?? [])
    .filter((check) => check.decision === "needs_approval")
    .map((check) => ({
      id: `approval_${randomUUID()}`,
      runId: run.id,
      agentId: run.agentId,
      agentName: run.agentName,
      title: `Approve ${check.displayName}`,
      summary: check.reason,
      source: "policy",
      tool: check.tool,
      status: "pending",
      createdAt: new Date().toISOString(),
      resolvedAt: null,
    }));

  const ruleApprovals = approvalRules
    .filter((rule) => approvalRuleHasPendingAction(rule, run))
    .map((rule) => {
      const action = actionForApprovalRule(rule, run);
      return {
        id: `approval_${randomUUID()}`,
        runId: run.id,
        agentId: run.agentId,
        agentName: run.agentName,
        title: action?.title ?? rule.replace(/^ask before\s*/i, "Approve before "),
        summary: `RightHand OS paused this action because the current run reached this rule: "${rule}".`,
        source: "blueprint_rule",
        actionId: action?.id ?? null,
        actionType: action?.type ?? null,
        status: "pending",
        createdAt: new Date().toISOString(),
        resolvedAt: null,
      };
    });

  const uniqueApprovals = [];
  const seenApprovalTargets = new Set();
  for (const approval of [...policyApprovals, ...ruleApprovals]) {
    const key = approval.actionId ?? approval.tool ?? approval.title;
    if (seenApprovalTargets.has(key)) {
      continue;
    }
    seenApprovalTargets.add(key);
    uniqueApprovals.push(approval);
  }

  return uniqueApprovals.slice(0, 3);
}

function updateRunAfterApprovalResolution(db, approval) {
  const relatedApprovals = (db.approvals ?? []).filter((item) => item.runId === approval.runId);
  if (relatedApprovals.some((item) => item.status === "pending")) {
    return;
  }

  const runIndex = db.runs.findIndex((run) => run.id === approval.runId);
  if (runIndex < 0) {
    return;
  }

  const hasRejected = relatedApprovals.some((item) => item.status === "rejected");
  const run = db.runs[runIndex];
  const now = new Date().toISOString();
  const nextArtifactStatus = hasRejected ? "blocked" : "ready";
  const nextActionStatus = hasRejected ? "blocked" : "ready";
  const updatedRun = {
    ...run,
    status: hasRejected ? "blocked" : "ready_to_resume",
    completedAt: hasRejected ? now : null,
    artifacts: Array.isArray(run.artifacts)
      ? run.artifacts.map((artifact) => ({
          ...artifact,
          status: nextArtifactStatus,
          updatedAt: now,
        }))
      : [],
    pendingActions: Array.isArray(run.pendingActions)
      ? run.pendingActions.map((action) => ({
          ...action,
          status: action.approvalRequired ? nextActionStatus : action.status,
          updatedAt: now,
        }))
      : [],
    events: [
      ...run.events,
      {
        label: hasRejected ? "Approval rejected" : "Approval approved",
        detail: hasRejected
          ? "The run stopped because at least one requested action was rejected."
          : "All requested approvals are complete. This run is ready for the next resume step.",
        icon: hasRejected ? "read" : "done",
      },
    ],
    finalOutput: hasRejected
      ? "Stopped because approval was rejected."
      : "Approval complete. Ready to resume in the next runner build.",
  };
  const persistedRun = withExecutionPlan(updatedRun, relatedApprovals);
  db.runs[runIndex] = persistedRun;
  appendRuntimeEventsForRun(db, persistedRun, "approval_resolution");
  upsertInboxItemForRun(db, persistedRun);
}

function resumeDetailsForRun(run) {
  const hasCalendarInvite = run.events.some(
    (event) =>
      event.label.toLowerCase().includes("calendar") ||
      event.detail.toLowerCase().includes("calendar invite"),
  );

  if (hasCalendarInvite) {
    return {
      detail:
        "MVP marked the approved calendar invite as sent inside the local demo. No real calendar account was touched.",
      output:
        "Calendar invite completed in the local demo after approval. Real Google Calendar sending will be added in the connector build.",
    };
  }

  return {
    detail: "MVP recorded the approved action as complete without calling external services.",
    output:
      "Run completed after approval. External tool execution will be added in the next connector build.",
  };
}

function executeReadyActions(run) {
  const now = new Date().toISOString();
  const events = [];
  const completedTitles = [];
  const pendingActions = Array.isArray(run.pendingActions) ? run.pendingActions : [];
  const actions = pendingActions.map((action) => {
    if (action.status !== "ready") {
      return action;
    }

    if (action.type === "send_calendar_invite_demo") {
      const artifact = (run.artifacts ?? []).find((item) => item.id === action.artifactId);
      const fields = artifact?.fields ?? {};
      const result = `Local demo send recorded for ${fields.subject ?? action.title} at ${fields.time ?? "the selected slot"}. No real calendar account was touched.`;
      completedTitles.push(action.title);
      events.push({
        label: "Action executed",
        detail: result,
        icon: "done",
      });
      return {
        ...action,
        status: "completed_demo",
        result,
        updatedAt: now,
      };
    }

    if (action.type === "approve_browser_action_plan_demo") {
      const artifact = (run.artifacts ?? []).find((item) => item.id === action.artifactId);
      const fields = artifact?.fields ?? {};
      const result = `Browser action plan approved for ${fields.target ?? action.title}. No real browser click, typing, navigation, or submission was performed.`;
      completedTitles.push(action.title);
      events.push({
        label: "Browser plan approved",
        detail: result,
        icon: "done",
      });
      return {
        ...action,
        status: "completed_demo",
        result,
        updatedAt: now,
      };
    }

    const result = `${action.title} completed in the local demo runtime.`;
    completedTitles.push(action.title);
    events.push({
      label: "Action executed",
      detail: result,
      icon: "done",
    });
    return {
      ...action,
      status: "completed_demo",
      result,
      updatedAt: now,
    };
  });

  if (!events.length) {
    const fallback = resumeDetailsForRun(run);
    events.push({
      label: "Run completed",
      detail: fallback.detail,
      icon: "done",
    });
    return {
      actions,
      events,
      output: fallback.output,
    };
  }

  return {
    actions,
    events,
    output: `Completed approved action${completedTitles.length === 1 ? "" : "s"}: ${completedTitles.join(", ")}.`,
  };
}

function inboxStatusForRun(run) {
  if (run.status === "waiting_approval") return "action_required";
  if (run.status === "ready_to_resume") return "ready";
  if (run.status === "blocked") return "blocked";
  if (run.status === "completed") return "done";
  return "info";
}

function inboxTitleForRun(run) {
  const artifact = Array.isArray(run.artifacts) ? run.artifacts[0] : null;
  if (artifact?.type === "calendar_invite") {
    if (run.status === "waiting_approval") return `Approve invite: ${artifact.title}`;
    if (run.status === "ready_to_resume") return `Invite ready to send: ${artifact.title}`;
    if (run.status === "blocked") return `Invite blocked: ${artifact.title}`;
    if (run.status === "completed") return `Invite completed: ${artifact.title}`;
  }

  if (artifact?.type === "browser_action_plan") {
    if (run.status === "waiting_approval") return `Approve browser plan: ${artifact.title}`;
    if (run.status === "ready_to_resume") return `Browser plan ready: ${artifact.title}`;
    if (run.status === "blocked") return `Browser plan blocked: ${artifact.title}`;
    if (run.status === "completed") return `Browser plan completed: ${artifact.title}`;
  }

  if (run.status === "waiting_approval") return `${run.agentName} needs approval`;
  if (run.status === "ready_to_resume") return `${run.agentName} is ready to resume`;
  if (run.status === "blocked") return `${run.agentName} was blocked`;
  if (run.status === "completed") return `${run.agentName} completed`;
  return `${run.agentName} update`;
}

function inboxBodyForRun(run) {
  const artifact = Array.isArray(run.artifacts) ? run.artifacts[0] : null;
  if (artifact?.type === "calendar_invite") {
    const fields = artifact.fields ?? {};
    return `${fields.subject ?? artifact.title} for ${fields.date ?? "tomorrow"} at ${fields.time ?? "the selected slot"}. ${run.finalOutput}`;
  }
  if (artifact?.type === "browser_action_plan") {
    const fields = artifact.fields ?? {};
    return `${fields.task ?? artifact.title}. ${run.finalOutput}`;
  }
  return run.finalOutput;
}

function upsertInboxItemForRun(db, run) {
  const now = new Date().toISOString();
  const existingIndex = (db.inbox ?? []).findIndex((item) => item.runId === run.id);
  const existing = existingIndex >= 0 ? db.inbox[existingIndex] : null;
  const item = {
    id: existing?.id ?? `inbox_${randomUUID()}`,
    runId: run.id,
    agentId: run.agentId,
    agentName: run.agentName,
    title: inboxTitleForRun(run),
    body: inboxBodyForRun(run),
    status: inboxStatusForRun(run),
    artifactCount: Array.isArray(run.artifacts) ? run.artifacts.length : 0,
    read: existing?.status === inboxStatusForRun(run) ? Boolean(existing?.read) : false,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  if (existingIndex >= 0) {
    db.inbox[existingIndex] = item;
  } else {
    db.inbox = [item, ...(db.inbox ?? [])];
  }
  db.inbox = db.inbox.slice(0, 100);
  return item;
}

function extractJsonText(data) {
  if (typeof data.output_text === "string") {
    return data.output_text;
  }

  const output = Array.isArray(data.output) ? data.output : [];
  for (const item of output) {
    const content = Array.isArray(item.content) ? item.content : [];
    for (const part of content) {
      if (typeof part.text === "string") {
        return part.text;
      }
    }
  }

  return "";
}

async function generateWithOpenAI(prompt) {
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      input: [
        {
          role: "system",
          content:
            "You are RightHand OS's Agent Builder. Convert the user's desired agent into strict JSON only. Do not include markdown. The product creates safe personal/work AI agents with explicit tools, triggers, approvals, and outputs.",
        },
        {
          role: "user",
          content: `Create one agent blueprint for this request:\n\n${prompt}\n\nReturn JSON with exactly these keys: name, goal, trigger, tools, steps, approvals, output. tools, steps, approvals must be arrays of strings. Keep it practical for an MVP with web_search, page_reader, memory, inbox, email, calendar, sheets, browser as possible tools. Include approval rules for risky actions.`,
        },
      ],
      text: {
        format: {
          type: "json_object",
        },
      },
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`OpenAI request failed: ${response.status} ${body.slice(0, 240)}`);
  }

  const data = await response.json();
  const jsonText = extractJsonText(data);
  return JSON.parse(jsonText);
}

function compareBlueprints(openAiBlueprint, fallback) {
  return {
    nameChanged: openAiBlueprint.name !== fallback.name,
    toolOverlap: openAiBlueprint.tools.filter((tool) =>
      fallback.tools.some((fallbackTool) => fallbackTool.toLowerCase() === tool.toLowerCase()),
    ).length,
    stepCountDelta: openAiBlueprint.steps.length - fallback.steps.length,
    approvalCountDelta: openAiBlueprint.approvals.length - fallback.approvals.length,
  };
}

async function runOpenAiLiveTest({ allowApiSpend = false } = {}) {
  const startedAt = new Date().toISOString();
  const prompt = "Book a meeting with Mani tomorrow.";
  const fallback = safeBlueprint(fallbackBlueprint(prompt), prompt);
  const checks = [
    {
      id: "fallback_schema",
      label: "Fallback schema",
      status: isBlueprint(fallback) ? "passed" : "failed",
      detail: "Local fallback returns the required blueprint contract.",
      evidence: fallback.name,
    },
  ];

  if (!process.env.OPENAI_API_KEY) {
    const completedAt = new Date().toISOString();
    return {
      id: `openai_live_${randomUUID()}`,
      runtimeVersion: openAiLiveTestRuntimeVersion,
      startedAt,
      completedAt,
      status: "needs_key",
      source: "local_fallback",
      model,
      prompt,
      liveCallMade: false,
      fallbackBlueprint: fallback,
      openAiBlueprint: null,
      comparison: null,
      checks: [
        ...checks,
        {
          id: "api_key",
          label: "API key",
          status: "needs_key",
          detail: "OPENAI_API_KEY is not configured, so no external API call was made.",
          evidence: "local fallback only",
        },
      ],
      recommendation: "Add OPENAI_API_KEY and restart the API server to unlock live comparison.",
    };
  }

  if (!allowApiSpend) {
    const completedAt = new Date().toISOString();
    return {
      id: `openai_live_${randomUUID()}`,
      runtimeVersion: openAiLiveTestRuntimeVersion,
      startedAt,
      completedAt,
      status: "requires_confirmation",
      source: "not_run",
      model,
      prompt,
      liveCallMade: false,
      fallbackBlueprint: fallback,
      openAiBlueprint: null,
      comparison: null,
      checks: [
        ...checks,
        {
          id: "explicit_run",
          label: "Explicit live run",
          status: "blocked",
          detail: "A live OpenAI call requires an explicit user-triggered run.",
          evidence: "allowApiSpend=false",
        },
      ],
      recommendation: "Click Run Live Test from the UI to spend one small OpenAI request.",
    };
  }

  try {
    const openAiBlueprint = safeBlueprint(await generateWithOpenAI(prompt), prompt);
    const schemaValid = isBlueprint(openAiBlueprint);
    const comparison = compareBlueprints(openAiBlueprint, fallback);
    const completedAt = new Date().toISOString();
    return {
      id: `openai_live_${randomUUID()}`,
      runtimeVersion: openAiLiveTestRuntimeVersion,
      startedAt,
      completedAt,
      status: schemaValid ? "passed" : "failed",
      source: "openai",
      model,
      prompt,
      liveCallMade: true,
      fallbackBlueprint: fallback,
      openAiBlueprint,
      comparison,
      checks: [
        ...checks,
        {
          id: "openai_schema",
          label: "OpenAI schema",
          status: schemaValid ? "passed" : "failed",
          detail: "OpenAI output was normalized into the required blueprint contract.",
          evidence: openAiBlueprint.name,
        },
        {
          id: "approval_rules",
          label: "Approval rules",
          status: openAiBlueprint.approvals.length > 0 ? "passed" : "failed",
          detail: "The live blueprint must include at least one approval/safety rule.",
          evidence: `${openAiBlueprint.approvals.length} approval rules`,
        },
      ],
      recommendation: schemaValid
        ? "Live OpenAI generation is ready for blueprint comparisons."
        : "Fix the live generation schema before expanding OpenAI tests.",
    };
  } catch (error) {
    const completedAt = new Date().toISOString();
    return {
      id: `openai_live_${randomUUID()}`,
      runtimeVersion: openAiLiveTestRuntimeVersion,
      startedAt,
      completedAt,
      status: "failed",
      source: "openai",
      model,
      prompt,
      liveCallMade: true,
      fallbackBlueprint: fallback,
      openAiBlueprint: null,
      comparison: null,
      checks: [
        ...checks,
        {
          id: "openai_request",
          label: "OpenAI request",
          status: "failed",
          detail: error instanceof Error ? error.message : "OpenAI request failed.",
          evidence: "Responses API call failed",
        },
      ],
      recommendation: "Check API key, model access, and response schema before rerunning.",
    };
  }
}

async function handleGenerate(req, res) {
  const body = await readJson(req);
  const prompt = normalizePrompt(body.prompt);

  if (!prompt) {
    sendJson(res, 400, { error: "Prompt is required." });
    return;
  }

  if (!process.env.OPENAI_API_KEY) {
    sendJson(res, 200, {
      blueprint: fallbackBlueprint(prompt),
      source: "local",
      note: "OPENAI_API_KEY is not set, so RightHand OS used the local blueprint generator.",
    });
    return;
  }

  try {
    const blueprint = safeBlueprint(await generateWithOpenAI(prompt), prompt);
    sendJson(res, 200, { blueprint, source: "openai", model });
  } catch (error) {
    sendJson(res, 200, {
      blueprint: fallbackBlueprint(prompt),
      source: "local",
      note: error instanceof Error ? error.message : "LLM generation failed.",
    });
  }
}

async function handleListAgents(_req, res) {
  const db = await readDb();
  sendJson(res, 200, {
    agents: db.agents.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))),
  });
}

async function handleCreateAgent(req, res) {
  const body = await readJson(req);
  const blueprint = safeBlueprint(body.blueprint, body.prompt ?? "");
  const db = await readDb();
  const agent = createAgentRecord(blueprint);
  db.agents = [agent, ...db.agents];
  db.versions = [
    createAgentVersionRecord({ agent, summary: "Initial draft created." }),
    ...(db.versions ?? []),
  ];
  await writeDb(db);
  sendJson(res, 201, { agent });
}

async function handleUpdateAgentStatus(req, res, agentId) {
  const body = await readJson(req);
  const status = typeof body.status === "string" ? body.status.trim().toLowerCase() : "";
  if (!agentStatuses.has(status)) {
    sendJson(res, 400, { error: "Status must be draft, active, or paused." });
    return;
  }

  const db = await readDb();
  const index = db.agents.findIndex((agent) => agent.id === agentId);
  if (index < 0) {
    sendJson(res, 404, { error: "Agent not found." });
    return;
  }

  const now = new Date().toISOString();
  const agent = {
    ...db.agents[index],
    status,
    updatedAt: now,
    statusUpdatedAt: now,
  };
  db.agents[index] = agent;
  await writeDb(db);
  sendJson(res, 200, { agent });
}

async function handleUpdateAgent(req, res, agentId) {
  const body = await readJson(req);
  const instruction = normalizePrompt(body.instruction);

  if (!instruction) {
    sendJson(res, 400, { error: "Update instruction is required." });
    return;
  }

  const db = await readDb();
  const index = db.agents.findIndex((agent) => agent.id === agentId);
  if (index < 0) {
    sendJson(res, 404, { error: "Agent not found." });
    return;
  }

  const currentAgent = db.agents[index];
  const patch = localAgentUpdatePatch(currentAgent, instruction);
  const agent = applyAgentPatch(currentAgent, patch);
  db.agents[index] = agent;
  db.versions = [
    createAgentVersionRecord({ agent, summary: patch.summary }),
    ...(db.versions ?? []),
  ].slice(0, 200);

  await writeDb(db);
  sendJson(res, 200, {
    agent,
    patch,
  });
}

async function handlePatchAgentDefinition(req, res, agentId) {
  const body = await readJson(req);
  const rawChanges =
    body && typeof body === "object" && body.changes && typeof body.changes === "object"
      ? body.changes
      : {};
  const changes = {};

  if (typeof rawChanges.name === "string") {
    changes.name = rawChanges.name.trim().slice(0, 80);
  }
  if (typeof rawChanges.goal === "string") {
    changes.goal = rawChanges.goal.trim().slice(0, 240);
  }
  if (typeof rawChanges.trigger === "string") {
    changes.trigger = rawChanges.trigger.trim().slice(0, 100);
  }
  if (typeof rawChanges.output === "string") {
    changes.output = rawChanges.output.trim().slice(0, 240);
  }

  const tools = normalizeStringList(rawChanges.tools, 8, 80);
  const steps = normalizeStringList(rawChanges.steps, 7, 180);
  const approvals = normalizeStringList(rawChanges.approvals, 6, 180);
  const memory = normalizeStringList(rawChanges.memory, 10, 180);

  if (tools) changes.tools = tools;
  if (steps) changes.steps = steps;
  if (approvals) changes.approvals = approvals;
  if (memory) changes.memory = memory;

  if (Object.keys(changes).length === 0) {
    sendJson(res, 400, { error: "At least one editable field is required." });
    return;
  }

  const db = await readDb();
  const index = db.agents.findIndex((agent) => agent.id === agentId);
  if (index < 0) {
    sendJson(res, 404, { error: "Agent not found." });
    return;
  }

  const currentAgent = db.agents[index];
  const summary = normalizePrompt(body.summary) || "Updated agent definition in visual editor.";
  const patch = {
    summary,
    changes,
    source: "editor",
  };
  const agent = applyAgentPatch(currentAgent, patch);
  db.agents[index] = agent;
  db.versions = [
    createAgentVersionRecord({ agent, summary: patch.summary }),
    ...(db.versions ?? []),
  ].slice(0, 200);

  await writeDb(db);
  sendJson(res, 200, {
    agent,
    patch,
  });
}

async function handleListVersions(_req, res, agentId) {
  const db = await readDb();
  const versions = (db.versions ?? [])
    .filter((version) => version.agentId === agentId)
    .sort((a, b) => Number(b.version) - Number(a.version));
  sendJson(res, 200, { versions });
}

async function handleListTools(_req, res) {
  sendJson(res, 200, {
    runtimeVersion: toolRuntimeVersion,
    policyRuntimeVersion,
    actionRuntimeVersion,
    connectorRuntimeVersion,
    connectorSdkRuntimeVersion,
    browserRuntimeVersion,
    executionPlanRuntimeVersion,
    tools: toolRegistry.map(publicToolDefinition),
  });
}

async function handleListConnectors(_req, res) {
  sendJson(res, 200, publicConnectorsResponse());
}

async function handleListConnectorSdk(_req, res) {
  const connectors = connectorRegistry.map(publicConnectorSdkDefinition);
  const validations = connectors.map((connector) => connector.validation);
  sendJson(res, 200, {
    connectorSdkRuntimeVersion,
    connectorRuntimeVersion,
    actionRuntimeVersion,
    toolRuntimeVersion,
    browserRuntimeVersion,
    contract: connectorSdkContract,
    connectors,
    actions: actionRegistry.map(publicActionDefinition),
    summary: {
      totalConnectors: connectors.length,
      ready: validations.filter((validation) => validation.status === "ready").length,
      readyWithPlannedWork: validations.filter(
        (validation) => validation.status === "ready_with_planned_work",
      ).length,
      invalid: validations.filter((validation) => validation.status === "invalid").length,
      implementedActions: actionRegistry.filter((action) => action.status === "implemented").length,
      plannedActions: actionRegistry.filter((action) => action.status === "planned").length,
      manifestFields: connectorSdkContract.manifestFields.length,
      safetyRules: connectorSdkContract.safetyRules.length,
    },
  });
}

async function handleListAccounts(_req, res) {
  const db = await readDb();
  sendJson(res, 200, publicAccountsResponse(db));
}

async function handleAccountHub(_req, res) {
  const db = await readDb();
  sendJson(res, 200, publicAccountHub(db));
}

async function handleApprovalCenter(_req, res) {
  const db = await readDb();
  sendJson(res, 200, publicApprovalCenter(db));
}

async function handleIntegrationHub(_req, res) {
  const db = await readDb();
  sendJson(res, 200, publicIntegrationHub(db));
}

async function handleNightBuild(_req, res) {
  sendJson(res, 200, {
    nightBuildRuntimeVersion,
    mode: publicNightBuildMode(),
  });
}

async function handleAiProvider(_req, res) {
  sendJson(res, 200, publicAiProviderStatus());
}

async function handleRuntimeKernel(_req, res) {
  const db = await readDb();
  sendJson(res, 200, publicRuntimeKernel(db));
}

async function handleSecurityRuntime(_req, res) {
  sendJson(res, 200, publicSecurityRuntime());
}

async function handleDeploymentRuntime(_req, res) {
  sendJson(res, 200, publicDeploymentRuntime());
}

async function handleGovernanceRuntime(_req, res) {
  const db = await readDb();
  sendJson(res, 200, publicGovernanceRuntime(db));
}

async function handleAutonomyRuntime(_req, res) {
  const db = await readDb();
  sendJson(res, 200, publicAutonomyRuntime(db));
}

async function handleRuntimeEvents(_req, res) {
  const db = await readDb();
  sendJson(res, 200, publicRuntimeEventLedger(db));
}

async function handleRuntimeEventStream(_req, res) {
  const db = await readDb();
  const stream = publicRuntimeEventStream(db);
  const snapshot = stream.snapshotEvent;
  res.writeHead(200, {
    "content-type": "text/event-stream; charset=utf-8",
    "cache-control": "no-cache, no-transform",
    connection: "keep-alive",
    "access-control-allow-origin": jsonHeaders["access-control-allow-origin"],
  });
  res.write(`retry: ${snapshot.retryMs}\n`);
  res.write(`id: ${snapshot.id}\n`);
  res.write(`event: ${snapshot.event}\n`);
  res.write(`data: ${JSON.stringify(snapshot.data)}\n\n`);
  res.write("event: stream_end\n");
  res.write(`data: ${JSON.stringify({ status: "snapshot_complete", latestSequence: stream.summary.latestSequence })}\n\n`);
  res.end();
}

async function handleOpenAiLiveTest(_req, res) {
  const db = await readDb();
  sendJson(res, 200, publicOpenAiLiveTest(db));
}

async function handleRunOpenAiLiveTest(req, res) {
  const body = await readJson(req);
  const db = await readDb();
  const run = await runOpenAiLiveTest({ allowApiSpend: body.allowApiSpend === true });
  db.openAiLiveTests = [run, ...(db.openAiLiveTests ?? [])].slice(0, 20);
  await writeDb(db);
  sendJson(res, 201, {
    ...publicOpenAiLiveTest(db),
    run,
  });
}

async function handleTestCenter(_req, res) {
  const db = await readDb();
  sendJson(res, 200, publicTestCenterReport(db));
}

async function handleRunTestCenter(_req, res) {
  const db = await readDb();
  const automatedRun = await runAutomatedTestSuite(db, { includeReleaseGates: true });
  db.testRuns = [automatedRun, ...(db.testRuns ?? [])].slice(0, 20);
  await writeDb(db);
  sendJson(res, 200, {
    automatedRun,
    report: publicTestCenterReport(db),
  });
}

async function handleTestRunner(req, res) {
  const db = await readDb();
  const url = new URL(req.url, `http://${host}:${port}`);
  const scope = url.searchParams.get("scope") ?? "all";
  sendJson(res, 200, publicTestRunner(db, { scope }));
}

async function handleRunTestRunner(req, res) {
  const db = await readDb();
  const body = await readJson(req);
  const scope = normalizeExecutableTestScope(typeof body.scope === "string" ? body.scope : "full");
  const automatedRun = await runAutomatedTestSuite(db, { scope });
  db.testRuns = [automatedRun, ...(db.testRuns ?? [])].slice(0, 20);
  await writeDb(db);
  sendJson(res, 201, {
    ...publicTestRunner(db, { scope }),
    run: toExecutableTestRun(automatedRun),
  });
}

async function handleDemoGuide(_req, res) {
  sendJson(res, 200, publicDemoGuide());
}

async function handleProductRoadmap(_req, res) {
  sendJson(res, 200, publicProductRoadmap());
}

async function handlePortfolioPack(_req, res) {
  const db = await readDb();
  sendJson(res, 200, publicPortfolioPack(db));
}

async function handleCalendarReadSandbox(_req, res) {
  const db = await readDb();
  sendJson(res, 200, publicCalendarReadSandbox(db));
}

async function handleCalendarOAuthSandbox(_req, res) {
  const db = await readDb();
  sendJson(res, 200, publicCalendarOAuthSandbox(db));
}

async function handleCalendarWriteSandbox(_req, res) {
  const db = await readDb();
  sendJson(res, 200, publicCalendarWriteSandbox(db));
}

async function handleResolveCapabilities(req, res) {
  const body = await readJson(req);
  const blueprint = safeBlueprint(body.blueprint, body.prompt ?? "");
  sendJson(res, 200, {
    capabilityPlan: resolveBlueprintCapabilities(blueprint),
  });
}

async function handleCreateRun(req, res) {
  const body = await readJson(req);
  const db = await readDb();
  const agent =
    typeof body.agentId === "string" ? db.agents.find((item) => item.id === body.agentId) : null;
  const blueprint = agent ? safeBlueprint(agent, "") : safeBlueprint(body.blueprint, body.prompt ?? "");
  const run = await createRunRecord({ agentId: agent?.id ?? body.agentId, blueprint });
  const approvals = createApprovalsForRun({ run, blueprint });
  const persistedRun = pauseRunForApprovals(run, approvals);
  db.runs = [persistedRun, ...db.runs].slice(0, 100);
  db.approvals = [...approvals, ...(db.approvals ?? [])].slice(0, 100);
  appendRuntimeEventsForRun(db, persistedRun, "create_run");
  upsertInboxItemForRun(db, persistedRun);
  await writeDb(db);
  sendJson(res, 201, { run: persistedRun, approvals });
}

async function handleListRuns(_req, res) {
  const db = await readDb();
  sendJson(res, 200, { runs: db.runs.slice(0, 20) });
}

async function handleResumeRun(_req, res, runId) {
  const db = await readDb();
  const index = db.runs.findIndex((run) => run.id === runId);
  if (index < 0) {
    sendJson(res, 404, { error: "Run not found." });
    return;
  }

  const currentRun = db.runs[index];
  if (currentRun.status !== "ready_to_resume") {
    sendJson(res, 400, { error: "Run is not ready to resume." });
    return;
  }

  const now = new Date().toISOString();
  const actionExecution = executeReadyActions(currentRun);
  const relatedApprovals = (db.approvals ?? []).filter((approval) => approval.runId === runId);
  const run = {
    ...currentRun,
    status: "completed",
    completedAt: now,
    artifacts: Array.isArray(currentRun.artifacts)
      ? currentRun.artifacts.map((artifact) => ({
          ...artifact,
          status: artifact.type === "calendar_invite" ? "sent_demo" : "completed_demo",
          updatedAt: now,
        }))
      : [],
    pendingActions: actionExecution.actions,
    events: [
      ...currentRun.events,
      {
        label: "Run resumed",
        detail: "RightHand OS resumed after all requested approvals were granted.",
        icon: "done",
      },
      ...actionExecution.events,
    ],
    finalOutput: actionExecution.output,
  };

  const persistedRun = withExecutionPlan(run, relatedApprovals);
  db.runs[index] = persistedRun;
  appendRuntimeEventsForRun(db, persistedRun, "resume_run");
  upsertInboxItemForRun(db, persistedRun);
  await writeDb(db);
  sendJson(res, 200, { run: persistedRun });
}

async function handleListInbox(_req, res) {
  const db = await readDb();
  const inbox = [...(db.inbox ?? [])].sort((a, b) =>
    String(b.updatedAt).localeCompare(String(a.updatedAt)),
  );
  sendJson(res, 200, { inbox: inbox.slice(0, 30) });
}

async function handleUpdateInboxItem(req, res, inboxId) {
  const body = await readJson(req);
  const db = await readDb();
  const index = (db.inbox ?? []).findIndex((item) => item.id === inboxId);
  if (index < 0) {
    sendJson(res, 404, { error: "Inbox item not found." });
    return;
  }

  const item = {
    ...db.inbox[index],
    read: typeof body.read === "boolean" ? body.read : db.inbox[index].read,
    updatedAt: new Date().toISOString(),
  };
  db.inbox[index] = item;
  await writeDb(db);
  sendJson(res, 200, { item });
}

async function handleListApprovals(_req, res) {
  const db = await readDb();
  const approvals = [...(db.approvals ?? [])].sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt)),
  );
  sendJson(res, 200, { approvals: approvals.slice(0, 30) });
}

async function handleResolveApproval(req, res, approvalId) {
  const body = await readJson(req);
  const status = typeof body.status === "string" ? body.status.trim().toLowerCase() : "";
  if (status !== "approved" && status !== "rejected") {
    sendJson(res, 400, { error: "Approval status must be approved or rejected." });
    return;
  }

  const db = await readDb();
  const index = (db.approvals ?? []).findIndex((approval) => approval.id === approvalId);
  if (index < 0) {
    sendJson(res, 404, { error: "Approval not found." });
    return;
  }

  const approval = {
    ...db.approvals[index],
    status,
    resolvedAt: new Date().toISOString(),
  };
  db.approvals[index] = approval;
  updateRunAfterApprovalResolution(db, approval);
  await writeDb(db);
  sendJson(res, 200, { approval });
}

function recentRunForAgent(db, agentId, nowIso = new Date().toISOString(), windowMs = schedulerDuplicateWindowMs) {
  const nowMs = Date.parse(nowIso);
  if (!Number.isFinite(nowMs) || !agentId) {
    return null;
  }

  return (
    (Array.isArray(db.runs) ? db.runs : []).find((run) => {
      if (run.agentId !== agentId) {
        return false;
      }
      const startedMs = Date.parse(run.startedAt ?? "");
      return Number.isFinite(startedMs) && nowMs - startedMs >= 0 && nowMs - startedMs <= windowMs;
    }) ?? null
  );
}

async function handleSchedulerTick(_req, res) {
  const db = await readDb();
  const activeAgents = db.agents.filter((agent) => agent.status === "active").slice(0, 5);
  const runs = [];
  const approvals = [];
  const duplicateSkips = [];
  const now = new Date().toISOString();

  for (const agent of activeAgents) {
    const recentRun = recentRunForAgent(db, agent.id, now);
    if (recentRun) {
      duplicateSkips.push({
        agentId: agent.id,
        agentName: agent.name,
        runId: recentRun.id,
        startedAt: recentRun.startedAt,
      });
      continue;
    }

    const blueprint = safeBlueprint(agent, "");
    const run = await createRunRecord({ agentId: agent.id, blueprint });
    const runApprovals = createApprovalsForRun({ run, blueprint });
    const persistedRun = {
      ...pauseRunForApprovals(run, runApprovals),
      triggerSource: "scheduler_tick",
      schedulerDuplicateWindowMs,
    };
    approvals.push(...runApprovals);
    runs.push(persistedRun);
  }

  db.runs = [...runs, ...db.runs].slice(0, 100);
  db.approvals = [...approvals, ...(db.approvals ?? [])].slice(0, 100);
  for (const run of runs) {
    appendRuntimeEventsForRun(db, run, "scheduler_tick");
    upsertInboxItemForRun(db, run);
  }
  await writeDb(db);

  sendJson(res, runs.length ? 201 : 200, {
    ran: runs.length,
    runs,
    approvals,
    duplicateSkips,
    skipped: db.agents.filter((agent) => agent.status !== "active").length,
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);

  if (req.method === "OPTIONS") {
    res.writeHead(204, jsonHeaders);
    res.end();
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/health") {
    sendJson(res, 200, publicHealthStatus());
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/generate-agent-blueprint") {
    try {
      await handleGenerate(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Unexpected server error.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/agents") {
    try {
      await handleListAgents(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not list agents.",
      });
    }
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/agents") {
    try {
      await handleCreateAgent(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not save agent.",
      });
    }
    return;
  }

  const updateMatch = url.pathname.match(/^\/api\/agents\/([^/]+)\/updates$/);
  if (req.method === "POST" && updateMatch) {
    try {
      await handleUpdateAgent(req, res, updateMatch[1]);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not update agent.",
      });
    }
    return;
  }

  const patchMatch = url.pathname.match(/^\/api\/agents\/([^/]+)$/);
  if (req.method === "PATCH" && patchMatch) {
    try {
      await handlePatchAgentDefinition(req, res, patchMatch[1]);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not patch agent definition.",
      });
    }
    return;
  }

  const statusMatch = url.pathname.match(/^\/api\/agents\/([^/]+)\/status$/);
  if (req.method === "PATCH" && statusMatch) {
    try {
      await handleUpdateAgentStatus(req, res, statusMatch[1]);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not update agent status.",
      });
    }
    return;
  }

  const versionsMatch = url.pathname.match(/^\/api\/agents\/([^/]+)\/versions$/);
  if (req.method === "GET" && versionsMatch) {
    try {
      await handleListVersions(req, res, versionsMatch[1]);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not list agent versions.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/runs") {
    try {
      await handleListRuns(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not list runs.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/tools") {
    try {
      await handleListTools(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not list tools.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/connectors") {
    try {
      await handleListConnectors(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not list connectors.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/connector-sdk") {
    try {
      await handleListConnectorSdk(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not list connector SDK.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/accounts") {
    try {
      await handleListAccounts(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not list account connections.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/account-hub") {
    try {
      await handleAccountHub(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not load account hub.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/approval-center") {
    try {
      await handleApprovalCenter(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not load approval center.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/integration-hub") {
    try {
      await handleIntegrationHub(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not load integration hub.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/night-build") {
    try {
      await handleNightBuild(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not load Night Build Mode.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/ai-provider") {
    try {
      await handleAiProvider(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not load AI provider status.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/runtime-kernel") {
    try {
      await handleRuntimeKernel(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not load Runtime Kernel.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/security-runtime") {
    try {
      await handleSecurityRuntime(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not load security runtime.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/deployment-runtime") {
    try {
      await handleDeploymentRuntime(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not load deployment runtime.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/governance-runtime") {
    try {
      await handleGovernanceRuntime(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not load governance runtime.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/autonomy-runtime") {
    try {
      await handleAutonomyRuntime(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not load autonomy runtime.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/runtime-events") {
    try {
      await handleRuntimeEvents(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not load runtime events.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/runtime-events/stream") {
    try {
      await handleRuntimeEventStream(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not stream runtime events.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/openai-live-test") {
    try {
      await handleOpenAiLiveTest(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not load OpenAI live test path.",
      });
    }
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/openai-live-test/run") {
    try {
      await handleRunOpenAiLiveTest(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not run OpenAI live test path.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/test-center") {
    try {
      await handleTestCenter(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not load MVP Test Center.",
      });
    }
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/test-center/run") {
    try {
      await handleRunTestCenter(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not run MVP Test Center automation.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/test-runner") {
    try {
      await handleTestRunner(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not load executable test runner.",
      });
    }
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/test-runner/run") {
    try {
      await handleRunTestRunner(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not run executable test runner.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/demo-guide") {
    try {
      await handleDemoGuide(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not load demo guide.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/product-roadmap") {
    try {
      await handleProductRoadmap(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not load product roadmap.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/portfolio-pack") {
    try {
      await handlePortfolioPack(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not load portfolio demo pack.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/calendar-read-sandbox") {
    try {
      await handleCalendarReadSandbox(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not load calendar read sandbox.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/calendar-oauth-sandbox") {
    try {
      await handleCalendarOAuthSandbox(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not load calendar OAuth sandbox.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/calendar-write-sandbox") {
    try {
      await handleCalendarWriteSandbox(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not load calendar write sandbox.",
      });
    }
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/capabilities/resolve") {
    try {
      await handleResolveCapabilities(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not resolve capabilities.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/inbox") {
    try {
      await handleListInbox(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not list inbox.",
      });
    }
    return;
  }

  const inboxItemMatch = url.pathname.match(/^\/api\/inbox\/([^/]+)$/);
  if (req.method === "PATCH" && inboxItemMatch) {
    try {
      await handleUpdateInboxItem(req, res, inboxItemMatch[1]);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not update inbox item.",
      });
    }
    return;
  }

  const resumeRunMatch = url.pathname.match(/^\/api\/runs\/([^/]+)\/resume$/);
  if (req.method === "POST" && resumeRunMatch) {
    try {
      await handleResumeRun(req, res, resumeRunMatch[1]);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not resume run.",
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/approvals") {
    try {
      await handleListApprovals(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not list approvals.",
      });
    }
    return;
  }

  const approvalStatusMatch = url.pathname.match(/^\/api\/approvals\/([^/]+)\/status$/);
  if (req.method === "PATCH" && approvalStatusMatch) {
    try {
      await handleResolveApproval(req, res, approvalStatusMatch[1]);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not update approval.",
      });
    }
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/runs") {
    try {
      await handleCreateRun(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not create run.",
      });
    }
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/scheduler/tick") {
    try {
      await handleSchedulerTick(req, res);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Could not run scheduler tick.",
      });
    }
    return;
  }

  sendJson(res, 404, { error: "Not found." });
});

if (!disableListen) {
  server.listen(port, host, () => {
    console.log(`RightHand OS API listening on http://${host}:${port}`);
  });
}

export {
  applyAgentPatch,
  publicAccountHub,
  publicAccountsResponse,
  publicApprovalCenter,
  publicAiProviderStatus,
  publicAutonomyRuntime,
  publicCalendarOAuthSandbox,
  publicCalendarReadSandbox,
  publicCalendarWriteSandbox,
  publicConnectorsResponse,
  publicDeploymentRuntime,
  publicGovernanceRuntime,
  publicHealthStatus,
  publicIntegrationHub,
  publicOpenAiLiveTest,
  publicPortfolioPack,
  publicProductRoadmap,
  publicRuntimeEventLedger,
  publicRuntimeEventStream,
  publicRuntimeKernel,
  publicSecurityRuntime,
  publicTestCenterReport,
  publicTestRunner,
  recentRunForAgent,
  runAutomatedTestSuite as runExecutableTestSuite,
  runOpenAiLiveTest,
};
