import * as sdk from 'microsoft-cognitiveservices-speech-sdk'
import type { PronunciationResult, WordPronunciationScore, ProsodyFeedback } from './types'

export async function assessPronunciation(
  wavBuffer: Buffer,
  referenceText: string,
): Promise<PronunciationResult> {
  const key    = process.env.AZURE_SPEECH_KEY
  const region = process.env.AZURE_SPEECH_REGION

  if (!key || !region) {
    throw new Error('AZURE_SPEECH_KEY or AZURE_SPEECH_REGION is not configured')
  }

  if (referenceText.length > 400) {
    throw new Error('Reference text exceeds 400 character limit')
  }
  if (wavBuffer.length > 5 * 1024 * 1024) {
    throw new Error('Audio exceeds 5 MB limit')
  }

  const speechConfig = sdk.SpeechConfig.fromSubscription(key, region)
  speechConfig.speechRecognitionLanguage = 'en-US'

  // Pronunciation Assessment config
  const pronConfig = new sdk.PronunciationAssessmentConfig(
    referenceText,
    sdk.PronunciationAssessmentGradingSystem.HundredMark,
    sdk.PronunciationAssessmentGranularity.Word,
    true, // enableMiscue
  )
  // Enable prosody assessment (stress, intonation, rhythm)
  pronConfig.enableProsodyAssessment = true

  // Feed WAV buffer via push stream
  const pushStream = sdk.AudioInputStream.createPushStream(
    sdk.AudioStreamFormat.getWaveFormatPCM(16000, 16, 1),
  )

  // Write in 4KB chunks to avoid blocking.
  // SDK expects ArrayBuffer — slice the underlying ArrayBuffer.
  const CHUNK = 4096
  for (let offset = 0; offset < wavBuffer.length; offset += CHUNK) {
    const end = Math.min(offset + CHUNK, wavBuffer.length)
    const slice = wavBuffer.buffer.slice(
      wavBuffer.byteOffset + offset,
      wavBuffer.byteOffset + end,
    )
    pushStream.write(slice as ArrayBuffer)
  }
  pushStream.close()

  const audioConfig   = sdk.AudioConfig.fromStreamInput(pushStream)
  const recognizer    = new sdk.SpeechRecognizer(speechConfig, audioConfig)
  pronConfig.applyTo(recognizer)

  return new Promise<PronunciationResult>((resolve, reject) => {
    recognizer.recognizeOnceAsync(
      result => {
        recognizer.close()

        if (result.reason === sdk.ResultReason.NoMatch) {
          return reject(new Error('No speech detected. Please speak clearly and try again.'))
        }
        if (result.reason !== sdk.ResultReason.RecognizedSpeech) {
          const details = sdk.CancellationDetails.fromResult(result)
          const msg = `Recognition failed: ${sdk.ResultReason[result.reason]} | reason=${sdk.CancellationReason[details.reason]} | code=${sdk.CancellationErrorCode[details.errorCode]} | ${details.errorDetails}`
          console.error('[azurePronunciation]', msg)
          return reject(new Error(msg))
        }

        const pronResult = sdk.PronunciationAssessmentResult.fromResult(result)

        // Word-level scores
        const words: WordPronunciationScore[] = (pronResult.detailResult?.Words ?? []).map((w: any) => ({
          word:          w.Word ?? '',
          accuracyScore: Math.round(w.PronunciationAssessment?.AccuracyScore ?? 0),
          errorType:     (w.PronunciationAssessment?.ErrorType ?? 'None') as WordPronunciationScore['errorType'],
          syllables:     (w.Syllables ?? []).map((s: any) => ({
            syllable:     s.Syllable ?? '',
            accuracyScore: Math.round(s.PronunciationAssessment?.AccuracyScore ?? 0),
            stress:        s.PronunciationAssessment?.Stress ?? 0,
          })),
        }))

        // Prosody feedback
        const prosodyFeedback = parseProsodyFeedback(
          (pronResult as any).prosodyAssessment,
          pronResult.prosodyScore,
        )

        // Duration and WPM
        const durationMs      = result.duration / 10_000 // 100-nanosecond ticks → ms
        const wordCount       = words.filter(w => w.errorType !== 'Insertion').length
        const wordsPerMinute  = durationMs > 0
          ? Math.round((wordCount / durationMs) * 60_000)
          : 0

        resolve({
          accuracyScore:     Math.round(pronResult.accuracyScore     ?? 0),
          fluencyScore:      Math.round(pronResult.fluencyScore      ?? 0),
          completenessScore: Math.round(pronResult.completenessScore ?? 0),
          prosodyScore:      Math.round(pronResult.prosodyScore      ?? 0),
          words,
          prosodyFeedback,
          durationMs: Math.round(durationMs),
          wordsPerMinute,
        })
      },
      err => {
        recognizer.close()
        reject(new Error(String(err)))
      },
    )
  })
}

function parseProsodyFeedback(
  prosodyAssessment: any,
  overallProsodyScore: number,
): ProsodyFeedback {
  const intonationIssues: string[] = []
  const rhythmIssues:     string[] = []

  if (!prosodyAssessment) {
    return { intonationIssues, rhythmIssues, overallProsodyScore: Math.round(overallProsodyScore ?? 0) }
  }

  try {
    // Parse feedback JSON if present
    const raw = typeof prosodyAssessment === 'string'
      ? JSON.parse(prosodyAssessment)
      : prosodyAssessment

    const feedback = raw?.Feedback ?? raw?.feedback ?? {}

    // Intonation
    const intonation = feedback?.Intonation ?? feedback?.intonation ?? {}
    if (intonation?.ErrorTypes) {
      for (const e of intonation.ErrorTypes) {
        if (e === 'Monotone') intonationIssues.push('Speech sounds monotone — try varying your pitch more')
        else if (e) intonationIssues.push(formatIssue(e))
      }
    }

    // Break / rhythm
    const breaks = feedback?.Breaks ?? feedback?.breaks ?? {}
    if (breaks?.ErrorTypes) {
      for (const e of breaks.ErrorTypes) {
        if (e === 'MissingBreak')     rhythmIssues.push('A natural pause was missing')
        else if (e === 'UnexpectedBreak') rhythmIssues.push('There was an unexpected pause')
        else if (e) rhythmIssues.push(formatIssue(e))
      }
    }

    // Unexpected stress
    const stress = feedback?.Stress ?? feedback?.stress ?? {}
    if (stress?.UnexpectedStress) {
      for (const word of stress.UnexpectedStress) {
        intonationIssues.push(`Unexpected stress on "${word}"`)
      }
    }
  } catch {
    // Ignore JSON parse errors — prosody feedback is best-effort
  }

  return {
    intonationIssues,
    rhythmIssues,
    overallProsodyScore: Math.round(overallProsodyScore ?? 0),
  }
}

function formatIssue(code: string): string {
  // Convert CamelCase to readable text
  return code.replace(/([A-Z])/g, ' $1').trim()
}
