import { useState, useRef, useEffect } from 'react'
import Head from 'next/head'
import { AnalysisResult, WordData, PronunciationResult } from '../lib/types'
import ClauseGroup from '../components/ClauseGroup'
import WordDetailPanel from '../components/WordDetailPanel'
import Legend from '../components/Legend'
import Toggle from '../components/Toggle'
import DrumBeat from '../components/DrumBeat'
import TTSControls from '../components/TTSControls'
import PronunciationRecorder from '../components/PronunciationRecorder'
import PronunciationFeedback, { AttemptSnapshot } from '../components/PronunciationFeedback'

export default function Home() {
  const [sentence, setSentence] = useState('')
  const [mode, setMode] = useState<'full' | 'contracted'>('full')
  const [darkMode, setDarkMode] = useState(false)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
  }, [darkMode])

  const [showClauses, setShowClauses] = useState(false)
  const [result, setResult] = useState<AnalysisResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedWord, setSelectedWord] = useState<WordData | null>(null)
  const [pronunciationResult, setPronunciationResult] = useState<PronunciationResult | null>(null)
  const [pronunciationHistory, setPronunciationHistory] = useState<AttemptSnapshot[]>([])
  const [attemptCount, setAttemptCount] = useState(0)
  const [listenOpen, setListenOpen] = useState(false)
  const [practiceOpen, setPracticeOpen] = useState(false)
  const displayRef = useRef<HTMLDivElement>(null)

  async function analyze(overrideSentence?: string, overrideMode?: 'full' | 'contracted') {
    const s = overrideSentence ?? sentence
    const m = overrideMode ?? mode
    if (!s.trim()) return

    setLoading(true)
    setError(null)
    setSelectedWord(null)
    setPronunciationResult(null)
    setPronunciationHistory([])
    setAttemptCount(0)

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sentence: s, mode: m }),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error ?? 'Analysis failed')
      }

      const data: AnalysisResult = await res.json()
      setResult(data)
    } catch (err: any) {
      setError(err.message ?? 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  async function handleModeToggle(contracted: boolean) {
    const newMode = contracted ? 'contracted' : 'full'
    setMode(newMode)
    if (result && sentence.trim()) {
      await analyze(sentence, newMode)
    }
  }

  function handleWordClick(word: WordData) {
    setSelectedWord((prev) =>
      prev?.original === word.original && prev?.pos === word.pos ? null : word
    )
  }

  function handlePronunciationResult(result: PronunciationResult, attemptNum: number) {
    setPronunciationResult(result)
    setAttemptCount(attemptNum)
    const snapshot: AttemptSnapshot = {
      overall: Math.round((result.accuracyScore + result.fluencyScore + result.completenessScore + result.prosodyScore) / 4),
      accuracyScore: result.accuracyScore,
      fluencyScore: result.fluencyScore,
      prosodyScore: result.prosodyScore,
    }
    setPronunciationHistory(h => [...h, snapshot])
  }

  function reset() {
    setSentence('')
    setResult(null)
    setError(null)
    setSelectedWord(null)
    setPronunciationResult(null)
    setPronunciationHistory([])
    setAttemptCount(0)
    setListenOpen(false)
    setPracticeOpen(false)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (e.metaKey || e.ctrlKey) analyze()
    }
  }

  return (
    <>
      <Head>
        <title>Intonify – English Stress & Intonation</title>
        <meta name="description" content="Learn English pronunciation through stress and intonation analysis" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,500;0,600;1,400&family=Poppins:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </Head>

      <div className="min-h-screen bg-indigo-50 dark:bg-zinc-950" style={{ fontFamily: "'Poppins', sans-serif" }}>
        {/* Header */}
        <header className="bg-white/90 dark:bg-zinc-900/95 backdrop-blur border-b border-indigo-200 dark:border-zinc-800 sticky top-0 z-40">
          <div className="max-w-3xl mx-auto px-5 py-4 flex items-center justify-between">
            <div>
              <h1 className="text-lg font-bold text-indigo-900 dark:text-white tracking-tight">
                Intonify
              </h1>
              <p className="text-xs text-indigo-400 dark:text-zinc-500 -mt-0.5">English stress & intonation</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-green-100 dark:bg-blue-950/60 text-green-700 dark:text-blue-400 border border-green-200 dark:border-blue-800/60">
                AI-Powered
              </span>
              <button
                onClick={() => setDarkMode((d) => !d)}
                className="p-2 rounded-lg text-indigo-400 dark:text-zinc-500 hover:bg-indigo-100 dark:hover:bg-zinc-800 transition-colors duration-200 cursor-pointer"
                title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {darkMode ? (
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 3a1 1 0 0 1 1 1v1a1 1 0 1 1-2 0V4a1 1 0 0 1 1-1zm0 15a1 1 0 0 1 1 1v1a1 1 0 1 1-2 0v-1a1 1 0 0 1 1-1zm9-6a1 1 0 0 1-1 1h-1a1 1 0 1 1 0-2h1a1 1 0 0 1 1 1zM4 12a1 1 0 0 1-1 1H2a1 1 0 1 1 0-2h1a1 1 0 0 1 1 1zm14.95-6.364a1 1 0 0 1 0 1.414l-.707.707a1 1 0 1 1-1.414-1.414l.707-.707a1 1 0 0 1 1.414 0zM6.757 17.657a1 1 0 0 1 0 1.414l-.707.707a1 1 0 1 1-1.414-1.414l.707-.707a1 1 0 0 1 1.414 0zm11.9 1.414a1 1 0 0 1-1.414 0l-.707-.707a1 1 0 1 1 1.414-1.414l.707.707a1 1 0 0 1 0 1.414zM6.757 6.343a1 1 0 0 1-1.414 0l-.707-.707A1 1 0 0 1 6.05 4.222l.707.707a1 1 0 0 1 0 1.414zM12 7a5 5 0 1 1 0 10A5 5 0 0 1 12 7z"/>
                  </svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/>
                  </svg>
                )}
              </button>
            </div>
          </div>
        </header>

        <main className="max-w-3xl mx-auto px-5 py-8 space-y-5">

          {/* Input Section */}
          <section className="bg-white dark:bg-zinc-900 rounded-2xl shadow-md border border-indigo-200 dark:border-zinc-700 p-6">
            <div className="flex items-center justify-between mb-3">
              <label className="text-sm font-semibold text-indigo-800 dark:text-zinc-100">
                Type or paste an English sentence
              </label>
              {(sentence || result) && (
                <button
                  onClick={reset}
                  className="flex items-center gap-1 text-xs text-indigo-400 dark:text-zinc-500 hover:text-red-500 dark:hover:text-red-400 transition-colors duration-150 cursor-pointer"
                  title="Reset"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
                    <path d="M3 3v5h5"/>
                  </svg>
                  Reset
                </button>
              )}
            </div>
            <textarea
              value={sentence}
              onChange={(e) => setSentence(e.target.value.replace(/[\r\n]+/g, ' ').slice(0, 400))}
              onKeyDown={handleKeyDown}
              placeholder="e.g. When she arrived, he left immediately."
              rows={3}
              maxLength={400}
              className="w-full resize-none rounded-xl border border-indigo-200 dark:border-zinc-700 bg-indigo-50 dark:bg-zinc-800 px-4 py-3 text-indigo-900 dark:text-zinc-100 text-base placeholder-indigo-300 dark:placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-blue-500 focus:border-transparent transition-all duration-200"
              style={{ fontFamily: "'Lora', serif" }}
            />
            <div className="mt-1 flex justify-end">
              <span className={`text-xs tabular-nums ${sentence.length >= 380 ? 'text-amber-500' : sentence.length >= 400 ? 'text-red-500' : 'text-indigo-300 dark:text-zinc-600'}`}>
                {sentence.length}/400
              </span>
            </div>

            {/* Controls row */}
            <div className="mt-5 flex flex-wrap items-center gap-5 justify-between">
              <div className="flex flex-wrap gap-5">
                <Toggle
                  checked={mode === 'contracted'}
                  onChange={handleModeToggle}
                  label="Contracted speech"
                  sublabel="e.g. I'm gonna go"
                  disabled={loading}
                />
                <Toggle
                  checked={showClauses}
                  onChange={setShowClauses}
                  label="Show clauses"
                  sublabel="Adds / between clauses"
                />
              </div>

              <button
                onClick={() => analyze()}
                disabled={loading || !sentence.trim() || sentence.length > 400}
                className={`
                  flex items-center gap-2 px-6 py-2.5 rounded-xl font-semibold text-sm transition-all duration-200 cursor-pointer
                  ${loading || !sentence.trim() || sentence.length > 400
                    ? 'bg-indigo-100 dark:bg-zinc-800 text-indigo-300 dark:text-zinc-600 cursor-not-allowed'
                    : 'bg-red-600 hover:bg-red-700 text-white shadow-lg hover:shadow-red-600/30 active:scale-95'}
                `}
              >
                {loading ? (
                  <>
                    <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Analyzing…
                  </>
                ) : (
                  <>
                    Analyze
                    <kbd className="text-red-200 text-xs opacity-80">⌘↵</kbd>
                  </>
                )}
              </button>
            </div>
          </section>

          {/* Error */}
          {error && (
            <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl p-4 text-sm text-red-700 dark:text-red-400">
              ⚠ {error}
            </div>
          )}

          {/* Result Display */}
          {result && !loading && (
            <section className="bg-white dark:bg-zinc-900 rounded-2xl shadow-lg border border-indigo-200 dark:border-zinc-700 overflow-hidden">
              <div className="h-1 bg-linear-to-r from-indigo-500 via-violet-500 to-indigo-600 dark:from-red-600 dark:via-blue-600 dark:to-red-600" />
              <div className="p-6">
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-xs font-semibold uppercase tracking-widest text-indigo-400 dark:text-zinc-500">
                    Analysis · {result.mode} speech
                  </h2>
                  <span className="text-xs text-indigo-300 dark:text-zinc-600 italic">tap any word for details</span>
                </div>

                {/* Sentence display */}
                <div ref={displayRef} className="relative">
                  <div
                    className="leading-loose py-2"
                    style={{
                      fontFamily: "'Lora', serif",
                      fontSize: '1.55rem',
                      lineHeight: '2.8rem',
                    }}
                  >
                    {result.clauses.map((clause, ci) => (
                      <ClauseGroup
                        key={ci}
                        clause={clause}
                        clauseIndex={ci}
                        showDivider={showClauses && ci < result.clauses.length - 1}
                        onWordClick={handleWordClick}
                        selectedWord={selectedWord}
                        pronunciationScores={pronunciationResult?.words}
                      />
                    ))}
                  </div>

                  {/* Word detail panel */}
                  {selectedWord && (
                    <WordDetailPanel
                      word={selectedWord}
                      onClose={() => setSelectedWord(null)}
                    />
                  )}
                </div>

                {/* Drum beat player */}
                <DrumBeat result={result} />

                {/* Legend */}
                <div className="mt-6 pt-5 border-t border-indigo-100 dark:border-zinc-800">
                  <Legend />
                </div>

                {/* ── Listen panel ───────────────────────────────────── */}
                <div className="mt-6 border-t border-indigo-100 dark:border-zinc-800">
                  <button
                    onClick={() => setListenOpen(o => !o)}
                    className={`group w-full flex items-center justify-between py-3.5 px-3 -mx-3 rounded-xl cursor-pointer transition-colors duration-150 ${
                      listenOpen ? 'bg-indigo-50 dark:bg-zinc-800/60' : 'hover:bg-indigo-50 dark:hover:bg-zinc-800/40'
                    }`}
                    aria-expanded={listenOpen}
                  >
                    <span className="flex items-center gap-3">
                      {/* Icon badge */}
                      <span className={`flex items-center justify-center w-8 h-8 rounded-xl transition-all duration-200 ${
                        listenOpen
                          ? 'bg-indigo-600 dark:bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                          : 'bg-indigo-100 dark:bg-zinc-800 text-indigo-500 dark:text-zinc-400 group-hover:bg-indigo-200 dark:group-hover:bg-zinc-700'
                      }`}>
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
                          <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
                          <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
                        </svg>
                      </span>
                      <span>
                        <span className="block text-sm font-bold text-indigo-800 dark:text-zinc-100">Listen</span>
                        <span className="block text-xs text-indigo-400 dark:text-zinc-500">Hear it in 8 accents · female &amp; male</span>
                      </span>
                    </span>
                    {/* Visible Show/Hide pill */}
                    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-150 shrink-0 ${
                      listenOpen
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-indigo-100 dark:bg-zinc-700 text-indigo-600 dark:text-zinc-300 group-hover:bg-indigo-200 dark:group-hover:bg-zinc-600'
                    }`}>
                      {listenOpen ? 'Hide' : 'Show'}
                      <svg className={`w-3.5 h-3.5 transition-transform duration-200 ${listenOpen ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="6 9 12 15 18 9"/>
                      </svg>
                    </span>
                  </button>
                  {listenOpen && (
                    <div className="pb-5 pt-1">
                      <TTSControls sentence={sentence} />
                    </div>
                  )}
                </div>

                {/* ── Practice panel ─────────────────────────────────── */}
                <div className="border-t border-indigo-100 dark:border-zinc-800">
                  <button
                    onClick={() => setPracticeOpen(o => !o)}
                    className={`group w-full flex items-center justify-between py-3.5 px-3 -mx-3 rounded-xl cursor-pointer transition-colors duration-150 ${
                      practiceOpen ? 'bg-red-50 dark:bg-zinc-800/60' : 'hover:bg-red-50/60 dark:hover:bg-zinc-800/40'
                    }`}
                    aria-expanded={practiceOpen}
                  >
                    <span className="flex items-center gap-3">
                      {/* Icon badge */}
                      <span className={`flex items-center justify-center w-8 h-8 rounded-xl transition-all duration-200 ${
                        practiceOpen
                          ? 'bg-red-600 dark:bg-red-600 text-white shadow-md shadow-red-600/20'
                          : 'bg-red-50 dark:bg-zinc-800 text-red-500 dark:text-zinc-400 group-hover:bg-red-100 dark:group-hover:bg-zinc-700'
                      }`}>
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
                          <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                          <line x1="12" y1="19" x2="12" y2="23"/>
                          <line x1="8"  y1="23" x2="16" y2="23"/>
                        </svg>
                      </span>
                      <span>
                        <span className="block text-sm font-bold text-indigo-800 dark:text-zinc-100">Practice</span>
                        <span className="block text-xs text-indigo-400 dark:text-zinc-500">Record yourself · get pronunciation feedback</span>
                      </span>
                    </span>
                    {/* Visible Show/Hide pill + result badge */}
                    <div className="flex items-center gap-2 shrink-0">
                      {pronunciationResult && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-green-100 dark:bg-green-950/40 text-green-700 dark:text-green-400 ring-1 ring-green-200 dark:ring-green-900/40">
                          Result ready
                        </span>
                      )}
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-150 ${
                        practiceOpen
                          ? 'bg-red-600 text-white shadow-sm'
                          : 'bg-red-100 dark:bg-zinc-700 text-red-600 dark:text-zinc-300 group-hover:bg-red-200 dark:group-hover:bg-zinc-600'
                      }`}>
                        {practiceOpen ? 'Hide' : 'Show'}
                        <svg className={`w-3.5 h-3.5 transition-transform duration-200 ${practiceOpen ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="6 9 12 15 18 9"/>
                        </svg>
                      </span>
                    </div>
                  </button>
                  {practiceOpen && (
                    <div className="pb-5 pt-1">
                      {pronunciationResult ? (
                        <PronunciationFeedback
                          result={pronunciationResult}
                          history={pronunciationHistory}
                          attemptNumber={attemptCount}
                          onTryAgain={() => setPronunciationResult(null)}
                        />
                      ) : (
                        <PronunciationRecorder
                          referenceText={sentence}
                          onResult={handlePronunciationResult}
                          attemptCount={attemptCount}
                        />
                      )}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* Empty state */}
          {!result && !loading && !error && (
            <section className="text-center py-16">
              <div className="text-5xl mb-4">
                <svg xmlns="http://www.w3.org/2000/svg" className="w-12 h-12 mx-auto text-indigo-300 dark:text-zinc-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z" />
                </svg>
              </div>
              <p className="text-base font-semibold text-indigo-400 dark:text-zinc-500">Ready to analyze</p>
              <p className="text-sm text-indigo-300 dark:text-zinc-600 mt-1">Enter a sentence above, then click Analyze</p>
            </section>
          )}

        </main>

        <footer className="text-center py-8 text-xs text-indigo-400 dark:text-zinc-600">
          Intonify · Built for ESL learners · Powered by Claude
        </footer>
      </div>
    </>
  )
}
