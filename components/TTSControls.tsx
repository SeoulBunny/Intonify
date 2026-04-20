'use client'
import { useState, useRef, useEffect } from 'react'
import type { AccentCode, Gender, Speed } from '../lib/types'
import { idbGet, idbSet } from '../lib/audioCache'

// Persists ArrayBuffers across component remounts within the same page session
const moduleAudioCache = new Map<string, ArrayBuffer>()

interface Accent {
  code: AccentCode
  flag: string
  label: string
  short: string
}

const ACCENTS: Accent[] = [
  { code: 'en-US', flag: '🇺🇸', label: 'American',     short: 'US'  },
  { code: 'en-GB', flag: '🇬🇧', label: 'British',      short: 'UK'  },
  { code: 'en-AU', flag: '🇦🇺', label: 'Australian',   short: 'AU'  },
  { code: 'en-ZA', flag: '🇿🇦', label: 'S. African',   short: 'ZA'  },
  { code: 'en-CA', flag: '🇨🇦', label: 'Canadian',     short: 'CA'  },
  { code: 'en-NZ', flag: '🇳🇿', label: 'New Zealand',  short: 'NZ'  },
  { code: 'en-IN', flag: '🇮🇳', label: 'Indian',       short: 'IN'  },
  { code: 'en-SG', flag: '🇸🇬', label: 'Singaporean',  short: 'SG'  },
]

const SPEEDS: { value: Speed; label: string }[] = [
  { value: 0.75, label: '0.75×' },
  { value: 0.9,  label: '0.9×'  },
  { value: 1.0,  label: '1×'    },
  { value: 1.1,  label: '1.1×'  },
  { value: 1.25, label: '1.25×' },
]

interface Props {
  sentence: string
}

export default function TTSControls({ sentence }: Props) {
  const [accent,        setAccent]        = useState<AccentCode>('en-US')
  const [gender,        setGender]        = useState<Gender>('female')
  const [speed,         setSpeed]         = useState<Speed>(1.0)
  const [loading,       setLoading]       = useState(false)
  const [playing,       setPlaying]       = useState(false)
  const [error,         setError]         = useState<string | null>(null)
  const [progress,      setProgress]      = useState(0)
  const [usingFallback, setUsingFallback] = useState(false)

  const audioRef      = useRef<HTMLAudioElement | null>(null)
  const audioCacheRef = useRef<Map<string, string>>(new Map())
  const rafRef        = useRef<number>(0)

  useEffect(() => {
    return () => {
      audioCacheRef.current.forEach(url => URL.revokeObjectURL(url))
      cancelAnimationFrame(rafRef.current)
    }
  }, [])

  useEffect(() => { stopAudio() }, [sentence])

  function stopAudio() {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
      audioRef.current = null
    }
    setPlaying(false)
    setProgress(0)
    cancelAnimationFrame(rafRef.current)
  }

  function trackProgress() {
    const audio = audioRef.current
    if (!audio) return
    if (audio.duration) setProgress(audio.currentTime / audio.duration)
    if (!audio.paused) rafRef.current = requestAnimationFrame(trackProgress)
  }

  async function play() {
    if (!sentence.trim()) return
    setError(null)
    setUsingFallback(false)

    const normalizedText = sentence.trim().toLowerCase()
    const cacheKey = `${normalizedText}|${accent}|${gender}|${speed}`

    // Layer 1: blob URL cache (component mount lifetime)
    const cachedUrl = audioCacheRef.current.get(cacheKey)
    if (cachedUrl) { startPlayback(cachedUrl); return }

    // Layer 2: module-level ArrayBuffer cache (page session lifetime)
    const moduleBuf = moduleAudioCache.get(cacheKey)
    if (moduleBuf) {
      const url = URL.createObjectURL(new Blob([moduleBuf], { type: 'audio/mpeg' }))
      audioCacheRef.current.set(cacheKey, url)
      startPlayback(url)
      return
    }

    setLoading(true)
    try {
      // Layer 3: IndexedDB (cross-session persistent)
      const idbBuf = await idbGet(cacheKey)
      if (idbBuf) {
        moduleAudioCache.set(cacheKey, idbBuf)
        const url = URL.createObjectURL(new Blob([idbBuf], { type: 'audio/mpeg' }))
        audioCacheRef.current.set(cacheKey, url)
        startPlayback(url)
        return
      }

      // Layer 4: fetch from API
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: normalizedText, voice: { accent, gender }, speed }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? `Server error ${res.status}`)
      }
      const buf = await res.arrayBuffer()
      moduleAudioCache.set(cacheKey, buf)
      idbSet(cacheKey, buf) // fire-and-forget
      const url = URL.createObjectURL(new Blob([buf], { type: 'audio/mpeg' }))
      audioCacheRef.current.set(cacheKey, url)
      startPlayback(url)
    } catch (err: any) {
      console.warn('[TTSControls] Azure TTS failed, trying browser fallback:', err)
      browserFallback()
    } finally {
      setLoading(false)
    }
  }

  function startPlayback(url: string) {
    stopAudio()
    const audio = new Audio(url)
    audioRef.current = audio
    audio.playbackRate = speed
    audio.onplay  = () => { setPlaying(true);  rafRef.current = requestAnimationFrame(trackProgress) }
    audio.onpause = () => { setPlaying(false); cancelAnimationFrame(rafRef.current) }
    audio.onended = () => { setPlaying(false); setProgress(1); cancelAnimationFrame(rafRef.current) }
    audio.onerror = () => { setError('Playback failed'); setPlaying(false) }
    audio.play().catch(e => setError(e.message))
  }

  function browserFallback() {
    if (!('speechSynthesis' in window)) { setError('No speech synthesis available in this browser'); return }
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(sentence)
    utter.rate   = speed
    const voices = window.speechSynthesis.getVoices()
    const match  = voices.find(v => v.lang.startsWith(accent)) ?? voices[0]
    if (match) utter.voice = match
    utter.onstart = () => setPlaying(true)
    utter.onend   = () => { setPlaying(false); setProgress(1) }
    utter.onerror = () => setError('Browser speech failed')
    setUsingFallback(true)
    setPlaying(true)
    window.speechSynthesis.speak(utter)
  }

  function handlePlayPause() {
    if (loading) return
    if (playing) {
      if (usingFallback) { window.speechSynthesis.cancel(); setPlaying(false) }
      else audioRef.current?.pause()
    } else {
      if (audioRef.current && audioRef.current.src && progress < 1) audioRef.current.play()
      else play()
    }
  }

  const disabled = !sentence.trim() || loading

  return (
    <div className="space-y-5">

      {/* ── Accent grid ─────────────────────────────────────────────── */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-indigo-400 dark:text-zinc-500 mb-2.5">
          Accent
        </p>
        <div className="grid grid-cols-3 gap-1.5">
          {ACCENTS.map(a => {
            const active = accent === a.code
            return (
              <button
                key={a.code}
                onClick={() => { setAccent(a.code); stopAudio() }}
                aria-pressed={active}
                className={`
                  group relative flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold
                  transition-all duration-150 cursor-pointer min-h-11
                  ${active
                    ? 'bg-indigo-600 dark:bg-indigo-600 text-white shadow-md shadow-indigo-500/20 ring-1 ring-indigo-500'
                    : 'bg-indigo-50 dark:bg-zinc-800 text-indigo-700 dark:text-zinc-300 hover:bg-indigo-100 dark:hover:bg-zinc-700 ring-1 ring-indigo-100 dark:ring-zinc-700'}
                `}
              >
                <span className="text-base leading-none">{a.flag}</span>
                <span className="truncate">{a.label}</span>
                {active && (
                  <span className="ml-auto shrink-0">
                    <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
                    </svg>
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* ── Voice & Speed row ────────────────────────────────────────── */}
      <div className="flex flex-wrap gap-4">

        {/* Gender */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-indigo-400 dark:text-zinc-500 mb-2.5">
            Voice
          </p>
          <div className="flex rounded-xl overflow-hidden ring-1 ring-indigo-200 dark:ring-zinc-700">
            {/* Female */}
            <button
              onClick={() => { setGender('female'); stopAudio() }}
              aria-pressed={gender === 'female'}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold transition-all duration-150 cursor-pointer min-h-11 ${
                gender === 'female'
                  ? 'bg-indigo-600 dark:bg-indigo-600 text-white'
                  : 'bg-white dark:bg-zinc-800 text-indigo-600 dark:text-zinc-300 hover:bg-indigo-50 dark:hover:bg-zinc-700'
              }`}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="8" r="4"/>
                <path d="M6 20v-2a6 6 0 0 1 12 0v2"/>
              </svg>
              Female
            </button>
            {/* Male */}
            <button
              onClick={() => { setGender('male'); stopAudio() }}
              aria-pressed={gender === 'male'}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold transition-all duration-150 cursor-pointer min-h-11 border-l border-indigo-200 dark:border-zinc-700 ${
                gender === 'male'
                  ? 'bg-indigo-600 dark:bg-indigo-600 text-white'
                  : 'bg-white dark:bg-zinc-800 text-indigo-600 dark:text-zinc-300 hover:bg-indigo-50 dark:hover:bg-zinc-700'
              }`}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="7" r="4"/>
                <path d="M5.5 20v-3.5A5.5 5.5 0 0 1 18.5 16.5V20"/>
              </svg>
              Male
            </button>
          </div>
        </div>

        {/* Speed */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-indigo-400 dark:text-zinc-500 mb-2.5">
            Speed
          </p>
          <div className="flex rounded-xl overflow-hidden ring-1 ring-indigo-200 dark:ring-zinc-700">
            {SPEEDS.map((s, i) => (
              <button
                key={s.value}
                onClick={() => { setSpeed(s.value); stopAudio() }}
                aria-pressed={speed === s.value}
                className={`px-2.5 py-2.5 text-xs font-semibold tabular-nums transition-all duration-150 cursor-pointer min-h-11 ${
                  i > 0 ? 'border-l border-indigo-200 dark:border-zinc-700' : ''
                } ${
                  speed === s.value
                    ? 'bg-indigo-600 dark:bg-indigo-600 text-white'
                    : 'bg-white dark:bg-zinc-800 text-indigo-600 dark:text-zinc-300 hover:bg-indigo-50 dark:hover:bg-zinc-700'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Player ──────────────────────────────────────────────────── */}
      <div className="bg-indigo-50 dark:bg-zinc-800/70 rounded-2xl p-4 ring-1 ring-indigo-100 dark:ring-zinc-700">
        <div className="flex items-center gap-4">

          {/* Play/Pause button */}
          <button
            onClick={handlePlayPause}
            disabled={disabled}
            aria-label={playing ? 'Pause' : 'Play'}
            className={`
              shrink-0 flex items-center justify-center w-13 h-13 rounded-full
              transition-all duration-200 cursor-pointer
              ${disabled
                ? 'bg-indigo-200 dark:bg-zinc-700 text-indigo-400 dark:text-zinc-500 cursor-not-allowed'
                : playing
                  ? 'bg-indigo-600 dark:bg-indigo-600 text-white shadow-lg shadow-indigo-500/30 scale-105'
                  : 'bg-indigo-600 dark:bg-indigo-600 hover:bg-indigo-700 dark:hover:bg-indigo-500 text-white shadow-md shadow-indigo-500/20 active:scale-95'}
            `}
            style={{ width: 52, height: 52 }}
          >
            {loading ? (
              <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
            ) : playing ? (
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1"/>
                <rect x="14" y="5" width="4" height="14" rx="1"/>
              </svg>
            ) : (
              <svg className="w-5 h-5 ml-0.5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5v14l11-7z"/>
              </svg>
            )}
          </button>

          {/* Progress + label */}
          <div className="flex-1 min-w-0">
            {/* Track label */}
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-indigo-700 dark:text-zinc-200 truncate max-w-50">
                {ACCENTS.find(a => a.code === accent)?.flag}{' '}
                {ACCENTS.find(a => a.code === accent)?.label} · {gender === 'female' ? 'Female' : 'Male'}
              </span>
              <span className="text-xs text-indigo-400 dark:text-zinc-500 tabular-nums ml-2 shrink-0">
                {Math.round(progress * 100)}%
              </span>
            </div>
            {/* Progress bar */}
            <div
              className="relative h-2 bg-indigo-200 dark:bg-zinc-700 rounded-full overflow-hidden cursor-pointer"
              onClick={e => {
                const rect = e.currentTarget.getBoundingClientRect()
                const pct  = (e.clientX - rect.left) / rect.width
                if (audioRef.current && audioRef.current.duration) {
                  audioRef.current.currentTime = pct * audioRef.current.duration
                  setProgress(pct)
                }
              }}
            >
              <div
                className="absolute inset-y-0 left-0 bg-indigo-500 dark:bg-indigo-500 rounded-full transition-all duration-100"
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
              {/* Playhead thumb */}
              {progress > 0 && progress < 1 && (
                <div
                  className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-indigo-600 rounded-full shadow border-2 border-white dark:border-zinc-800 -ml-1.5"
                  style={{ left: `${Math.round(progress * 100)}%` }}
                />
              )}
            </div>
          </div>

          {/* Replay button */}
          <button
            onClick={() => { setProgress(0); play() }}
            disabled={disabled}
            title="Replay"
            aria-label="Replay from start"
            className={`shrink-0 p-2.5 rounded-xl transition-all duration-150 cursor-pointer ${
              disabled
                ? 'text-indigo-300 dark:text-zinc-600 cursor-not-allowed'
                : 'text-indigo-500 dark:text-zinc-400 hover:text-indigo-700 dark:hover:text-zinc-200 hover:bg-indigo-100 dark:hover:bg-zinc-700'
            }`}
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="1 4 1 10 7 10"/>
              <path d="M3.51 15a9 9 0 1 0 .49-4.12"/>
            </svg>
          </button>
        </div>

        {/* Status messages */}
        {usingFallback && !error && (
          <p className="mt-3 flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400">
            <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            Using browser voice — Azure key not configured
          </p>
        )}
        {error && (
          <p className="mt-3 flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400">
            <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
            </svg>
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
