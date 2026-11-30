import React from 'react'

export type DraftState = { dirty: boolean; busy: boolean }
export type ActionStatus = { text: string; tone?: 'success' | 'pending' | 'error' }

export const AdminDraftReport = React.createContext<((draft: DraftState) => void) | null>(null)

function sameSnapshot(a: readonly unknown[], b: readonly unknown[]) {
  return a.length === b.length && a.every((value, index) => Object.is(value, b[index]))
}

export function useAdminDraft(values: readonly unknown[], busy = false) {
  const report = React.useContext(AdminDraftReport)
  const [saved, markSaved] = React.useState<readonly unknown[] | null>(null)
  const [notice, setNotice] = React.useState<{ snapshot: readonly unknown[]; status: ActionStatus } | null>(null)
  const dirty = saved !== null && !sameSnapshot(saved, values)

  React.useEffect(() => {
    report?.({ dirty, busy })
    return () => report?.({ dirty: false, busy: false })
  }, [report, dirty, busy])

  return {
    markSaved,
    notify(text: string, tone: ActionStatus['tone'] = 'success') {
      setNotice({ snapshot: values, status: { text, tone } })
    },
    clearFeedback() {
      setNotice(null)
    },
    status: notice && sameSnapshot(notice.snapshot, values) ? notice.status
      : dirty ? { text: 'Есть неопубликованные изменения', tone: 'pending' } as const
      : null,
  }
}
