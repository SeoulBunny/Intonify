import { ClauseData, WordData, WordPronunciationScore } from '../lib/types'
import WordToken from './WordToken'

interface ClauseGroupProps {
  clause: ClauseData
  clauseIndex: number
  showDivider: boolean
  onWordClick: (word: WordData) => void
  selectedWord: WordData | null
  pronunciationScores?: WordPronunciationScore[]
}

export default function ClauseGroup({
  clause,
  clauseIndex,
  showDivider,
  onWordClick,
  selectedWord,
  pronunciationScores,
}: ClauseGroupProps) {
  return (
    <span className="inline">
      {clause.words.map((word, wi) => {
        const pronScore = pronunciationScores?.find(
          p => p.word.toLowerCase() === word.original.toLowerCase()
        )
        return (
          <WordToken
            key={wi}
            word={word}
            onClick={onWordClick}
            isSelected={selectedWord?.original === word.original && selectedWord?.pos === word.pos}
            isFirstWord={clauseIndex === 0 && wi === 0}
            pronunciationScore={pronScore}
          />
        )
      })}
      {showDivider && (
        <span className="mx-2 text-indigo-300 dark:text-zinc-700 font-light select-none">/</span>
      )}
    </span>
  )
}
