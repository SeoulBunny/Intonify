import type { NextApiRequest, NextApiResponse } from 'next'
import { assessPronunciation } from '../../lib/azurePronunciation'
import type { PronunciationResult } from '../../lib/types'

// Disable default bodyParser — we read the raw multipart stream ourselves
export const config = {
  api: {
    bodyParser: false,
    responseLimit: false,
  },
}

const MAX_AUDIO_BYTES   = 5 * 1024 * 1024  // 5 MB
const MAX_TEXT_LENGTH   = 400

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<PronunciationResult | { error: string }>,
) {
  if (req.method !== 'POST') return res.status(405).end()

  try {
    const { audioBuffer, referenceText } = await parseMultipart(req)

    if (!referenceText?.trim()) {
      return res.status(400).json({ error: 'referenceText is required' })
    }
    if (referenceText.length > MAX_TEXT_LENGTH) {
      return res.status(400).json({ error: `Text exceeds ${MAX_TEXT_LENGTH} character limit` })
    }
    if (!audioBuffer || audioBuffer.length === 0) {
      return res.status(400).json({ error: 'audio is required' })
    }
    if (audioBuffer.length > MAX_AUDIO_BYTES) {
      return res.status(400).json({ error: 'Audio exceeds 5 MB limit' })
    }

    const header = audioBuffer.slice(0, 12).toString('hex')
    console.log(`[pronunciation] buf=${audioBuffer.length}b header=${header}`)
    const result = await assessPronunciation(audioBuffer, referenceText.trim())
    return res.status(200).json(result)
  } catch (err: any) {
    console.error('[pronunciation]', err)
    const msg = err.message ?? 'Pronunciation assessment failed'
    return res.status(502).json({ error: msg })
  }
}

// ── Multipart parser (no external dependency) ────────────────────────────────

async function parseMultipart(
  req: NextApiRequest,
): Promise<{ audioBuffer: Buffer | null; referenceText: string | null }> {
  const contentType = req.headers['content-type'] ?? ''
  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^\s;]+))/)
  if (!boundaryMatch) throw new Error('Missing multipart boundary')

  const boundary = boundaryMatch[1] ?? boundaryMatch[2]

  // Read entire body into a buffer
  const raw = await readStream(req)

  // Split on boundaries
  const boundaryBuf = Buffer.from(`--${boundary}`)
  const parts = splitBuffer(raw, boundaryBuf)

  let audioBuffer: Buffer | null   = null
  let referenceText: string | null = null

  for (const part of parts) {
    // Each part: headers + blank line + body
    const crlfcrlfIdx = indexOfCRLFCRLF(part)
    if (crlfcrlfIdx === -1) continue

    const headerSection = part.subarray(0, crlfcrlfIdx).toString('utf8')
    const body = part.subarray(crlfcrlfIdx + 4) // skip \r\n\r\n

    const nameMatch = headerSection.match(/name="([^"]+)"/)
    if (!nameMatch) continue
    const fieldName = nameMatch[1]

    if (fieldName === 'audio') {
      audioBuffer = body
    } else if (fieldName === 'referenceText') {
      referenceText = body.toString('utf8').trim()
    }
  }

  return { audioBuffer, referenceText }
}

function readStream(req: NextApiRequest): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_AUDIO_BYTES + 10_000) {
        reject(new Error('Request body too large'))
        return
      }
      chunks.push(chunk)
    })
    req.on('end',   () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

function splitBuffer(buf: Buffer, delimiter: Buffer): Buffer[] {
  const parts: Buffer[] = []
  let start = 0
  let pos   = buf.indexOf(delimiter, start)

  while (pos !== -1) {
    const part = buf.subarray(start, pos)
    // Skip leading \r\n
    parts.push(part.subarray(part[0] === 0x0d && part[1] === 0x0a ? 2 : 0))
    start = pos + delimiter.length
    pos   = buf.indexOf(delimiter, start)
  }
  return parts.filter(p => p.length > 0)
}

function indexOfCRLFCRLF(buf: Buffer): number {
  for (let i = 0; i < buf.length - 3; i++) {
    if (buf[i] === 0x0d && buf[i+1] === 0x0a && buf[i+2] === 0x0d && buf[i+3] === 0x0a) {
      return i
    }
  }
  return -1
}
