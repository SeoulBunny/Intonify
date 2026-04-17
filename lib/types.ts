export interface SyllableData {
  text: string
  stress: 'primary' | 'secondary' | 'none'
  durationWeight?: number  // relative duration from eSpeak NG phoneme timing; 1.0 = average
}

export interface WordData {
  original: string
  alternate: string
  phonetic?: string
  type: 'content' | 'function'
  nuclear: boolean
  pos: string
  stressReason: string
  syllables: SyllableData[]
}

export interface ClauseData {
  text: string
  intonation: 'falling' | 'rising' | 'rising-falling' | 'level'
  words: WordData[]
}

export interface AnalysisResult {
  mode: 'full' | 'contracted'
  clauses: ClauseData[]
}

// ── TTS ──────────────────────────────────────────────────────────────────────

export type AccentCode =
  | 'en-US' | 'en-GB' | 'en-AU' | 'en-ZA'
  | 'en-CA' | 'en-NZ' | 'en-IN' | 'en-SG'

export type Gender = 'female' | 'male'
export type Speed = 0.75 | 0.9 | 1.0 | 1.1 | 1.25

export interface VoiceOption {
  accent: AccentCode
  gender: Gender
}

export interface TTSRequest {
  text: string
  voice: VoiceOption
  speed: Speed
}

// ── Pronunciation Assessment ─────────────────────────────────────────────────

export interface SyllablePronunciationScore {
  syllable: string
  accuracyScore: number
  stress: number
}

export interface WordPronunciationScore {
  word: string
  accuracyScore: number
  errorType: 'None' | 'Omission' | 'Insertion' | 'Mispronunciation'
  syllables: SyllablePronunciationScore[]
}

export interface ProsodyFeedback {
  intonationIssues: string[]
  rhythmIssues: string[]
  overallProsodyScore: number
}

export interface PronunciationResult {
  accuracyScore: number
  fluencyScore: number
  completenessScore: number
  prosodyScore: number
  words: WordPronunciationScore[]
  prosodyFeedback: ProsodyFeedback
  durationMs: number
  wordsPerMinute: number
}
