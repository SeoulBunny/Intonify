import { resolve } from 'path'

// ── Singleton worker ──────────────────────────────────────────────────────────
// Initialised once per server process; subsequent calls reuse the same instance.

let workerInstance: EspeakWorker | null = null
let workerInitPromise: Promise<EspeakWorker> | null = null

interface EspeakEvent {
  type: string
  text_position: number
  word_length: number
  audio_position: number
  id?: string | number
}

interface EspeakWorker {
  set_voice(lang: string): void
  get_samplerate(): number
  synthesize_and_get_phonemes(
    text: string,
    callback: (audioData: Int16Array, events: EspeakEvent[]) => boolean
  ): string
}

async function getWorker(): Promise<EspeakWorker> {
  if (workerInstance) return workerInstance
  if (!workerInitPromise) {
    workerInitPromise = (async () => {
      // Dynamic import keeps this module out of client-side bundles
      const { default: espeakNg } = await import('@echogarden/espeak-ng-emscripten')
      const dataPath = resolve(
        process.cwd(),
        'node_modules/@echogarden/espeak-ng-emscripten/espeak-ng.data'
      )
      const m = await (espeakNg as (opts: object) => Promise<any>)({
        locateFile: (f: string) => (f === 'espeak-ng.data' ? dataPath : f),
      })
      const worker: EspeakWorker = new m.eSpeakNGWorker()
      worker.set_voice('en')
      workerInstance = worker
      return worker
    })()
  }
  return workerInitPromise
}

// ── IPA vowel detection ───────────────────────────────────────────────────────

const IPA_VOWEL_CHARS = new Set('aeiouæəɪʊɒɑɛʌɔyøœɐɜɞɵɯɤɶ')

function isVowelPhoneme(id: string): boolean {
  // Strip stress/length markers then check for any vowel character
  const stripped = id.replace(/[ˈˌːˑ]/g, '')
  return [...stripped].some(ch => IPA_VOWEL_CHARS.has(ch))
}

// ── Main export ───────────────────────────────────────────────────────────────

/**
 * Returns per-word arrays of syllable duration weights derived from eSpeak NG
 * phoneme timing events. Each word's weights are normalised so they sum to
 * `syllableCount`, keeping the total rhythm length stable.
 *
 * Falls back to equal weights (all 1.0) per word when:
 *  - eSpeak returns no phoneme events for that word
 *  - eSpeak's vowel count doesn't match the expected syllable count
 */
export async function getSentenceSyllableDurations(
  words: Array<{ text: string; syllableCount: number }>
): Promise<number[][]> {
  if (words.length === 0) return []

  const worker = await getWorker()
  const sentence = words.map(w => w.text).join(' ')

  const allEvents: EspeakEvent[] = []
  worker.synthesize_and_get_phonemes(sentence, (_audioData, events) => {
    allEvents.push(...events)
    return false // don't interrupt synthesis
  })

  const wordEvents = allEvents.filter(e => e.type === 'word')
  const phonemeEvents = allEvents.filter(
    e => e.type === 'phoneme' && typeof e.id === 'string' && e.id.length > 0
  )
  const endPos =
    allEvents.find(e => e.type === 'end')?.audio_position ??
    phonemeEvents[phonemeEvents.length - 1]?.audio_position ??
    0

  return words.map((word, wi) => {
    const equal = Array<number>(word.syllableCount).fill(1)
    if (word.syllableCount === 0) return equal

    const wordStart = wordEvents[wi]
    const wordEnd = wordEvents[wi + 1] ?? { audio_position: endPos }
    if (!wordStart) return equal

    // Phonemes that belong to this word
    const wPhonemes = phonemeEvents.filter(
      e =>
        e.audio_position >= wordStart.audio_position &&
        e.audio_position < wordEnd.audio_position
    )
    if (wPhonemes.length === 0) return equal

    // Locate vowel phonemes — one per syllable
    const vowels = wPhonemes.filter(p => isVowelPhoneme(p.id as string))
    if (vowels.length !== word.syllableCount) return equal

    // Syllable weight = span from midpoint-after-previous-vowel to midpoint-before-next-vowel.
    // This naturally gives stressed syllables more weight because stressed vowels
    // have higher intrinsic duration and push the midpoints outward.
    const wStartPos = wordStart.audio_position
    const wEndPos = wordEnd.audio_position

    const weights = vowels.map((vowel, vi) => {
      const prev = vowels[vi - 1]
      const next = vowels[vi + 1]
      const spanStart =
        vi === 0
          ? wStartPos
          : Math.round((prev.audio_position + vowel.audio_position) / 2)
      const spanEnd =
        vi === vowels.length - 1
          ? wEndPos
          : Math.round((vowel.audio_position + next.audio_position) / 2)
      return Math.max(1, spanEnd - spanStart)
    })

    // Normalise so weights sum to syllableCount
    const total = weights.reduce((a, b) => a + b, 0)
    return weights.map(w => (w / total) * word.syllableCount)
  })
}
