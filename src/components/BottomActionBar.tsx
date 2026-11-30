import React from 'react'
import { createPortal } from 'react-dom'
import { iosUi } from '../styles/ios'
import type { ActionStatus } from '../lib/useAdminDraft'

export const AdminActionSlot = React.createContext<HTMLDivElement | null>(null)

type Props = {
  text: string
  onClick: () => void
  disabled?: boolean
  loading?: boolean
  status?: ActionStatus | null
}

export default function BottomActionBar({ text, onClick, disabled = false, loading = false, status }: Props) {
  const slot = React.useContext(AdminActionSlot)
  const actions = (
    <div className="admin-actions-inner">
      {status && (
        <p role={status.tone === 'error' ? 'alert' : 'status'} className={`text-sm ${
          status.tone === 'error' ? 'text-red-700 dark:text-red-300'
          : status.tone === 'pending' ? 'text-amber-900 dark:text-amber-200'
          : 'text-emerald-800 dark:text-emerald-300'
        }`}>
          {status.text}
        </p>
      )}
      <button type="button" className={`${iosUi.primaryButtonLarge} min-h-11 w-full sm:w-auto`}
        onClick={onClick} disabled={disabled} aria-busy={loading}>
        {text}
      </button>
    </div>
  )
  return slot ? createPortal(actions, slot) : null
}
