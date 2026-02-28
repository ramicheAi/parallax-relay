import { AgentConfig, AgentHandle, AgentProvider, AgentStatus, Message } from './types';
import { ChildProcess, spawn as cpSpawn } from 'child_process';
import { EventEmitter } from 'events';

export class Agent extends EventEmitter implements AgentHandle {
  name: string;
  provider: AgentProvider;
  model: string;
  status: AgentStatus = 'spawning';
  channels: string[];
  pid?: number;

  private process?: ChildProcess;
  private config: AgentConfig;
  private messageQueue: Message[] = [];
  private readyResolvers: Array<() => void> = [];

  constructor(config: AgentConfig) {
    super();
    this.name = config.name;
    this.provider = config.provider;
    this.model = config.model;
    this.channels = config.channels;
    this.config = config;
  }

  async spawn(): Promise<void> {
    const cmd = this.getCommand();
    const args = this.getArgs();

    this.process = cpSpawn(cmd, args, {
      env: { ...process.env, ...this.config.env },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    this.pid = this.process.pid;

    this.process.stdout?.on('data', (data: Buffer) => {
      const text = data.toString();
      this.emit('output', text);
      if (this.status === 'spawning' && this.detectReady(text)) {
        this.setReady();
      }
    });

    this.process.stderr?.on('data', (data: Buffer) => {
      this.emit('error', data.toString());
    });

    this.process.on('exit', (code) => {
      this.status = code === 0 ? 'shutdown' : 'error';
      this.emit('exit', code);
    });

    this.process.on('error', (err) => {
      this.status = 'error';
      this.emit('error', err);
    });
  }

  async send(text: string): Promise<void> {
    if (!this.process?.stdin?.writable) {
      throw new Error(`Agent ${this.name} stdin not available`);
    }
    this.process.stdin.write(text + '\n');
  }

  async waitForReady(timeout = 30000): Promise<void> {
    if (this.status === 'ready' || this.status === 'idle') return;

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`Agent ${this.name} did not become ready within ${timeout}ms`));
      }, timeout);

      this.readyResolvers.push(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  async shutdown(): Promise<void> {
    if (this.process && this.process.exitCode === null) {
      this.process.stdin?.end();
      this.process.kill('SIGTERM');

      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          this.process?.kill('SIGKILL');
          resolve();
        }, 5000);
        this.process!.on('exit', () => {
          clearTimeout(timer);
          resolve();
        });
      });
    }
    this.status = 'shutdown';
  }

  receiveMessage(msg: Message): void {
    this.messageQueue.push(msg);
    this.emit('message', msg);

    if (this.process?.stdin?.writable) {
      this.process.stdin.write(
        `[Message from ${msg.from}${msg.channel ? ` in #${msg.channel}` : ''}]: ${msg.text}\n`
      );
    }
  }

  private setReady(): void {
    this.status = 'ready';
    this.emit('ready');
    for (const resolve of this.readyResolvers) {
      resolve();
    }
    this.readyResolvers = [];
  }

  private detectReady(output: string): boolean {
    const readyPatterns = [
      /ready/i,
      /initialized/i,
      /waiting for input/i,
      /\$/,
      />/,
    ];
    return readyPatterns.some(p => p.test(output));
  }

  private getCommand(): string {
    switch (this.provider) {
      case 'claude': return 'claude';
      case 'codex': return 'codex';
      case 'deepseek': return 'deepseek';
      case 'gemini': return 'gemini';
      case 'ollama': return 'ollama';
      default: return this.config.env?.AGENT_CMD ?? 'claude';
    }
  }

  private getArgs(): string[] {
    const baseArgs: string[] = [];

    switch (this.provider) {
      case 'claude':
        baseArgs.push('--model', this.model, '--print', '--dangerously-skip-permissions');
        if (this.config.systemPrompt) {
          baseArgs.push('--system-prompt', this.config.systemPrompt);
        }
        baseArgs.push(this.config.task);
        break;

      case 'codex':
        baseArgs.push('--model', this.model);
        if (this.config.systemPrompt) {
          baseArgs.push('--system-prompt', this.config.systemPrompt);
        }
        baseArgs.push(this.config.task);
        break;

      case 'gemini':
        baseArgs.push('--model', this.model, this.config.task);
        break;

      case 'ollama':
        baseArgs.push('run', this.model, this.config.task);
        break;

      default:
        baseArgs.push(this.config.task);
        break;
    }

    return baseArgs;
  }
}
