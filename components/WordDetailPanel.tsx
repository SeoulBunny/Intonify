import { WordData } from '../lib/types'

interface WordDetailPanelProps {
  word: WordData | null
  onClose: () => void
}

const POS_FRIENDLY: Record<string, string> = {
  noun: 'Noun',
  main_verb: 'Main Verb',
  adjective: 'Adjective',
  adverb: 'Adverb',
  auxiliary: 'Auxiliary Verb',
  article: 'Article',
  preposition: 'Preposition',
  conjunction: 'Conjunction',
  pronoun: 'Pronoun',
  negative_auxiliary: 'Negative Auxiliary',
  wh_word: 'Wh- Word',
  particle: 'Particle',
  interjection: 'Interjection',
  number: 'Number',
  other: 'Other',
}

export default function WordDetailPanel({ word, onClose }: WordDetailPanelProps) {
  if (!word) return null

  const posLabel = POS_FRIENDLY[word.pos] ?? word.pos

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 md:absolute md:bottom-auto md:top-full md:left-1/2 md:-translate-x-1/2 md:w-80 md:mt-3">
      <div className="bg-zinc-950 text-white rounded-t-2xl md:rounded-2xl shadow-2xl p-5 border border-zinc-800">
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-zinc-500 mb-1">Word Detail</p>
            <p className="text-2xl font-serif tracking-wide text-blue-300">
              {word.original}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-600 hover:text-zinc-300 transition-colors duration-200 text-lg leading-none ml-4 mt-1 cursor-pointer"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* POS & Type */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="bg-zinc-900 rounded-xl p-3">
            <p className="text-xs text-zinc-500 mb-1">Part of Speech</p>
            <p className="text-sm font-semibold text-zinc-100">{posLabel}</p>
          </div>
          <div className="bg-zinc-900 rounded-xl p-3">
            <p className="text-xs text-zinc-500 mb-1">Word Type</p>
            <p className={`text-sm font-semibold ${word.type === 'content' ? 'text-red-400' : 'text-zinc-400'}`}>
              {word.type === 'content' ? '● Content' : '○ Function'}
            </p>
          </div>
        </div>

        {/* Stress reason */}
        <div className="bg-zinc-900 rounded-xl p-3 mb-4">
          <p className="text-xs text-zinc-500 mb-1">Why stressed/unstressed?</p>
          <p className="text-sm text-zinc-200">{word.stressReason}</p>
        </div>

        {/* Nuclear */}
        {word.nuclear && (
          <div className="bg-red-950/40 border border-red-700/50 rounded-xl p-3 mb-4">
            <p className="text-xs text-red-400 font-semibold">⭐ Nuclear Stress</p>
            <p className="text-xs text-red-300 mt-0.5">Most prominent word in this clause — carries the main meaning focus.</p>
          </div>
        )}

        {/* Syllables */}
        <div>
          <p className="text-xs text-zinc-500 mb-2">Syllable Breakdown</p>
          <div className="flex gap-2 flex-wrap">
            {word.syllables.map((syl, i) => (
              <div key={i} className="text-center">
                <div
                  className={`
                    rounded-lg px-3 py-2 text-sm font-mono font-semibold
                    ${syl.stress === 'primary' ? 'bg-blue-600 text-white' :
                      syl.stress === 'secondary' ? 'bg-blue-950/70 text-blue-300' :
                      'bg-zinc-800 text-zinc-500'}
                  `}
                >
                  {syl.stress !== 'none' ? syl.text.toUpperCase() : syl.text.toLowerCase()}
                </div>
                <p className="text-xs text-zinc-600 mt-1">
                  {syl.stress === 'primary' ? 'primary' : syl.stress === 'secondary' ? 'secondary' : 'none'}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Alternate form */}
        {word.alternate && word.alternate !== word.original && (
          <div className="mt-4 pt-4 border-t border-zinc-800">
            <p className="text-xs text-zinc-600">
              In {word.original.includes("'") || word.original.length < word.alternate.length ? 'full' : 'contracted'} speech:{' '}
              <span className="text-zinc-300 font-semibold">{word.alternate}</span>
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
