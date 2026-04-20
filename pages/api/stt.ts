import type { NextApiRequest, NextApiResponse } from 'next'
import { transcribeSpeech } from '../../lib/azureSTT'

export const config = {
  api: {
    bodyParser: false,
    responseLimit: false,
  },
}

const MAX_AUDIO_BYTES = 5 * 1024 * 1024

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<{ text: string } | { error: string }>,
) {
  if (req.method !== 'POST') return res.status(405).end()

  try {
    const audioBuffer = await parseAudioMultipart(req)
    if (!audioBuffer || audioBuffer.length === 0) {
      return res.status(400).json({ error: 'audio is required' })
    }
    const text = await transcribeSpeech(audioBuffer)
    return res.status(200).json({ text })
  } catch (err: any) {
    console.error('[stt]', err)
    return res.status(502).json({ error: err.message ?? 'Speech recognition failed' })
  }
}

async function parseAudioMultipart(req: NextApiRequest): Promise<Buffer | null> {
  const contentType  = req.headers['content-type'] ?? ''
  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^\s;]+))/)
  if (!boundaryMatch) throw new Error('Missing multipart boundary')

  const boundary    = boundaryMatch[1] ?? boundaryMatch[2]
  const raw         = await readStream(req)
  const boundaryBuf = Buffer.from(`--${boundary}`)
  const parts       = splitBuffer(raw, boundaryBuf)

  for (const part of parts) {
    const crlfcrlfIdx = indexOfCRLFCRLF(part)
    if (crlfcrlfIdx === -1) continue
    const headerSection = part.subarray(0, crlfcrlfIdx).toString('utf8')
    const body          = part.subarray(crlfcrlfIdx + 4)
    const nameMatch     = headerSection.match(/name="([^"]+)"/)
    if (nameMatch?.[1] === 'audio') return body
  }
  return null
}

function readStream(req: NextApiRequest): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_AUDIO_BYTES + 10_000) { reject(new Error('Request body too large')); return }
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
    parts.push(part.subarray(part[0] === 0x0d && part[1] === 0x0a ? 2 : 0))
    start = pos + delimiter.length
    pos   = buf.indexOf(delimiter, start)
  }
  return parts.filter(p => p.length > 0)
}

function indexOfCRLFCRLF(buf: Buffer): number {
  for (let i = 0; i < buf.length - 3; i++) {
    if (buf[i] === 0x0d && buf[i+1] === 0x0a && buf[i+2] === 0x0d && buf[i+3] === 0x0a) return i
  }
  return -1
}
