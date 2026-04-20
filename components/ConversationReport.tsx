import type { PronunciationResult } from '../lib/types'
import type { LanguageReport } from '../pages/api/conversation-report'

interface UserTurn {
  transcript: string
  wavBuffer: ArrayBuffer
  durationSeconds: number
}

interface Props {
  userTurns: UserTurn[]
  pronunciationResults: (PronunciationResult | null)[]
  languageReport: LanguageReport | null
  totalSpeakingSeconds: number
  isLoading: boolean
  onStartOver: () => void
}

function ScoreBar({ score, label }: { score: number; label: string }) {
  const color =
    score >= 80 ? 'bg-emerald-500' :
    score >= 60 ? 'bg-amber-400' :
    'bg-red-400'
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-zinc-500 dark:text-zinc-400">{label}</span>
        <span className="font-semibold text-zinc-700 dark:text-zinc-200 tabular-nums">{score}</span>
      </div>
      <div className="h-2 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-700 ${color}`} style={{ width: `${score}%` }} />
      </div>
    </div>
  )
}

function TurnMiniBar({ score, index }: { score: number | null; index: number }) {
  const color =
    score === null ? 'bg-zinc-300 dark:bg-zinc-700' :
    score >= 80    ? 'bg-emerald-400' :
    score >= 60    ? 'bg-amber-400' :
    'bg-red-400'
  const height = score === null ? 30 : Math.max(20, (score / 100) * 60)
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-[10px] text-zinc-400 dark:text-zinc-500 tabular-nums">{score ?? '–'}</span>
      <div className={`w-5 rounded-t-sm ${color}`} style={{ height }} title={`Turn ${index + 1}: ${score ?? 'N/A'}`} />
      <span className="text-[10px] text-zinc-400">{index + 1}</span>
    </div>
  )
}

export default function ConversationReport({
  userTurns,
  pronunciationResults,
  languageReport,
  totalSpeakingSeconds,
  isLoading,
  onStartOver,
}: Props) {
  const validResults = pronunciationResults.filter((r): r is PronunciationResult => r !== null)

  const avgAccuracy    = validResults.length ? Math.round(validResults.reduce((s, r) => s + r.accuracyScore,     0) / validResults.length) : 0
  const avgFluency     = validResults.length ? Math.round(validResults.reduce((s, r) => s + r.fluencyScore,      0) / validResults.length) : 0
  const avgProsody     = validResults.length ? Math.round(validResults.reduce((s, r) => s + r.prosodyScore,      0) / validResults.length) : 0
  const avgCompleteness = validResults.length ? Math.round(validResults.reduce((s, r) => s + r.completenessScore, 0) / validResults.length) : 0

  const avgWPM   = validResults.length ? Math.round(validResults.reduce((s, r) => s + r.wordsPerMinute, 0) / validResults.length) : 0
  const mins     = Math.floor(totalSpeakingSeconds / 60)
  const secs     = Math.round(totalSpeakingSeconds % 60)
  const timeStr  = `${mins}:${String(secs).padStart(2, '0')}`

  const rating = languageReport?.rating ?? 0
  const stars  = Array.from({ length: 5 }, (_, i) => i < rating)

  const turnScores = pronunciationResults.map(r =>
    r ? Math.round((r.accuracyScore + r.fluencyScore + r.prosodyScore) / 3) : null
  )

  // Worst words across all turns (accuracy < 70)
  const weakWords = validResults
    .flatMap(r => r.words)
    .filter(w => w.accuracyScore < 70 && w.errorType !== 'Insertion')
    .sort((a, b) => a.accuracyScore - b.accuracyScore)
    .slice(0, 6)

  if (isLoading) {
    return (
      <div className="flex flex-col items-center gap-5 py-16">
        <div className="flex items-end gap-1 h-10">
          {[0,1,2,3,4].map(i => (
            <div
              key={i}
              className="w-2 rounded-full bg-indigo-500 dark:bg-indigo-400"
              style={{ height: '100%', animation: `pulseBar 0.9s ease-in-out ${i * 0.15}s infinite alternate` }}
            />
          ))}
        </div>
        <p className="text-sm font-semibold text-indigo-700 dark:text-zinc-200">Analysing your conversation…</p>
        <p className="text-xs text-indigo-400 dark:text-zinc-500">This usually takes 10–15 seconds</p>
        <style>{`@keyframes pulseBar{from{transform:scaleY(0.2);opacity:0.5}to{transform:scaleY(1);opacity:1}}`}</style>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-linear-to-r from-indigo-50 to-violet-50 dark:from-indigo-950/30 dark:to-violet-950/30 rounded-2xl border border-indigo-200 dark:border-indigo-800/50 p-5">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-950/50 flex items-center justify-center text-xl">
            ✅
          </div>
          <div>
            <h2 className="text-base font-bold text-indigo-900 dark:text-white">Conversation Complete!</h2>
            <p className="text-xs text-indigo-400 dark:text-zinc-500">Here's your performance report</p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 mt-3">
          {[
            { label: 'Turns', value: userTurns.length },
            { label: 'Speaking time', value: timeStr },
            { label: 'Avg WPM', value: avgWPM || '—' },
          ].map(stat => (
            <div key={stat.label} className="bg-white/60 dark:bg-zinc-900/40 rounded-xl p-3 text-center">
              <p className="text-xl font-bold text-indigo-700 dark:text-indigo-300 tabular-nums">{stat.value}</p>
              <p className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Pronunciation scores */}
      {validResults.length > 0 && (
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-indigo-200 dark:border-zinc-700 p-5 space-y-4">
          <h3 className="text-sm font-bold text-indigo-900 dark:text-white flex items-center gap-2">
            <svg className="w-4 h-4 text-indigo-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
              <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
            </svg>
            Pronunciation Analysis
          </h3>

          <div className="space-y-3">
            <ScoreBar score={avgAccuracy}     label="Accuracy" />
            <ScoreBar score={avgFluency}      label="Fluency" />
            <ScoreBar score={avgProsody}      label="Prosody (stress & intonation)" />
            <ScoreBar score={avgCompleteness} label="Completeness" />
          </div>

          {/* Turn-by-turn bars */}
          {turnScores.length > 1 && (
            <div>
              <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-2">Turn-by-turn scores</p>
              <div className="flex items-end gap-1.5 flex-wrap">
                {turnScores.map((score, i) => (
                  <TurnMiniBar key={i} score={score} index={i} />
                ))}
              </div>
            </div>
          )}

          {/* Weak words */}
          {weakWords.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-2">Words to practise</p>
              <div className="flex flex-wrap gap-2">
                {weakWords.map((w, i) => (
                  <span key={i} className="px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/30 text-xs font-semibold text-red-700 dark:text-red-400 ring-1 ring-red-200 dark:ring-red-900">
                    {w.word} <span className="font-normal opacity-70">({w.accuracyScore})</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Language report */}
      {languageReport && (
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-indigo-200 dark:border-zinc-700 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-indigo-900 dark:text-white flex items-center gap-2">
              <svg className="w-4 h-4 text-indigo-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </svg>
              Language Feedback
            </h3>
            <div className="flex gap-0.5">
              {stars.map((filled, i) => (
                <svg key={i} className={`w-4 h-4 ${filled ? 'text-amber-400' : 'text-zinc-200 dark:text-zinc-700'}`} viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                </svg>
              ))}
            </div>
          </div>

          {/* Overall comment */}
          <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed bg-indigo-50 dark:bg-zinc-800/60 rounded-xl px-4 py-3">
            {languageReport.overallComment}
          </p>

          {/* Strengths */}
          {languageReport.strengths.length > 0 && (
            <div>
              <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wide mb-2">Strengths</p>
              <ul className="space-y-1.5">
                {languageReport.strengths.map((s, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                    <span className="text-emerald-500 mt-0.5 shrink-0">✓</span>
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Grammar issues */}
          {languageReport.grammarIssues.length > 0 && (
            <div>
              <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wide mb-2">Grammar</p>
              <div className="space-y-2.5">
                {languageReport.grammarIssues.map((issue, i) => (
                  <div key={i} className="rounded-xl bg-zinc-50 dark:bg-zinc-800/60 ring-1 ring-zinc-200 dark:ring-zinc-700 p-3 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs px-2 py-0.5 rounded bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400 line-through">
                        {issue.original}
                      </span>
                      <svg className="w-3 h-3 text-zinc-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                      <span className="text-xs px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 font-semibold">
                        {issue.corrected}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">{issue.explanation}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Vocabulary suggestions */}
          {languageReport.vocabularySuggestions.length > 0 && (
            <div>
              <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wide mb-2">More natural phrasing</p>
              <div className="space-y-2.5">
                {languageReport.vocabularySuggestions.map((sug, i) => (
                  <div key={i} className="rounded-xl bg-zinc-50 dark:bg-zinc-800/60 ring-1 ring-zinc-200 dark:ring-zinc-700 p-3 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400">
                        "{sug.original}"
                      </span>
                      <svg className="w-3 h-3 text-zinc-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                      <span className="text-xs px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-semibold">
                        "{sug.better}"
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">{sug.context}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Start over */}
      <button
        onClick={onStartOver}
        className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-500/20 active:scale-95 transition-all duration-150 cursor-pointer"
      >
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="1 4 1 10 7 10"/>
          <path d="M3.51 15a9 9 0 1 0 .49-4.12"/>
        </svg>
        Start New Conversation
      </button>
    </div>
  )
}
