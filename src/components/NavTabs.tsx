import { HiOutlineLogout } from 'react-icons/hi'
import { adminTabs } from '../lib/adminTabs'
import type { AdminTabId } from '../lib/adminTabs'
import { iosUi } from '../styles/ios'

const tabs = Object.keys(adminTabs) as AdminTabId[]

export function NavTabs({ value, onChange, onLock, disabled }: {
  value: AdminTabId
  onChange: (id: AdminTabId) => void
  onLock: () => void
  disabled?: boolean
}) {
  return (
    <header className="admin-header">
      <div className="flex items-center justify-between gap-3">
        <span className="text-lg font-bold tracking-tight">Tatti Shef</span>
        <button type="button" onClick={onLock} aria-label="Выйти из админки" disabled={disabled}
          className={`${iosUi.subtleButton} min-h-11 gap-2`}>
          <HiOutlineLogout size={19} aria-hidden /> Выйти
        </button>
      </div>
      <div className="lg:hidden">
        <label className="sr-only" htmlFor="admin-section">Раздел админки</label>
        <select id="admin-section" className={iosUi.input} value={value} disabled={disabled}
          onChange={(event) => onChange(event.target.value as AdminTabId)}>
          {tabs.map((id) => <option key={id} value={id}>{adminTabs[id]}</option>)}
        </select>
      </div>
      <nav aria-label="Разделы админки" className="hidden flex-wrap gap-2 lg:flex">
        {tabs.map((id) => (
          <button key={id} type="button" data-section={id} disabled={disabled} onClick={() => onChange(id)}
            aria-current={id === value ? 'page' : undefined} className="admin-nav-button">
            {adminTabs[id]}
          </button>
        ))}
      </nav>
    </header>
  )
}
