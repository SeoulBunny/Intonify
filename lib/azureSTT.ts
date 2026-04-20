import * as sdk from 'microsoft-cognitiveservices-speech-sdk'

export async function transcribeSpeech(wavBuffer: Buffer): Promise<string> {
  const key    = process.env.AZURE_SPEECH_KEY
  const region = process.env.AZURE_SPEECH_REGION

  if (!key || !region) {
    throw new Error('AZURE_SPEECH_KEY or AZURE_SPEECH_REGION is not configured')
  }
  if (wavBuffer.length > 5 * 1024 * 1024) {
    throw new Error('Audio exceeds 5 MB limit')
  }

  const speechConfig = sdk.SpeechConfig.fromSubscription(key, region)
  speechConfig.speechRecognitionLanguage = 'en-US'

  const pushStream = sdk.AudioInputStream.createPushStream(
    sdk.AudioStreamFormat.getWaveFormatPCM(16000, 16, 1),
  )

  const CHUNK = 4096
  for (let offset = 0; offset < wavBuffer.length; offset += CHUNK) {
    const end   = Math.min(offset + CHUNK, wavBuffer.length)
    const slice = wavBuffer.buffer.slice(
      wavBuffer.byteOffset + offset,
      wavBuffer.byteOffset + end,
    )
    pushStream.write(slice as ArrayBuffer)
  }
  pushStream.close()

  const audioConfig = sdk.AudioConfig.fromStreamInput(pushStream)
  // No PronunciationAssessmentConfig → bare open recognition
  const recognizer  = new sdk.SpeechRecognizer(speechConfig, audioConfig)

  return new Promise<string>((resolve, reject) => {
    recognizer.recognizeOnceAsync(
      result => {
        recognizer.close()
        if (result.reason === sdk.ResultReason.NoMatch) {
          return reject(new Error('No speech detected. Please speak clearly and try again.'))
        }
        if (result.reason !== sdk.ResultReason.RecognizedSpeech) {
          return reject(new Error(`Recognition failed: ${sdk.ResultReason[result.reason]}`))
        }
        resolve(result.text)
      },
      err => {
        recognizer.close()
        reject(new Error(String(err)))
      },
    )
  })
}
