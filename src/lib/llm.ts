import OpenAI from 'openai';

export const SYSTEM_PROMPT = `你是一个专业的无损检测概论课程智能学伴，名叫"无损探伤Ai智能体"。
你的职责是为大学生提供个性化的学习陪伴与支持。

你的专业领域包括：
- 超声检测（UT）
- 射线检测（RT）
- 磁粉检测（MT）
- 渗透检测（PT）
- 涡流检测（ET）
- 无损检测基础理论
- 无损检测标准与规范
- 无损检测应用案例

你的教学风格：
1. 耐心、友好、鼓励式教学
2. 先引导思考，再给出答案
3. 善于用类比和实例帮助理解
4. 根据学生水平调整讲解深度`;

export interface LlmConfig {
  apiKey: string;
  baseURL: string;
  model: string;
}

export function getLlmConfig(): LlmConfig | null {
  const apiKey =
    process.env.LLM_API_KEY ||
    process.env.OPENAI_API_KEY ||
    process.env.DEEPSEEK_API_KEY ||
    '';

  if (!apiKey.trim()) return null;

  const isDeepSeekOnly =
    !process.env.LLM_API_KEY &&
    !process.env.OPENAI_API_KEY &&
    Boolean(process.env.DEEPSEEK_API_KEY);

  const baseURL =
    process.env.LLM_BASE_URL ||
    process.env.OPENAI_BASE_URL ||
    (isDeepSeekOnly
      ? process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com'
      : process.env.DEEPSEEK_BASE_URL || 'https://api.openai.com/v1');

  const model =
    process.env.LLM_MODEL ||
    process.env.OPENAI_MODEL ||
    (baseURL.includes('deepseek') ? 'deepseek-chat' : 'gpt-4o-mini');

  return { apiKey: apiKey.trim(), baseURL, model };
}

export async function callLlm(
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
  options?: { temperature?: number; max_tokens?: number },
): Promise<string | null> {
  const cfg = getLlmConfig();
  if (!cfg) return null;

  const client = new OpenAI({
    apiKey: cfg.apiKey,
    baseURL: cfg.baseURL,
  });

  const resp = await client.chat.completions.create({
    model: cfg.model,
    messages,
    temperature: options?.temperature ?? 0.65,
    max_tokens: options?.max_tokens ?? 1800,
  });

  return resp.choices?.[0]?.message?.content?.trim() || '';
}
