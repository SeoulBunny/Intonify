import { WordData } from '../lib/types'
import type { WordPronunciationScore } from '../lib/types'

interface WordTokenProps {
  word: WordData
  onClick: (word: WordData) => void
  isSelected: boolean
  isFirstWord: boolean
  pronunciationScore?: WordPronunciationScore
}

function pronUnderlineClass(score: WordPronunciationScore): string {
  if (score.errorType === 'Omission')          return 'underline decoration-amber-400 decoration-wavy underline-offset-4 decoration-2'
  if (score.errorType === 'Mispronunciation')  return 'underline decoration-red-500 decoration-wavy underline-offset-4 decoration-2'
  if (score.accuracyScore < 70)               return 'underline decoration-red-400 decoration-wavy underline-offset-4 decoration-2'
  if (score.accuracyScore < 85)               return 'underline decoration-amber-400 decoration-wavy underline-offset-4 decoration-2'
  return 'underline decoration-green-500 decoration-solid underline-offset-4 decoration-2'
}

export default function WordToken({ word, onClick, isSelected, isFirstWord, pronunciationScore }: WordTokenProps) {
  const isContent = word.type === 'content'
  const isNuclear = word.nuclear

  const pronTitle = pronunciationScore
    ? `${pronunciationScore.accuracyScore}/100${pronunciationScore.errorType !== 'None' ? ` — ${pronunciationScore.errorType}` : ''}`
    : word.stressReason

  return (
    <span
      onClick={() => onClick(word)}
      className={`
        inline-block mx-1 cursor-pointer transition-all duration-150
        hover:opacity-70 select-none
        ${isContent ? 'text-red-500' : 'text-indigo-500 dark:text-zinc-400'}
        ${isNuclear && !pronunciationScore ? 'underline decoration-2 underline-offset-4' : ''}
        ${pronunciationScore ? pronUnderlineClass(pronunciationScore) : ''}
        ${isSelected ? 'bg-indigo-100 dark:bg-blue-950/50 rounded px-0.5' : ''}
      `}
      title={pronTitle}
    >
      {word.syllables.map((syl, sylIdx) => {
        let displayText = syl.stress !== 'none'
          ? syl.text.toUpperCase()
          : syl.text.toLowerCase()

        if (isFirstWord && sylIdx === 0) {
          displayText = displayText.charAt(0).toUpperCase() + displayText.slice(1)
        }

        return (
          <span
            key={sylIdx}
            style={
              syl.stress === 'primary'
                ? { fontSize: '1em', fontWeight: 700 }
                : syl.stress === 'secondary'
                ? { fontSize: '0.72em', verticalAlign: 'baseline' }
                : { fontSize: '0.82em' }
            }
          >
            {displayText}
          </span>
        )
      })}
    </span>
  )
}
