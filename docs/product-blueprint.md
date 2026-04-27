# RightHand OS Product Blueprint

## Product Vision

RightHand OS is a personal AI operating layer where users create AI agents by describing outcomes in natural language.

Instead of building workflows manually, the user says what they want done. RightHand OS turns the request into an agent blueprint with tools, triggers, permissions, memory, and logs.

## Positioning

Create AI agents that work like your right hand.

## Target Users

Primary early users:

- founders
- product managers
- creators
- students/job seekers
- freelancers
- operators
- technical-curious power users

These users have recurring digital work but do not want to manually build automations in tools like n8n.

## Core Problem

People have many repeatable tasks:

- monitor information
- research topics
- summarize updates
- follow up with people
- prepare documents
- check websites
- track opportunities
- organize knowledge

Current tools are either:

- chatbots that only answer once
- workflow tools that require technical setup
- agent frameworks that are developer-heavy

RightHand OS bridges that gap.

## Core Workflow

```text
User prompt
  -> Agent Builder interprets the desired outcome
  -> Blueprint is generated
  -> User reviews trigger, steps, tools, permissions, and output
  -> User runs a test
  -> Agent is saved and activated
  -> Agent runs manually or on schedule
  -> Logs show every step
```

## Agent Evolution

Agents should not be static one-time creations. Users should be able to keep
refining an agent through conversation, the same way this project is being
shaped through discussion.

```text
User creates an agent
  -> agent runs
  -> user reviews results
  -> user gives correction or new instruction
  -> RightHand OS updates the blueprint, memory, rules, or tools
  -> a new agent version is saved
```

Example:

```text
User:
"For the job search agent, ignore senior director roles and prioritize remote PM roles in AI companies."

RightHand OS updates:
- search filters
- ranking logic
- memory note
- agent version history
```

Each agent should have:

- blueprint
- user instructions
- memory notes
- tool permissions
- run history
- version history
- changelog of user-requested updates

The user should be able to say:

```text
Make this agent more strict.
Add Gmail as a tool.
Do not message anyone without asking me.
Remember that I prefer remote jobs.
Run this every Monday instead of every day.
```

RightHand OS should turn these updates into structured, inspectable changes.

## Agent Blueprint

Each agent should be stored as structured data:

```json
{
  "name": "Daily AI Launch Monitor",
  "goal": "Find new AI product launches every morning and summarize the top items.",
  "trigger": {
    "type": "schedule",
    "value": "Every day at 8:00 AM"
  },
  "tools": ["web_search", "web_fetch", "memory"],
  "steps": [
    "Search for new AI product launches",
    "Open relevant pages",
    "Extract product name, description, link, and why it matters",
    "Rank the top five",
    "Create a concise summary"
  ],
  "approvalRules": [
    "No approval needed for public web research",
    "Ask before sending external messages"
  ],
  "output": {
    "type": "daily_brief",
    "destination": "RightHand OS inbox"
  },
  "memory": [
    "User prefers concise summaries.",
    "Avoid duplicate launches already seen before."
  ],
  "version": 1,
  "changeLog": ["Initial blueprint generated from user prompt."]
}
```

## Agent Update Blueprint

When a user re-prompts an existing agent, the system should produce a structured patch:

```json
{
  "agentId": "agent_123",
  "summary": "Prioritize remote AI product manager roles.",
  "changes": {
    "goal": "Find relevant remote AI product manager roles and prepare a short application-ready summary.",
    "trigger": "Every weekday at 9:00 AM",
    "steps": [
      "Search job boards and company career pages for remote AI product roles.",
      "Filter out director, VP, and onsite-only roles.",
      "Rank roles by product fit, AI relevance, remote flexibility, and freshness."
    ],
    "memory": [
      "User prefers remote roles.",
      "User wants product manager roles in AI companies.",
      "Avoid senior director, VP, and onsite-only roles."
    ]
  },
  "approvalRequired": false
}
```

## MVP Features

Must have:

- Prompt-based agent creation
- Structured blueprint generation
- Agent list
- Manual test run
- Activity log
- Schedule field, even if scheduling starts simple
- Tool permission display
- Web search/fetch style research tool
- Local memory/notes store

Should have:

- Agent templates
- Approval queue
- Run history
- Export/share demo report

Later:

- Gmail
- Google Calendar
- Google Sheets
- Optional messaging adapters such as WhatsApp or Telegram
- Browser automation with clicks
- Plugin system
- Desktop app
- Mobile app

Messaging adapters are not the primary way users instruct RightHand OS. The core
instruction surface is the product's own Command experience; external channels
can become connector adapters later if they unlock real customer value.

## First Demo Agents

These should prove the platform is not one narrow use case:

- Daily AI News Agent
- Job Search Agent
- Competitor Monitor Agent
- Interview Prep Agent
- Website Monitor Agent
- Research Brief Agent

## Differentiation

RightHand OS is different because it makes agent creation feel like delegation, not configuration.

The user should think:

```text
I told it what I wanted.
It proposed the agent.
I approved the plan.
It ran and showed me what happened.
```
