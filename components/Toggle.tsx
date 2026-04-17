interface ToggleProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  sublabel?: string
  disabled?: boolean
}

export default function Toggle({ checked, onChange, label, sublabel, disabled }: ToggleProps) {
  return (
    <label className={`flex items-center gap-3 cursor-pointer group ${disabled ? 'opacity-40 pointer-events-none' : ''}`}>
      <div className="relative">
        <input
          type="checkbox"
          className="sr-only"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          disabled={disabled}
        />
        <div
          className={`
            w-10 h-5 rounded-full transition-colors duration-200
            ${checked ? 'bg-indigo-600 dark:bg-red-500' : 'bg-indigo-200 dark:bg-zinc-700'}
          `}
        />
        <div
          className={`
            absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200
            ${checked ? 'translate-x-5' : 'translate-x-0'}
          `}
        />
      </div>
      <div>
        <p className="text-sm font-semibold text-indigo-800 dark:text-zinc-100 leading-tight">{label}</p>
        {sublabel && <p className="text-xs text-indigo-400 dark:text-zinc-500">{sublabel}</p>}
      </div>
    </label>
  )
}
