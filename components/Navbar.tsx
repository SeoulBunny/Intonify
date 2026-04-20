import Link from 'next/link'
import { useRouter } from 'next/router'

interface NavbarProps {
  darkMode: boolean
  setDarkMode: (v: boolean | ((prev: boolean) => boolean)) => void
}

export default function Navbar({ darkMode, setDarkMode }: NavbarProps) {
  const { pathname } = useRouter()

  return (
    <header className="bg-white/90 dark:bg-zinc-900/95 backdrop-blur border-b border-indigo-200 dark:border-zinc-800 sticky top-0 z-40">
      <div className="max-w-4xl mx-auto px-5 py-4 flex items-center justify-between">
        {/* Brand */}
        <Link href="/" className="group">
          <h1 className="text-lg font-bold text-indigo-900 dark:text-white tracking-tight group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
            Intonify
          </h1>
          <p className="text-xs text-indigo-400 dark:text-zinc-500 -mt-0.5">English stress & intonation</p>
        </Link>

        {/* Nav links + dark mode */}
        <div className="flex items-center gap-1">
          <Link
            href="/"
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors duration-150 ${
              pathname === '/'
                ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                : 'text-indigo-500 dark:text-zinc-400 hover:bg-indigo-50 dark:hover:bg-zinc-800 hover:text-indigo-700 dark:hover:text-zinc-200'
            }`}
          >
            Intonify
          </Link>
          <Link
            href="/conversation"
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors duration-150 ${
              pathname === '/conversation'
                ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                : 'text-indigo-500 dark:text-zinc-400 hover:bg-indigo-50 dark:hover:bg-zinc-800 hover:text-indigo-700 dark:hover:text-zinc-200'
            }`}
          >
            AI Conversation
          </Link>

          <div className="w-px h-5 bg-indigo-200 dark:bg-zinc-700 mx-1" />

          <button
            onClick={() => setDarkMode(d => !d)}
            className="p-2 rounded-lg text-indigo-400 dark:text-zinc-500 hover:bg-indigo-100 dark:hover:bg-zinc-800 transition-colors duration-200 cursor-pointer"
            title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {darkMode ? (
              <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 3a1 1 0 0 1 1 1v1a1 1 0 1 1-2 0V4a1 1 0 0 1 1-1zm0 15a1 1 0 0 1 1 1v1a1 1 0 1 1-2 0v-1a1 1 0 0 1 1-1zm9-6a1 1 0 0 1-1 1h-1a1 1 0 1 1 0-2h1a1 1 0 0 1 1 1zM4 12a1 1 0 0 1-1 1H2a1 1 0 1 1 0-2h1a1 1 0 0 1 1 1zm14.95-6.364a1 1 0 0 1 0 1.414l-.707.707a1 1 0 1 1-1.414-1.414l.707-.707a1 1 0 0 1 1.414 0zM6.757 17.657a1 1 0 0 1 0 1.414l-.707.707a1 1 0 1 1-1.414-1.414l.707-.707a1 1 0 0 1 1.414 0zm11.9 1.414a1 1 0 0 1-1.414 0l-.707-.707a1 1 0 1 1 1.414-1.414l.707.707a1 1 0 0 1 0 1.414zM6.757 6.343a1 1 0 0 1-1.414 0l-.707-.707A1 1 0 0 1 6.05 4.222l.707.707a1 1 0 0 1 0 1.414zM12 7a5 5 0 1 1 0 10A5 5 0 0 1 12 7z" />
              </svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </header>
  )
}
