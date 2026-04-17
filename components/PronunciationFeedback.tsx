'use client'
import { useState, useEffect, useRef, type ReactElement } from 'react'
import type { PronunciationResult, WordPronunciationScore } from '../lib/types'

interface AttemptSnapshot {
  overall: number
  accuracyScore: number
  fluencyScore: number
  prosodyScore: number
}

interface Props {
  result: PronunciationResult
  history: AttemptSnapshot[]
  attemptNumber: number
  onTryAgain: () => void
}

// ── Score colour helpers ───────────────────────────────────────────────────────

function scoreColor(s: number) {
  if (s >= 85) return 'text-green-500 dark:text-green-400'
  if (s >= 70) return 'text-amber-500 dark:text-amber-400'
  return 'text-red-500 dark:text-red-400'
}
function scoreBg(s: number) {
  if (s >= 85) return 'bg-green-500'
  if (s >= 70) return 'bg-amber-400'
  return 'bg-red-500'
}
function scoreRing(s: number) {
  if (s >= 85) return '#22c55e'
  if (s >= 70) return '#f59e0b'
  return '#ef4444'
}
function scoreLabel(s: number) {
  if (s >= 90) return 'Excellent'
  if (s >= 80) return 'Good'
  if (s >= 70) return 'Fair'
  if (s >= 55) return 'Needs work'
  return 'Keep going'
}
function wpmColor(wpm: number) {
  if (wpm >= 110 && wpm <= 170) return 'text-green-500 dark:text-green-400'
  if (wpm >= 80  && wpm <= 200) return 'text-amber-500 dark:text-amber-400'
  return 'text-red-500 dark:text-red-400'
}

// ── Score bar metadata ────────────────────────────────────────────────────────
// Plain-language labels and tips for second-language learners.

interface ScoreMeta {
  label: string
  icon: ReactElement
  what: string     // one-line plain description shown when expanded
  tips: string[]   // index 0=excellent … 3=poor
}

const SCORE_META: Record<string, ScoreMeta> = {
  Accuracy: {
    label: 'Accuracy',
    icon: (
      <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
      </svg>
    ),
    what: 'How clearly you said each sound',
    tips: [
      'Your sounds are very clear — great job!',
      'Most sounds are good. Tap the words below to see which syllables need work.',
      'Some sounds need attention. Try saying each word slowly, one syllable at a time.',
      'Focus on one word at a time. Say it out loud a few times before recording.',
    ],
  },
  Fluency: {
    label: 'Fluency',
    icon: (
      <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>
      </svg>
    ),
    what: 'How smoothly you spoke without stopping or hesitating',
    tips: [
      'Very smooth! You spoke without hesitation.',
      'Pretty smooth. Try to keep going even when unsure of a word.',
      'There were some pauses. Try reading the sentence slowly, then a little faster.',
      'Break the sentence into 2–3 word chunks. Practice each part, then put them together.',
    ],
  },
  'Words Said': {
    label: 'Words Said',
    icon: (
      <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
      </svg>
    ),
    what: 'How many words from the sentence you said',
    tips: [
      'You said every word — great!',
      'Nearly all words said. Check for any you may have skipped.',
      'A few words were missed. Try saying the full sentence slowly.',
      'Read the sentence aloud word by word before recording.',
    ],
  },
  'Rhythm & Tone': {
    label: 'Rhythm & Tone',
    icon: (
      <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
      </svg>
    ),
    what: 'How natural your stress and voice pitch sounded',
    tips: [
      'Your rhythm and pitch sound very natural!',
      'Good rhythm. Try to raise your voice a little on the most important word in each group.',
      'Try stressing the main words (shown in red above) a bit more, and let your voice rise and fall.',
      'Listen to the example audio first, then copy the rise and fall of the voice. Exaggerate it at first.',
    ],
  },
}

function getTipIndex(s: number) {
  if (s >= 85) return 0
  if (s >= 70) return 1
  if (s >= 55) return 2
  return 3
}

// ── Animated score bar with expandable tip ────────────────────────────────────

interface ScoreBarProps {
  metaKey: string
  score: number
  expanded: boolean
  onToggle: () => void
}

function ScoreBar({ metaKey, score, expanded, onToggle }: ScoreBarProps) {
  const barRef    = useRef<HTMLDivElement>(null)
  const hasRun    = useRef(false)
  const meta      = SCORE_META[metaKey]

  useEffect(() => {
    if (!barRef.current || hasRun.current) return
    hasRun.current = true
    let start: number | null = null
    function step(ts: number) {
      if (!start) start = ts
      const t = Math.min((ts - start) / 700, 1)
      const e = 1 - Math.pow(1 - t, 3)
      if (barRef.current) barRef.current.style.width = `${Math.round(e * score)}%`
      if (t < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }, [score])

  return (
    <div className="space-y-1.5">
      <button
        onClick={onToggle}
        className={`w-full text-left rounded-xl px-2.5 py-2 -mx-2.5 transition-colors duration-150 ${
          expanded
            ? 'bg-indigo-100 dark:bg-zinc-700/60'
            : 'hover:bg-indigo-50 dark:hover:bg-zinc-700/40'
        }`}
        aria-expanded={expanded}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className={scoreColor(score)}>{meta.icon}</span>
            <span className="text-xs font-semibold text-indigo-700 dark:text-zinc-300">{meta.label}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="flex items-baseline gap-0.5">
              <span className={`text-sm font-bold tabular-nums ${scoreColor(score)}`}>{score}</span>
              <span className="text-[10px] text-indigo-300 dark:text-zinc-600">/100</span>
            </div>
            {/* Visible expand pill */}
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all duration-150 ${
              expanded
                ? 'bg-indigo-600 text-white'
                : 'bg-indigo-200 dark:bg-zinc-600 text-indigo-600 dark:text-zinc-300'
            }`}>
              {expanded ? 'less' : 'tips'}
              <svg
                className={`w-2.5 h-2.5 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
                viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
              >
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </span>
          </div>
        </div>
        <div className="h-2 mt-1.5 bg-indigo-100 dark:bg-zinc-700 rounded-full overflow-hidden">
          <div ref={barRef} className={`h-full rounded-full ${scoreBg(score)}`} style={{ width: '0%' }} />
        </div>
        <p className={`text-[10px] font-medium mt-1 ${scoreColor(score)}`}>{scoreLabel(score)}</p>
      </button>

      {expanded && (
        <div className="px-3 py-2.5 rounded-xl bg-white dark:bg-zinc-900 ring-1 ring-indigo-100 dark:ring-zinc-700 space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-wide text-indigo-400 dark:text-zinc-500">{meta.what}</p>
          <p className="text-xs text-indigo-700 dark:text-zinc-300 leading-relaxed">{meta.tips[getTipIndex(score)]}</p>
        </div>
      )}
    </div>
  )
}

// ── Word detail card ──────────────────────────────────────────────────────────

function wordErrorLabel(w: WordPronunciationScore): { text: string; color: string } {
  if (w.errorType === 'Omission')         return { text: 'You skipped this word',  color: 'text-amber-600 dark:text-amber-400' }
  if (w.errorType === 'Mispronunciation') return { text: 'The sounds are a bit off', color: 'text-red-600 dark:text-red-400' }
  return { text: 'Needs a little more work', color: 'text-amber-600 dark:text-amber-400' }
}

function wordTip(w: WordPronunciationScore): string {
  if (w.errorType === 'Omission')
    return `You didn't say "${w.word}". Make sure to say every word in the sentence, even small ones.`
  if (w.errorType === 'Mispronunciation')
    return `Try saying "${w.word}" slowly, syllable by syllable. Listen to the example audio, then record again.`
  return `Practice saying "${w.word}" a few times on its own, then say the whole sentence.`
}

interface WordDetailCardProps {
  w: WordPronunciationScore
  onClose: () => void
}

function WordDetailCard({ w, onClose }: WordDetailCardProps) {
  const { text: errText, color: errColor } = wordErrorLabel(w)
  const tip = wordTip(w)

  // Which syllable did the speaker stress most?
  const mostStressedSyl = w.syllables.length > 0
    ? w.syllables.reduce((best, s) => s.stress > best.stress ? s : best, w.syllables[0])
    : null

  return (
    <div className="mt-2 p-3.5 rounded-2xl bg-white dark:bg-zinc-900 ring-1 ring-indigo-200 dark:ring-zinc-700 space-y-3">

      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <p
            className="text-xl font-black text-indigo-900 dark:text-zinc-100 tracking-tight"
            style={{ fontFamily: "'Lora', serif" }}
          >
            {w.word}
          </p>
          <p className={`text-xs font-semibold mt-0.5 ${errColor}`}>{errText}</p>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-indigo-300 dark:text-zinc-600 hover:bg-indigo-50 dark:hover:bg-zinc-800 transition-colors shrink-0"
          aria-label="Close word detail"
        >
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>

      {/* Syllable breakdown */}
      {w.syllables.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-wide text-indigo-400 dark:text-zinc-500">
            Syllable by syllable
          </p>
          <div className="flex gap-3 flex-wrap">
            {w.syllables.map((syl, i) => {
              // stress: 0=none, 1=secondary, 2=primary (from Azure)
              const isPrimary   = syl.stress >= 2
              const isSecondary = syl.stress === 1
              return (
                <div key={i} className="flex flex-col items-center gap-1.5 min-w-8">
                  {/* Stress indicator badge */}
                  <div className="flex items-center justify-center h-4">
                    {isPrimary && (
                      <span className="text-[8px] font-bold uppercase tracking-widest text-indigo-400 dark:text-zinc-500">stress</span>
                    )}
                    {isSecondary && (
                      <span className="text-[8px] text-indigo-300 dark:text-zinc-600">·</span>
                    )}
                  </div>
                  {/* Syllable text — big if stressed */}
                  <span
                    className={`font-bold tracking-tight leading-none ${scoreColor(syl.accuracyScore)} ${
                      isPrimary ? 'text-lg' : isSecondary ? 'text-sm' : 'text-xs opacity-70'
                    }`}
                    style={{ fontFamily: "'Lora', serif" }}
                  >
                    {isPrimary ? syl.syllable.toUpperCase() : syl.syllable.toLowerCase()}
                  </span>
                  {/* Accuracy bar */}
                  <div className="w-full h-1.5 bg-indigo-100 dark:bg-zinc-700 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${scoreBg(syl.accuracyScore)}`}
                      style={{ width: `${syl.accuracyScore}%` }}
                    />
                  </div>
                  <span className={`text-[9px] tabular-nums font-medium ${scoreColor(syl.accuracyScore)}`}>
                    {syl.accuracyScore}
                  </span>
                </div>
              )
            })}
          </div>

          {/* Stress note */}
          {mostStressedSyl && mostStressedSyl.stress >= 2 && (
            <p className="text-[10px] text-indigo-400 dark:text-zinc-500">
              Stress heard on:{' '}
              <strong className="text-indigo-600 dark:text-zinc-300 font-bold">
                {mostStressedSyl.syllable.toUpperCase()}
              </strong>
            </p>
          )}
        </div>
      )}

      {/* Practice tip */}
      <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-indigo-50 dark:bg-zinc-800 ring-1 ring-indigo-100 dark:ring-zinc-700">
        <svg className="w-3.5 h-3.5 mt-0.5 shrink-0 text-indigo-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
        <p className="text-xs text-indigo-700 dark:text-zinc-300 leading-relaxed">{tip}</p>
      </div>
    </div>
  )
}

// ── Simplify Azure prosody messages for learners ──────────────────────────────

function simplifyIssue(issue: string): string {
  if (/monotone/i.test(issue))
    return 'Your voice sounds a little flat. Try making it go up and down more as you speak — like a question or an exciting sentence.'
  if (/natural pause was missing/i.test(issue))
    return 'A short pause was missing. Try reading the sentence a little more slowly and breathe naturally between groups of words.'
  if (/unexpected pause/i.test(issue))
    return 'There was an extra pause where the sentence should flow together. Try keeping words connected in one breath.'
  if (/Unexpected stress on/i.test(issue))
    return issue.replace('Unexpected stress on', 'You may have stressed the wrong word:')
  return issue
}

// ── Main component ────────────────────────────────────────────────────────────

export default function PronunciationFeedback({ result, history, attemptNumber, onTryAgain }: Props) {
  const [expandedScore,       setExpandedScore]       = useState<string | null>(null)
  const [selectedProblemWord, setSelectedProblemWord] = useState<WordPronunciationScore | null>(null)

  const overall      = Math.round(
    (result.accuracyScore + result.fluencyScore + result.completenessScore + result.prosodyScore) / 4,
  )
  const circumference = 2 * Math.PI * 38
  const dashArray     = `${(overall / 100) * circumference} ${circumference}`

  const durationSec   = (result.durationMs / 1000).toFixed(1)
  const wordCount     = result.words.filter(w => w.errorType !== 'Insertion').length
  const hasProsody    = result.prosodyFeedback.intonationIssues.length > 0 || result.prosodyFeedback.rhythmIssues.length > 0
  const mispronounced = result.words.filter(w => w.errorType === 'Mispronunciation' || w.accuracyScore < 70)
  const omitted       = result.words.filter(w => w.errorType === 'Omission')

  function toggleScore(key: string) {
    setExpandedScore(prev => prev === key ? null : key)
  }
  function toggleWord(w: WordPronunciationScore) {
    setSelectedProblemWord(prev => prev?.word === w.word ? null : w)
  }

  return (
    <div className="space-y-5">

      {/* ── Header: circular score + try again ───────────────────────── */}
      <div className="flex items-center gap-5">
        <div className="relative shrink-0 w-24 h-24">
          <svg viewBox="0 0 100 100" className="w-24 h-24 -rotate-90">
            <circle cx="50" cy="50" r="38" fill="none" stroke="currentColor"
              className="text-indigo-100 dark:text-zinc-700" strokeWidth="8"/>
            <circle cx="50" cy="50" r="38" fill="none"
              stroke={scoreRing(overall)} strokeWidth="8"
              strokeDasharray={dashArray} strokeLinecap="round"
              style={{ transition: 'stroke-dasharray 0.8s cubic-bezier(0.34,1.56,0.64,1)' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-2xl font-black tabular-nums leading-none ${scoreColor(overall)}`}>{overall}</span>
            <span className="text-[10px] text-indigo-400 dark:text-zinc-500 font-medium">/ 100</span>
          </div>
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-indigo-400 dark:text-zinc-500">
              Attempt {attemptNumber}
            </p>
            <p className={`text-lg font-bold leading-tight ${scoreColor(overall)}`}>{scoreLabel(overall)}</p>
          </div>
          <button
            onClick={onTryAgain}
            aria-label="Try again"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold ring-1 ring-indigo-200 dark:ring-zinc-600 text-indigo-700 dark:text-zinc-200 hover:bg-indigo-50 dark:hover:bg-zinc-800 transition-all duration-150 cursor-pointer"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-4.12"/>
            </svg>
            Try Again
          </button>
        </div>
      </div>

      {/* ── Score bars — tap to expand for tips ──────────────────────── */}
      <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-zinc-800/50 ring-1 ring-indigo-100 dark:ring-zinc-700 space-y-1">
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-indigo-400 dark:text-zinc-500 mb-3">
          Scores <span className="normal-case font-normal text-indigo-300 dark:text-zinc-600">— tap any score for tips</span>
        </p>
        <div className="grid grid-cols-2 gap-x-5 gap-y-4">
          <ScoreBar metaKey="Accuracy"      score={result.accuracyScore}     expanded={expandedScore === 'Accuracy'}      onToggle={() => toggleScore('Accuracy')} />
          <ScoreBar metaKey="Fluency"       score={result.fluencyScore}      expanded={expandedScore === 'Fluency'}       onToggle={() => toggleScore('Fluency')} />
          <ScoreBar metaKey="Words Said"    score={result.completenessScore} expanded={expandedScore === 'Words Said'}    onToggle={() => toggleScore('Words Said')} />
          <ScoreBar metaKey="Rhythm & Tone" score={result.prosodyScore}      expanded={expandedScore === 'Rhythm & Tone'} onToggle={() => toggleScore('Rhythm & Tone')} />
        </div>
      </div>

      {/* ── Speaking speed ────────────────────────────────────────────── */}
      <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-white dark:bg-zinc-800 ring-1 ring-indigo-100 dark:ring-zinc-700">
        <div className="flex items-center justify-center w-9 h-9 rounded-full bg-indigo-100 dark:bg-zinc-700 shrink-0">
          <svg className="w-4 h-4 text-indigo-500 dark:text-zinc-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
          </svg>
        </div>
        <div className="flex-1 text-sm">
          <span className="text-indigo-600 dark:text-zinc-300 font-medium">
            {wordCount} words · {durationSec}s
          </span>
          <span className={`ml-2 font-black text-base ${wpmColor(result.wordsPerMinute)}`}>
            {result.wordsPerMinute}
            <span className="text-xs font-medium ml-0.5">wpm</span>
          </span>
        </div>
        <span className="text-[10px] text-indigo-300 dark:text-zinc-600 text-right leading-tight shrink-0">
          Natural:<br/>130–150
        </span>
      </div>

      {/* ── Pitch & Pauses (intonation / rhythm issues) ───────────────── */}
      {hasProsody && (
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-indigo-400 dark:text-zinc-500">
            Pitch &amp; Pauses
          </p>
          <div className="space-y-2">
            {result.prosodyFeedback.intonationIssues.map((issue, i) => (
              <div key={i} className="flex items-start gap-3 px-3.5 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/20 ring-1 ring-amber-200 dark:ring-amber-900/40">
                <svg className="w-4 h-4 mt-0.5 shrink-0 text-amber-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
                </svg>
                <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">{simplifyIssue(issue)}</p>
              </div>
            ))}
            {result.prosodyFeedback.rhythmIssues.map((issue, i) => (
              <div key={i} className="flex items-start gap-3 px-3.5 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/20 ring-1 ring-amber-200 dark:ring-amber-900/40">
                <svg className="w-4 h-4 mt-0.5 shrink-0 text-amber-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>
                </svg>
                <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">{simplifyIssue(issue)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Words to work on — clickable chips ───────────────────────── */}
      {(mispronounced.length > 0 || omitted.length > 0) && (
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-indigo-400 dark:text-zinc-500">
            Words to Work On{' '}
            <span className="normal-case font-normal text-indigo-300 dark:text-zinc-600">— tap a word for details</span>
          </p>

          <div className="flex flex-wrap gap-2">
            {mispronounced.map((w, i) => {
              const isSelected = selectedProblemWord?.word === w.word
              return (
                <button
                  key={i}
                  onClick={() => toggleWord(w)}
                  aria-expanded={isSelected}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold ring-1 transition-all duration-150 cursor-pointer ${
                    isSelected
                      ? 'bg-red-500 text-white ring-red-500 shadow-md shadow-red-500/20 scale-105'
                      : 'bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400 ring-red-200 dark:ring-red-900/50 hover:bg-red-100 dark:hover:bg-red-950/50'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isSelected ? 'bg-white' : 'bg-red-500'}`}/>
                  {w.word}
                  <span className={`tabular-nums ${isSelected ? 'opacity-80' : 'opacity-60'}`}>{w.accuracyScore}</span>
                </button>
              )
            })}
            {omitted.map((w, i) => {
              const isSelected = selectedProblemWord?.word === w.word
              return (
                <button
                  key={i}
                  onClick={() => toggleWord(w)}
                  aria-expanded={isSelected}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold ring-1 transition-all duration-150 cursor-pointer ${
                    isSelected
                      ? 'bg-amber-400 text-white ring-amber-400 shadow-md shadow-amber-400/20 scale-105'
                      : 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 ring-amber-200 dark:ring-amber-900/50 hover:bg-amber-100 dark:hover:bg-amber-950/50'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isSelected ? 'bg-white' : 'bg-amber-400'}`}/>
                  {w.word}
                  <span className={`${isSelected ? 'opacity-80' : 'opacity-60'}`}>skipped</span>
                </button>
              )
            })}
          </div>

          {/* Word detail card — inline, appears on tap */}
          {selectedProblemWord && (
            <WordDetailCard
              w={selectedProblemWord}
              onClose={() => setSelectedProblemWord(null)}
            />
          )}
        </div>
      )}

      {/* ── Attempt history ───────────────────────────────────────────── */}
      {history.length > 1 && (
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-indigo-400 dark:text-zinc-500">
            Progress
          </p>
          <div className="flex items-end gap-2">
            {history.map((h, i) => {
              const avg      = Math.round((h.accuracyScore + h.fluencyScore + h.prosodyScore) / 3)
              const isLatest = i === history.length - 1
              return (
                <div
                  key={i}
                  className={`flex flex-col items-center gap-1 px-3 py-2.5 rounded-xl text-xs ring-1 transition-all ${
                    isLatest
                      ? 'bg-indigo-600 dark:bg-indigo-600 text-white ring-indigo-600 scale-105 shadow-md shadow-indigo-500/20'
                      : 'bg-white dark:bg-zinc-800 text-indigo-600 dark:text-zinc-400 ring-indigo-200 dark:ring-zinc-700'
                  }`}
                >
                  <span className="font-semibold opacity-70">#{i + 1}</span>
                  <span className={`font-black text-sm tabular-nums ${isLatest ? 'text-white' : scoreColor(avg)}`}>
                    {avg}
                  </span>
                </div>
              )
            })}

            {(() => {
              const prev = Math.round((history[history.length - 2].accuracyScore + history[history.length - 2].fluencyScore + history[history.length - 2].prosodyScore) / 3)
              const curr = Math.round((history[history.length - 1].accuracyScore + history[history.length - 1].fluencyScore + history[history.length - 1].prosodyScore) / 3)
              const diff = curr - prev
              if (diff === 0) return null
              return (
                <div className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold ring-1 ml-1 ${
                  diff > 0
                    ? 'bg-green-50 dark:bg-green-950/30 text-green-600 dark:text-green-400 ring-green-200 dark:ring-green-900/40'
                    : 'bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 ring-red-200 dark:ring-red-900/40'
                }`}>
                  {diff > 0
                    ? <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="18 15 12 9 6 15"/></svg>
                    : <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
                  }
                  {diff > 0 ? `+${diff}` : diff}
                </div>
              )
            })()}
          </div>
        </div>
      )}

    </div>
  )
}

export type { AttemptSnapshot }
