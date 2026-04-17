import { AnalysisResult, ClauseData, WordData, SyllableData } from './types'

// eslint-disable-next-line @typescript-eslint/no-require-imports
const cmuDict: Record<string, string> = require('cmu-pronouncing-dictionary').dictionary

// ─── Contraction maps ───────────────────────────────────────────────────────

const EXPAND_MAP: [RegExp, string][] = [
  // Pronoun + be/have/will/would
  [/\bi'm\b/gi, 'I am'],
  [/\bi'll\b/gi, 'I will'],
  [/\bi've\b/gi, 'I have'],
  [/\bi'd\b/gi, 'I would'],
  [/\bhe'll\b/gi, 'he will'],
  [/\bshe'll\b/gi, 'she will'],
  [/\bit'll\b/gi, 'it will'],
  [/\bwe'll\b/gi, 'we will'],
  [/\bthey'll\b/gi, 'they will'],
  [/\byou'll\b/gi, 'you will'],
  [/\bhe's\b/gi, 'he is'],
  [/\bshe's\b/gi, 'she is'],
  [/\bit's\b/gi, 'it is'],
  [/\bhe'd\b/gi, 'he would'],
  [/\bshe'd\b/gi, 'she would'],
  [/\bit'd\b/gi, 'it would'],
  [/\bwe're\b/gi, 'we are'],
  [/\bthey're\b/gi, 'they are'],
  [/\byou're\b/gi, 'you are'],
  [/\bwe've\b/gi, 'we have'],
  [/\bthey've\b/gi, 'they have'],
  [/\byou've\b/gi, 'you have'],
  [/\bwe'd\b/gi, 'we would'],
  [/\bthey'd\b/gi, 'they would'],
  [/\byou'd\b/gi, 'you would'],
  // there / that / what / who / where / when / how / here / let
  [/\bthere's\b/gi, 'there is'],
  [/\bthere'd\b/gi, 'there would'],
  [/\bthat's\b/gi, 'that is'],
  [/\bthat'd\b/gi, 'that would'],
  [/\bwhat's\b/gi, 'what is'],
  [/\bwhat'd\b/gi, 'what would'],
  [/\bwho's\b/gi, 'who is'],
  [/\bwho'd\b/gi, 'who would'],
  [/\bwho've\b/gi, 'who have'],
  [/\bwho'll\b/gi, 'who will'],
  [/\bwhat'll\b/gi, 'what will'],
  [/\bthere'll\b/gi, 'there will'],
  [/\bthat'll\b/gi, 'that will'],
  [/\bwhere's\b/gi, 'where is'],
  [/\bwhere'd\b/gi, 'where would'],
  [/\bwhen's\b/gi, 'when is'],
  [/\bhow's\b/gi, 'how is'],
  [/\bhere's\b/gi, 'here is'],
  [/\blet's\b/gi, 'let us'],
  // Negative contractions
  [/\bwon't\b/gi, 'will not'],
  [/\bcan't\b/gi, 'cannot'],
  [/\bcannot\b/gi, 'cannot'],
  [/\bdon't\b/gi, 'do not'],
  [/\bdoesn't\b/gi, 'does not'],
  [/\bdidn't\b/gi, 'did not'],
  [/\bisn't\b/gi, 'is not'],
  [/\baren't\b/gi, 'are not'],
  [/\bwasn't\b/gi, 'was not'],
  [/\bweren't\b/gi, 'were not'],
  [/\bhadn't\b/gi, 'had not'],
  [/\bhasn't\b/gi, 'has not'],
  [/\bhaven't\b/gi, 'have not'],
  [/\bcouldn't\b/gi, 'could not'],
  [/\bwouldn't\b/gi, 'would not'],
  [/\bshouldn't\b/gi, 'should not'],
  [/\bmustn't\b/gi, 'must not'],
  [/\bneedn't\b/gi, 'need not'],
  [/\bshan't\b/gi, 'shall not'],
  [/\bmightn't\b/gi, 'might not'],
  [/\boughtn't\b/gi, 'ought not'],
  [/\bdaren't\b/gi, 'dare not'],
  // Reduced forms
  [/\bgonna\b/gi, 'going to'],
  [/\bwanna\b/gi, 'want to'],
  [/\bhafta\b/gi, 'have to'],
  [/\bgotta\b/gi, 'got to'],
  [/\bkinda\b/gi, 'kind of'],
  [/\bsorta\b/gi, 'sort of'],
  [/\boutta\b/gi, 'out of'],
  [/\balotta\b/gi, 'a lot of'],
  [/\bcuppa\b/gi, 'cup of'],
]

const CONTRACT_MAP: [RegExp, string | ((...args: any[]) => string)][] = [
  // Pronoun + be
  [/\bI am\b/gi, "I'm"],
  [/\bI will\b/gi, "I'll"],
  [/\bI have\b/gi, "I've"],
  [/\bI would\b/gi, "I'd"],
  [/\bI had\b/gi, "I'd"],
  [/\bhe will\b/gi, "he'll"],
  [/\bshe will\b/gi, "she'll"],
  [/\bit will\b/gi, "it'll"],
  [/\bwe will\b/gi, "we'll"],
  [/\bthey will\b/gi, "they'll"],
  [/\byou will\b/gi, "you'll"],
  [/\bhe is\b/gi, "he's"],
  [/\bhe has\b/gi, "he's"],
  [/\bhe would\b/gi, "he'd"],
  [/\bhe had\b/gi, "he'd"],
  [/\bshe is\b/gi, "she's"],
  [/\bshe has\b/gi, "she's"],
  [/\bshe would\b/gi, "she'd"],
  [/\bshe had\b/gi, "she'd"],
  [/\bit is\b/gi, "it's"],
  [/\bit has\b/gi, "it's"],
  [/\bit would\b/gi, "it'd"],
  [/\bwe are\b/gi, "we're"],
  [/\bwe have\b/gi, "we've"],
  [/\bwe would\b/gi, "we'd"],
  [/\bwe had\b/gi, "we'd"],
  [/\bthey are\b/gi, "they're"],
  [/\bthey have\b/gi, "they've"],
  [/\bthey would\b/gi, "they'd"],
  [/\bthey had\b/gi, "they'd"],
  [/\byou are\b/gi, "you're"],
  [/\byou have\b/gi, "you've"],
  [/\byou would\b/gi, "you'd"],
  [/\byou had\b/gi, "you'd"],
  // there / that / what / who / let
  [/\bthere is\b/gi, "there's"],
  [/\bthere has\b/gi, "there's"],
  [/\bthat is\b/gi, "that's"],
  [/\bthat has\b/gi, "that's"],
  [/\bwhat is\b/gi, "what's"],
  [/\bwho is\b/gi, "who's"],
  [/\bwho has\b/gi, "who's"],
  [/\bwho will\b/gi, "who'll"],
  [/\bwhat will\b/gi, "what'll"],
  [/\bthere will\b/gi, "there'll"],
  [/\bthat will\b/gi, "that'll"],
  [/\blet us\b/gi, "let's"],
  // Negative contractions
  [/\bdo not\b/gi, "don't"],
  [/\bdoes not\b/gi, "doesn't"],
  [/\bdid not\b/gi, "didn't"],
  [/\bwill not\b/gi, "won't"],
  [/\bcannot\b/gi, "can't"],
  [/\bis not\b/gi, "isn't"],
  [/\bare not\b/gi, "aren't"],
  [/\bwas not\b/gi, "wasn't"],
  [/\bwere not\b/gi, "weren't"],
  [/\bhave not\b/gi, "haven't"],
  [/\bhas not\b/gi, "hasn't"],
  [/\bhad not\b/gi, "hadn't"],
  [/\bcould not\b/gi, "couldn't"],
  [/\bwould not\b/gi, "wouldn't"],
  [/\bshould not\b/gi, "shouldn't"],
  [/\bmust not\b/gi, "mustn't"],
  [/\bneed not\b/gi, "needn't"],
  [/\bshall not\b/gi, "shan't"],
  [/\bmight not\b/gi, "mightn't"],
  [/\bought not\b/gi, "oughtn't"],
  [/\bdare not\b/gi, "daren't"],
  // Reduced forms
  [/\bgoing to ([a-z])/gi, (_, v) => `gonna ${v}`],
  [/\bwant to ([a-z])/gi, (_, v) => `wanna ${v}`],
  [/\bhave to ([a-z])/gi, (_, v) => `hafta ${v}`],
  [/\bgot to ([a-z])/gi, (_, v) => `gotta ${v}`],
  [/\bkind of\b/gi, "kinda"],
  [/\bsort of\b/gi, "sorta"],
  [/\bout of\b/gi, "outta"],
]

export function expandContractions(s: string): string {
  let r = s
  for (const [re, rep] of EXPAND_MAP) r = r.replace(re, rep as string)
  return r
}

export function contractSpeech(s: string): string {
  let r = s
  for (const [re, rep] of CONTRACT_MAP) r = r.replace(re as any, rep as any)
  return r
}

// ─── Syllabification: CMU Pronouncing Dictionary + rule-based fallback ───────

function syllabifyRuleBased(word: string): string[] {
  // Simple rule-based syllabification for unknown words
  const vowels = 'aeiouAEIOU'
  const w = word.toLowerCase()
  
  if (w.length <= 3) return [w]
  
  const syllables: string[] = []
  let current = ''
  
  for (let i = 0; i < w.length; i++) {
    current += w[i]
    const isVowel = vowels.includes(w[i])
    const nextIsVowel = i + 1 < w.length && vowels.includes(w[i + 1])
    const nextNextIsVowel = i + 2 < w.length && vowels.includes(w[i + 2])
    
    if (isVowel && !nextIsVowel && nextNextIsVowel && current.length > 1) {
      syllables.push(current)
      current = ''
    } else if (!isVowel && nextIsVowel && current.length > 2) {
      syllables.push(current.slice(0, -1))
      current = current.slice(-1)
    }
  }
  if (current) syllables.push(current)
  
  return syllables.length > 0 ? syllables : [w]
}

function splitWordByCount(word: string, count: number): string[] {
  if (count <= 1) return [word]
  const result: string[] = []
  const baseLen = Math.floor(word.length / count)
  let extra = word.length % count
  let pos = 0
  for (let i = 0; i < count; i++) {
    const len = baseLen + (extra-- > 0 ? 1 : 0)
    result.push(word.slice(pos, pos + len) || word[word.length - 1])
    pos += len
  }
  return result
}

function cmuToSyllables(word: string, isContent: boolean): SyllableData[] | null {
  const entry = cmuDict[word.toLowerCase()]
  if (!entry) return null

  const phonemes = entry.split(' ')

  // Extract stress pattern from vowel nuclei (phonemes ending in 0, 1, or 2)
  const stressPattern: Array<'primary' | 'secondary' | 'none'> = []
  for (const p of phonemes) {
    const last = p[p.length - 1]
    if (last === '1') stressPattern.push('primary')
    else if (last === '2') stressPattern.push('secondary')
    else if (last === '0') stressPattern.push('none')
  }

  const syllableCount = stressPattern.length
  if (syllableCount === 0) return [{ text: word, stress: isContent ? 'primary' : 'none' }]

  // Use rule-based text splits when count matches, otherwise proportional character split
  const ruleSplits = syllabifyRuleBased(word.toLowerCase())
  const textSplits = ruleSplits.length === syllableCount
    ? ruleSplits
    : splitWordByCount(word.toLowerCase(), syllableCount)

  return textSplits.map((text, i) => ({
    text,
    stress: (isContent ? stressPattern[i] : 'none') as SyllableData['stress'],
  }))
}

function getSyllables(word: string, isContent: boolean): SyllableData[] {
  const key = word.toLowerCase()

  // CMU Pronouncing Dictionary — covers ~134,000 English words
  const cmuResult = cmuToSyllables(key, isContent)
  if (cmuResult) return cmuResult

  // Handle common suffixes for unknown words
  const raw = syllabifyRuleBased(key)
  
  if (!isContent) {
    return raw.map(s => ({ text: s, stress: 'none' as const }))
  }
  
  if (raw.length === 1) {
    return [{ text: raw[0], stress: 'primary' }]
  }
  
  // For 2-syllable content words: stress first syllable (noun/adj default)
  // -ing words: stress the root
  if (key.endsWith('ing') && raw.length === 2) {
    return [{ text: raw[0], stress: 'primary' }, { text: raw[1], stress: 'none' }]
  }
  if (key.endsWith('ing') && raw.length === 3) {
    return [{ text: raw[0], stress: 'primary' }, { text: raw[1], stress: 'none' }, { text: raw[2], stress: 'none' }]
  }
  
  // -ed, -er, -ly, -ness, -ful, -less → stress root (first)
  const unstressedSuffixes = ['ed', 'er', 'ly', 'ness', 'ful', 'less', 'ment', 'tion', 'sion']
  const hasSuffix = unstressedSuffixes.some(s => key.endsWith(s))
  
  if (raw.length === 2) {
    return [{ text: raw[0], stress: 'primary' }, { text: raw[1], stress: 'none' }]
  }
  
  if (raw.length === 3) {
    // -tion/-sion words: stress 2nd-to-last
    if (key.endsWith('tion') || key.endsWith('sion')) {
      return [
        { text: raw[0], stress: 'secondary' },
        { text: raw[1], stress: 'primary' },
        { text: raw[2], stress: 'none' },
      ]
    }
    return [{ text: raw[0], stress: 'primary' }, { text: raw[1], stress: 'none' }, { text: raw[2], stress: 'none' }]
  }
  
  if (raw.length >= 4) {
    return raw.map((s, i) => ({
      text: s,
      stress: i === raw.length - 2 ? 'primary' : i === 0 ? 'secondary' : 'none',
    } as SyllableData))
  }
  
  return raw.map(s => ({ text: s, stress: 'none' as const }))
}

// ─── POS / stress classification ────────────────────────────────────────────

const FUNCTION_WORDS = new Set([
  'a','an','the',
  'i','me','my','we','us','our','you','your','he','him','his','she','her','it','its','they','them','their',
  'am','is','are','was','were','be','been','being',
  'have','has','had','do','does','did',
  'will','would','shall','should','may','might','can','could','must',
  "i'm","i'll","i've","i'd","he's","she's","it's","we're","they're","you're",
  "we've","they've","you've","we'd","they'd","you'd","he'd","she'd","it'd",
  "he'll","she'll","it'll","we'll","they'll","you'll","there'll","that'll",
  "there's","that's","here's","let's",
  "kinda","sorta","outta",
  'in','on','at','to','for','of','with','by','from','up','out','off',
  'and','but','or','so','yet','nor','if','as','than',
  'that','which','whose',
  'gonna','wanna','hafta','gotta',
  'there','here',
])

const NEGATIVE_CONTRACTIONS = new Set([
  "don't","doesn't","didn't","isn't","aren't","wasn't","weren't",
  "can't","won't","couldn't","wouldn't","shouldn't","haven't","hasn't","hadn't",
  "mustn't","needn't","shan't","mightn't","oughtn't","daren't",
  "cannot",
])

const WH_WORDS = new Set(['what','where','when','why','how','who','whom','whose','which'])

const SUBORDINATING_CONJUNCTIONS = new Set([
  'because','although','though','even','while','when','whenever','if','unless',
  'until','since','after','before','as','once','whereas','wherever','whether',
])

const COORDINATING_CONJUNCTIONS = new Set(['and','but','or','so','yet','nor','for'])

function classifyWord(word: string, index: number, tokens: string[]): {
  type: 'content' | 'function'
  pos: string
  stressReason: string
} {
  const lower = word.toLowerCase().replace(/[.,!?;:'"]/g, '')

  if (NEGATIVE_CONTRACTIONS.has(lower)) {
    return { type: 'content', pos: 'negative_auxiliary', stressReason: 'negative auxiliary — negation always stressed' }
  }

  if (WH_WORDS.has(lower)) {
    return { type: 'content', pos: 'wh_word', stressReason: 'wh- question word — always stressed' }
  }

  if (FUNCTION_WORDS.has(lower)) {
    // Special case: subordinating conjunctions that start a clause
    if (SUBORDINATING_CONJUNCTIONS.has(lower)) {
      return { type: 'function', pos: 'conjunction', stressReason: 'subordinating conjunction — function word' }
    }
    if (COORDINATING_CONJUNCTIONS.has(lower)) {
      return { type: 'function', pos: 'conjunction', stressReason: 'coordinating conjunction — function word' }
    }
    if (['a','an','the'].includes(lower)) {
      return { type: 'function', pos: 'article', stressReason: 'article — always unstressed' }
    }
    if (['i','me','my','we','us','our','you','your','he','him','his','she','her','it','its','they','them','their'].includes(lower)) {
      return { type: 'function', pos: 'pronoun', stressReason: 'personal/possessive pronoun — usually unstressed' }
    }
    if (['gonna','wanna','hafta','gotta'].includes(lower)) {
      return { type: 'function', pos: 'other', stressReason: 'reduced auxiliary — function word (but first syllable is stressed within the word)' }
    }
    if (lower.endsWith("'m") || lower.endsWith("'ll") || lower.endsWith("'ve") || lower.endsWith("'d") || lower.endsWith("'re") || lower.endsWith("'s")) {
      return { type: 'function', pos: 'pronoun', stressReason: 'contracted pronoun + auxiliary — function word' }
    }
    const auxList = ['am','is','are','was','were','be','been','being','have','has','had','do','does','did','will','would','shall','should','may','might','can','could','must']
    if (auxList.includes(lower)) {
      return { type: 'function', pos: 'auxiliary', stressReason: 'auxiliary verb — unstressed in neutral speech' }
    }
    const prepList = ['in','on','at','to','for','of','with','by','from']
    if (prepList.includes(lower)) {
      return { type: 'function', pos: 'preposition', stressReason: 'preposition — function word, unstressed' }
    }
    return { type: 'function', pos: 'other', stressReason: 'function word — unstressed' }
  }

  // Detect -ly adverbs
  if (lower.endsWith('ly') && lower.length > 3) {
    return { type: 'content', pos: 'adverb', stressReason: 'adverb (-ly) — content word, stressed' }
  }

  // Detect -ing (gerund/participle = content)
  if (lower.endsWith('ing') && lower.length > 4) {
    return { type: 'content', pos: 'main_verb', stressReason: 'verb (-ing form) — content word, stressed' }
  }

  // Detect -ed past tense
  if (lower.endsWith('ed') && lower.length > 3) {
    return { type: 'content', pos: 'main_verb', stressReason: 'verb (past tense) — content word, stressed' }
  }

  // Known adjectives (short/irregular forms suffixes won't catch)
  const KNOWN_ADJECTIVES = new Set([
    'new','old','big','small','large','short','tall','long','high','low','wide','thick','thin',
    'good','bad','great','hot','cold','warm','cool','dark','light','bright','loud','soft','hard',
    'fast','slow','rich','poor','free','full','fresh','clean','dirty','safe','sick',
    'glad','sad','mad','bold','brave','calm','dear','fair','fine','firm','flat','fond',
    'kind','mild','neat','nice','odd','plain','proud','pure','rare','raw','real','rude',
    'sharp','shy','slim','smart','sore','sure','sweet','tame','tidy','tight','tired',
    'tough','true','vain','vast','weak','wild','wise','worn','wrong','young','far','near',
    'next','last','own','same','else','red','blue','green','black','white','yellow','pink',
    'grey','gray','brown','purple','orange',
  ])
  if (KNOWN_ADJECTIVES.has(lower)) {
    return { type: 'content', pos: 'adjective', stressReason: 'adjective — content word, stressed' }
  }

  // Common adjective suffixes
  const adjSuffixes = ['ful','less','ous','ious','eous','ical','ive','ative','ible','able','ish']
  if (adjSuffixes.some(s => lower.endsWith(s)) && lower.length > 4) {
    return { type: 'content', pos: 'adjective', stressReason: 'adjective — content word, stressed' }
  }

  // Known verbs (base forms that -ing/-ed won't catch)
  const KNOWN_VERBS = new Set([
    'go','get','give','take','come','see','know','think','say','tell','ask','make','put',
    'buy','sell','pay','try','use','let','run','sit','stand','walk','talk','speak','read',
    'write','eat','drink','sleep','wake','feel','find','keep','hold','turn','move','play',
    'work','help','call','leave','live','love','like','want','need','show','start','stop',
    'open','close','stay','change','learn','teach','bring','send','meet','hear','lose',
    'win','set','cut','hit','break','build','catch','drive','fall','fly','grow','hang',
    'jump','kick','lead','lift','miss','pick','pull','push','reach','ride','rise',
    'save','sing','swim','throw','touch','visit','wash','wear','wish','add','allow','begin',
    'carry','choose','cover','create','deal','draw','drop','end','enter','expect','explain',
    'follow','forget','happen','hope','include','increase','join','kill','matter','mean',
    'offer','pass','plan','press','produce','prove','remember','remove','replace',
    'return','seem','serve','share','smile','spend','spread','suggest','support','surprise',
    'understand','wait','watch','wonder','become','decide','describe','enjoy','exist',
    'fail','finish','form','identify','imagine','indicate','inform','introduce',
    'look','manage','notice','obtain','occur','perform','prepare','prevent','provide',
    'realise','realize','receive','recognise','recognize','reduce','report','require',
    'result','reveal','speak','speak','travel','treat','type',
  ])
  if (KNOWN_VERBS.has(lower)) {
    return { type: 'content', pos: 'main_verb', stressReason: 'verb — content word, stressed' }
  }

  // Noun suffixes for remaining unknowns
  const nounSuffixes = ['tion','sion','ment','ness','ity','ety','ance','ence','ist','ism','age','ure']
  if (nounSuffixes.some(s => lower.endsWith(s)) && lower.length > 3) {
    return { type: 'content', pos: 'noun', stressReason: 'noun — content word, stressed' }
  }

  return { type: 'content', pos: 'noun', stressReason: 'content word — stressed' }
}

// ─── Clause detection ────────────────────────────────────────────────────────

function splitIntoClauses(tokens: string[]): string[][] {
  const clauses: string[][] = []
  let current: string[] = []

  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i].toLowerCase().replace(/[.,!?;:]/g, '')
    current.push(tokens[i])

    const endsWithPunct = /[,;]$/.test(tokens[i])
    const hasMore = i < tokens.length - 1
    const nextWord = tokens[i + 1]?.toLowerCase().replace(/[.,!?;:]/g, '')
    const isSubConj = SUBORDINATING_CONJUNCTIONS.has(w)
    const isCoordConj = COORDINATING_CONJUNCTIONS.has(w)
    const isSubConjNext = hasMore && SUBORDINATING_CONJUNCTIONS.has(nextWord)
    const isCoordConjNext = hasMore && COORDINATING_CONJUNCTIONS.has(nextWord)

    // Split after comma/semicolon followed by any conjunction
    if (endsWithPunct && (isSubConjNext || isCoordConjNext)) {
      clauses.push(current)
      current = []
      continue
    }

    // Split after any mid-sentence comma (≥ 3 words so far, more tokens remain)
    if (endsWithPunct && current.length >= 3 && hasMore) {
      clauses.push(current)
      current = []
      continue
    }

    // Split before a subordinating conjunction mid-sentence
    if (isSubConj && current.length > 1 && i > 0) {
      const withoutLast = current.slice(0, -1)
      if (withoutLast.length > 0) {
        clauses.push(withoutLast)
        current = [tokens[i]]
      }
      continue
    }

    // Split before a coordinating conjunction when the current clause has ≥ 3 words
    // (avoids splitting "bread and butter" while catching "She left and he stayed")
    if (isCoordConj && current.length >= 3 && i > 0) {
      clauses.push(current.slice(0, -1))
      current = [tokens[i]]
      continue
    }
  }

  if (current.length > 0) clauses.push(current)
  return clauses.filter(c => c.length > 0)
}

// ─── Intonation detection ───────────────────────────────────────────────────

function detectIntonation(tokens: string[], isLast: boolean): 'falling' | 'rising' | 'rising-falling' | 'level' {
  const sentence = tokens.join(' ')
  const lastPunct = sentence.trim().slice(-1)
  const firstWord = tokens[0]?.toLowerCase()

  if (lastPunct === '?') {
    // Wh- questions → falling
    if (WH_WORDS.has(firstWord)) return 'falling'
    return 'rising'
  }
  if (lastPunct === '!') return 'rising-falling'
  if (!isLast) return 'level'
  return 'falling'
}

// ─── Main analysis function ──────────────────────────────────────────────────

export function analyzeLocally(sentence: string, mode: 'full' | 'contracted'): AnalysisResult {
  // Stage 1: adjust for mode
  const adjusted = mode === 'contracted' ? contractSpeech(sentence) : expandContractions(sentence)

  // Tokenize (split on spaces, keep punctuation attached to words)
  const rawTokens = adjusted.trim().split(/\s+/).filter(Boolean)

  // Stage 2: split into clauses
  const clauseTokenGroups = splitIntoClauses(rawTokens)

  // Stage 3: classify each word and build result
  const clauses: ClauseData[] = clauseTokenGroups.map((clauseTokens, ci) => {
    const isLastClause = ci === clauseTokenGroups.length - 1

    const words: WordData[] = clauseTokens.map((token, ti) => {
      // Strip trailing punctuation for lookup but keep original
      const clean = token.replace(/[.,!?;:'"]+$/, '')
      const classification = classifyWord(clean, ti, clauseTokens.map(t => t.replace(/[.,!?;:'"]+$/, '')))

      const syllables = getSyllables(clean, classification.type === 'content')

      // Determine alternate form
      const expanded = expandContractions(clean)
      const contracted = contractSpeech(clean)
      const alternate = mode === 'contracted' ? expanded : contracted

      return {
        original: token,
        alternate: alternate !== clean ? alternate : token,
        type: classification.type,
        nuclear: false, // assigned below
        pos: classification.pos,
        stressReason: classification.stressReason,
        syllables,
      }
    })

    // Assign nuclear stress: last content word in clause
    let nuclearIdx = -1
    for (let i = words.length - 1; i >= 0; i--) {
      if (words[i].type === 'content') {
        nuclearIdx = i
        break
      }
    }
    if (nuclearIdx >= 0) {
      words[nuclearIdx] = { ...words[nuclearIdx], nuclear: true }
      // Nuclear word gets primary stress on its most stressed syllable (already set)
    }

    const intonation = detectIntonation(clauseTokens, isLastClause)

    return {
      text: clauseTokens.join(' '),
      intonation,
      words,
    }
  })

  return { mode, clauses }
}
