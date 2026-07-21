import type { LLMSettings } from '../types'

export interface ChatMsg {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface ChatOptions {
  temperature?: number
  maxTokens?: number
  signal?: AbortSignal
  /** When provided, the response is streamed and tokens are forwarded here. */
  onToken?: (text: string) => void
}

/**
 * The single interface the app talks to. Any backend that can complete a chat
 * can sit behind it; the bundled implementation covers every OpenAI-compatible
 * endpoint (Groq, OpenRouter, Ollama, LM Studio, vLLM, ...).
 */
export interface LLMProvider {
  chat(messages: ChatMsg[], opts?: ChatOptions): Promise<string>
}

export class LLMError extends Error {
  status?: number
  constructor(message: string, status?: number) {
    super(message)
    this.status = status
  }
}

export class OpenAICompatProvider implements LLMProvider {
  private settings: LLMSettings

  constructor(settings: LLMSettings) {
    this.settings = settings
  }

  async chat(messages: ChatMsg[], opts: ChatOptions = {}): Promise<string> {
    const { baseUrl, apiKey, model } = this.settings
    if (!baseUrl || !model) {
      throw new LLMError(
        'LLM is not configured. Open Profile → AI Model and set a provider.',
      )
    }
    const stream = Boolean(opts.onToken)
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`

    let res: Response
    try {
      res = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers,
        signal: opts.signal,
        body: JSON.stringify({
          model,
          messages,
          temperature: opts.temperature ?? 0.7,
          max_tokens: opts.maxTokens ?? 4096,
          stream,
        }),
      })
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') throw e
      throw new LLMError(
        `Could not reach the AI provider at ${baseUrl}. Check your connection (and that Ollama is running, if using it).`,
      )
    }

    if (!res.ok) {
      let detail = ''
      try {
        const body = await res.json()
        detail = body?.error?.message ?? JSON.stringify(body)
      } catch {
        detail = await res.text().catch(() => '')
      }
      if (res.status === 401 || res.status === 403) {
        throw new LLMError(
          'The AI provider rejected your API key. Check it in Profile → AI Model.',
          res.status,
        )
      }
      if (res.status === 429) {
        throw new LLMError(
          'Free-tier rate limit reached. Wait a minute and try again.',
          429,
        )
      }
      throw new LLMError(`AI provider error (${res.status}): ${detail}`, res.status)
    }

    if (!stream) {
      const body = await res.json()
      const content = body?.choices?.[0]?.message?.content
      if (typeof content !== 'string') {
        throw new LLMError('AI provider returned an unexpected response shape.')
      }
      return content
    }

    // Parse SSE stream (OpenAI format: lines of `data: {...}` ending in [DONE])
    const reader = res.body!.getReader()
    const decoder = new TextDecoder()
    let full = ''
    let buffer = ''
    const consume = (line: string) => {
      const trimmed = line.trim()
      if (!trimmed.startsWith('data:')) return
      const data = trimmed.slice(5).trim()
      if (data === '[DONE]') return
      try {
        const parsed = JSON.parse(data)
        const delta = parsed?.choices?.[0]?.delta?.content
        if (typeof delta === 'string' && delta.length > 0) {
          full += delta
          opts.onToken!(delta)
        }
      } catch {
        // ignore malformed keep-alive lines
      }
    }
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) consume(line)
    }
    buffer += decoder.decode()
    if (buffer.trim()) consume(buffer)
    if (full === '') {
      // Server may have ignored stream:true and sent a plain JSON body.
      try {
        const parsed = JSON.parse(buffer)
        const content = parsed?.choices?.[0]?.message?.content
        if (typeof content === 'string' && content.length > 0) {
          opts.onToken!(content)
          return content
        }
      } catch {
        // fall through
      }
      throw new LLMError('The AI provider returned an empty response. Try again.')
    }
    return full
  }
}

export function createProvider(settings: LLMSettings): LLMProvider {
  return new OpenAICompatProvider(settings)
}
