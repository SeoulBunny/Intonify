import Anthropic from '@anthropic-ai/sdk'
import type { NextApiRequest, NextApiResponse } from 'next'

export const config = { api: { bodyParser: true } }

const MAX_MESSAGES       = 40
const MAX_CONTENT_LENGTH = 2000

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

interface ChatRequest {
  messages: ChatMessage[]
  systemPrompt: string
  stream?: boolean
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<{ reply: string } | { error: string }>,
) {
  if (req.method !== 'POST') return res.status(405).end()

  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey?.trim()) {
    return res.status(500).json({ error: 'ANTHROPIC_API_KEY is not set in .env.local — add your key from console.anthropic.com' })
  }
  const client = new Anthropic({ apiKey })

  const { messages, systemPrompt, stream: streamMode = false } = req.body as ChatRequest

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'messages array is required' })
  }
  if (typeof systemPrompt !== 'string' || !systemPrompt.trim()) {
    return res.status(400).json({ error: 'systemPrompt is required' })
  }

  const trimmed = messages.slice(-MAX_MESSAGES)
  for (const m of trimmed) {
    if (!['user', 'assistant'].includes(m.role)) {
      return res.status(400).json({ error: 'Invalid message role' })
    }
    if (typeof m.content !== 'string' || m.content.length > MAX_CONTENT_LENGTH) {
      return res.status(400).json({ error: 'Message content too long' })
    }
  }

  const modelParams = {
    model: 'claude-haiku-4-5-20251001' as const,
    max_tokens: 512,
    system: systemPrompt,
    messages: trimmed,
  }

  // ── Streaming (SSE) mode ──────────────────────────────────────────────────
  if (streamMode) {
    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-cache, no-transform')
    res.setHeader('Connection', 'keep-alive')
    res.setHeader('X-Accel-Buffering', 'no') // disable Nginx buffering if present
    try {
      const stream = client.messages.stream(modelParams)
      for await (const event of stream) {
        if (
          event.type === 'content_block_delta' &&
          event.delta.type === 'text_delta'
        ) {
          res.write(`data: ${JSON.stringify({ text: event.delta.text })}\n\n`)
        }
      }
      res.write('data: [DONE]\n\n')
      return res.end()
    } catch (err: any) {
      console.error('[chat/stream]', err)
      res.write(`data: ${JSON.stringify({ error: err.message ?? 'Stream failed' })}\n\n`)
      return res.end()
    }
  }

  // ── Non-streaming (used by Hint feature) ─────────────────────────────────
  try {
    const response = await client.messages.create(modelParams)
    const textBlock = response.content.find(b => b.type === 'text')
    const reply = textBlock && 'text' in textBlock ? textBlock.text : ''
    return res.status(200).json({ reply })
  } catch (err: any) {
    console.error('[chat]', err)
    return res.status(502).json({ error: err.message ?? 'Chat failed' })
  }
}
