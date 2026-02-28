import { Message, ChannelHandle } from './types';
import { v4 as uuid } from 'uuid';

export class Channel implements ChannelHandle {
  name: string;
  members: string[] = [];
  private messages: Message[] = [];
  private subscribers: Map<string, (msg: Message) => void> = new Map();

  constructor(name: string) {
    this.name = name;
  }

  join(agentName: string, handler: (msg: Message) => void): void {
    if (!this.members.includes(agentName)) {
      this.members.push(agentName);
    }
    this.subscribers.set(agentName, handler);
  }

  leave(agentName: string): void {
    this.members = this.members.filter(m => m !== agentName);
    this.subscribers.delete(agentName);
  }

  async broadcast(text: string, from?: string): Promise<void> {
    const msg: Message = {
      id: uuid(),
      from: from ?? 'system',
      to: null,
      channel: this.name,
      text,
      timestamp: Date.now(),
    };
    this.messages.push(msg);

    const promises: Promise<void>[] = [];
    for (const [name, handler] of this.subscribers) {
      if (name !== from) {
        promises.push(
          Promise.resolve().then(() => handler(msg))
        );
      }
    }
    await Promise.all(promises);
  }

  async send(from: string, to: string, text: string): Promise<void> {
    const msg: Message = {
      id: uuid(),
      from,
      to,
      channel: this.name,
      text,
      timestamp: Date.now(),
    };
    this.messages.push(msg);

    const handler = this.subscribers.get(to);
    if (handler) {
      await handler(msg);
    }
  }

  history(): Message[] {
    return [...this.messages];
  }

  clear(): void {
    this.messages = [];
  }
}
