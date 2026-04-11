import { useState, useEffect, useRef } from 'react'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { useOfflineQueue } from '../context/OfflineQueueContext'

export default function OfflineBanner() {
  const isOnline = useOnlineStatus()
  const { pendingCount, isSyncing } = useOfflineQueue()
  const [showReconnected, setShowReconnected] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Detect online/offline transitions via events so setState is called from
  // within event handler callbacks (not synchronously in the effect body).
  useEffect(() => {
    function handleOnline() {
      if (timerRef.current !== null) clearTimeout(timerRef.current)
      setDismissed(false)
      setShowReconnected(true)
      timerRef.current = setTimeout(() => setShowReconnected(false), 4000)
    }
    function handleOffline() {
      if (timerRef.current !== null) clearTimeout(timerRef.current)
      setShowReconnected(false)
      setDismissed(false)
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      if (timerRef.current !== null) clearTimeout(timerRef.current)
    }
  }, [])

  if (isOnline && !showReconnected && !isSyncing) return null

  if (!isOnline && dismissed) return null

  if (!isOnline) {
    return (
      <div className="xp-card mx-3 mt-2 border-[#d40000] bg-gradient-to-r from-[#fff0f0] to-[#ffe4e4] dark:from-[#3a1a1a] dark:to-[#2a1010]">
        <div className="flex items-center justify-between px-3 py-1.5 border-b border-[#e8a0a0] bg-[#f7dede] dark:bg-[#3a1a1a]">
          <div className="flex items-center gap-2">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="w-4 h-4 text-[#d40000] shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span className="font-semibold text-xs text-[#8b0000]">
              No Internet Connection
            </span>
          </div>
          <button
            onClick={() => setDismissed(true)}
            className="text-[#8b0000] hover:text-[#d40000] text-xs font-bold leading-none px-1"
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
        <div className="px-3 py-2 text-[11px] text-xp-muted dark:text-[#8888aa]">
          {pendingCount > 0
            ? `You are offline. ${pendingCount} action${pendingCount === 1 ? '' : 's'} will sync when connection is restored.`
            : 'You are offline. Some features may be unavailable. Core screens are available from cache.'}
        </div>
      </div>
    )
  }

  // Back online — show sync status
  return (
    <div className="xp-card mx-3 mt-2 border-[#2d7c2c] bg-gradient-to-r from-[#f0fff0] to-[#e4ffe4] dark:from-[#1a3a1a] dark:to-[#102a10]">
      <div className="flex items-center px-3 py-1.5 gap-2">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="w-4 h-4 text-[#44a843] shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
        <span className="text-xs text-[#1a4d1a] dark:text-[#88cc88]">
          {isSyncing
            ? `Back online. Syncing ${pendingCount} pending action${pendingCount === 1 ? '' : 's'}...`
            : 'Back online. All changes synced.'}
        </span>
      </div>
    </div>
  )
}
