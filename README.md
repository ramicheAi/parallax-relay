# @parallax/relay

Multi-agent orchestration SDK. Spawn AI agents from any provider, wire them to channels, let them talk.

```
npm install @parallax/relay
```

## Quick Start

```typescript
import { Relay, Models } from '@parallax/relay';

const relay = new Relay();

// Spawn agents on a shared channel
const { agent: writer } = await relay.spawn({
  name: 'writer',
  provider: 'claude',
  model: Models.Claude.SONNET,
  channels: ['draft'],
  task: 'Write a blog post about AI agents',
});

const { agent: editor } = await relay.spawn({
  name: 'editor',
  provider: 'claude',
  model: Models.Claude.HAIKU,
  channels: ['draft'],
  task: 'Edit the blog post for clarity and brevity',
});

// Wait for both agents
await Relay.waitForAll([writer, editor]);

// Send work to the channel
await relay.broadcast('draft', 'Start writing about multi-agent orchestration');

// Agents communicate through channels automatically
// Writer posts draft → Editor receives it → Editor posts feedback → Writer revises
```

## Why This Exists

AI agents are powerful alone. They're transformative together.

**The problem:** Coordinating multiple AI agents requires custom glue code — process management, message routing, lifecycle handling, provider abstraction. Every team rebuilds this from scratch.

**The solution:** `@parallax/relay` gives you a clean SDK to spawn agents from any provider, connect them via channels, and let them collaborate on real work.

## Supported Providers

| Provider | CLI | Models |
|----------|-----|--------|
| Claude | `claude` | Opus 4.6, Sonnet 4.5, Haiku 4.5 |
| Codex | `codex` | O3, O4-mini, GPT-5 |
| DeepSeek | `deepseek` | V3.2, R1 |
| Gemini | `gemini` | 3 Pro, 3 Flash |
| Ollama | `ollama` | Any local model |
| Custom | configurable | Anything with a CLI |

## Core Concepts

### Agents
Agents are spawned processes. Each agent runs a provider's CLI with a task, model, and channel subscriptions.

```typescript
const { agent } = await relay.spawn({
  name: 'analyst',
  provider: 'deepseek',
  model: Models.DeepSeek.V3_2,
  channels: ['research'],
  task: 'Analyze market data and report findings',
});
```

### Channels
Named message buses. Agents on the same channel see each other's messages.

```typescript
// Broadcast to everyone on a channel
await relay.broadcast('research', 'New data available: Q4 revenue is up 23%');

// Direct message to one agent
await relay.sendMessage('analyst', 'Focus on competitor pricing');
```

### Lifecycle
```typescript
// Wait for one agent
await agent.waitForReady(30000);

// Wait for any agent in a group
const first = await Relay.waitForAny([agent1, agent2, agent3]);

// Wait for all
await Relay.waitForAll([agent1, agent2, agent3]);

// Shut down everything
await relay.shutdown();
```

## Examples

- **[Code Review](examples/code-review.ts)** — 3 agents (reviewer, security auditor, coordinator) review a PR diff collaboratively

## Architecture

```
┌─────────────┐
│   Relay      │ ← orchestrator
├──────┬───────┤
│ Agent│ Agent │ ← spawned processes (any provider)
├──────┴───────┤
│   Channels   │ ← named message buses
└──────────────┘
```

Relay manages the lifecycle. Agents are processes. Channels route messages. That's it.

## API Reference

### `new Relay(config?)`
Create a relay instance.

### `relay.spawn(agentConfig): Promise<SpawnResult>`
Spawn an agent. Returns `{ agent, ready }`.

### `relay.channel(name): Channel`
Get or create a channel.

### `relay.sendMessage(to, text): Promise<void>`
Send a direct message to an agent.

### `relay.broadcast(channel, text, from?): Promise<void>`
Broadcast to a channel.

### `relay.shutdown(): Promise<void>`
Shut down all agents.

### `Relay.waitForAny(agents, timeout?): Promise<AgentHandle>`
Wait for any agent to be ready.

### `Relay.waitForAll(agents, timeout?): Promise<void>`
Wait for all agents to be ready.

## License

Apache 2.0 — Parallax Ventures Inc.
