export default function CatalogVisibility({ name, hidden, disabled, onChange }: {
  name: string
  hidden?: boolean
  disabled?: boolean
  onChange: (hidden: boolean) => void
}) {
  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 whitespace-nowrap text-sm">
      <input type="checkbox" className="h-5 w-5 shrink-0 accent-[#0a84ff]"
        aria-label={`Показывать «${name}»`} checked={!hidden} disabled={disabled}
        onChange={(event) => onChange(!event.target.checked)} />
      На сайте
    </label>
  )
}
