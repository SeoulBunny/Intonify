import Anthropic from '@anthropic-ai/sdk'
import { AnalysisResult } from './types'

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
})

const SYSTEM_PROMPT = `You are an expert English phonologist and ESL teacher. Analyze English sentences for stress, intonation, and connected-speech patterns.

You will receive a sentence and a speech mode (full or contracted). Perform your own linguistic analysis — you do not need pre-tagged tokens.

You must respond ONLY with valid JSON — no preamble, no explanation, no markdown code fences.

CONTENT WORDS (stressed, type = "content"):
- Nouns, main verbs, adjectives, adverbs (manner/degree/time) → always content
- Negative contractions (don't, can't, won't, isn't, etc.) → content
- Wh- words (what, where, when, why, how) → content
- Demonstrative pronouns standing alone (this, that, these, those) → content
- Phrasal verb particles (give UP, turn OFF) → content
- Numbers and interjections → content

FUNCTION WORDS (unstressed, type = "function"):
- Auxiliary verbs → function (unless negated or emphatic)
- Articles (a, an, the) → function
- Prepositions → function
- Conjunctions (and, but, or, because, when, if…) → function
- Pronouns → function (unless contrastive)
- Infinitive marker "to" → function
- Existential/expletive "there" / "it" → function
- "gonna", "wanna", "hafta", "gotta" → function

OVERRIDES — make function words stressed if:
- Contrastive stress: "I said YOU, not HIM" → stressed pronoun
- Emphasized auxiliary: "She IS coming!" → stressed AUX
- Emphatic do/does/did: "I DID finish" → content

NUCLEAR STRESS (nuclear: true):
- Exactly ONE word per clause is nuclear
- Default: last content word of the clause
- Questions: focus on the questioned element or last content word
- Contrastive/emphatic: the contrasted word

SYLLABIFICATION:
- Syllabify every word. stress = "primary" | "secondary" | "none"
- Primary: main stressed syllable
- Secondary: secondary stressed syllable
- None: unstressed
- Syllable text must always be lowercase — the UI handles capitalization from the stress field
- Single-syllable content words: stress = "primary"
- Single-syllable function words: stress = "none"
- "gonna": [{text:"gon",stress:"primary"},{text:"na",stress:"none"}]
- "wanna": [{text:"wan",stress:"primary"},{text:"na",stress:"none"}]

CLAUSE DETECTION — IMPORTANT:
Split at every true linguistic clause boundary. Each finite verb phrase with its own subject is a separate clause. This includes:
- Coordinate clauses joined by and, but, or, so, yet (e.g. "She left and he stayed" → two clauses)
- Adverbial clauses (because, when, if, while, although, since, before, after, unless, until)
- Relative clauses (who, which, that)
- Any comma-separated clause
Do NOT limit splitting to subordinating conjunctions only. Most compound sentences have at least two clauses.

INTONATION per clause:
- "falling": declarative statements, wh- questions, commands, final clauses
- "rising": yes/no questions, non-final adverbial clauses, non-final list items
- "rising-falling": emphatic or surprised statements
- "level": non-final coordinate or incomplete clauses

PHONETIC CONNECTED SPEECH (contracted mode only):
In contracted mode, identify function-word pairs that merge in natural fast speech and combine them into a single WordData entry. Set "original" to the written pair (e.g. "to the"), "phonetic" to the fused pronunciation (e.g. "tethe"), and "alternate" to the full-speech pair. Syllabify and stress the phonetic form naturally.

Common fusions to apply in contracted mode:
"to the" → "tethe", "to a" → "tua",
"of the" → "vthe", "of a" → "uva",
"in the" → "inthe", "on the" → "onthe",
"at the" → "athe", "for the" → "forthe", "for a" → "fora",
"and the" → "nthe",
"got to" → "gotta", "kind of" → "kinda", "sort of" → "sorta",
"out of" → "outta", "a lot of" → "alotta",
"want to" → "wanna", "going to" → "gonna", "have to" → "hafta".

In full mode, "phonetic" should always be omitted.

Return this exact JSON (no other text):
{
  "mode": "contracted",
  "clauses": [
    {
      "text": "clause as a string",
      "intonation": "falling",
      "words": [
        {
          "original": "word or merged pair in this mode",
          "alternate": "word in the other mode",
          "phonetic": "fused form if applicable — omit field entirely in full mode or when no fusion",
          "type": "content",
          "nuclear": false,
          "pos": "noun",
          "stressReason": "brief explanation",
          "syllables": [
            { "text": "syllable_lowercase", "stress": "primary" }
          ]
        }
      ]
    }
  ]
}`

export async function analyzeWithClaude(
  sentence: string,
  mode: 'full' | 'contracted'
): Promise<AnalysisResult> {
  const message = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 2048,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: `Sentence: "${sentence}"\nMode: ${mode}\n\nAnalyze and return JSON only.`,
      },
    ],
  })

  const textBlock = message.content.find((b) => b.type === 'text')
  const text = textBlock && 'text' in textBlock ? textBlock.text : ''
  const clean = text.replace(/```json|```/g, '').trim()
  return JSON.parse(clean) as AnalysisResult
}
