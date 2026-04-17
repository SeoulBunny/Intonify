'use client'
import { useState, useRef, useEffect, useCallback } from 'react'
import type { PronunciationResult } from '../lib/types'

const MAX_SECONDS  = 30
const MAX_ATTEMPTS = 10

type Stage = 'idle' | 'recording' | 'preview' | 'analysing'

interface Props {
  referenceText: string
  onResult: (result: PronunciationResult, attemptNumber: number) => void
  attemptCount: number
}

export default function PronunciationRecorder({ referenceText, onResult, attemptCount }: Props) {
  const [stage,      setStage]      = useState<Stage>('idle')
  const [elapsed,    setElapsed]    = useState(0)
  const [error,      setError]      = useState<string | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef        = useRef<Blob[]>([])
  const timerRef         = useRef<ReturnType<typeof setInterval> | null>(null)
  const canvasRef        = useRef<HTMLCanvasElement>(null)
  const analyserRef      = useRef<AnalyserNode | null>(null)
  const rafRef           = useRef<number>(0)
  const streamRef        = useRef<MediaStream | null>(null)
  const blobRef          = useRef<Blob | null>(null)

  useEffect(() => {
    return () => {
      cleanup()
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [])

  useEffect(() => {
    cleanup()
    setStage('idle')
    setElapsed(0)
    setError(null)
    setPreviewUrl(null)
    blobRef.current = null
  }, [referenceText])

  function cleanup() {
    if (timerRef.current) clearInterval(timerRef.current)
    if (rafRef.current)   cancelAnimationFrame(rafRef.current)
    if (mediaRecorderRef.current?.state !== 'inactive') {
      try { mediaRecorderRef.current?.stop() } catch { /* ignore */ }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
  }

  async function startRecording() {
    setError(null)
    if (attemptCount >= MAX_ATTEMPTS) {
      setError(`Maximum ${MAX_ATTEMPTS} attempts reached for this sentence`)
      return
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Microphone access is not supported in this browser')
      return
    }
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
    } catch {
      setError('Microphone access denied. Please allow microphone access and try again.')
      return
    }

    streamRef.current  = stream
    chunksRef.current  = []

    const audioCtx = new AudioContext()
    const source   = audioCtx.createMediaStreamSource(stream)
    const analyser = audioCtx.createAnalyser()
    analyser.fftSize = 128
    source.connect(analyser)
    analyserRef.current = analyser
    drawSpectrum()

    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : 'audio/webm'

    const recorder = new MediaRecorder(stream, { mimeType })
    mediaRecorderRef.current = recorder

    recorder.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data) }
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: mimeType })
      blobRef.current = blob
      setPreviewUrl(URL.createObjectURL(blob))
      audioCtx.close().catch(() => {})
      cancelAnimationFrame(rafRef.current)
      setStage('preview')
    }

    recorder.start(100)
    setStage('recording')
    setElapsed(0)

    timerRef.current = setInterval(() => {
      setElapsed(s => {
        if (s + 1 >= MAX_SECONDS) { stopRecording(); return MAX_SECONDS }
        return s + 1
      })
    }, 1000)
  }

  function stopRecording() {
    if (timerRef.current) clearInterval(timerRef.current)
    if (mediaRecorderRef.current?.state === 'recording') mediaRecorderRef.current.stop()
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
    cancelAnimationFrame(rafRef.current)
  }

  function handleRerecord() {
    cleanup()
    if (previewUrl) { URL.revokeObjectURL(previewUrl); setPreviewUrl(null) }
    blobRef.current = null
    setStage('idle')
    setElapsed(0)
    setError(null)
  }

  async function handleSubmit() {
    if (!blobRef.current) return
    setError(null)
    setStage('analysing')
    try {
      const wavBuffer = await convertToWav(blobRef.current)
      const formData  = new FormData()
      formData.append('audio', new Blob([wavBuffer], { type: 'audio/wav' }), 'recording.wav')
      formData.append('referenceText', referenceText)

      const res  = await fetch('/api/pronunciation', { method: 'POST', body: formData })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? `Server error ${res.status}`)

      onResult(data as PronunciationResult, attemptCount + 1)
      setStage('idle')
    } catch (err: any) {
      setError(err.message ?? 'Analysis failed')
      setStage('preview')
    }
  }

  // Bar-based frequency spectrum visualiser
  const drawSpectrum = useCallback(() => {
    const canvas   = canvasRef.current
    const analyser = analyserRef.current
    if (!canvas || !analyser) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const cvs    = canvas
    const a      = analyser
    const c      = ctx
    const bufLen = a.frequencyBinCount
    const data   = new Uint8Array(bufLen)

    function draw() {
      a.getByteFrequencyData(data)
      const w = cvs.width
      const h = cvs.height
      c.clearRect(0, 0, w, h)

      const barCount = Math.min(bufLen, 48)
      const gap      = 2
      const barW     = (w - gap * (barCount - 1)) / barCount

      for (let i = 0; i < barCount; i++) {
        const ratio  = data[i] / 255
        const barH   = Math.max(3, ratio * h)
        const x      = i * (barW + gap)
        const y      = h - barH
        // Gradient: indigo → violet based on bar index
        const hue    = 240 + (i / barCount) * 60
        const light  = 55 + ratio * 15
        c.fillStyle  = `hsl(${hue}, 70%, ${light}%)`
        const radius = Math.min(barW / 2, 3)
        c.beginPath()
        c.roundRect(x, y, barW, barH, [radius, radius, 0, 0])
        c.fill()
      }
      rafRef.current = requestAnimationFrame(draw)
    }
    draw()
  }, [])

  const progressPct = (elapsed / MAX_SECONDS) * 100
  const remaining   = MAX_SECONDS - elapsed

  // ── Idle ────────────────────────────────────────────────────────────────────
  if (stage === 'idle') {
    const attemptsLeft = MAX_ATTEMPTS - attemptCount
    const maxed        = attemptCount >= MAX_ATTEMPTS

    return (
      <div className="space-y-5">
        {/* Tip banner */}
        <div className="flex items-start gap-3 px-4 py-3 rounded-xl bg-indigo-50 dark:bg-zinc-800/60 ring-1 ring-indigo-100 dark:ring-zinc-700">
          <svg className="w-4 h-4 mt-0.5 shrink-0 text-indigo-400 dark:text-zinc-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="12"/>
            <line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          <p className="text-xs text-indigo-600 dark:text-zinc-300 leading-relaxed">
            Listen to the correct pronunciation above before recording — it helps you nail the stress pattern.
          </p>
        </div>

        {/* Centred mic CTA */}
        <div className="flex flex-col items-center gap-4 py-4">
          {/* Decorative ring + mic */}
          <div className="relative flex items-center justify-center">
            <div className={`absolute w-24 h-24 rounded-full ${maxed ? 'bg-indigo-100 dark:bg-zinc-800' : 'bg-indigo-100 dark:bg-indigo-950/40'} opacity-50`} />
            <div className={`absolute w-16 h-16 rounded-full ${maxed ? 'bg-indigo-200 dark:bg-zinc-700' : 'bg-indigo-200 dark:bg-indigo-900/60'} opacity-60`} />
            <button
              onClick={startRecording}
              disabled={maxed}
              aria-label="Start recording"
              className={`
                relative z-10 flex items-center justify-center w-14 h-14 rounded-full
                transition-all duration-200 cursor-pointer
                ${maxed
                  ? 'bg-indigo-200 dark:bg-zinc-700 text-indigo-400 dark:text-zinc-500 cursor-not-allowed'
                  : 'bg-red-600 hover:bg-red-500 text-white shadow-xl shadow-red-600/30 active:scale-95'}
              `}
            >
              <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
                <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                <line x1="12" y1="19" x2="12" y2="23"/>
                <line x1="8"  y1="23" x2="16" y2="23"/>
              </svg>
            </button>
          </div>

          <div className="text-center space-y-1">
            <p className="text-sm font-semibold text-indigo-800 dark:text-zinc-100">
              {maxed ? 'No attempts remaining' : 'Tap to start recording'}
            </p>
            <p className="text-xs text-indigo-400 dark:text-zinc-500">
              {maxed
                ? 'Analyse a new sentence to continue'
                : attemptCount > 0
                  ? `Attempt ${attemptCount + 1} of ${MAX_ATTEMPTS}${attemptsLeft <= 3 ? ` · ${attemptsLeft} left` : ''}`
                  : `Up to ${MAX_SECONDS}s · ${MAX_ATTEMPTS} attempts per sentence`}
            </p>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/30 ring-1 ring-red-200 dark:ring-red-900 text-xs text-red-700 dark:text-red-400">
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
            </svg>
            {error}
          </div>
        )}
      </div>
    )
  }

  // ── Recording ──────────────────────────────────────────────────────────────
  if (stage === 'recording') {
    return (
      <div className="space-y-4">
        {/* Status bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75"/>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-600"/>
            </span>
            <span className="text-sm font-bold text-red-600 dark:text-red-400 tracking-wide">
              REC
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs tabular-nums font-semibold text-indigo-500 dark:text-zinc-400">
              {elapsed}s
            </span>
            {remaining <= 10 && (
              <span className="text-xs font-semibold text-amber-500 tabular-nums">
                {remaining}s left
              </span>
            )}
          </div>
        </div>

        {/* Spectrum canvas */}
        <div className="rounded-xl overflow-hidden bg-zinc-950 dark:bg-zinc-900 ring-1 ring-zinc-800 p-3">
          <canvas
            ref={canvasRef}
            width={560}
            height={64}
            className="w-full"
            aria-hidden="true"
          />
        </div>

        {/* Timer track */}
        <div className="space-y-1">
          <div className="h-1.5 bg-indigo-100 dark:bg-zinc-700 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-1000"
              style={{
                width: `${progressPct}%`,
                background: progressPct > 80
                  ? 'linear-gradient(90deg, #f59e0b, #ef4444)'
                  : 'linear-gradient(90deg, #6366f1, #a78bfa)',
              }}
            />
          </div>
          <div className="flex justify-between text-[10px] text-indigo-300 dark:text-zinc-600 tabular-nums">
            <span>0s</span><span>{MAX_SECONDS}s</span>
          </div>
        </div>

        {/* Stop button */}
        <button
          onClick={stopRecording}
          className="flex items-center gap-2.5 px-5 py-3 rounded-xl font-semibold text-sm bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white shadow-md shadow-indigo-500/20 active:scale-95 transition-all duration-150 cursor-pointer"
          aria-label="Stop recording"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
            <rect x="5" y="5" width="14" height="14" rx="2"/>
          </svg>
          Stop Recording
        </button>
      </div>
    )
  }

  // ── Preview ────────────────────────────────────────────────────────────────
  if (stage === 'preview') {
    return (
      <div className="space-y-4">
        {/* Preview card */}
        <div className="rounded-xl bg-indigo-50 dark:bg-zinc-800/60 ring-1 ring-indigo-100 dark:ring-zinc-700 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 text-indigo-500 dark:text-zinc-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 18V5l12-2v13"/>
              <circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
            </svg>
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-500 dark:text-zinc-400">
              Your recording
            </p>
          </div>
          {previewUrl && (
            <audio
              src={previewUrl}
              controls
              className="w-full h-10 accent-indigo-600"
              aria-label="Recording preview"
            />
          )}
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={handleSubmit}
            className="flex items-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm bg-red-600 hover:bg-red-500 text-white shadow-md shadow-red-600/20 active:scale-95 transition-all duration-150 cursor-pointer"
            aria-label="Submit for analysis"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
            Submit for Analysis
          </button>
          <button
            onClick={handleRerecord}
            className="flex items-center gap-2 px-4 py-3 rounded-xl font-semibold text-sm ring-1 ring-indigo-200 dark:ring-zinc-600 text-indigo-700 dark:text-zinc-200 hover:bg-indigo-50 dark:hover:bg-zinc-800 transition-all duration-150 cursor-pointer"
            aria-label="Re-record"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="1 4 1 10 7 10"/>
              <path d="M3.51 15a9 9 0 1 0 .49-4.12"/>
            </svg>
            Re-record
          </button>
          <button
            onClick={() => { handleRerecord(); setStage('idle') }}
            className="px-4 py-3 rounded-xl font-semibold text-sm text-indigo-400 dark:text-zinc-500 hover:text-indigo-600 dark:hover:text-zinc-300 hover:bg-indigo-50 dark:hover:bg-zinc-800 transition-all duration-150 cursor-pointer"
            aria-label="Cancel"
          >
            Cancel
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/30 ring-1 ring-red-200 dark:ring-red-900 text-xs text-red-700 dark:text-red-400">
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
            </svg>
            {error}
          </div>
        )}
      </div>
    )
  }

  // ── Analysing ──────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col items-center gap-4 py-6">
      {/* Pulsing bars animation */}
      <div className="flex items-end gap-1 h-10" aria-hidden="true">
        {[0, 1, 2, 3, 4].map(i => (
          <div
            key={i}
            className="w-1.5 rounded-full bg-indigo-500 dark:bg-indigo-400"
            style={{
              height: '100%',
              animation: `pulseBar 0.9s ease-in-out ${i * 0.15}s infinite alternate`,
            }}
          />
        ))}
      </div>
      <p className="text-sm font-semibold text-indigo-700 dark:text-zinc-200">
        Analysing your pronunciation…
      </p>
      <p className="text-xs text-indigo-400 dark:text-zinc-500">This usually takes a few seconds</p>
      <style>{`
        @keyframes pulseBar {
          from { transform: scaleY(0.2); opacity: 0.5; }
          to   { transform: scaleY(1);   opacity: 1;   }
        }
      `}</style>
    </div>
  )
}

// ── Client-side WebM → 16kHz PCM WAV conversion ─────────────────────────────

async function convertToWav(blob: Blob): Promise<ArrayBuffer> {
  const arrayBuffer = await blob.arrayBuffer()
  const audioCtx    = new AudioContext()
  let decoded: AudioBuffer
  try {
    decoded = await audioCtx.decodeAudioData(arrayBuffer)
  } finally {
    await audioCtx.close()
  }
  const TARGET_SR  = 16000
  const offlineCtx = new OfflineAudioContext(1, Math.ceil(decoded.duration * TARGET_SR), TARGET_SR)
  const source     = offlineCtx.createBufferSource()
  source.buffer    = decoded
  source.connect(offlineCtx.destination)
  source.start()
  const resampled  = await offlineCtx.startRendering()
  return encodeWav(resampled.getChannelData(0), TARGET_SR)
}

function encodeWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const bytesPerSamp = 2
  const dataBytes    = samples.length * bytesPerSamp
  const buf          = new ArrayBuffer(44 + dataBytes)
  const view         = new DataView(buf)
  const ws = (o: number, s: string) => { for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i)) }
  ws(0, 'RIFF'); view.setUint32(4, 36 + dataBytes, true); ws(8, 'WAVE'); ws(12, 'fmt ')
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * bytesPerSamp, true)
  view.setUint16(32, bytesPerSamp, true); view.setUint16(34, 16, true)
  ws(36, 'data'); view.setUint32(40, dataBytes, true)
  let offset = 44
  for (let i = 0; i < samples.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true)
  }
  return buf
}
