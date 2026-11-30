import { HiOutlineArrowDown, HiOutlineArrowUp } from 'react-icons/hi'
import { iosUi } from '../styles/ios'

export function moveEntry<T>(entries: readonly T[], index: number, direction: -1 | 1): T[] {
  const next = [...entries]
  const target = index + direction
  if (index >= 0 && index < next.length && target >= 0 && target < next.length) {
    [next[index], next[target]] = [next[target], next[index]]
  }
  return next
}

export default function OrderButtons({ name, index, total, disabled = false, compact = false, onMove }: {
  name: string
  index: number
  total: number
  disabled?: boolean
  compact?: boolean
  onMove: (direction: -1 | 1) => void
}) {
  const size = compact ? 'w-11 !px-0 min-[390px]:w-auto min-[390px]:!px-2.5' : '!px-2.5'
  const button = `${iosUi.subtleButton} ${size} min-h-11 shrink-0 gap-1 whitespace-nowrap`
  const label = compact ? 'sr-only min-[390px]:not-sr-only' : undefined
  return (
    <div className="flex shrink-0 gap-1.5">
      <button type="button" className={button}
        aria-label={`Переместить «${name}» выше`} title="Переместить выше"
        disabled={disabled || index <= 0} onClick={() => onMove(-1)}>
        <HiOutlineArrowUp size={15} aria-hidden /> <span className={label}>Выше</span>
      </button>
      <button type="button" className={button}
        aria-label={`Переместить «${name}» ниже`} title="Переместить ниже"
        disabled={disabled || index < 0 || index >= total - 1} onClick={() => onMove(1)}>
        <HiOutlineArrowDown size={15} aria-hidden /> <span className={label}>Ниже</span>
      </button>
    </div>
  )
}
