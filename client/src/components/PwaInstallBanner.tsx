import { useState } from 'react'
import { usePwaInstall } from '../hooks/usePwaInstall'

export default function PwaInstallBanner() {
  const { canInstall, triggerInstall } = usePwaInstall()
  const [dismissed, setDismissed] = useState(false)
  const [installing, setInstalling] = useState(false)

  if (!canInstall || dismissed) return null

  async function handleInstall() {
    setInstalling(true)
    const accepted = await triggerInstall()
    if (!accepted) {
      setInstalling(false)
    }
    // If accepted, the appinstalled event fires and canInstall becomes false
  }

  return (
    <div className="xp-card mx-3 mt-2 border-[#7f9db9] bg-gradient-to-r from-[#f7fbff] to-[#e7f1ff] dark:from-[#1a2a3a] dark:to-[#1a2030]">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-[#b7cbe0] bg-xp-silver dark:bg-[#2a2a3a]">
        <div className="flex items-center gap-2">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="w-4 h-4 text-[#0054e3] shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          <span className="font-semibold text-xs text-[#123f78]">
            Install OutfitExplorer
          </span>
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="text-[#003c74] hover:text-[#0054e3] text-xs font-bold leading-none px-1"
          aria-label="Dismiss"
        >
          ×
        </button>
      </div>
      <div className="p-3 flex items-center justify-between gap-3">
        <p className="text-[11px] text-xp-muted dark:text-[#8888aa] leading-snug">
          Add to your home screen for quick access and offline use.
        </p>
        <button
          onClick={() => void handleInstall()}
          disabled={installing}
          className="btn-xp text-xs px-3 py-1 shrink-0"
        >
          {installing ? 'Installing...' : 'Install'}
        </button>
      </div>
    </div>
  )
}
