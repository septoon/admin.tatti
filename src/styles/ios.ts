export const iosUi = {
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Segoe UI", sans-serif',
  panel:
    'rounded-xl border border-[#d4dce7] dark:border-[#374151] bg-[#f8fafc] dark:bg-[#20262f]',
  input:
    'w-full rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#2c2c2e] px-4 py-3 text-[15px] text-[#111827] dark:text-[#f2f2f7] placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0a84ff]/30 focus:border-[#0a84ff]/50 transition',
  inputCompact:
    'w-full rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#2c2c2e] px-3 py-2 text-[14px] text-[#111827] dark:text-[#f2f2f7] placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0a84ff]/30 focus:border-[#0a84ff]/50 transition',
  label:
    'px-1 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6b7280] dark:text-[#8e8e93]',
  primaryButton:
    'inline-flex items-center justify-center rounded-xl bg-[#1764b9] px-4 py-2.5 text-[15px] font-semibold text-white transition hover:bg-[#12559e] disabled:opacity-50 disabled:shadow-none',
  primaryButtonLarge:
    'inline-flex items-center justify-center rounded-xl bg-[#1764b9] px-4 py-3 text-[15px] font-semibold text-white transition hover:bg-[#12559e] disabled:opacity-50 disabled:shadow-none',
  subtleButton:
    'inline-flex items-center justify-center rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#2c2c2e] px-3 py-2 text-[13px] font-medium text-[#111827] dark:text-[#f2f2f7] transition hover:bg-[#f8f9ff] dark:hover:bg-[#343438] disabled:opacity-40',
  dangerButton:
    'inline-flex items-center justify-center rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#2c2c2e] px-3 py-3 text-sm font-medium text-red-700 dark:text-red-300 transition hover:bg-red-50 dark:hover:bg-red-950',
} as const
