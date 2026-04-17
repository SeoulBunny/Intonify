import { AccentCode, Gender, Speed } from './types'

// Azure Neural TTS voice map — female/male pairs per accent
const VOICE_MAP: Record<AccentCode, Record<Gender, string>> = {
  'en-US': { female: 'en-US-JennyNeural',    male: 'en-US-GuyNeural'      },
  'en-GB': { female: 'en-GB-LibbyNeural',    male: 'en-GB-AlfieNeural'    },
  'en-AU': { female: 'en-AU-NatashaNeural',  male: 'en-AU-WilliamNeural'  },
  'en-ZA': { female: 'en-ZA-LeahNeural',     male: 'en-ZA-LukeNeural'     },
  'en-CA': { female: 'en-CA-ClaraNeural',    male: 'en-CA-LiamNeural'     },
  'en-NZ': { female: 'en-NZ-MollyNeural',    male: 'en-NZ-MitchellNeural' },
  'en-IN': { female: 'en-IN-NeerjaNeural',   male: 'en-IN-PrabhatNeural'  },
  'en-SG': { female: 'en-SG-LunaNeural',     male: 'en-SG-WayneNeural'    },
}

// SSML prosody rate values
const RATE_MAP: Record<Speed, string> = {
  0.75: 'slow',
  0.9:  '-10%',
  1.0:  'medium',
  1.1:  '+10%',
  1.25: 'fast',
}

export async function azureTTS(
  text: string,
  accent: AccentCode,
  gender: Gender,
  speed: Speed = 1.0,
): Promise<Buffer> {
  const key    = process.env.AZURE_SPEECH_KEY
  const region = process.env.AZURE_SPEECH_REGION

  if (!key || !region) {
    throw new Error('AZURE_SPEECH_KEY or AZURE_SPEECH_REGION is not configured')
  }

  if (text.length > 400) {
    throw new Error('Text exceeds 400 character limit')
  }

  const voiceName = VOICE_MAP[accent]?.[gender]
  if (!voiceName) {
    throw new Error(`No voice found for accent=${accent} gender=${gender}`)
  }

  const rate = RATE_MAP[speed] ?? 'medium'

  const ssml = `
<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${accent}">
  <voice name="${voiceName}">
    <prosody rate="${rate}">${escapeXml(text)}</prosody>
  </voice>
</speak>`.trim()

  const endpoint = `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': key,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-16khz-128kbitrate-mono-mp3',
      'User-Agent': 'Intonify',
    },
    body: ssml,
  })

  if (!res.ok) {
    const msg = await res.text().catch(() => res.statusText)
    throw new Error(`Azure TTS error ${res.status}: ${msg}`)
  }

  const arrayBuffer = await res.arrayBuffer()
  return Buffer.from(arrayBuffer)
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}
