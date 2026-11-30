import React from 'react';
import { uploadAdminImage, type AdminImageScope } from '../lib/api'
import { convertImageToWebp } from '../lib/imageToWebp'
import { useConfirm } from './ConfirmProvider'
import { iosUi } from '../styles/ios'
import OrderButtons, { moveEntry } from './OrderButtons'
import CatalogVisibility from './CatalogVisibility'

export type Item = {
  _key?: string;
  name: string;
  price?: number;
  isHidden?: boolean;
  image?: string | string[];
  description?: string[];
};

type Props<Row extends Item> = {
  rows: Row[];
  setRows: React.Dispatch<React.SetStateAction<Row[]>>;
  onDeleteRow?: (idx: number) => void;
  showVisibility?: boolean;
  showName?: boolean;
  showPrice?: boolean;
  showImage?: boolean;
  showDescription?: boolean;
  enableImageUpload?: boolean;
  uploadScope?: AdminImageScope;
  disabled?: boolean;
  onUploadStateChange?: (uploading: boolean) => void;
  iosStyles?: boolean;
};

export default function SimpleItemsEditor<Row extends Item>({
  rows,
  setRows,
  onDeleteRow,
  showVisibility = false,
  showName = true,
  showPrice = true,
  showImage = true,
  showDescription = true,
  enableImageUpload = false,
  uploadScope,
  disabled = false,
  onUploadStateChange,
  iosStyles = false,
}: Props<Row>) {
  const confirmDialog = useConfirm()
  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const [uploadTarget, setUploadTarget] = React.useState<{ row: number; idx: number | null } | null>(null)
  const [uploading, setUploading] = React.useState(false)

  const iosPanel = iosUi.panel
  const iosInputCompact = iosUi.inputCompact
  const iosLabel = iosUi.label
  const iosDangerButton = iosUi.dangerButton

  const confirmDelete = async (idx: number) => {
    const item = rows[idx]
    const name = item?.name && item.name.trim() !== '' ? item.name : 'новое блюдо'
    const confirmed = await confirmDialog({
      title: 'Удалить позицию',
      message: `Позиция «${name}» исчезнет с сайта после публикации.`,
      confirmText: 'Удалить',
      tone: 'danger',
    })
    if (confirmed) onDeleteRow?.(idx)
  };

  const update = (i: number, patch: Partial<Item>) => {
    setRows((prev) => {
      const current = prev[i];
      if (!current) return prev;
      const next = [...prev];
      next[i] = { ...current, ...patch };
      return next;
    });
  };

  function triggerPick(rowIndex: number, imageIndex: number | null) {
    setUploadTarget({ row: rowIndex, idx: imageIndex })
    fileInputRef.current?.click()
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file || !uploadTarget || disabled || uploading) return
    setUploading(true)
    onUploadStateChange?.(true)
    try {
      const { row, idx } = uploadTarget
      if (!uploadScope) throw new Error('Не задан uploadScope для редактора')
      const current = rows[row]
      const webpFile = await convertImageToWebp(file)
      const url = await uploadAdminImage({
        scope: uploadScope,
        webpFile,
        fileStem:
          (current?.name || '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '') || `image-${row + 1}${typeof idx === 'number' ? `-${idx + 1}` : ''}`,
      })

      setRows(prev => {
        const cur = prev[row]
        if (!cur) return prev
        const next = [...prev]
        if (Array.isArray(cur.image)) {
          const arr = [...cur.image]
          const pos = typeof idx === 'number' ? idx : 0
          arr[pos] = url
          next[row] = { ...cur, image: arr }
        } else {
          next[row] = { ...cur, image: url }
        }
        return next
      })
    } catch (err) {
      console.error(err)
      alert('Ошибка загрузки изображения')
    } finally {
      setUploading(false)
      onUploadStateChange?.(false)
      setUploadTarget(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const renderImageInputs = (row: Item, i: number) => {
    const renderPreview = (url: string, imageIndex: number | null, key?: React.Key) => {
      const clickable = enableImageUpload
      const hasUrl = typeof url === 'string' && url.trim().length > 0
      if (!clickable && !hasUrl) return null
      return (
        <button
          type="button"
          disabled={!clickable}
          aria-label={hasUrl ? 'Заменить фото' : 'Загрузить фото'}
          key={`preview-${String(key ?? imageIndex ?? i)}`}
          className={`relative inline-flex h-24 w-32 overflow-hidden ${
            iosStyles
              ? `rounded-xl ${hasUrl ? 'border border-black/10 dark:border-white/10' : 'border border-dashed border-black/20 dark:border-white/20'} bg-white dark:bg-[#2c2c2e]`
              : 'rounded border'
          } ${clickable ? 'cursor-pointer group' : ''}`}
          onClick={clickable ? () => triggerPick(i, imageIndex) : undefined}
        >
          {hasUrl ? (
            <img src={url} alt="preview" className="h-full w-full object-cover" />
          ) : (
            <div
              className={`flex h-full w-full items-center justify-center text-xs ${
                iosStyles
                  ? 'bg-white dark:bg-[#2c2c2e] text-[#8e8e93]'
                  : 'bg-slate-100 text-slate-400'
              }`}
            >
              {clickable ? 'Нажмите, чтобы загрузить' : 'Нет изображения'}
            </div>
          )}
          {clickable && hasUrl && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition group-hover:opacity-100">
              <span className="text-[11px] font-medium text-white">Нажмите для замены</span>
            </div>
          )}
        </button>
      )
    }

    // Массив ссылок
    if (Array.isArray(row.image)) {
      const images = row.image
      return (
        <>
          {row.image.map((val, idx) => (
            <div key={idx} className="space-y-2 mt-1 first:mt-0">
              <input
                aria-label={`Ссылка на фото ${idx + 1}`}
                className={iosStyles ? iosInputCompact : 'rounded-md px-2 py-1 w-full'}
                value={val}
                onChange={(e) => {
                  const arr = Array.isArray(row.image) ? [...row.image] : [];
                  arr[idx] = e.target.value;
                  update(i, { image: arr });
                }}
              />
              {(enableImageUpload || (typeof val === 'string' && val.trim())) &&
                renderPreview(typeof val === 'string' ? val : '', idx, idx)}
            </div>
          ))}
          {enableImageUpload && (
            <button type="button" className={iosUi.subtleButton} onClick={() => triggerPick(i, images.length)}>
              Добавить фото
            </button>
          )}
        </>
      );
    }

    // Одна ссылка (строка)
    return (
      <div className="space-y-2">
        <input
          aria-label="Ссылка на фото"
          className={iosStyles ? iosInputCompact : 'rounded-md px-2 py-1 w-full'}
          value={typeof row.image === 'string' ? row.image : ''}
          onChange={(e) => update(i, { image: e.target.value })}
        />
        {(enableImageUpload ||
          (typeof row.image === 'string' && row.image.trim().length > 0)) &&
          renderPreview(typeof row.image === 'string' ? row.image : '', null)}
      </div>
    );
  };

  // ---------- Desktop table ----------
  const Table = (
    <div className={`hidden lg:block overflow-auto ${iosStyles ? iosPanel : 'rounded-md'}`}>
      <table
        className={`min-w-[900px] w-full text-sm ${
          iosStyles ? 'text-[#111827] dark:text-[#f2f2f7]' : ''
        }`}
      >
        <thead className={iosStyles ? 'bg-white/70 dark:bg-[#2c2c2e]/70' : 'bg-slate-100'}>
          <tr>
            {showName && (
              <th
                className={`text-left w-64 ${
                  iosStyles
                    ? 'p-3 text-[11px] uppercase tracking-[0.04em] text-[#6b7280] dark:text-[#8e8e93] font-semibold'
                    : 'p-2'
                }`}
              >
                Название
              </th>
            )}
            {showPrice && (
              <th
                className={`text-left w-28 ${
                  iosStyles
                    ? 'p-3 text-[11px] uppercase tracking-[0.04em] text-[#6b7280] dark:text-[#8e8e93] font-semibold'
                    : 'p-2'
                }`}
              >
                Цена
              </th>
            )}
            {showImage && (
              <th
                className={`text-left w-72 ${
                  iosStyles
                    ? 'p-3 text-[11px] uppercase tracking-[0.04em] text-[#6b7280] dark:text-[#8e8e93] font-semibold'
                    : 'p-2'
                }`}
              >
                Картинка (URL)
              </th>
            )}
            {showDescription && (
              <th
                className={`text-left ${
                  iosStyles
                    ? 'p-3 text-[11px] uppercase tracking-[0.04em] text-[#6b7280] dark:text-[#8e8e93] font-semibold'
                    : 'p-2'
                }`}
              >
                Описание (по строкам)
              </th>
            )}
            <th
              className={`w-28 ${
                iosStyles
                  ? 'p-3 text-[11px] uppercase tracking-[0.04em] text-[#6b7280] dark:text-[#8e8e93] font-semibold'
                  : 'p-2'
              }`}
            >
              Действия
            </th>
          </tr>
        </thead>
        <tbody className={iosStyles ? 'divide-y divide-black/5 dark:divide-white/5' : ''}>
          {rows.map((row, i) => (
            <tr key={row._key ?? i} className={iosStyles ? 'align-top' : 'border-t align-top'}>
              {showName && (
                <td className={iosStyles ? 'p-3' : 'p-2'}>
                  <input
                    aria-label="Название"
                    className={iosStyles ? iosInputCompact : 'rounded-md px-2 py-1 w-full'}
                    value={row.name ?? ''}
                    onChange={(e) => update(i, { name: e.target.value })}
                  />
                </td>
              )}
              {showPrice && (
                <td className={iosStyles ? 'p-3' : 'p-2'}>
                  <input
                    type="number"
                    aria-label="Цена, ₽"
                    min="0"
                    step="0.01"
                    className={iosStyles ? iosInputCompact : 'rounded-md px-2 py-1 w-28'}
                    value={Number(row.price ?? 0)}
                    onChange={(e) => update(i, { price: Number(e.target.value) })}
                  />
                </td>
              )}
              {showImage && <td className={iosStyles ? 'p-3' : 'p-2'}>{renderImageInputs(row, i)}</td>}
              {showDescription && (
                <td className={iosStyles ? 'p-3' : 'p-2'}>
                  <textarea
                    className={iosStyles ? `${iosInputCompact} h-28 resize-y` : 'rounded-md px-2 py-1 w-full h-28'}
                    value={(row.description ?? []).join('\n')}
                    onChange={(e) =>
                      update(i, { description: e.target.value.split('\n').filter(Boolean) })
                    }
                  />
                </td>
              )}
              <td className={iosStyles ? 'space-y-2 p-3' : 'space-y-2 p-2'}>
                {showVisibility && <CatalogVisibility name={row.name || 'Позиция'} hidden={row.isHidden}
                  onChange={(isHidden) => update(i, { isHidden })} />}
                <OrderButtons name={row.name || 'Позиция'} index={i} total={rows.length}
                  onMove={(direction) => setRows((current) => moveEntry(current, i, direction))} />
                <button
                  onClick={() => void confirmDelete(i)}
                  className={iosStyles ? `${iosDangerButton} ml-auto` : 'ml-auto bg-red text-white opacity-80 px-2 py-0.5 rounded-md z-0'}>
                  Удалить
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  // ---------- Mobile cards ----------
  const Cards = (
    <div className="grid gap-3 lg:hidden">
      {rows.map((row, i) => (
        <div
          key={row._key ?? i}
          className={
            iosStyles
              ? `${iosPanel} p-4 space-y-3 text-[#111827] dark:text-[#f2f2f7]`
              : 'rounded-xl p-3 space-y-2 bg-white dark:bg-darkCard text-gray dark:text-ligt shadow-lg'
          }
        >
          {showName && (
            <div className="space-y-1">
              <div className={iosStyles ? iosLabel : 'text-xs text-slate-500'}>Название</div>
              <input
                aria-label="Название"
                className={
                  iosStyles
                    ? iosInputCompact
                    : 'rounded-md border border-gray-300 dark:border-dark px-2 py-1 w-full'
                }
                value={row.name ?? ''}
                onChange={(e) => update(i, { name: e.target.value })}
              />
            </div>
          )}
          {showPrice && (
            <div className="space-y-1">
              <div className={iosStyles ? iosLabel : 'text-xs text-slate-500'}>Цена</div>
              <input
                type="number"
                aria-label="Цена, ₽"
                min="0"
                step="0.01"
                className={
                  iosStyles
                    ? iosInputCompact
                    : 'rounded-md border border-gray-300 dark:border-dark px-2 py-1 w-full'
                }
                value={Number(row.price ?? 0)}
                onChange={(e) => update(i, { price: Number(e.target.value) })}
              />
            </div>
          )}
          {showImage && (
            <div className="space-y-1">
              <div className={iosStyles ? iosLabel : 'text-xs text-slate-500'}>Картинка (URL)</div>
              {renderImageInputs(row, i)}
            </div>
          )}
          {showDescription && (
            <div className="space-y-1">
              <div className={iosStyles ? iosLabel : 'text-xs text-slate-500'}>Описание (по строкам)</div>
              <textarea
                className={
                  iosStyles
                    ? `${iosInputCompact} h-28 resize-y`
                    : 'rounded-md border border-gray-300 dark:border-dark px-2 py-1 w-full h-28'
                }
                value={(row.description ?? []).join('\n')}
                onChange={(e) =>
                  update(i, { description: e.target.value.split('\n').filter(Boolean) })
                }
              />
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {showVisibility && <CatalogVisibility name={row.name || 'Позиция'} hidden={row.isHidden}
                  onChange={(isHidden) => update(i, { isHidden })} />}
                <OrderButtons name={row.name || 'Позиция'} index={i} total={rows.length}
              onMove={(direction) => setRows((current) => moveEntry(current, i, direction))} />
            <button
              onClick={() => void confirmDelete(i)}
              className={`${iosDangerButton} min-h-11`}
            >
              Удалить
            </button>
          </div>
        </div>
      ))}
    </div>
  );

  if (!Array.isArray(rows) || rows.length === 0) {
    return (
      <>
        <div className="text-sm text-slate-500">Нет данных для отображения</div>
        {Table}
        {Cards}
      </>
    );
  }

  return (
    <fieldset className="min-w-0 space-y-3" disabled={disabled || uploading}>
      {Table}
      {Cards}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />
    </fieldset>
  );
}
