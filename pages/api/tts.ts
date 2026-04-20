import type { NextApiRequest, NextApiResponse } from 'next'
import { azureTTS } from '../../lib/azureTTS'
import type { AccentCode, Gender, Speed } from '../../lib/types'

// Disable response limit warning — audio buffers can exceed the default 4MB hint
export const config = {
  api: { responseLimit: false },
}

// Simple in-memory LRU cache (max 100 entries, keyed by text+accent+gender+speed)
const MAX_CACHE = 100
const cache = new Map<string, Buffer>()

function cacheGet(key: string): Buffer | undefined {
  const val = cache.get(key)
  if (val) {
    // refresh to end
    cache.delete(key)
    cache.set(key, val)
  }
  return val
}

function cacheSet(key: string, buf: Buffer) {
  if (cache.size >= MAX_CACHE) {
    // evict oldest
    cache.delete(cache.keys().next().value as string)
  }
  cache.set(key, buf)
}

const VALID_ACCENTS = new Set<AccentCode>([
  'en-US', 'en-GB', 'en-AU', 'en-ZA',
  'en-CA', 'en-NZ', 'en-IN', 'en-SG',
])
const VALID_GENDERS  = new Set<Gender>(['female', 'male'])
const VALID_SPEEDS   = new Set<Speed>([0.75, 0.9, 1.0, 1.1, 1.25])

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).end()

  const { text, voice, speed = 1.0 } = req.body as {
    text: string
    voice: { accent: AccentCode; gender: Gender }
    speed: Speed
  }

  // ── Validate ─────────────────────────────────────────────────────────────
  if (!text || typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ error: 'text is required' })
  }
  if (text.length > 400) {
    return res.status(400).json({ error: 'Text exceeds 400 character limit' })
  }
  if (!voice?.accent || !VALID_ACCENTS.has(voice.accent)) {
    return res.status(400).json({ error: 'Invalid accent' })
  }
  if (!voice?.gender || !VALID_GENDERS.has(voice.gender)) {
    return res.status(400).json({ error: 'Invalid gender' })
  }
  if (!VALID_SPEEDS.has(speed)) {
    return res.status(400).json({ error: 'Invalid speed. Use 0.75, 1.0 or 1.25' })
  }

  const normalizedText = text.trim().toLowerCase()
  const cacheKey = `${normalizedText}|${voice.accent}|${voice.gender}|${speed}`
  const cached   = cacheGet(cacheKey)
  if (cached) {
    res.setHeader('Content-Type', 'audio/mpeg')
    res.setHeader('X-Cache', 'HIT')
    return res.send(cached)
  }

  try {
    const audioBuffer = await azureTTS(normalizedText, voice.accent, voice.gender, speed)
    cacheSet(cacheKey, audioBuffer)

    res.setHeader('Content-Type', 'audio/mpeg')
    res.setHeader('Content-Length', audioBuffer.length)
    res.setHeader('X-Cache', 'MISS')
    return res.send(audioBuffer)
  } catch (err: any) {
    console.error('[tts]', err)
    return res.status(502).json({ error: err.message ?? 'TTS failed' })
  }
}
