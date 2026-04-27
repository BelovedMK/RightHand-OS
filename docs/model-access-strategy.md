# RightHand OS Model Access Strategy

## The Key Product Constraint

Chat subscriptions and API usage are separate for most model providers.

Examples:

- ChatGPT Plus/Pro is for using ChatGPT.
- OpenAI API billing is separate and requires API billing/credits.
- Claude Pro/Max is for using Claude chat.
- Anthropic API Console billing is separate.

RightHand OS should not assume every user has API credits.

## Product Requirement

RightHand OS must use a provider-agnostic model layer.

```text
RightHand OS
  -> Model Provider Interface
      -> RightHand OS managed AI
      -> Bring your own API key
      -> Local model
      -> Bridge mode later, when safe and supported
```

## V1 Testing Modes

### Local Fallback

Used when no API key is available.

Purpose:

- demo the product
- build UI and flow
- test blueprint shape
- avoid blocking development on billing

### Mock Provider

Used in automated tests.

Purpose:

- predictable outputs
- no provider cost
- no flaky network calls
- fast CI/testing

### Real API Provider

Used only for integration testing and demos when a key is configured.

Purpose:

- verify live LLM generation
- test structured JSON outputs
- estimate cost
- validate real response quality

## Customer Options

### Option 1: RightHand OS Managed AI

RightHand OS owns the provider account and charges users through its own pricing.

Best for mainstream users.

Tradeoff:

- easiest UX
- we must manage cost, abuse, rate limits, and margins

### Option 2: Bring Your Own Key

Users paste their own OpenAI, Anthropic, OpenRouter, or other API key.

Best for technical/power users.

Tradeoff:

- lower cost burden for RightHand OS
- higher setup friction for users

### Option 3: Local Model

Users connect Ollama, LM Studio, or another local model runtime.

Best for privacy-conscious/power users.

Tradeoff:

- no API cost
- quality and speed depend on the user's machine/model

### Option 4: Bridge Mode

RightHand OS connects to an already-authenticated local AI client or runtime.

This should be treated as later-stage because it depends on provider support,
security, reliability, and product terms.

## Implementation Rule

Never build RightHand OS around one provider directly.

Instead:

```text
Agent Builder
  -> model.generateBlueprint(prompt)

Agent Runner
  -> model.reason(messages, tools)
```

The rest of the app should not care whether the model came from OpenAI,
Anthropic, OpenRouter, Ollama, LM Studio, RightHand OS credits, or a future bridge.

