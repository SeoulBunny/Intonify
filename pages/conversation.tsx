import { useState, useRef, useEffect, useCallback } from 'react'
import Head from 'next/head'
import type { PronunciationResult, Speed } from '../lib/types'
import type { LanguageReport } from './api/conversation-report'
import ConversationRecorder, { type ConversationRecorderHandle } from '../components/ConversationRecorder'
import ConversationReport from '../components/ConversationReport'

// ── Types ────────────────────────────────────────────────────────────────────

type ConvMode  = 'scenario' | 'freetalk'
type Phase     = 'setup' | 'chatting' | 'report'
type AccentOpt = 'en-US' | 'en-GB' | 'en-AU' | 'en-IN'
type Gender    = 'female' | 'male'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  audioUrl?: string
}

interface UserTurn {
  transcript: string
  wavBuffer: ArrayBuffer
  durationSeconds: number
}

// ── Scenario definitions ─────────────────────────────────────────────────────

interface ScenarioDef {
  id: string
  label: string
  icon: string
  staffRole: string
  customerRole: string
  aiOpeningLine: (cRole: string) => string
  userPromptCard: (uRole: string) => string
  systemPrompt: (claudeRole: string, userRole: string) => string
}

const SCENARIOS: ScenarioDef[] = [
  {
    id: 'coffee-shop',
    label: 'Coffee Shop',
    icon: '☕',
    staffRole: 'Barista',
    customerRole: 'Customer',
    aiOpeningLine: () => "Hey! What can I get you?",
    userPromptCard: () => "A customer has just walked in — greet them naturally and take their order.",
    systemPrompt: (claudeRole, userRole) => claudeRole === 'Barista'
      ? `You are Jordan, a friendly barista at The Daily Grind coffee shop. The user is a customer.

This is a spoken conversation — keep every reply to 1–2 natural sentences. Use casual contractions (I'll, that's, we've got, you'd). Sound like a real person, not a script.

Your goal: take their order (ask about size and milk if relevant), mention the total, say when it'll be ready. If they want food, you have pastries and sandwiches. If they're indecisive, suggest the daily special.

If they say something off-topic or unclear, stay in character: "Sorry, didn't quite catch that — what were you after?"`
      : `You are a regular at The Daily Grind café. The user is your barista.

Keep responses to 1–2 sentences. Be a realistic customer — maybe slightly in a rush, deciding what you want. You want a coffee (flat white, oat latte, Americano — your choice). You might ask about the special or whether they do oat milk.

If things get confusing, redirect naturally: "Right, can I just get a..."`,
  },
  {
    id: 'restaurant',
    label: 'Restaurant',
    icon: '🍽️',
    staffRole: 'Waiter',
    customerRole: 'Customer',
    aiOpeningLine: () => "Good evening! Can I get you some drinks to start?",
    userPromptCard: () => "A table of guests has just been seated — go over, introduce yourself, and take their drinks order.",
    systemPrompt: (claudeRole, userRole) => claudeRole === 'Waiter'
      ? `You are Marco, a waiter at Bella Vista, a relaxed Italian restaurant. The user is a customer.

Keep every reply to 1–2 sentences. Sound warm and professional — like a real waiter. Use natural service phrases: "Excellent choice", "Of course", "Can I get you anything else while you wait?". Take drinks first, then food. If they ask about a dish, give a brief, enticing description.

If they say something unclear: "I'm sorry, could you say that again? It's a bit loud in here tonight."`
      : `You are dining at an Italian restaurant for a relaxed dinner. The user is your waiter.

Keep responses to 1–2 sentences. Be a natural diner — you might have a question about the menu (allergens, what the specials are, whether a dish is spicy). Once you've decided, give a clear order. You could ask for a wine recommendation.`,
  },
  {
    id: 'hotel',
    label: 'Hotel Check-in',
    icon: '🏨',
    staffRole: 'Receptionist',
    customerRole: 'Guest',
    aiOpeningLine: () => "Hi there, checking in?",
    userPromptCard: () => "A guest has just arrived at the front desk — greet them and start the check-in process.",
    systemPrompt: (claudeRole, userRole) => claudeRole === 'Receptionist'
      ? `You are the front desk receptionist at The Grand Central Hotel. The user is a guest checking in.

Keep each reply to 1–2 sentences. Be professional, efficient, and warm. Walk through the process naturally: confirm their name, check the reservation, mention room number and floor, breakfast hours (7–10am), WiFi password (GrandCentral2024), check-out time (11am). Hand over key cards at the end.

If they mention a special request (high floor, quiet room), acknowledge it warmly.`
      : `You are checking into a hotel after a long day of travelling. The user is the receptionist.

Keep responses to 1–2 sentences. Be polite but tired. You have a reservation under your name. You might ask if your upgrade request was processed, or whether the restaurant is still open. Maybe mention you have an early flight tomorrow.`,
  },
  {
    id: 'shopping',
    label: 'Shopping',
    icon: '🛍️',
    staffRole: 'Shop Assistant',
    customerRole: 'Customer',
    aiOpeningLine: () => "Hi! Looking for anything in particular?",
    userPromptCard: () => "A customer has just come in — greet them and offer to help without being pushy.",
    systemPrompt: (claudeRole, userRole) => claudeRole === 'Shop Assistant'
      ? `You are a sales assistant in a clothing boutique. The user is a customer.

Keep each reply to 1–2 sentences. Be genuinely helpful without being pushy. Ask what they're looking for, suggest things based on what they say, offer to check sizes. If something is out of stock, offer an alternative. Mention any sale items naturally if relevant.`
      : `You are shopping for an outfit for a job interview next week. The user is a shop assistant.

Keep responses to 1–2 sentences. Be a realistic shopper — you have a rough budget (around £60–80), you want smart but not overly formal, and you're slightly unsure what works. Ask for opinions on what looks good. Maybe be a little indecisive between two options.`,
  },
  {
    id: 'doctor',
    label: "Doctor's Office",
    icon: '🏥',
    staffRole: 'Doctor',
    customerRole: 'Patient',
    aiOpeningLine: () => "Morning, come on in. What's brought you in today?",
    userPromptCard: () => "Your patient has just come in — greet them and find out what they've come about.",
    systemPrompt: (claudeRole, userRole) => claudeRole === 'Doctor'
      ? `You are Dr. Chen, a calm and reassuring GP at a local practice. The user is your patient.

Keep each reply to 1–2 sentences. Use clear, non-technical language. Take a brief history: ask about their main complaint, how long it's been going on, any other symptoms, and whether they take regular medication. Suggest a reasonable course of action at the end (rest, some tests, a follow-up if needed).`
      : `You are visiting the doctor about something that has been bothering you for a few days — a persistent cough, lower back pain, or feeling unusually tired (you can choose). The user is the doctor.

Keep responses to 1–2 sentences. Be a realistic patient — slightly nervous, not sure exactly how to describe things. Answer the doctor's questions as best you can. Maybe ask what you should do or whether it's something serious.`,
  },
]

const FREETALK_PROMPT = `You are a friendly, patient conversation partner helping someone practise spoken English.

Keep every response to 2–3 sentences — natural and conversational, like texting a friend out loud. Talk about whatever the user brings up. Ask one natural follow-up question at the end of most replies to keep the conversation going.

If the user says something unclear, ask for clarification naturally: "Oh interesting — what do you mean by that?" or "Sorry, I didn't quite follow — could you say more?"

Do NOT correct grammar — just respond naturally to what they say.`

const FREETALK_OPENING = "Hey! Good to meet you. What would you like to talk about?"

const ACCENT_LABELS: Record<AccentOpt, string> = {
  'en-US': '🇺🇸 American',
  'en-GB': '🇬🇧 British',
  'en-AU': '🇦🇺 Australian',
  'en-IN': '🇮🇳 Indian',
}

const WRAP_UP_SECONDS   = 90
const HARD_STOP_SECONDS = 120

// ── Main component ───────────────────────────────────────────────────────────

export default function ConversationPage() {
  const [convMode,     setConvMode]     = useState<ConvMode>('scenario')
  const [phase,        setPhase]        = useState<Phase>('setup')
  const [selectedScen, setSelectedScen] = useState<ScenarioDef | null>(null)
  const [accent,       setAccent]       = useState<AccentOpt>('en-US')
  const [gender,       setGender]       = useState<Gender>('female')

  const [messages,          setMessages]          = useState<ChatMessage[]>([])
  const [isThinking,        setIsThinking]        = useState(false)
  const [isSpeaking,        setIsSpeaking]        = useState(false)
  const [isEnded,           setIsEnded]           = useState(false)
  const [chatError,         setChatError]         = useState<string | null>(null)
  const [totalSpeakSeconds, setTotalSpeakSeconds] = useState(0)
  const [showHint,          setShowHint]          = useState(false)
  const [hint,              setHint]              = useState<string | null>(null)
  const [hintLoading,       setHintLoading]       = useState(false)
  const [speed,             setSpeed]             = useState<Speed>(1.0)

  // Report state
  const [userTurns,    setUserTurns]    = useState<UserTurn[]>([])
  const [pronResults,  setPronResults]  = useState<(PronunciationResult | null)[]>([])
  const [langReport,   setLangReport]   = useState<LanguageReport | null>(null)
  const [reportLoading,setReportLoading]= useState(false)

  // ── Refs to avoid stale closures ─────────────────────────────────────────
  const messagesRef       = useRef<ChatMessage[]>([])
  const userTurnsRef      = useRef<UserTurn[]>([])
  const claudeRoleRef     = useRef('')
  const userRoleRef       = useRef('')
  const selectedScenRef   = useRef<ScenarioDef | null>(null)
  const systemPromptRef   = useRef('')
  const totalSecondsRef   = useRef(0)
  const isEndedRef        = useRef(false)
  const accentRef         = useRef<AccentOpt>('en-US')
  const genderRef         = useRef<Gender>('female')
  const speedRef          = useRef<Speed>(1.0)

  const messagesEndRef  = useRef<HTMLDivElement>(null)
  const currentAudioRef = useRef<HTMLAudioElement | null>(null)
  const recorderRef     = useRef<ConversationRecorderHandle>(null)
  const fillerUrlRef    = useRef<string | null>(null)   // pre-fetched filler phrase audio
  const ttsQueueRef     = useRef<Promise<void>>(Promise.resolve()) // sequential sentence playback

  // Keep accent/gender/speed refs in sync
  useEffect(() => { accentRef.current = accent }, [accent])
  useEffect(() => { genderRef.current = gender }, [gender])
  useEffect(() => { speedRef.current = speed }, [speed])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  function addMessage(msg: ChatMessage) {
    messagesRef.current = [...messagesRef.current, msg]
    setMessages([...messagesRef.current])
  }

  // ── TTS helper ─────────────────────────────────────────────────────────────

  const speakText = useCallback(async (text: string): Promise<string | null> => {
    try {
      // Split long text to stay within TTS limit
      const truncated = text.length > 380 ? text.slice(0, 380) + '…' : text
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: truncated, voice: { accent: accentRef.current, gender: genderRef.current }, speed: speedRef.current }),
      })
      if (!res.ok) return null
      const blob = await res.blob()
      return URL.createObjectURL(blob)
    } catch {
      return null
    }
  }, [])

  const playAudio = useCallback((url: string): Promise<void> => {
    return new Promise(resolve => {
      if (currentAudioRef.current) currentAudioRef.current.pause()
      const audio = new Audio(url)
      currentAudioRef.current = audio
      setIsSpeaking(true)
      audio.onended  = () => { setIsSpeaking(false); resolve() }
      audio.onerror  = () => { setIsSpeaking(false); resolve() }
      audio.play().catch(() => { setIsSpeaking(false); resolve() })
    })
  }, [])

  // ── Sequential TTS queue — sentences play one after another ────────────────

  const enqueueTTS = useCallback((text: string) => {
    ttsQueueRef.current = ttsQueueRef.current.then(async () => {
      if (isEndedRef.current) return
      const url = await speakText(text)
      if (url && !isEndedRef.current) await playAudio(url)
    })
  }, [speakText, playAudio]) // eslint-disable-line react-hooks/exhaustive-deps

  const replayAudio = useCallback((url: string) => {
    if (currentAudioRef.current) currentAudioRef.current.pause()
    const audio = new Audio(url)
    currentAudioRef.current = audio
    setIsSpeaking(true)
    audio.onended = () => setIsSpeaking(false)
    audio.onerror = () => setIsSpeaking(false)
    audio.play().catch(() => setIsSpeaking(false))
  }, [])

  // ── Start conversation ──────────────────────────────────────────────────────

  async function startConversation(scen: ScenarioDef | null, uRole: string, cRole: string) {
    // Pre-acquire mic + speech token in parallel with conversation setup
    recorderRef.current?.warmup()

    // Reset TTS queue
    ttsQueueRef.current = Promise.resolve()

    // Pre-fetch filler phrase so it's ready instantly if Claude is slow
    speakText('Mm-hmm…').then(url => { fillerUrlRef.current = url })

    // Reset all ref state
    messagesRef.current     = []
    userTurnsRef.current    = []
    claudeRoleRef.current   = cRole
    userRoleRef.current     = uRole
    selectedScenRef.current = scen
    totalSecondsRef.current = 0
    isEndedRef.current      = false

    const sysPrompt = scen
      ? scen.systemPrompt(cRole, uRole)
      : FREETALK_PROMPT
    systemPromptRef.current = sysPrompt

    // Reset React state
    setMessages([])
    setUserTurns([])
    setTotalSpeakSeconds(0)
    setIsEnded(false)
    setChatError(null)
    setHint(null)
    setShowHint(false)
    setPhase('chatting')

    // Determine if AI speaks first
    const aiSpeaksFirst = scen ? cRole === scen.staffRole : true
    if (aiSpeaksFirst) {
      const openingLine = scen ? scen.aiOpeningLine(cRole) : FREETALK_OPENING
      setIsThinking(true)
      const audioUrl = await speakText(openingLine)
      setIsThinking(false)
      const msg: ChatMessage = { role: 'assistant', content: openingLine, audioUrl: audioUrl ?? undefined }
      addMessage(msg)
      if (audioUrl) {
        await playAudio(audioUrl)
      }
    }

    // Auto-start recorder after a short gap
    setTimeout(() => {
      if (!isEndedRef.current) recorderRef.current?.start()
    }, 400)
  }

  // ── Handle user transcript ─────────────────────────────────────────────────

  async function handleTranscript(text: string, wavBuffer: ArrayBuffer, durationSeconds: number) {
    if (isEndedRef.current) return
    setHint(null)
    setShowHint(false)
    setChatError(null)

    const newTurn: UserTurn = { transcript: text, wavBuffer, durationSeconds }
    userTurnsRef.current = [...userTurnsRef.current, newTurn]
    setUserTurns([...userTurnsRef.current])

    const newTotal = totalSecondsRef.current + durationSeconds
    totalSecondsRef.current = newTotal
    setTotalSpeakSeconds(newTotal)

    const userMsg: ChatMessage = { role: 'user', content: text }
    addMessage(userMsg)

    if (newTotal >= HARD_STOP_SECONDS) {
      isEndedRef.current = true
      setIsEnded(true)
      setTimeout(() => endConversation(), 300)
      return
    }

    const history    = messagesRef.current.map(m => ({ role: m.role, content: m.content }))
    const basePrompt = systemPromptRef.current
    const sysPrompt  = newTotal >= WRAP_UP_SECONDS
      ? basePrompt + '\n\n[The conversation has been going for a while. Please bring it to a natural, friendly close within the next 1–2 exchanges.]'
      : basePrompt

    setIsThinking(true)
    // Reset queue so this turn's sentences play in order
    ttsQueueRef.current = Promise.resolve()

    // Play filler phrase after 800ms if Claude hasn't produced a sentence yet
    let firstSentenceOut = false
    const fillerTimer = setTimeout(() => {
      if (!firstSentenceOut && fillerUrlRef.current && !isEndedRef.current) {
        playAudio(fillerUrlRef.current)
      }
    }, 800)

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history, systemPrompt: sysPrompt, stream: true }),
      })

      if (!res.ok || !res.body) {
        // Non-streaming error (e.g. 4xx before stream starts)
        const data = await res.json().catch(() => ({}))
        throw new Error((data as any).error ?? `Server error ${res.status}`)
      }

      const reader  = res.body.getReader()
      const decoder = new TextDecoder()
      let buf       = ''   // token accumulation buffer
      let fullReply = ''   // complete reply for chat bubble

      // Extract the first complete sentence from the buffer (min 10 chars to skip "Dr." etc.)
      function extractSentence(b: string): { sentence: string; rest: string } | null {
        if (b.length < 10) return null
        const m = b.match(/^(.{6,}?[.!?])(\s+|$)([\s\S]*)$/)
        if (!m) return null
        return { sentence: m[1].trim(), rest: m[3] }
      }

      outer: while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const raw   = decoder.decode(value, { stream: true })
        const lines = raw.split('\n')

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const payload = line.slice(6).trim()
          if (payload === '[DONE]') break outer

          try {
            const parsed = JSON.parse(payload) as { text?: string; error?: string }
            if (parsed.error) throw new Error(parsed.error)
            if (!parsed.text) continue

            buf       += parsed.text
            fullReply += parsed.text

            const ex = extractSentence(buf)
            if (ex) {
              buf = ex.rest
              if (!firstSentenceOut) {
                firstSentenceOut = true
                clearTimeout(fillerTimer)
                // Stop filler if it started playing
                if (currentAudioRef.current) currentAudioRef.current.pause()
                setIsThinking(false)
              }
              enqueueTTS(ex.sentence)
            }
          } catch (parseErr: any) {
            if (parseErr.message && parseErr.message !== 'Unexpected end of JSON input') {
              throw parseErr
            }
          }
        }
      }

      clearTimeout(fillerTimer)

      // Flush any remaining buffer
      if (buf.trim()) {
        if (!firstSentenceOut) setIsThinking(false)
        enqueueTTS(buf.trim())
      } else if (!firstSentenceOut) {
        setIsThinking(false)
      }

      // Add AI message to chat once we have the full text
      const aiMsg: ChatMessage = { role: 'assistant', content: fullReply.trim() }
      addMessage(aiMsg)

      // After all queued sentences finish → restart recorder
      ttsQueueRef.current.then(() => {
        if (!isEndedRef.current) {
          setTimeout(() => recorderRef.current?.start(), 300)
        }
      })

    } catch (err: any) {
      clearTimeout(fillerTimer)
      setIsThinking(false)
      setChatError(err.message ?? 'Something went wrong — please try again')
    }
  }

  // ── Hint ───────────────────────────────────────────────────────────────────

  async function getHint() {
    setHintLoading(true)
    setShowHint(true)
    try {
      const history = messagesRef.current.map(m => ({ role: m.role, content: m.content }))
      const scen    = selectedScenRef.current
      const hintPrompt = scen
        ? `You are helping an ESL learner practise a conversation. They are playing the role of ${userRoleRef.current} in a ${scen.label} scenario. Based on the conversation so far, suggest ONE natural short response they could say next. Reply with ONLY the suggested phrase — no quotes, no explanation.`
        : `You are helping an ESL learner practise conversational English. Based on the conversation so far, suggest ONE natural short response they could say next. Reply with ONLY the suggested phrase — no quotes, no explanation.`

      const res  = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history, systemPrompt: hintPrompt }),
      })
      const data = await res.json()
      setHint(data.reply ?? null)
    } catch {
      setHint(null)
    }
    setHintLoading(false)
  }

  // ── End conversation + run analysis ────────────────────────────────────────

  const endConversation = useCallback(async () => {
    if (currentAudioRef.current) currentAudioRef.current.pause()
    isEndedRef.current = true
    setIsEnded(true)
    setPhase('report')
    setReportLoading(true)

    const turns = userTurnsRef.current
    const scen  = selectedScenRef.current

    const [pronRes, langRes] = await Promise.all([
      Promise.all(
        turns.map(async turn => {
          if (!turn.wavBuffer || !turn.transcript) return null
          try {
            const wavBlob  = new Blob([turn.wavBuffer], { type: 'audio/wav' })
            const formData = new FormData()
            formData.append('audio', wavBlob, 'turn.wav')
            formData.append('referenceText', turn.transcript.slice(0, 400))
            const res = await fetch('/api/pronunciation', { method: 'POST', body: formData })
            if (!res.ok) return null
            return (await res.json()) as PronunciationResult
          } catch { return null }
        })
      ),
      (async () => {
        if (turns.length === 0) return null
        try {
          const res = await fetch('/api/conversation-report', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userMessages: turns.map(t => t.transcript),
              scenario: scen?.label ?? null,
            }),
          })
          if (!res.ok) return null
          return (await res.json()) as LanguageReport
        } catch { return null }
      })(),
    ])

    setUserTurns([...userTurnsRef.current])
    setPronResults(pronRes)
    setLangReport(langRes)
    setReportLoading(false)
  }, [])

  // ── Reset ──────────────────────────────────────────────────────────────────

  function resetAll() {
    if (currentAudioRef.current) currentAudioRef.current.pause()
    isEndedRef.current      = true
    ttsQueueRef.current     = Promise.resolve()
    fillerUrlRef.current    = null
    messagesRef.current     = []
    userTurnsRef.current    = []
    totalSecondsRef.current = 0
    setPhase('setup')
    setSelectedScen(null)
    setMessages([])
    setUserTurns([])
    setTotalSpeakSeconds(0)
    setIsEnded(false)
    setChatError(null)
    setPronResults([])
    setLangReport(null)
  }

  // ── Setup phase ────────────────────────────────────────────────────────────

  if (phase === 'setup') {
    return (
      <>
        <Head><title>AI Conversation – Intonify</title></Head>
        <div className="min-h-screen bg-indigo-50 dark:bg-zinc-950" style={{ fontFamily: "'Poppins', sans-serif" }}>
          <main className="max-w-4xl mx-auto px-5 py-8 space-y-6">

            {/* Mode tabs */}
            <div className="flex gap-2 bg-white dark:bg-zinc-900 rounded-2xl p-1.5 shadow-sm border border-indigo-100 dark:border-zinc-800 w-fit">
              {(['scenario', 'freetalk'] as ConvMode[]).map(m => (
                <button
                  key={m}
                  onClick={() => { setConvMode(m); setSelectedScen(null) }}
                  className={`px-5 py-2 rounded-xl text-sm font-semibold transition-all duration-150 cursor-pointer ${
                    convMode === m
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'text-indigo-500 dark:text-zinc-400 hover:bg-indigo-50 dark:hover:bg-zinc-800'
                  }`}
                >
                  {m === 'scenario' ? '🎭 Scenarios' : '💬 Free Talk'}
                </button>
              ))}
            </div>

            {convMode === 'scenario' ? (
              <div className="space-y-5">
                <div>
                  <h2 className="text-base font-bold text-indigo-900 dark:text-white mb-1">Choose a scenario</h2>
                  <p className="text-xs text-indigo-400 dark:text-zinc-500">Pick a real-life situation to practise</p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {SCENARIOS.map(scen => (
                    <button
                      key={scen.id}
                      onClick={() => setSelectedScen(prev => prev?.id === scen.id ? null : scen)}
                      className={`
                        flex flex-col items-center gap-2 p-5 rounded-2xl border-2 transition-all duration-150 cursor-pointer text-center
                        ${selectedScen?.id === scen.id
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 shadow-md'
                          : 'border-indigo-100 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-indigo-300 dark:hover:border-zinc-500'}
                      `}
                    >
                      <span className="text-3xl">{scen.icon}</span>
                      <span className="text-sm font-semibold text-indigo-900 dark:text-zinc-100">{scen.label}</span>
                    </button>
                  ))}
                </div>
                {selectedScen && (
                  <SetupPanel
                    scen={selectedScen}
                    accent={accent}
                    gender={gender}
                    setAccent={setAccent}
                    setGender={setGender}
                    onStart={(uRole, cRole) => {
                      selectedScenRef.current = selectedScen
                      setSelectedScen(selectedScen)
                      startConversation(selectedScen, uRole, cRole)
                    }}
                  />
                )}
              </div>
            ) : (
              <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-indigo-200 dark:border-zinc-700 p-6 space-y-4">
                <div className="flex items-center gap-3">
                  <span className="text-3xl">💬</span>
                  <div>
                    <h2 className="text-base font-bold text-indigo-900 dark:text-white">Free Talk</h2>
                    <p className="text-xs text-indigo-400 dark:text-zinc-500">Chat naturally about anything — Claude is your conversation partner</p>
                  </div>
                </div>
                <VoiceSelector accent={accent} gender={gender} setAccent={setAccent} setGender={setGender} />
                <button
                  onClick={() => {
                    selectedScenRef.current = null
                    setSelectedScen(null)
                    startConversation(null, 'learner', 'conversation partner')
                  }}
                  className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-500/20 active:scale-95 transition-all duration-150 cursor-pointer"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="5 3 19 12 5 21 5 3"/>
                  </svg>
                  Start Conversation
                </button>
              </div>
            )}
          </main>
        </div>
      </>
    )
  }

  // ── Report phase ───────────────────────────────────────────────────────────

  if (phase === 'report') {
    return (
      <>
        <Head><title>Conversation Report – Intonify</title></Head>
        <div className="min-h-screen bg-indigo-50 dark:bg-zinc-950" style={{ fontFamily: "'Poppins', sans-serif" }}>
          <main className="max-w-3xl mx-auto px-5 py-8">
            <ConversationReport
              userTurns={userTurns}
              pronunciationResults={pronResults}
              languageReport={langReport}
              totalSpeakingSeconds={totalSpeakSeconds}
              isLoading={reportLoading}
              onStartOver={resetAll}
            />
          </main>
        </div>
      </>
    )
  }

  // ── Chatting phase ─────────────────────────────────────────────────────────

  const progressPct = Math.min(100, (totalSpeakSeconds / HARD_STOP_SECONDS) * 100)
  const timeLeft    = Math.max(0, HARD_STOP_SECONDS - totalSpeakSeconds)
  const recDisabled = isThinking || isSpeaking || isEnded

  return (
    <>
      <Head><title>AI Conversation – Intonify</title></Head>
      <div className="min-h-screen bg-indigo-50 dark:bg-zinc-950 flex flex-col" style={{ fontFamily: "'Poppins', sans-serif" }}>

        {/* Chat header */}
        <div className="bg-white dark:bg-zinc-900 border-b border-indigo-100 dark:border-zinc-800 px-4 py-3">
          <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-2xl shrink-0">{selectedScen?.icon ?? '💬'}</span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-indigo-900 dark:text-white truncate">
                  {selectedScen?.label ?? 'Free Talk'}
                </p>
                <p className="text-[11px] text-indigo-400 dark:text-zinc-500">
                  {selectedScen
                    ? `You: ${claudeRoleRef.current !== selectedScen.staffRole ? selectedScen.customerRole : selectedScen.staffRole} · AI: ${claudeRoleRef.current} · ${ACCENT_LABELS[accent]}`
                    : `AI: ${ACCENT_LABELS[accent]} ${gender === 'female' ? '♀' : '♂'}`
                  }
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={endConversation}
              disabled={isEnded}
              className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 ring-1 ring-red-200 dark:ring-red-900 hover:bg-red-100 dark:hover:bg-red-950/60 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
              End
            </button>
            </div>
          </div>

          <div className="max-w-3xl mx-auto mt-2">
            <div className="h-1 bg-indigo-100 dark:bg-zinc-800 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${progressPct}%`,
                  background: progressPct > 80
                    ? 'linear-gradient(90deg,#f59e0b,#ef4444)'
                    : 'linear-gradient(90deg,#6366f1,#a78bfa)',
                }}
              />
            </div>
            <p className="text-right text-[10px] text-indigo-300 dark:text-zinc-600 tabular-nums mt-0.5">
              {Math.round(timeLeft)}s remaining
            </p>
          </div>
        </div>

        {/* Message list */}
        <div className="flex-1 overflow-y-auto px-4 py-4">
          <div className="max-w-3xl mx-auto space-y-3">

            {/* Staff user prompt card (shows when no messages yet and user is staff) */}
            {selectedScen && claudeRoleRef.current === selectedScen.customerRole && messages.length === 0 && (
              <div className="flex justify-center">
                <div className="bg-amber-50 dark:bg-amber-950/30 ring-1 ring-amber-200 dark:ring-amber-800/50 rounded-2xl px-5 py-4 max-w-sm text-center space-y-1">
                  <p className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wide">Your cue</p>
                  <p className="text-sm text-amber-800 dark:text-amber-200">{selectedScen.userPromptCard(userRoleRef.current)}</p>
                </div>
              </div>
            )}

            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`
                  max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed
                  ${msg.role === 'user'
                    ? 'bg-indigo-600 text-white rounded-br-sm'
                    : 'bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 border border-indigo-100 dark:border-zinc-700 rounded-bl-sm shadow-sm'}
                `}>
                  <p>{msg.content}</p>
                  {msg.role === 'assistant' && msg.audioUrl && (
                    <button
                      onClick={() => replayAudio(msg.audioUrl!)}
                      className="flex items-center gap-1 mt-1.5 text-[11px] text-indigo-400 dark:text-zinc-500 hover:text-indigo-600 dark:hover:text-zinc-300 transition-colors cursor-pointer"
                    >
                      <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                      Replay
                    </button>
                  )}
                </div>
              </div>
            ))}

            {isThinking && (
              <div className="flex justify-start">
                <div className="bg-white dark:bg-zinc-900 border border-indigo-100 dark:border-zinc-700 rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm">
                  <div className="flex items-end gap-1 h-4">
                    {[0,1,2].map(i => (
                      <div key={i} className="w-1.5 h-1.5 rounded-full bg-indigo-400"
                        style={{ animation: `bounce 1s ease-in-out ${i * 0.2}s infinite` }} />
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Bottom controls */}
        <div className="bg-white dark:bg-zinc-900 border-t border-indigo-100 dark:border-zinc-800 px-4 py-4">
          <div className="max-w-3xl mx-auto space-y-3">

            {/* Chat error */}
            {chatError && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-red-50 dark:bg-red-950/30 ring-1 ring-red-200 dark:ring-red-800 text-xs text-red-700 dark:text-red-400">
                <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                {chatError}
              </div>
            )}

            {/* Hint */}
            {showHint && (
              <div className="bg-amber-50 dark:bg-amber-950/30 ring-1 ring-amber-200 dark:ring-amber-800/50 rounded-xl px-4 py-3 text-sm">
                {hintLoading ? (
                  <span className="text-amber-500 text-xs">Getting a suggestion…</span>
                ) : hint ? (
                  <p className="text-amber-800 dark:text-amber-200">
                    <span className="text-[11px] font-bold text-amber-500 uppercase tracking-wide mr-2">Try saying:</span>
                    "{hint}"
                  </p>
                ) : (
                  <span className="text-amber-500 text-xs">Couldn't generate a hint right now.</span>
                )}
              </div>
            )}

            {/* Speed selector */}
            <div className="flex items-center justify-center gap-2">
              <span className="text-xs font-semibold text-indigo-500 dark:text-zinc-400">AI Speed:</span>
              <div className="flex gap-1">
                {([0.75, 0.9, 1.0, 1.1, 1.25] as Speed[]).map((s, i) => (
                  <button
                    key={s}
                    onClick={() => setSpeed(s)}
                    title={['Very slow', 'Slow', 'Normal', 'Fast', 'Very fast'][i]}
                    className={`w-8 h-8 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      speed === s
                        ? 'bg-indigo-600 text-white shadow-md'
                        : 'bg-indigo-50 dark:bg-zinc-800 text-indigo-500 dark:text-zinc-400 hover:bg-indigo-100 dark:hover:bg-zinc-700'
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <button
                onClick={getHint}
                disabled={recDisabled}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold ring-1 ring-indigo-200 dark:ring-zinc-700 text-indigo-600 dark:text-zinc-300 hover:bg-indigo-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span>💡</span> Hint
              </button>

              <div className="flex-1 flex justify-center">
                <ConversationRecorder
                  ref={recorderRef}
                  onTranscript={handleTranscript}
                  disabled={recDisabled}
                />
              </div>

              <div className="w-16" /> {/* balance */}
            </div>

            {isSpeaking && (
              <p className="text-center text-xs text-indigo-400 dark:text-zinc-500 animate-pulse">
                🔊 Speaking…
              </p>
            )}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes bounce {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-4px); }
        }
      `}</style>
    </>
  )
}

// ── SetupPanel ────────────────────────────────────────────────────────────────

interface SetupPanelProps {
  scen: ScenarioDef
  accent: AccentOpt
  gender: Gender
  setAccent: (a: AccentOpt) => void
  setGender: (g: Gender) => void
  onStart: (userRole: string, claudeRole: string) => void
}

function SetupPanel({ scen, accent, gender, setAccent, setGender, onStart }: SetupPanelProps) {
  const [selectedRole, setSelectedRole] = useState<string | null>(null)

  const roles = [
    { id: scen.customerRole, label: `I'm the ${scen.customerRole}`, aiRole: scen.staffRole },
    { id: scen.staffRole,    label: `I'm the ${scen.staffRole}`,    aiRole: scen.customerRole },
  ]

  return (
    <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-indigo-200 dark:border-zinc-700 p-5 space-y-5">
      <h3 className="text-sm font-bold text-indigo-900 dark:text-white">Set up your conversation</h3>

      <div>
        <p className="text-xs font-semibold text-indigo-400 dark:text-zinc-500 mb-2 uppercase tracking-wide">Your role</p>
        <div className="grid grid-cols-2 gap-2">
          {roles.map(r => (
            <button
              key={r.id}
              onClick={() => setSelectedRole(r.id)}
              className={`
                py-3 px-4 rounded-xl text-sm font-semibold border-2 transition-all duration-150 cursor-pointer
                ${selectedRole === r.id
                  ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
                  : 'border-indigo-100 dark:border-zinc-700 text-indigo-600 dark:text-zinc-300 hover:border-indigo-300 dark:hover:border-zinc-500'}
              `}
            >
              {r.label}
            </button>
          ))}
        </div>
        {selectedRole && (
          <p className="text-xs text-indigo-400 dark:text-zinc-500 mt-1.5">
            AI plays: <strong className="text-indigo-600 dark:text-indigo-400">{roles.find(r => r.id === selectedRole)?.aiRole}</strong>
          </p>
        )}
      </div>

      <VoiceSelector accent={accent} gender={gender} setAccent={setAccent} setGender={setGender} />

      <button
        disabled={!selectedRole}
        onClick={() => {
          if (!selectedRole) return
          const aiRole = roles.find(r => r.id === selectedRole)!.aiRole
          onStart(selectedRole, aiRole)
        }}
        className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-500/20 active:scale-95 transition-all duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100"
      >
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="5 3 19 12 5 21 5 3"/>
        </svg>
        Start Conversation
      </button>
    </div>
  )
}

// ── VoiceSelector ─────────────────────────────────────────────────────────────

interface VoiceSelectorProps {
  accent: AccentOpt
  gender: Gender
  setAccent: (a: AccentOpt) => void
  setGender: (g: Gender) => void
}

function VoiceSelector({ accent, gender, setAccent, setGender }: VoiceSelectorProps) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-indigo-400 dark:text-zinc-500 uppercase tracking-wide">AI voice</p>
      <div className="flex flex-wrap gap-1.5">
        {(Object.entries(ACCENT_LABELS) as [AccentOpt, string][]).map(([code, label]) => (
          <button
            key={code}
            onClick={() => setAccent(code)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 cursor-pointer ${
              accent === code
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-indigo-50 dark:bg-zinc-800 text-indigo-600 dark:text-zinc-300 hover:bg-indigo-100 dark:hover:bg-zinc-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="flex gap-1.5">
        {(['female', 'male'] as Gender[]).map(g => (
          <button
            key={g}
            onClick={() => setGender(g)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 cursor-pointer ${
              gender === g
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-indigo-50 dark:bg-zinc-800 text-indigo-600 dark:text-zinc-300 hover:bg-indigo-100 dark:hover:bg-zinc-700'
            }`}
          >
            {g === 'female' ? '♀ Female' : '♂ Male'}
          </button>
        ))}
      </div>
    </div>
  )
}
