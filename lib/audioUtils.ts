// Client-side only — uses Web Audio API (never import from API routes)

export function getSupportedMimeType(): string {
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/ogg;codecs=opus',
    'audio/mp4',
    'audio/webm',
  ]
  return candidates.find(t => MediaRecorder.isTypeSupported(t)) ?? ''
}

export async function convertToWav(blob: Blob): Promise<ArrayBuffer> {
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

export function encodeWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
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

export function getWavDurationSeconds(wavBuffer: ArrayBuffer): number {
  if (wavBuffer.byteLength < 44) return 0
  const view       = new DataView(wavBuffer)
  const sampleRate = view.getUint32(24, true)
  const dataBytes  = view.getUint32(40, true)
  return sampleRate > 0 ? dataBytes / (sampleRate * 2) : 0 // 16-bit mono = 2 bytes/sample
}
