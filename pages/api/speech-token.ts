import type { NextApiRequest, NextApiResponse } from 'next'

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<{ token: string; region: string } | { error: string }>,
) {
  if (req.method !== 'POST' && req.method !== 'GET') return res.status(405).end()

  const key    = process.env.AZURE_SPEECH_KEY
  const region = process.env.AZURE_SPEECH_REGION
  if (!key || !region) {
    return res.status(500).json({ error: 'Azure Speech credentials not configured' })
  }

  try {
    const tokenRes = await fetch(
      `https://${region}.api.cognitive.microsoft.com/sts/v1.0/issueToken`,
      { method: 'POST', headers: { 'Ocp-Apim-Subscription-Key': key, 'Content-Length': '0' } },
    )
    if (!tokenRes.ok) {
      return res.status(502).json({ error: `Azure token request failed: ${tokenRes.status}` })
    }
    const token = await tokenRes.text()
    // Cache for 9 minutes (tokens last 10)
    res.setHeader('Cache-Control', 'private, max-age=540')
    return res.status(200).json({ token, region })
  } catch (err: any) {
    return res.status(502).json({ error: err.message ?? 'Failed to fetch speech token' })
  }
}
