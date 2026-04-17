import type { NextApiRequest, NextApiResponse } from 'next'
import { analyzeLocally } from '../../lib/analyzeEngine'
import { getSentenceSyllableDurations } from '../../lib/espeak'
import { AnalysisResult } from '../../lib/types'

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<AnalysisResult | { error: string }>
) {
  if (req.method !== 'POST') return res.status(405).end()

  const { sentence, mode } = req.body as {
    sentence: string
    mode: 'full' | 'contracted'
  }

  if (!sentence?.trim()) {
    return res.status(400).json({ error: 'No sentence provided' })
  }

  try {
    const result = analyzeLocally(sentence, mode)

    // Enrich syllables with eSpeak NG duration weights for the drum beat.
    // Failures are non-fatal — the drum beat falls back to equal weighting.
    try {
      const allWords = result.clauses.flatMap(c => c.words)
      const wordsForEspeak = allWords.map(w => ({
        text: w.original,
        syllableCount: w.syllables.length,
      }))
      const durationWeights = await getSentenceSyllableDurations(wordsForEspeak)
      allWords.forEach((word, wi) => {
        const weights = durationWeights[wi]
        if (weights) word.syllables.forEach((syl, si) => { syl.durationWeight = weights[si] })
      })
    } catch (espeakErr) {
      console.warn('[analyze] eSpeak duration enrichment failed:', espeakErr)
    }

    res.status(200).json(result)
  } catch (err) {
    console.error('[analyze]', err)
    res.status(500).json({ error: 'Analysis failed. Please try again.' })
  }
}
