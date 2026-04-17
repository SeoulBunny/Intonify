export default function Legend() {
  return (
    <div className="space-y-3">
      <h3 className="text-[9px] font-bold uppercase tracking-[0.12em] text-indigo-400 dark:text-zinc-500">
        Understanding this analysis
      </h3>

      {/* Word types */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">

        <div className="flex gap-3">
          <span className="shrink-0 mt-0.5 text-red-500 font-serif font-bold text-sm leading-none">WORD</span>
          <div>
            <p className="text-[11px] font-semibold text-indigo-700 dark:text-zinc-200">Content word — stressed</p>
            <p className="text-[11px] text-indigo-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
              Nouns, main verbs, adjectives, adverbs. These carry the meaning of the sentence and are always stressed.
            </p>
          </div>
        </div>

        <div className="flex gap-3">
          <span className="shrink-0 mt-0.5 text-indigo-400 dark:text-zinc-500 font-serif text-sm leading-none">word</span>
          <div>
            <p className="text-[11px] font-semibold text-indigo-700 dark:text-zinc-200">Function word — unstressed</p>
            <p className="text-[11px] text-indigo-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
              Articles, prepositions, auxiliaries, pronouns. Spoken quickly and lightly in natural English.
            </p>
          </div>
        </div>

        <div className="flex gap-3">
          <span className="shrink-0 mt-0.5 text-red-500 font-serif font-bold text-sm underline decoration-2 underline-offset-2 leading-none">WORD</span>
          <div>
            <p className="text-[11px] font-semibold text-indigo-700 dark:text-zinc-200">Nuclear stress — most prominent</p>
            <p className="text-[11px] text-indigo-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
              The peak of emphasis in each clause. Moving nuclear stress to a different word changes the meaning of the sentence.
            </p>
          </div>
        </div>

        <div className="flex gap-3">
          <span className="shrink-0 mt-0.5 text-red-500 font-serif leading-none">
            <span style={{ fontSize: '0.875rem', fontWeight: 700 }}>SYL</span><span style={{ fontSize: '0.625rem' }}>la</span><span style={{ fontSize: '0.72rem' }}>ble</span>
          </span>
          <div>
            <p className="text-[11px] font-semibold text-indigo-700 dark:text-zinc-200">Syllable stress — shown by size</p>
            <p className="text-[11px] text-indigo-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
              <strong className="text-indigo-600 dark:text-zinc-300">LARGE</strong> = primary (strongest) ·{' '}
              <strong className="text-indigo-600 dark:text-zinc-300" style={{ fontSize: '0.8em' }}>SMALL</strong> = secondary ·{' '}
              <span style={{ fontSize: '0.8em' }}>lower</span> = unstressed
            </p>
          </div>
        </div>

      </div>

      <p className="text-[11px] text-indigo-400 dark:text-zinc-500 italic">
        Tap any word to see its part of speech, stress pattern, and why it is stressed that way.
      </p>
    </div>
  )
}
