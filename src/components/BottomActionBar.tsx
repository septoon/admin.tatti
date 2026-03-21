import React from 'react'
import { iosUi } from '../styles/ios'

type Props = {
  text: string
  onClick: () => void
  disabled?: boolean
  loading?: boolean
}

export default function BottomActionBar({ text, onClick, disabled = false, loading = false }: Props) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40">
      <div className="pointer-events-auto w-full border-t border-black/10 bg-[#f2f2f7]/96 px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3 shadow-[0_-18px_40px_rgba(0,0,0,0.12)] backdrop-blur-xl dark:border-white/10 dark:bg-[#1c1c1e]/96 dark:shadow-[0_-18px_40px_rgba(0,0,0,0.4)]">
        <div className="mx-auto max-w-7xl">
          <button
            type="button"
            className={`${iosUi.primaryButtonLarge} w-full`}
            onClick={onClick}
            disabled={disabled}
            aria-busy={loading}
          >
            {text}
          </button>
        </div>
      </div>
    </div>
  )
}
