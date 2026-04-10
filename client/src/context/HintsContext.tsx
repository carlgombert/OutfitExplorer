import { createContext, useContext, useState, useCallback } from 'react'
import type { ReactNode } from 'react'

interface HintsContextType {
    hintsEnabled: boolean
    toggleHints: () => void
    isDismissed: (hintId: string) => boolean
    dismissHint: (hintId: string) => void
}

const HintsContext = createContext<HintsContextType | undefined>(undefined)

const STORAGE_KEY_ENABLED = 'hintsEnabled'
const STORAGE_KEY_DISMISSED = 'hintsDismissed'

function loadDismissed(): Set<string> {
    try {
        const raw = localStorage.getItem(STORAGE_KEY_DISMISSED)
        if (raw) return new Set(JSON.parse(raw))
    } catch {
        // ignore
    }
    return new Set()
}

export function HintsProvider({ children }: { children: ReactNode }) {
    const [hintsEnabled, setHintsEnabled] = useState(() => {
        const stored = localStorage.getItem(STORAGE_KEY_ENABLED)
        // Default to enabled if never set
        return stored === null ? true : stored === 'true'
    })

    const [dismissed, setDismissed] = useState<Set<string>>(loadDismissed)

    const toggleHints = useCallback(() => {
        setHintsEnabled((prev) => {
            const next = !prev
            localStorage.setItem(STORAGE_KEY_ENABLED, String(next))
            return next
        })
    }, [])

    const isDismissed = useCallback(
        (hintId: string) => dismissed.has(hintId),
        [dismissed],
    )

    const dismissHint = useCallback((hintId: string) => {
        setDismissed((prev) => {
            const next = new Set(prev)
            next.add(hintId)
            try {
                localStorage.setItem(STORAGE_KEY_DISMISSED, JSON.stringify([...next]))
            } catch {
                // ignore
            }
            return next
        })
    }, [])

    return (
        <HintsContext.Provider value={{ hintsEnabled, toggleHints, isDismissed, dismissHint }}>
            {children}
        </HintsContext.Provider>
    )
}

export function useHints() {
    const context = useContext(HintsContext)
    if (context === undefined) {
        throw new Error('useHints must be used within a HintsProvider')
    }
    return context
}
