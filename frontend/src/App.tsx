import Home from './pages/Home'
import './index.css'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import MusicPlayer from './components/MusicPlayer'
import RaceSidebar from './components/RaceSidebar'
import PageErrorBoundary from './components/ErrorBoundary'
import './components/Sidebar.css'
import portfolioData from './data/portfolioData.generated'
import { lazy, Suspense, useEffect, useState } from 'react'
import { onIdle, whenLoaded } from './lib/idle'
import { applyThemeAccent } from './lib/theme'
import ViceBackground from './components/ViceBackground'

const F1Background = lazy(() => import('./components/F1Background'))

const Academics = lazy(() => import('./pages/Academics'))
const Experience = lazy(() => import('./pages/Experience'))
const Projects = lazy(() => import('./pages/Projects'))
const Research = lazy(() => import('./pages/Research'))
const Tools = lazy(() => import('./pages/Tools'))
const Status = lazy(() => import('./pages/Status'))
const Contact = lazy(() => import('./pages/Contact'))
const Music = lazy(() => import('./pages/Music'))
const Misc = lazy(() => import('./pages/Misc'))

function App() {
  const [showBackground, setShowBackground] = useState(false)
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>(() =>
    document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark',
  )

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setThemeMode(
        document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark',
      )
    })
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const saved = localStorage.getItem('theme-mode')
    const mode =
      saved === 'light' || saved === 'dark'
        ? saved
        : window.matchMedia('(prefers-color-scheme: light)').matches
          ? 'light'
          : 'dark'
    document.documentElement.setAttribute('data-theme', mode)
    applyThemeAccent(mode)

    // The F1 canvas is purely decorative and its one-time path sampling is
    // expensive. Keep it out of the critical path: load it only once the page
    // has loaded and the browser is idle, and skip it when motion/data is off.
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    if (reduceMotion.matches || connection?.saveData) return

    let cancelIdle: (() => void) | undefined
    const cancelLoad = whenLoaded(() => {
      cancelIdle = onIdle(() => setShowBackground(true), 2000)
    })

    return () => {
      cancelLoad()
      cancelIdle?.()
    }
  }, [])

  return (
    <BrowserRouter>
      {showBackground && themeMode === 'dark' && (
        <Suspense fallback={null}>
          <F1Background />
        </Suspense>
      )}
      {themeMode === 'light' && <ViceBackground />}
      <div className="app-container">
        <Sidebar portfolioData={portfolioData} />
        <main className="main-content">
          <PageErrorBoundary>
            <Suspense fallback={<div className="page-loading" aria-busy="true" />}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/academics" element={<Academics portfolioData={portfolioData} />} />
                <Route path="/experience" element={<Experience portfolioData={portfolioData} />} />
                <Route path="/projects" element={<Projects portfolioData={portfolioData} />} />
                <Route path="/research" element={<Research portfolioData={portfolioData} />} />
                <Route path="/tools" element={<Tools portfolioData={portfolioData} />} />
                <Route path="/status" element={<Status portfolioData={portfolioData} />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/music" element={<Music />} />
                <Route path="/misc" element={<Misc />} />
              </Routes>
            </Suspense>
          </PageErrorBoundary>
        </main>
        <RaceSidebar />
        <MusicPlayer />
      </div>
    </BrowserRouter>
  )
}

export default App  
