'use client'
import { useState, useRef, useCallback, forwardRef, useImperativeHandle, useEffect } from 'react'
import { convertToWav, getSupportedMimeType } from '../lib/audioUtils'

export interface ConversationRecorderHandle {
  warmup: () => Promise<void>
  start:  () => void
}

type Stage = 'idle' | 'recording' | 'transcribing'

interface Props {
  onTranscript: (text: string, wavBuffer: ArrayBuffer, durationSeconds: number) => void
  disabled?: boolean
}

// VAD settings
const MIN_RECORD_MS       = 800
const SILENCE_DURATION_MS = 1500
const SILENCE_THRESHOLD   = 18
const MAX_SECONDS         = 30

interface SpeechToken { token: string; region: string }

const ConversationRecorder = forwardRef<ConversationRecorderHandle, Props>(
  function ConversationRecorder({ onTranscript, disabled = false }, ref) {
    const [stage,   setStage]   = useState<Stage>('idle')
    const [elapsed, setElapsed] = useState(0)
    const [error,   setError]   = useState<string | null>(null)

    const mediaRecorderRef  = useRef<MediaRecorder | null>(null)
    const chunksRef         = useRef<Blob[]>([])
    const timerRef          = useRef<ReturnType<typeof setInterval> | null>(null)
    const silenceTimerRef   = useRef<ReturnType<typeof setInterval> | null>(null)
    const canvasRef         = useRef<HTMLCanvasElement>(null)
    const rafRef            = useRef<number>(0)
    const startTimeRef      = useRef<number>(0)
    const silenceStartRef   = useRef<number | null>(null)
    const stageRef          = useRef<Stage>('idle')

    // Persistent mic resources
    const streamRef   = useRef<MediaStream | null>(null)
    const audioCtxRef = useRef<AudioContext | null>(null)
    const analyserRef = useRef<AnalyserNode | null>(null)

    // Speech token for browser-side STT (avoids server roundtrip)
    const speechTokenRef  = useRef<SpeechToken | null>(null)
    const tokenFetchedRef = useRef(false)

    useEffect(() => {
      return () => {
        stopTimers()
        cancelAnimationFrame(rafRef.current)
        audioCtxRef.current?.close().catch(() => {})
        streamRef.current?.getTracks().forEach(t => t.stop())
      }
    }, [])

    function setStageSync(s: Stage) {
      stageRef.current = s
      setStage(s)
    }

    function stopTimers() {
      if (timerRef.current)        clearInterval(timerRef.current)
      if (silenceTimerRef.current) clearInterval(silenceTimerRef.current)
    }

    // ── Acquire mic ────────────────────────────────────────────────────────

    async function acquireMic(): Promise<boolean> {
      if (streamRef.current?.active) return true
      try {
        const stream   = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
        const audioCtx = new AudioContext()
        const source   = audioCtx.createMediaStreamSource(stream)
        const analyser = audioCtx.createAnalyser()
        analyser.fftSize = 128
        source.connect(analyser)
        streamRef.current   = stream
        audioCtxRef.current = audioCtx
        analyserRef.current = analyser
        return true
      } catch {
        return false
      }
    }

    // ── Pre-fetch speech token for browser STT ─────────────────────────────

    async function fetchSpeechToken(): Promise<void> {
      if (tokenFetchedRef.current) return
      tokenFetchedRef.current = true
      try {
        const res = await fetch('/api/speech-token')
        if (!res.ok) return
        const data = await res.json()
        speechTokenRef.current = data as SpeechToken
      } catch {
        // Non-fatal: fall back to /api/stt
      }
    }

    // ── Browser-side Azure STT via REST (fast path) ───────────────────────

    async function transcribeBrowser(wavBuffer: ArrayBuffer): Promise<string | null> {
      const tok = speechTokenRef.current
      if (!tok) return null
      try {
        const region = tok.region || process.env.NEXT_PUBLIC_AZURE_SPEECH_REGION
        const res = await fetch(
          `https://${region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=en-US&format=detailed`,
          {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${tok.token}`,
              'Content-Type': 'audio/wav; codecs=audio/pcm; samplerate=16000',
            },
            body: wavBuffer,
          },
        )
        if (!res.ok) {
          // Token may have expired — clear so next call re-fetches
          if (res.status === 401) {
            speechTokenRef.current = null
            tokenFetchedRef.current = false
          }
          return null
        }
        const data = await res.json()
        return (data.DisplayText as string) || null
      } catch {
        return null
      }
    }

    // ── Server-side STT fallback ──────────────────────────────────────────

    async function transcribeServer(wavBuffer: ArrayBuffer): Promise<string | null> {
      try {
        const wavBlob  = new Blob([wavBuffer], { type: 'audio/wav' })
        const formData = new FormData()
        formData.append('audio', wavBlob, 'recording.wav')
        const res  = await fetch('/api/stt', { method: 'POST', body: formData })
        const data = await res.json()
        if (!res.ok) return null
        return (data.text as string) || null
      } catch {
        return null
      }
    }

    // ── Spectrum visualiser ───────────────────────────────────────────────

    const drawSpectrum = useCallback(() => {
      const canvas   = canvasRef.current
      const analyser = analyserRef.current
      if (!canvas || !analyser) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const bufLen = analyser.frequencyBinCount
      const data   = new Uint8Array(bufLen)

      function draw() {
        analyser!.getByteFrequencyData(data)
        const w = canvas!.width, h = canvas!.height
        ctx!.clearRect(0, 0, w, h)
        const barCount = Math.min(bufLen, 48)
        const gap = 2
        const barW = (w - gap * (barCount - 1)) / barCount
        for (let i = 0; i < barCount; i++) {
          const ratio = data[i] / 255
          const barH  = Math.max(3, ratio * h)
          const x     = i * (barW + gap)
          const hue   = 240 + (i / barCount) * 60
          const light = 55 + ratio * 15
          ctx!.fillStyle = `hsl(${hue}, 70%, ${light}%)`
          const radius = Math.min(barW / 2, 3)
          ctx!.beginPath()
          ctx!.roundRect(x, h - barH, barW, barH, [radius, radius, 0, 0])
          ctx!.fill()
        }
        rafRef.current = requestAnimationFrame(draw)
      }
      draw()
    }, [])

    // ── Start recording ───────────────────────────────────────────────────

    async function startRecording() {
      if (stageRef.current !== 'idle') return
      setError(null)

      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Microphone access is not supported in this browser')
        return
      }

      const ok = await acquireMic()
      if (!ok) {
        setError('Microphone access denied. Please allow microphone access.')
        return
      }

      chunksRef.current    = []
      startTimeRef.current = Date.now()
      silenceStartRef.current = null

      drawSpectrum()

      const mimeType = getSupportedMimeType()

      const recorder = new MediaRecorder(streamRef.current!, mimeType ? { mimeType } : undefined)
      mediaRecorderRef.current = recorder

      recorder.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data) }
      recorder.onstop = async () => {
        cancelAnimationFrame(rafRef.current)
        stopTimers()
        const durationSeconds = (Date.now() - startTimeRef.current) / 1000

        setStageSync('transcribing')
        const blob = new Blob(chunksRef.current, { type: mimeType })
        try {
          const wavBuffer = await convertToWav(blob)

          // Fast path: browser REST STT
          let text = await transcribeBrowser(wavBuffer)

          // Fallback: server-side STT
          if (!text) text = await transcribeServer(wavBuffer)

          if (!text?.trim()) throw new Error('No speech detected — please try again')

          onTranscript(text, wavBuffer, durationSeconds)
          setStageSync('idle')
          setElapsed(0)
        } catch (err: any) {
          setError(err.message ?? 'Could not understand speech — please try again')
          setStageSync('idle')
          setElapsed(0)
        }
      }

      recorder.start(100)
      setStageSync('recording')
      setElapsed(0)

      timerRef.current = setInterval(() => {
        setElapsed(s => {
          if (s + 1 >= MAX_SECONDS) { stopRecording(); return MAX_SECONDS }
          return s + 1
        })
      }, 1000)

      const vadData = new Uint8Array(analyserRef.current!.frequencyBinCount)
      silenceTimerRef.current = setInterval(() => {
        if (!analyserRef.current) return
        analyserRef.current.getByteFrequencyData(vadData)
        const avg     = vadData.reduce((s, v) => s + v, 0) / vadData.length
        const elapsed = Date.now() - startTimeRef.current

        if (avg < SILENCE_THRESHOLD) {
          if (silenceStartRef.current === null) silenceStartRef.current = Date.now()
          else if (
            elapsed >= MIN_RECORD_MS &&
            Date.now() - silenceStartRef.current >= SILENCE_DURATION_MS
          ) {
            stopRecording()
          }
        } else {
          silenceStartRef.current = null
        }
      }, 100)
    }

    function stopRecording() {
      stopTimers()
      if (mediaRecorderRef.current?.state === 'recording') {
        mediaRecorderRef.current.stop()
      }
      cancelAnimationFrame(rafRef.current)
    }

    // ── Expose handle ─────────────────────────────────────────────────────

    useImperativeHandle(ref, () => ({
      warmup: async () => {
        await Promise.all([acquireMic(), fetchSpeechToken()])
      },
      start: () => { startRecording() },
    }))

    const isDisabled = disabled || stage === 'transcribing'

    // ── Idle ──────────────────────────────────────────────────────────────
    if (stage === 'idle') {
      return (
        <div className="flex flex-col items-center gap-2">
          {error && (
            <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 px-3 py-2 rounded-lg ring-1 ring-red-200 dark:ring-red-900 max-w-xs text-center">
              {error}
            </p>
          )}
          <button
            onClick={startRecording}
            disabled={isDisabled}
            aria-label="Start speaking"
            className={`
              relative flex items-center justify-center w-16 h-16 rounded-full transition-all duration-200
              ${isDisabled
                ? 'bg-indigo-100 dark:bg-zinc-800 text-indigo-300 dark:text-zinc-600 cursor-not-allowed'
                : 'bg-red-600 hover:bg-red-500 text-white shadow-xl shadow-red-600/30 active:scale-95 cursor-pointer'}
            `}
          >
            {!isDisabled && <span className="absolute w-20 h-20 rounded-full bg-red-400 opacity-20 animate-ping" />}
            <svg className="w-7 h-7 relative" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
              <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
              <line x1="12" y1="19" x2="12" y2="23"/>
              <line x1="8" y1="23" x2="16" y2="23"/>
            </svg>
          </button>
          <p className="text-xs text-indigo-400 dark:text-zinc-500">
            {isDisabled ? 'Please wait…' : 'Tap to speak'}
          </p>
        </div>
      )
    }

    // ── Recording ─────────────────────────────────────────────────────────
    if (stage === 'recording') {
      const progressPct = (elapsed / MAX_SECONDS) * 100
      return (
        <div className="space-y-3 w-full">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75"/>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-600"/>
              </span>
              <span className="text-sm font-bold text-red-600 dark:text-red-400">
                {silenceStartRef.current !== null ? 'Finishing…' : 'Listening…'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs tabular-nums text-indigo-500 dark:text-zinc-400">{elapsed}s</span>
              <button
                onClick={stopRecording}
                className="text-xs px-2.5 py-1 rounded-lg bg-indigo-100 dark:bg-zinc-800 text-indigo-600 dark:text-zinc-300 hover:bg-indigo-200 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>

          <div className="rounded-xl overflow-hidden bg-zinc-950 dark:bg-zinc-900 ring-1 ring-zinc-800 p-2">
            <canvas ref={canvasRef} width={480} height={48} className="w-full" aria-hidden="true" />
          </div>

          <div className="h-1 bg-indigo-100 dark:bg-zinc-700 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-1000"
              style={{
                width: `${progressPct}%`,
                background: progressPct > 80
                  ? 'linear-gradient(90deg,#f59e0b,#ef4444)'
                  : 'linear-gradient(90deg,#6366f1,#a78bfa)',
              }}
            />
          </div>
          <p className="text-center text-[11px] text-indigo-300 dark:text-zinc-600">
            Stops automatically after a pause
          </p>
        </div>
      )
    }

    // ── Transcribing ──────────────────────────────────────────────────────
    return (
      <div className="flex items-center gap-3 py-3">
        <div className="flex items-end gap-0.5 h-6">
          {[0,1,2,3,4].map(i => (
            <div key={i} className="w-1 rounded-full bg-indigo-500 dark:bg-indigo-400"
              style={{ height: '100%', animation: `pulseBar 0.9s ease-in-out ${i * 0.15}s infinite alternate` }} />
          ))}
        </div>
        <p className="text-sm text-indigo-600 dark:text-zinc-300">Processing…</p>
        <style>{`@keyframes pulseBar{from{transform:scaleY(0.2);opacity:0.5}to{transform:scaleY(1);opacity:1}}`}</style>
      </div>
    )
  }
)

export default ConversationRecorder
