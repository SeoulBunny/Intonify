import { useState, useEffect } from 'react'
import type { AppProps } from 'next/app'
import '../styles/globals.css'
import Navbar from '../components/Navbar'

export default function App({ Component, pageProps }: AppProps) {
  const [darkMode, setDarkMode] = useState(false)

  useEffect(() => {
    const saved = localStorage.getItem('intonify-dark')
    if (saved === '1') setDarkMode(true)
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
    localStorage.setItem('intonify-dark', darkMode ? '1' : '0')
  }, [darkMode])

  return (
    <>
      <Navbar darkMode={darkMode} setDarkMode={setDarkMode} />
      <Component {...pageProps} />
    </>
  )
}
