import React from 'react';
import { MdOutlineRateReview, MdOutlineRestaurantMenu } from 'react-icons/md';
import { HiCake, HiOutlineArrowDown, HiOutlineArrowUp, HiOutlineCog, HiOutlineLockClosed } from 'react-icons/hi';
import { GiEasterEgg } from 'react-icons/gi';
import { BsFillInfoCircleFill } from 'react-icons/bs';
import { LuPackageOpen } from 'react-icons/lu';
import { TbChristmasBall } from 'react-icons/tb';
import { adminTabs } from '../lib/adminTabs';
import type { AdminTabId, AdminTabPreference } from '../lib/adminTabs';
import { iosUi } from '../styles/ios';

const tabIcons = {
  menu: MdOutlineRestaurantMenu,
  'new-year': TbChristmasBall,
  reviews: MdOutlineRateReview,
  cakes: HiCake,
  easter: GiEasterEgg,
  services: LuPackageOpen,
  info: BsFillInfoCircleFill,
} satisfies Record<AdminTabId, React.ComponentType>;

const iconButton = `${iosUi.subtleButton} h-11 w-11 shrink-0 rounded-2xl p-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0a84ff]`;

export function NavTabs({
  value,
  tabs,
  settingsSaved,
  onChange,
  onSettingsChange,
  onLock,
}: {
  value?: AdminTabId
  tabs: readonly AdminTabPreference[]
  settingsSaved: boolean
  onChange: (id: AdminTabId) => void
  onSettingsChange: (tabs: readonly AdminTabPreference[]) => void
  onLock: () => void
}) {
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const settingsId = React.useId();
  const visibleTabs = tabs.filter(({ visible }) => visible);

  function moveTab(index: number, direction: -1 | 1) {
    const next = [...tabs];
    const target = index + direction;
    [next[index], next[target]] = [next[target], next[index]];
    onSettingsChange(next);
  }

  return (
    <div
      className={`${iosUi.panel} relative w-full px-3 pt-4 pb-3 md:px-4 md:pt-5 md:pb-4`}
      style={{
        fontFamily: iosUi.fontFamily,
      }}
    >
      <div className="mb-4 flex w-full items-center gap-3 px-1">
        <h1 className="min-w-0 flex-1 break-words px-2 text-center text-[24px] leading-7 font-semibold tracking-[-0.01em] text-[#111827] dark:text-[#f2f2f7]">
          {value ? adminTabs[value].title : 'Админка'}
        </h1>
        <button
          type="button"
          onClick={onLock}
          className={iconButton}
          title="Сбросить PIN на этом устройстве"
          aria-label="Сбросить PIN на этом устройстве"
        >
          <HiOutlineLockClosed className="text-[18px]" aria-hidden="true" />
        </button>
      </div>
      <div className="flex items-center gap-2">
        <nav aria-label="Разделы админки" className="no-scrollbar min-w-0 flex-1 overflow-x-auto pb-1">
          {visibleTabs.length === 0 && (
            <p className="px-1 text-sm text-[#4b5563] dark:text-[#d1d5db]">Все вкладки скрыты</p>
          )}
          <div className="inline-flex min-w-max gap-2 px-0.5">
            {visibleTabs.map(({ id }) => {
              const { title, shortLabel } = adminTabs[id];
              const Icon = tabIcons[id];
              const isActive = value === id;
              return (
                <button
                  key={id}
                  type="button"
                  title={title}
                  aria-label={title}
                  aria-current={isActive ? 'page' : undefined}
                  className={`shrink-0 h-12 px-3 rounded-2xl border transition-all ${
                    isActive
                      ? 'border-transparent bg-[#0a84ff] text-white shadow-[0_12px_24px_rgba(10,132,255,0.36)]'
                      : 'border-black/10 dark:border-white/10 bg-white/90 dark:bg-[#2c2c2e] text-[#4b5563] dark:text-[#d1d5db] hover:bg-[#eef2ff] dark:hover:bg-[#343438]'
                  }`}
                  onClick={() => onChange(id)}
                >
                  <span className="inline-flex items-center gap-2">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-xl text-[18px] ${
                        isActive
                          ? 'bg-white/18 text-white'
                          : 'bg-[#f2f2f7] dark:bg-[#3a3a3c] text-[#6b7280] dark:text-[#c7c7cc]'
                      }`}
                    >
                      <Icon aria-hidden="true" />
                    </span>
                    <span className="text-[13px] font-semibold whitespace-nowrap">
                      {shortLabel}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </nav>
        <button
          type="button"
          onClick={() => setSettingsOpen((open) => !open)}
          className={iconButton}
          title="Настроить вкладки"
          aria-label="Настроить вкладки"
          aria-expanded={settingsOpen}
          aria-controls={settingsId}
        >
          <HiOutlineCog className="text-[20px]" aria-hidden="true" />
        </button>
      </div>
      <section id={settingsId} hidden={!settingsOpen} aria-label="Настройки вкладок" className="mt-3 border-t border-black/10 pt-3 dark:border-white/10">
        <h2 className="px-1 pb-2 text-sm font-semibold text-[#111827] dark:text-[#f2f2f7]">Настройки вкладок</h2>
        <ul className="divide-y divide-black/10 dark:divide-white/10">
          {tabs.map(({ id, visible }, index) => {
            const { title } = adminTabs[id];
            return (
              <li key={id} className="flex items-center gap-2 py-1">
                <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 px-1 text-sm text-[#111827] dark:text-[#f2f2f7]">
                  <input
                    type="checkbox"
                    className="h-5 w-5 shrink-0 accent-[#0a84ff]"
                    aria-label={`Показывать вкладку «${title}»`}
                    checked={visible}
                    onChange={(event) => {
                      const checked = event.target.checked;
                      onSettingsChange(tabs.map((tab) => tab.id === id ? { ...tab, visible: checked } : tab));
                    }}
                  />
                  <span>{title}</span>
                </label>
                <button
                  type="button"
                  className={iconButton}
                  title="Переместить выше"
                  aria-label={`Переместить «${title}» выше`}
                  disabled={index === 0}
                  onClick={() => moveTab(index, -1)}
                >
                  <HiOutlineArrowUp className="text-base" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={iconButton}
                  title="Переместить ниже"
                  aria-label={`Переместить «${title}» ниже`}
                  disabled={index === tabs.length - 1}
                  onClick={() => moveTab(index, 1)}
                >
                  <HiOutlineArrowDown className="text-base" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
        {!settingsSaved && (
          <p role="status" className="px-1 pt-2 text-sm text-red-700 dark:text-red-300">
            Не удалось сохранить настройки в браузере.
          </p>
        )}
      </section>
    </div>
  );
}
