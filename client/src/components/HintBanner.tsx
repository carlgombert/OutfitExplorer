import { useHints } from '../context/HintsContext'

interface HintBannerProps {
    hintId: string
    message: string
}

export default function HintBanner({ hintId, message }: HintBannerProps) {
    const { hintsEnabled, isDismissed, dismissHint } = useHints()

    if (!hintsEnabled || isDismissed(hintId)) return null

    return (
        <div
            className="xp-card flex items-start gap-2 px-3 py-2"
            role="note"
            aria-label={`Hint: ${message}`}
        >
            {/* Info icon (inline SVG from svgrepo.com) */}
            <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                className="w-4 h-4 shrink-0 mt-0.5 text-xp-blue fill-current"
                aria-hidden="true"
            >
                <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm-.75-13h1.5v1.5h-1.5V7zm0 3h1.5v6h-1.5v-6z" />
            </svg>

            <p className="flex-1 text-[11px] text-xp-muted leading-snug">{message}</p>

            <button
                onClick={() => dismissHint(hintId)}
                className="shrink-0 text-xp-muted hover:text-xp-text transition-colors"
                aria-label="Dismiss hint"
                title="Dismiss hint"
            >
                {/* Close icon (inline SVG from svgrepo.com) */}
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    className="w-3.5 h-3.5 fill-current"
                    aria-hidden="true"
                >
                    <path d="M18.3 5.71a1 1 0 0 0-1.41 0L12 10.59 7.11 5.7A1 1 0 0 0 5.7 7.11L10.59 12 5.7 16.89a1 1 0 1 0 1.41 1.41L12 13.41l4.89 4.89a1 1 0 0 0 1.41-1.41L13.41 12l4.89-4.89a1 1 0 0 0 0-1.4z" />
                </svg>
            </button>
        </div>
    )
}
