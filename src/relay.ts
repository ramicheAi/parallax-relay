import { AgentConfig, AgentHandle, Message, RelayConfig, SpawnResult } from './types';
import { Agent } from './agent';
import { Channel } from './channel';
import { v4 as uuid } from 'uuid';
import { EventEmitter } from 'events';

export class Relay extends EventEmitter {
  private agents: Map<string, Agent> = new Map();
  private channels: Map<string, Channel> = new Map();
  private config: RelayConfig;

  constructor(config: RelayConfig = {}) {
    super();
    this.config = config;
  }

  /**
   * Spawn an agent and connect it to its channels.
   */
  async spawn(agentConfig: AgentConfig): Promise<SpawnResult> {
    if (this.agents.has(agentConfig.name)) {
      throw new Error(`Agent "${agentConfig.name}" already exists`);
    }

    const providerConfig = this.config.providers?.[agentConfig.provider];
    const agent = new Agent({
      ...agentConfig,
      env: {
        ...agentConfig.env,
        ...(providerConfig?.apiKey ? { API_KEY: providerConfig.apiKey } : {}),
      },
    });

    // Wire agent events
    agent.on('output', (text: string) => {
      this.log('debug', `[${agent.name}] ${text}`);
      this.emit('agentOutput', agent, text);
    });

    agent.on('ready', () => {
      this.log('info', `Agent "${agent.name}" is ready`);
      this.config.onAgentReady?.(agent);
      this.emit('agentReady', agent);
    });

    agent.on('error', (err: Error | string) => {
      this.log('error', `Agent "${agent.name}" error: ${err}`);
      const error = err instanceof Error ? err : new Error(String(err));
      this.config.onAgentError?.(agent, error);
      this.emit('agentError', agent, error);
    });

    agent.on('exit', (code: number) => {
      this.log('info', `Agent "${agent.name}" exited with code ${code}`);
      this.emit('agentExit', agent, code);
    });

    // Join channels
    for (const channelName of agentConfig.channels) {
      const channel = this.getOrCreateChannel(channelName);
      channel.join(agent.name, (msg) => agent.receiveMessage(msg));
    }

    this.agents.set(agent.name, agent);

    // Spawn the process
    await agent.spawn();

    const ready = agent.waitForReady(agentConfig.timeout ?? 30000);

    return { agent, ready };
  }

  /**
   * Get or create a named channel.
   */
  channel(name: string): Channel {
    return this.getOrCreateChannel(name);
  }

  /**
   * Send a direct message from system to an agent.
   */
  async sendMessage(to: string, text: string): Promise<void> {
    const agent = this.agents.get(to);
    if (!agent) throw new Error(`Agent "${to}" not found`);

    const msg: Message = {
      id: uuid(),
      from: 'system',
      to,
      channel: null,
      text,
      timestamp: Date.now(),
    };

    this.config.onMessage?.(msg);
    this.emit('message', msg);
    agent.receiveMessage(msg);
  }

  /**
   * Broadcast to a channel.
   */
  async broadcast(channel: string, text: string, from = 'system'): Promise<void> {
    const ch = this.channels.get(channel);
    if (!ch) throw new Error(`Channel "${channel}" not found`);
    await ch.broadcast(text, from);
  }

  /**
   * Wait for any agent in the list to reach ready state.
   */
  static async waitForAny(agents: AgentHandle[], timeout = 60000): Promise<AgentHandle> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('Timed out waiting for any agent'));
      }, timeout);

      for (const agent of agents) {
        agent.waitForReady(timeout).then(() => {
          clearTimeout(timer);
          resolve(agent);
        }).catch(() => {}); // ignore individual timeouts
      }
    });
  }

  /**
   * Wait for ALL agents to be ready.
   */
  static async waitForAll(agents: AgentHandle[], timeout = 60000): Promise<void> {
    await Promise.all(agents.map(a => a.waitForReady(timeout)));
  }

  /**
   * Get an agent by name.
   */
  agent(name: string): Agent | undefined {
    return this.agents.get(name);
  }

  /**
   * List all agents.
   */
  listAgents(): AgentHandle[] {
    return Array.from(this.agents.values());
  }

  /**
   * List all channels.
   */
  listChannels(): Channel[] {
    return Array.from(this.channels.values());
  }

  /**
   * Shut down all agents and clean up.
   */
  async shutdown(): Promise<void> {
    this.log('info', 'Shutting down relay...');
    const shutdowns = Array.from(this.agents.values()).map(a => a.shutdown());
    await Promise.allSettled(shutdowns);
    this.agents.clear();
    this.channels.clear();
    this.log('info', 'Relay shut down');
  }

  private getOrCreateChannel(name: string): Channel {
    let ch = this.channels.get(name);
    if (!ch) {
      ch = new Channel(name);
      this.channels.set(name, ch);
    }
    return ch;
  }

  private log(level: string, message: string): void {
    const configLevel = this.config.logLevel ?? 'info';
    const levels = ['debug', 'info', 'warn', 'error', 'silent'];
    if (levels.indexOf(level) >= levels.indexOf(configLevel)) {
      const ts = new Date().toISOString();
      console.log(`[${ts}] [${level.toUpperCase()}] ${message}`);
    }
  }
}
