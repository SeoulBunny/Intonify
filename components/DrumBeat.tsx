import { useMemo, useRef, useState, useEffect } from 'react'
import { AnalysisResult } from '../lib/types'

// ── Audio synthesis ──────────────────────────────────────────────────────────
// Each function accepts a volume scalar (0–1) so stressed beats hit harder.

function playKick(ctx: AudioContext, t: number, vol: number) {
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  // Higher starting pitch = more prominent thump
  const startHz = 80 + 70 * vol  // 80 Hz (quiet) → 150 Hz (full)
  osc.frequency.setValueAtTime(startHz, t)
  osc.frequency.exponentialRampToValueAtTime(0.001, t + 0.35 + 0.15 * vol)
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.35 + 0.15 * vol)
  osc.connect(g)
  g.connect(ctx.destination)
  osc.start(t)
  osc.stop(t + 0.52)
}

function playSnare(ctx: AudioContext, t: number, vol: number) {
  const n = (ctx.sampleRate * 0.1) | 0
  const buf = ctx.createBuffer(1, n, ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
  const src = ctx.createBufferSource()
  src.buffer = buf
  const bp = ctx.createBiquadFilter()
  bp.type = 'bandpass'
  // Lower center frequency for secondary stress = less bright, more recessed
  bp.frequency.value = 1800 + 1200 * vol  // 1800 Hz (quiet) → 3000 Hz (full)
  bp.Q.value = 0.5
  const g = ctx.createGain()
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.1)
  src.connect(bp)
  bp.connect(g)
  g.connect(ctx.destination)
  src.start(t)
  src.stop(t + 0.11)
}

function playBeep(ctx: AudioContext, t: number) {
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(1047, t) // C6 — clear, distinct from drum sounds
  g.gain.setValueAtTime(0.25, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.18)
  osc.connect(g)
  g.connect(ctx.destination)
  osc.start(t)
  osc.stop(t + 0.2)
}

function playHihat(ctx: AudioContext, t: number, vol: number) {
  const n = (ctx.sampleRate * 0.04) | 0
  const buf = ctx.createBuffer(1, n, ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
  const src = ctx.createBufferSource()
  src.buffer = buf
  const hp = ctx.createBiquadFilter()
  hp.type = 'highpass'
  hp.frequency.value = 9000
  const g = ctx.createGain()
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.04)
  src.connect(hp)
  hp.connect(g)
  g.connect(ctx.destination)
  src.start(t)
  src.stop(t + 0.05)
}

// ── Beat model ───────────────────────────────────────────────────────────────

type BeatType = 'kick' | 'snare' | 'hihat' | 'silence'

// durationFactor: computed by buildBeats() so every primary kick fires at exactly
//   T, 2T, 3T... (stress-timed). Non-primary syllables between kicks share the
//   interval equally: durationFactor = 1/groupSize.
//
// volume: controls loudness and pitch character of the drum hit.

interface Beat {
  type: BeatType
  clauseIdx: number
  wordIdx: number
  durationFactor: number
  volume: number
  durationWeight: number  // from eSpeak NG; 1.0 = average syllable, higher = longer
}

const STRESS_VOL: Record<'primary' | 'secondary' | 'none', number> = {
  primary:   1.0,
  secondary: 0.45,
  none:      0.18,
}

// Stressed syllables are longer in natural speech — boost their weight in the
// timing grid so primary beats occupy noticeably more time than unstressed ones.
const STRESS_DUR_BOOST: Record<'primary' | 'secondary' | 'none', number> = {
  primary:   1.7,
  secondary: 1.2,
  none:      1.0,
}

// Returns the silence weight to insert after a non-final clause.
// 'level' intonation = comma/semicolon break → shorter pause.
// Other intonation on a non-final clause (e.g. subordinate clause) → slightly longer.
function clauseSilenceWeight(intonation: string, isFinal: boolean): number {
  if (isFinal) return 0
  return intonation === 'level' ? 0.4 : 0.6
}

function buildBeats(result: AnalysisResult): Beat[] {
  const out: Beat[] = []
  for (let ci = 0; ci < result.clauses.length; ci++) {
    const clause = result.clauses[ci]
    const isFinal = ci === result.clauses.length - 1
    for (let wi = 0; wi < clause.words.length; wi++) {
      for (const syl of clause.words[wi].syllables) {
        const stress = syl.stress as 'primary' | 'secondary' | 'none'
        out.push({
          type: stress === 'primary' ? 'kick' : stress === 'secondary' ? 'snare' : 'hihat',
          clauseIdx: ci,
          wordIdx: wi,
          durationFactor: 1, // placeholder — overwritten below
          volume: STRESS_VOL[stress],
          durationWeight: (syl.durationWeight ?? 1) * STRESS_DUR_BOOST[stress],
        })
      }
    }
    // Insert a silence beat at each clause boundary (not after the final clause).
    // It is included in assignFactor so it draws proportional time from the beat group,
    // creating a perceptible breath between clauses without breaking the tempo grid.
    const silW = clauseSilenceWeight(clause.intonation, isFinal)
    if (silW > 0) {
      out.push({
        type: 'silence',
        clauseIdx: ci,
        wordIdx: clause.words.length - 1,
        durationFactor: 1, // placeholder — overwritten below
        volume: 0,
        durationWeight: silW,
      })
    }
  }

  // Stress-timed rhythm: primary beats fire metronomically at T, 2T, 3T...
  // Syllables within a group share the interval weighted by eSpeak NG duration
  // data (durationWeight), so phoneme-heavy syllables hold proportionally longer.
  const assignFactor = (start: number, end: number, totalFactor = 1) => {
    const slice = out.slice(start, end)
    const weights = slice.map(b => b.durationWeight)
    const total = weights.reduce((a, w) => a + w, 0)
    for (let j = start; j < end; j++) {
      out[j].durationFactor = (weights[j - start] / total) * totalFactor
    }
  }

  const primaryIdxs = out.reduce<number[]>((acc, b, i) => b.type === 'kick' ? [...acc, i] : acc, [])

  if (primaryIdxs.length === 0) {
    // No primary stress — distribute full sequence weighted by duration
    assignFactor(0, out.length, 1)
  } else {
    // Pre-primary anacrusis: compress lead-in to 0.5T total (pickup notes),
    // but weight each lead-in syllable by its eSpeak duration.
    if (primaryIdxs[0] > 0) {
      assignFactor(0, primaryIdxs[0], 0.5)
    }
    // Each primary starts a group extending to (but excluding) the next primary
    for (let pi = 0; pi < primaryIdxs.length; pi++) {
      const start = primaryIdxs[pi]
      const end = pi + 1 < primaryIdxs.length ? primaryIdxs[pi + 1] : out.length
      assignFactor(start, end)
    }
  }

  return out
}

// ── Component ────────────────────────────────────────────────────────────────

interface DrumBeatProps {
  result: AnalysisResult
}

const LOOKAHEAD_S = 0.15
const TICK_MS = 50

export default function DrumBeat({ result }: DrumBeatProps) {
  const [playing, setPlaying] = useState(false)
  const [mainOnly, setMainOnly] = useState(false)
  const [once, setOnce] = useState(false)
  const [activeBeat, setActiveBeat] = useState(-1)
  const [tempo, setTempo] = useState(100)

  const ctxRef = useRef<AudioContext | null>(null)
  const tickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const nextTimeRef = useRef(0)
  const beatIdxRef = useRef(0)
  // Invalidates stale setActiveBeat callbacks after stop
  const genRef = useRef(0)

  // Mutable refs so the tick closure always reads current values
  const playingRef = useRef(false)
  const mainOnlyRef = useRef(mainOnly)
  const onceRef = useRef(once)
  const tempoRef = useRef(tempo)
  const beatsRef = useRef<Beat[]>([])

  const beats = useMemo(() => buildBeats(result), [result])
  beatsRef.current = beats

  useEffect(() => { mainOnlyRef.current = mainOnly }, [mainOnly])
  useEffect(() => { onceRef.current = once }, [once])
  useEffect(() => { tempoRef.current = tempo }, [tempo])

  // ── Scheduler ──────────────────────────────────────────────────

  function clearTimers() {
    if (tickTimerRef.current) { clearTimeout(tickTimerRef.current); tickTimerRef.current = null }
    if (stopTimerRef.current) { clearTimeout(stopTimerRef.current); stopTimerRef.current = null }
  }

  function stopPlayback() {
    playingRef.current = false
    clearTimers()
    genRef.current++ // Cancel any pending UI highlight callbacks
    beatIdxRef.current = 0
    setPlaying(false)
    setActiveBeat(-1)
  }

  function tick() {
    if (!playingRef.current) return
    const ctx = ctxRef.current!
    const sylDur = 60 / tempoRef.current

    while (nextTimeRef.current < ctx.currentTime + LOOKAHEAD_S) {
      const i = beatIdxRef.current
      const beat = beatsRef.current[i]
      if (!beat) break

      if (beat.type !== 'silence') {
        if (mainOnlyRef.current) {
          if (beat.type === 'kick') playKick(ctx, nextTimeRef.current, beat.volume)
        } else {
          if (beat.type === 'kick') playKick(ctx, nextTimeRef.current, beat.volume)
          else if (beat.type === 'snare') playSnare(ctx, nextTimeRef.current, beat.volume)
          else playHihat(ctx, nextTimeRef.current, beat.volume)
        }

        // Schedule the dot highlight to fire at the beat's audio time
        const delay = Math.max(0, (nextTimeRef.current - ctx.currentTime) * 1000)
        const capturedIdx = i
        const capturedGen = genRef.current
        setTimeout(() => {
          if (genRef.current === capturedGen) setActiveBeat(capturedIdx)
        }, delay)
      }

      // Stressed syllables hold longer; unstressed are clipped short
      nextTimeRef.current += sylDur * beat.durationFactor
      beatIdxRef.current++

      if (beatIdxRef.current >= beatsRef.current.length) {
        if (onceRef.current) {
          // Schedule stop after last beat finishes
          const stopDelay = (nextTimeRef.current - ctx.currentTime) * 1000
          stopTimerRef.current = setTimeout(() => {
            playingRef.current = false
            genRef.current++
            beatIdxRef.current = 0
            setPlaying(false)
            setActiveBeat(-1)
          }, stopDelay)
          return // Do not schedule the next tick
        }
        // Pause → beep → pause before next loop
        nextTimeRef.current += sylDur * 0.9
        playBeep(ctx, nextTimeRef.current)
        nextTimeRef.current += sylDur * 2.5
        beatIdxRef.current = 0
      }
    }

    tickTimerRef.current = setTimeout(tick, TICK_MS)
  }

  function startPlayback() {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
    if (!ctxRef.current) ctxRef.current = new AudioCtx()
    const ctx = ctxRef.current
    if (ctx.state === 'suspended') ctx.resume()
    beatIdxRef.current = 0
    nextTimeRef.current = ctx.currentTime + 0.05
    playingRef.current = true
    genRef.current++
    setPlaying(true)
    tick()
  }

  // Stop when result changes (new analysis)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { stopPlayback() }, [result])

  // Cleanup on unmount
  useEffect(() => () => {
    playingRef.current = false
    clearTimers()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Beat grid: group syllable beats by word ──────────────────────

  type WordGroup = { key: string; items: { beat: Beat; idx: number }[] }
  const wordGroups: WordGroup[] = []
  beats.forEach((beat, idx) => {
    const key = `${beat.clauseIdx}-${beat.wordIdx}`
    const last = wordGroups[wordGroups.length - 1]
    if (last?.key === key) last.items.push({ beat, idx })
    else wordGroups.push({ key, items: [{ beat, idx }] })
  })

  // ── Render ─────────────────────────────────────────────────────

  return (
    <div className="mt-6 pt-5 border-t border-indigo-100 dark:border-zinc-800">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xs font-semibold uppercase tracking-widest text-indigo-400 dark:text-zinc-500">
          Rhythm Beat
        </h3>
        <div className="flex items-center gap-3 text-[11px] text-indigo-400 dark:text-zinc-600">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" />
            kick
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-blue-500 inline-block" />
            snare
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-zinc-500 dark:bg-zinc-400 inline-block" />
            hi-hat
          </span>
        </div>
      </div>

      {/* Beat visualizer — dots grouped by word, spaced proportionally to duration */}
      <div className="flex flex-wrap gap-y-2 mb-5 px-1 py-2 min-h-7 items-center">
        {beats.map((beat, idx) => {
          if (beat.type === 'silence') return null
          const isActive = idx === activeBeat
          const isMuted = mainOnly && beat.type !== 'kick'
          const isWordStart = idx === 0 || beats[idx - 1].wordIdx !== beat.wordIdx || beats[idx - 1].clauseIdx !== beat.clauseIdx
          const size =
            beat.type === 'kick' ? 'w-3.5 h-3.5' :
            beat.type === 'snare' ? 'w-2.5 h-2.5' :
            'w-1.5 h-1.5'
          const color =
            beat.type === 'kick' ? 'bg-red-500' :
            beat.type === 'snare' ? 'bg-blue-500' :
            'bg-zinc-500 dark:bg-zinc-400'
          const glow =
            beat.type === 'kick' ? 'shadow-red-500/70' :
            beat.type === 'snare' ? 'shadow-blue-400/70' :
            'shadow-zinc-400/50'
          // Trailing gap mirrors relative timing: scale factor → gap px
          const trailingGap = Math.max(3, Math.round(beat.durationFactor * 24))
          return (
            <span
              key={idx}
              className="inline-flex items-center"
              style={{ marginRight: trailingGap, marginLeft: isWordStart && idx > 0 ? 6 : 0 }}
            >
              <span
                className={`
                  rounded-full transition-all duration-75 inline-block
                  ${size} ${color}
                  ${isMuted
                    ? 'opacity-10'
                    : isActive
                      ? `scale-[2.2] shadow-md ${glow}`
                      : 'opacity-75'}
                `}
              />
            </span>
          )
        })}
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2">

        {/* Play / Pause */}
        <button
          onClick={() => playing ? stopPlayback() : startPlayback()}
          className={`
            flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold text-sm
            transition-all duration-200 cursor-pointer active:scale-95
            ${playing
              ? 'bg-red-600 hover:bg-red-700 text-white shadow-md shadow-red-600/30'
              : 'bg-zinc-900 dark:bg-zinc-800 hover:bg-zinc-700 dark:hover:bg-zinc-700 text-zinc-50 shadow-md'}
          `}
        >
          {playing ? (
            <>
              <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
              Pause
            </>
          ) : (
            <>
              <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
              Play
            </>
          )}
        </button>

        {/* Main beat only */}
        <button
          onClick={() => setMainOnly(v => !v)}
          title="Play only kick drum on primary stressed syllables"
          className={`
            flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium
            transition-all duration-200 cursor-pointer border
            ${mainOnly
              ? 'bg-red-950/50 text-red-400 border-red-800/60'
              : 'bg-zinc-50 dark:bg-zinc-800/50 text-zinc-500 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700 hover:border-zinc-300 dark:hover:border-zinc-600'}
          `}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block shrink-0" />
          Main beat only
        </button>

        {/* One cycle / Loop toggle */}
        <button
          onClick={() => setOnce(v => !v)}
          title={once ? 'One cycle — click to loop' : 'Looping — click for one cycle'}
          className={`
            flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium
            transition-all duration-200 cursor-pointer border
            ${once
              ? 'bg-blue-950/40 text-blue-400 border-blue-800/50'
              : 'bg-zinc-50 dark:bg-zinc-800/50 text-zinc-500 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700 hover:border-zinc-300 dark:hover:border-zinc-600'}
          `}
        >
          {once ? (
            <>
              <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
              One cycle
            </>
          ) : (
            <>
              <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Loop
            </>
          )}
        </button>

        {/* Tempo */}
        <div className="flex items-center gap-2 ml-auto">
          <span className="text-xs text-zinc-400 dark:text-zinc-600">BPM</span>
          <input
            type="range"
            min={60}
            max={150}
            step={5}
            value={tempo}
            onChange={e => setTempo(Number(e.target.value))}
            className="w-24 accent-red-500 cursor-pointer"
          />
          <span className="text-xs font-mono text-zinc-500 dark:text-zinc-500 w-8">{tempo}</span>
        </div>
      </div>
    </div>
  )
}
