/**
 * Pre-configured model constants for quick reference.
 */
export const Models = {
  Claude: {
    OPUS: 'claude-opus-4-6',
    SONNET: 'claude-sonnet-4-5-20250929',
    HAIKU: 'claude-haiku-4-5-20251001',
  },
  Codex: {
    O3: 'o3',
    O4_MINI: 'o4-mini',
    GPT5: 'gpt-5',
  },
  DeepSeek: {
    V3: 'deepseek-chat',
    V3_2: 'deepseek/deepseek-v3.2',
    R1: 'deepseek-reasoner',
  },
  Gemini: {
    PRO: 'gemini-3-pro',
    FLASH: 'gemini-3-flash',
  },
  Qwen: {
    Q3_8B: 'qwen3:8b',
    Q3_27B: 'qwen3:27b',
    Q35_27B: 'qwen3.5:27b',
  },
  Kimi: {
    K2_5: 'moonshotai/kimi-k2.5',
  },
} as const;
