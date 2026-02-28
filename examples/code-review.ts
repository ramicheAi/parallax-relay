/**
 * Multi-Agent Code Review
 *
 * Spawns three agents on a shared "review" channel:
 *   1. Reviewer (Claude Sonnet) — reads the PR diff and posts review comments
 *   2. Security Auditor (DeepSeek) — scans for vulnerabilities
 *   3. Coordinator (Claude Haiku) — collects findings, writes final summary
 *
 * Usage:
 *   npx ts-node examples/code-review.ts
 */

import { Relay, Models } from '../src';

async function main() {
  const relay = new Relay({
    logLevel: 'info',
    onMessage: (msg) => {
      console.log(`[${msg.from} → ${msg.channel ?? msg.to}] ${msg.text.slice(0, 120)}`);
    },
  });

  // Spawn reviewer
  const { agent: reviewer } = await relay.spawn({
    name: 'reviewer',
    provider: 'claude',
    model: Models.Claude.SONNET,
    channels: ['review'],
    task: 'Review the code diff I send you. Focus on logic errors, edge cases, and code quality. Post your findings to the review channel.',
  });

  // Spawn security auditor
  const { agent: auditor } = await relay.spawn({
    name: 'security-auditor',
    provider: 'claude',
    model: Models.Claude.HAIKU,
    channels: ['review'],
    task: 'Audit the code diff for security vulnerabilities: injection, XSS, auth bypass, secrets in code. Post findings to the review channel.',
  });

  // Spawn coordinator
  const { agent: coordinator } = await relay.spawn({
    name: 'coordinator',
    provider: 'claude',
    model: Models.Claude.HAIKU,
    channels: ['review'],
    task: 'Collect all review findings from the channel. When you have findings from both the reviewer and security auditor, write a final summary with: (1) critical issues, (2) suggestions, (3) approval recommendation.',
  });

  // Wait for all agents
  console.log('Waiting for agents to be ready...');
  await Relay.waitForAll([reviewer, auditor, coordinator], 60000);
  console.log('All agents ready.');

  // Send the diff to the review channel
  const diff = `
    diff --git a/src/auth.ts b/src/auth.ts
    +export async function login(email: string, password: string) {
    +  const user = await db.query(\`SELECT * FROM users WHERE email = '\${email}'\`);
    +  if (user && user.password === password) {
    +    const token = jwt.sign({ id: user.id }, 'secret123');
    +    return { token };
    +  }
    +  throw new Error('Invalid credentials');
    +}
  `;

  await relay.broadcast('review', `Please review this diff:\n${diff}`, 'system');

  // Let agents work for 60 seconds then collect results
  await new Promise(resolve => setTimeout(resolve, 60000));

  // Get channel history
  const history = relay.channel('review').history();
  console.log('\n=== Review Complete ===');
  console.log(`${history.length} messages exchanged`);

  await relay.shutdown();
}

main().catch(console.error);
