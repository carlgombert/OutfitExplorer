import {
  createContext,
  useContext,
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useRef,
} from 'react'
import type { ReactNode } from 'react'

export interface QueuedAction {
  id: string
  label: string
  execute: () => Promise<void>
  createdAt: number
}

interface OfflineQueueContextType {
  queue: QueuedAction[]
  enqueue: (action: Omit<QueuedAction, 'id' | 'createdAt'>) => void
  pendingCount: number
  isSyncing: boolean
}

const OfflineQueueContext = createContext<OfflineQueueContextType | undefined>(
  undefined,
)

export function OfflineQueueProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<QueuedAction[]>([])
  const [isSyncing, setIsSyncing] = useState(false)
  // Ref keeps a stable reference to the queue for use inside event handlers
  // (avoids stale closure without adding queue to effect deps).
  const queueRef = useRef<QueuedAction[]>([])

  // Sync ref after each render — this is a write, not a read, so it is safe
  // to do in useLayoutEffect (the lint rule only forbids reads during render).
  useLayoutEffect(() => {
    queueRef.current = queue
  })

  const enqueue = useCallback(
    (action: Omit<QueuedAction, 'id' | 'createdAt'>) => {
      const queued: QueuedAction = {
        ...action,
        id: `${Date.now()}-${Math.random()}`,
        createdAt: Date.now(),
      }
      setQueue((prev) => [...prev, queued])
    },
    [],
  )

  // Flush the queue whenever connectivity is restored.
  // setState is only called inside the async `flush` function (not
  // synchronously in the effect body), so the lint rule is satisfied.
  useEffect(() => {
    async function flush() {
      const items = [...queueRef.current]
      if (items.length === 0) return
      setIsSyncing(true)
      const remaining: QueuedAction[] = []
      for (const item of items) {
        try {
          await item.execute()
        } catch {
          remaining.push(item)
        }
      }
      setQueue(remaining)
      setIsSyncing(false)
    }

    function handleOnline() {
      void flush()
    }

    window.addEventListener('online', handleOnline)
    return () => window.removeEventListener('online', handleOnline)
  }, [])

  return (
    <OfflineQueueContext.Provider
      value={{ queue, enqueue, pendingCount: queue.length, isSyncing }}
    >
      {children}
    </OfflineQueueContext.Provider>
  )
}

export function useOfflineQueue(): OfflineQueueContextType {
  const ctx = useContext(OfflineQueueContext)
  if (!ctx)
    throw new Error('useOfflineQueue must be used within OfflineQueueProvider')
  return ctx
}
