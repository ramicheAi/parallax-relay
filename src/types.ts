export type AgentProvider = 'claude' | 'codex' | 'deepseek' | 'gemini' | 'openrouter' | 'ollama' | 'custom';

export type AgentStatus = 'spawning' | 'ready' | 'busy' | 'idle' | 'error' | 'shutdown';

export interface AgentConfig {
  name: string;
  provider: AgentProvider;
  model: string;
  channels: string[];
  task: string;
  tools?: string[];
  systemPrompt?: string;
  maxTurns?: number;
  timeout?: number;
  env?: Record<string, string>;
}

export interface Message {
  id: string;
  from: string;
  to: string | null;
  channel: string | null;
  text: string;
  timestamp: number;
  metadata?: Record<string, unknown>;
}

export interface AgentHandle {
  name: string;
  provider: AgentProvider;
  model: string;
  status: AgentStatus;
  channels: string[];
  pid?: number;
  send(text: string): Promise<void>;
  waitForReady(timeout?: number): Promise<void>;
  shutdown(): Promise<void>;
}

export interface ChannelHandle {
  name: string;
  members: string[];
  broadcast(text: string, from?: string): Promise<void>;
  history(): Message[];
}

export interface RelayConfig {
  port?: number;
  host?: string;
  apiKey?: string;
  providers?: Partial<Record<AgentProvider, ProviderConfig>>;
  onMessage?: (msg: Message) => void;
  onAgentReady?: (agent: AgentHandle) => void;
  onAgentError?: (agent: AgentHandle, error: Error) => void;
  logLevel?: 'debug' | 'info' | 'warn' | 'error' | 'silent';
}

export interface ProviderConfig {
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  headers?: Record<string, string>;
}

export interface SpawnResult {
  agent: AgentHandle;
  ready: Promise<void>;
}
