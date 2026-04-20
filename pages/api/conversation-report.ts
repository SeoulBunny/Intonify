import Anthropic from '@anthropic-ai/sdk'
import type { NextApiRequest, NextApiResponse } from 'next'

export interface GrammarIssue {
  original: string
  corrected: string
  explanation: string
}

export interface VocabSuggestion {
  original: string
  better: string
  context: string
}

export interface LanguageReport {
  grammarIssues: GrammarIssue[]
  vocabularySuggestions: VocabSuggestion[]
  strengths: string[]
  overallComment: string
  rating: 1 | 2 | 3 | 4 | 5
}

const SYSTEM_PROMPT = `You are an expert ESL English language coach. Analyze the learner's messages from a spoken conversation practice session and provide constructive feedback.

You must respond ONLY with valid JSON — no preamble, no explanation, no markdown fences.

Focus on:
- Grammar errors (verb tense, articles, prepositions, word order)
- Vocabulary naturalness (phrases that sound unnatural or could be improved)
- Strengths to encourage the learner

Keep feedback friendly, specific, and actionable. Maximum 4 grammar issues and 4 vocabulary suggestions — prioritize the most impactful ones.

Return exactly this JSON shape:
{
  "grammarIssues": [
    { "original": "the exact phrase the user said", "corrected": "how it should be said", "explanation": "brief friendly explanation" }
  ],
  "vocabularySuggestions": [
    { "original": "phrase the user used", "better": "more natural alternative", "context": "when to use it" }
  ],
  "strengths": ["one sentence about something they did well", "another strength if applicable"],
  "overallComment": "2-3 sentences of encouraging overall feedback",
  "rating": 4
}`

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<LanguageReport | { error: string }>,
) {
  if (req.method !== 'POST') return res.status(405).end()

  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey?.trim()) {
    return res.status(500).json({ error: 'ANTHROPIC_API_KEY is not set in .env.local' } as any)
  }
  const client = new Anthropic({ apiKey })

  const { userMessages, scenario } = req.body as { userMessages: string[]; scenario: string }

  if (!Array.isArray(userMessages) || userMessages.length === 0) {
    return res.status(400).json({ error: 'userMessages array is required' })
  }

  const transcript = userMessages
    .map((m, i) => `Turn ${i + 1}: "${m}"`)
    .join('\n')

  const context = scenario
    ? `The learner was practicing a ${scenario} scenario conversation.`
    : 'The learner was having a free conversation practice session.'

  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: `${context}\n\nLearner's messages:\n${transcript}\n\nProvide language feedback as JSON.`,
        },
      ],
    })

    const textBlock = response.content.find(b => b.type === 'text')
    const text = textBlock && 'text' in textBlock ? textBlock.text : '{}'
    const clean = text.replace(/```json|```/g, '').trim()
    const report = JSON.parse(clean) as LanguageReport
    return res.status(200).json(report)
  } catch (err: any) {
    console.error('[conversation-report]', err)
    return res.status(502).json({ error: err.message ?? 'Report generation failed' })
  }
}
