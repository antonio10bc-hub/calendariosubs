import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Cloud, Code2, Copy, Download, ExternalLink, Smartphone, X } from 'lucide-react'
import type { AppSettings, RenewalOccurrence, Subscription } from '../types'
import { COPY, formatMoney, getMonthNames, getShortMonthNames, getWeekdayLabels } from '../i18n'
import { buildCalendarGrid } from '../utils/billing'
import { buildMagicLink, buildSyncApiUrl, type SyncStatus } from '../utils/cloudSync'
import {
  generateScriptableScript,
  type ScriptableIconStyle,
  type ScriptableWidgetSize,
  type ScriptableWidgetTheme,
} from '../utils/scriptableGenerator'
import { SERVICE_PRESETS } from '../data/presets'
import { BrandIcon } from './BrandIcon'

interface ScriptableModalProps {
  open: boolean
  year: number
  month: number
  occurrences: RenewalOccurrence[]
  subscriptions: Subscription[]
  settings: AppSettings
  syncId: string
  syncStatus: SyncStatus
  onEnsureSynced: () => Promise<void>
  onClose: () => void
}

const SIZES: ScriptableWidgetSize[] = ['large', 'medium', 'small']
const THEMES: ScriptableWidgetTheme[] = ['light', 'dark', 'auto']
const ICON_STYLES: ScriptableIconStyle[] = ['icons', 'color']
const DEFAULT_PROD_ORIGIN = 'https://calendariosubs.vercel.app'

function getPredominantColor(sub: Subscription): string {
  if (sub.brand === 'custom') return sub.customColor || '#18181B'
  const found = SERVICE_PRESETS.find((p) => p.brand === sub.brand)
  return found?.accentColor || '#18181B'
}

function PreviewTile({
  sub,
  size,
  iconStyle,
}: {
  sub: Subscription
  size: number
  iconStyle: ScriptableIconStyle
}) {
  if (iconStyle === 'color') {
    return (
      <span
        style={{
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.28),
          backgroundColor: getPredominantColor(sub),
        }}
        className="inline-block shrink-0 ring-1 ring-black/10"
      />
    )
  }
  return (
    <BrandIcon
      brand={sub.brand}
      name={sub.name}
      customColor={sub.customColor}
      customEmoji={sub.customEmoji}
      size={size}
    />
  )
}

function getDefaultOrigin(): string {
  if (typeof window === 'undefined') return DEFAULT_PROD_ORIGIN
  const host = window.location.hostname
  if (host === 'localhost' || host === '127.0.0.1' || host.startsWith('192.168.') || host.startsWith('10.')) {
    return DEFAULT_PROD_ORIGIN
  }
  return window.location.origin
}

export function ScriptableModal({
  open,
  year,
  month,
  occurrences,
  subscriptions,
  settings,
  syncId,
  syncStatus,
  onEnsureSynced,
  onClose,
}: ScriptableModalProps) {
  const t = COPY[settings.language]
  const monthNames = getMonthNames(settings.language)
  const shortMonths = getShortMonthNames(settings.language)
  const weekdays = getWeekdayLabels(settings.language, settings.weekStartsOnMonday)

  const [size, setSize] = useState<ScriptableWidgetSize>('large')
  const [theme, setTheme] = useState<ScriptableWidgetTheme>('light')
  const [iconStyle, setIconStyle] = useState<ScriptableIconStyle>('icons')
  const [baseOrigin, setBaseOrigin] = useState<string>(getDefaultOrigin)
  const [showCode, setShowCode] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) return
    setCopied(false)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const effectiveOrigin = baseOrigin.trim() || DEFAULT_PROD_ORIGIN
  const syncUrl = buildSyncApiUrl(effectiveOrigin, syncId)
  const appUrl = buildMagicLink(effectiveOrigin, syncId)
  const iconsBaseUrl = `${effectiveOrigin.replace(/\/+$/, '')}/icons`

  const scriptCode = useMemo(
    () =>
      generateScriptableScript(subscriptions, settings, {
        previewSize: size,
        theme,
        iconStyle,
        iconsBaseUrl,
        appUrl,
        syncUrl,
      }),
    [subscriptions, settings, size, theme, iconStyle, iconsBaseUrl, appUrl, syncUrl]
  )

  const previewData = useMemo(() => {
    const grid = buildCalendarGrid(year, month, settings.weekStartsOnMonday)
    const byDay = new Map<number, RenewalOccurrence[]>()
    let remaining = 0
    const upcoming: RenewalOccurrence[] = []
    for (const occ of occurrences) {
      const list = byDay.get(occ.day)
      if (list) list.push(occ)
      else byDay.set(occ.day, [occ])
      if (!occ.isPaid) {
        remaining += occ.subscription.price
        upcoming.push(occ)
      }
    }
    upcoming.sort((a, b) => a.day - b.day || b.subscription.price - a.subscription.price)
    return { grid, byDay, remaining, upcoming }
  }, [year, month, settings.weekStartsOnMonday, occurrences])

  const handleCopy = async () => {
    await onEnsureSynced()
    try {
      await navigator.clipboard.writeText(scriptCode)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2600)
    } catch {
      // Fallback textarea copy
      const ta = document.createElement('textarea')
      ta.value = scriptCode
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2600)
    }
  }

  const handleDownloadJs = () => {
    const blob = new Blob([scriptCode], { type: 'text/javascript;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'Calendario-Subs-Widget.js'
    a.click()
    URL.revokeObjectURL(url)
  }

  const isPreviewDark = theme === 'dark'

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/30 backdrop-blur-[2px]"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t.scriptable.title}
            initial={{ y: '100%', opacity: 0.85 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.8 }}
            transition={{ type: 'spring', stiffness: 390, damping: 35 }}
            className="relative z-10 flex max-h-[90dvh] w-full max-w-[440px] flex-col overflow-hidden rounded-t-[30px] bg-[#F5F5F7] shadow-[0_-12px_40px_rgba(0,0,0,0.16)] sm:rounded-[30px]"
          >
            {/* Header */}
            <div className="shrink-0 px-5 pt-2.5 pb-3">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-black/15 sm:hidden" />
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[#141416]">
                    {t.scriptable.title}
                  </h2>
                  <p className="text-[12px] text-[#86868B]">{t.scriptable.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={t.settings.done}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.06] text-[#52525B] transition-colors hover:bg-black/[0.1] cursor-pointer"
                >
                  <X className="h-4 w-4" strokeWidth={2.3} />
                </button>
              </div>
            </div>

            <div className="no-scrollbar flex-1 space-y-4 overflow-y-auto px-5 pb-6 safe-pb">
              {/* Auto-Sync Banner */}
              <div className="flex items-start gap-2.5 rounded-[18px] bg-emerald-50/90 px-3.5 py-3 text-emerald-950 ring-1 ring-emerald-500/20">
                <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                  <Cloud className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[12.5px] font-bold">
                    <span>{t.scriptable.autoSyncBadge}</span>
                    {syncStatus === 'syncing' ? (
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600" />
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-[11.5px] leading-snug text-emerald-900/80">
                    {t.scriptable.autoSyncDesc}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <code className="rounded bg-emerald-100/90 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-emerald-900">
                      {syncId}
                    </code>
                    <a
                      href={syncUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 underline underline-offset-2 hover:text-emerald-950"
                    >
                      <span>{t.scriptable.testJsonLink}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>

              {/* Live Widget Visual Preview */}
              <div className="flex flex-col items-center rounded-[24px] bg-gradient-to-br from-[#DFE3EC] via-[#E8EAF1] to-[#D6DCE8] p-4 shadow-inner">
                <div
                  className={`overflow-hidden rounded-[22px] shadow-[0_14px_30px_rgba(0,0,0,0.18)] ring-1 transition-all duration-200 ${
                    isPreviewDark
                      ? 'bg-[#111113] text-[#F5F5F7] ring-white/10'
                      : 'bg-[#F5F5F7] text-[#141416] ring-black/8'
                  } ${
                    size === 'small'
                      ? 'w-[164px] p-2.5'
                      : size === 'medium'
                        ? 'w-full max-w-[330px] p-3'
                        : 'w-full max-w-[310px] p-3'
                  }`}
                >
                  {size === 'large' ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between px-1">
                        <div>
                          <div className="text-[9px] font-medium text-[#86868B]">{t.appTitle}</div>
                          <div className="text-[20px] font-extrabold leading-tight tracking-tight tabular-nums">
                            {formatMoney(previewData.remaining, settings.currency, settings.language)}
                          </div>
                          <div className="text-[9px] text-[#86868B]">{t.remainingThisMonth}</div>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${
                            isPreviewDark ? 'bg-[#26262A] text-white' : 'bg-[#ECECEF] text-[#141416]'
                          }`}
                        >
                          {previewData.upcoming.length} {t.upcoming.toLowerCase()}
                        </span>
                      </div>

                      {/* Mini Spiral Calendar Preview */}
                      <div
                        className={`relative rounded-[16px] px-2.5 pt-4 pb-2 shadow-sm ${
                          isPreviewDark ? 'bg-[#1C1C1F] ring-1 ring-white/8' : 'bg-white ring-1 ring-black/5'
                        }`}
                      >
                        <div className="pointer-events-none absolute inset-x-3 -top-[5px] flex justify-between">
                          {Array.from({ length: 10 }, (_, idx) => (
                            <span
                              key={idx}
                              className="h-3 w-[3px] rounded-full bg-gradient-to-b from-[#E4E4E7] to-[#8E8E93] shadow-xs"
                            />
                          ))}
                        </div>
                        <div className="mb-1.5 flex items-baseline gap-1 text-[11px]">
                          <span className="font-bold">{monthNames[month]}</span>
                          <span className="text-[#86868B] tabular-nums">{year}</span>
                        </div>
                        <div className="mb-1 grid grid-cols-7 text-center text-[8px] font-medium text-[#86868B]">
                          {weekdays.map((wd) => (
                            <span key={wd}>{wd}</span>
                          ))}
                        </div>
                        <div className="grid grid-cols-7 gap-y-0.5 text-center">
                          {previewData.grid.map((cell) => {
                            const dayOccs = cell.inCurrentMonth
                              ? previewData.byDay.get(cell.day) ?? []
                              : []
                            return (
                              <div
                                key={cell.dateKey}
                                className="flex h-[22px] items-center justify-center"
                              >
                                {dayOccs.length > 0 ? (
                                  <div className="relative flex items-center justify-center">
                                    {dayOccs.length > 1 ? (
                                      <div className="translate-x-1 opacity-75">
                                        <PreviewTile sub={dayOccs[1].subscription} size={15} iconStyle={iconStyle} />
                                      </div>
                                    ) : null}
                                    <div className={dayOccs.length > 1 ? '-ml-3' : ''}>
                                      <PreviewTile sub={dayOccs[0].subscription} size={16} iconStyle={iconStyle} />
                                    </div>
                                  </div>
                                ) : (
                                  <span
                                    className={`flex h-[18px] w-[18px] items-center justify-center rounded-full text-[9px] tabular-nums ${
                                      !cell.inCurrentMonth
                                        ? 'text-[#A1A1AA]/50'
                                        : cell.isToday
                                          ? isPreviewDark
                                            ? 'bg-white font-bold text-black'
                                            : 'bg-[#18181B] font-bold text-white'
                                          : 'font-medium'
                                    }`}
                                  >
                                    {cell.day}
                                  </span>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      </div>

                      {/* Mini upcoming strip */}
                      {previewData.upcoming.length > 0 ? (
                        <div className="grid grid-cols-2 gap-1.5">
                          {previewData.upcoming.slice(0, 2).map((occ) => (
                            <div
                              key={occ.occurrenceKey}
                              className={`flex items-center gap-1.5 rounded-[11px] px-2 py-1.5 ${
                                isPreviewDark ? 'bg-[#1C1C1F]' : 'bg-white'
                              }`}
                            >
                              <PreviewTile sub={occ.subscription} size={18} iconStyle={iconStyle} />
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-[9px] font-semibold">
                                  {occ.subscription.name}
                                </div>
                                <div className="text-[8px] text-[#86868B] tabular-nums">
                                  {occ.day} {shortMonths[occ.month]} ·{' '}
                                  {formatMoney(occ.subscription.price, settings.currency, settings.language)}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : size === 'medium' ? (
                    <div className="grid grid-cols-12 items-center gap-2.5">
                      <div
                        className={`relative col-span-6 rounded-[14px] px-2 pt-3 pb-1.5 ${
                          isPreviewDark ? 'bg-[#1C1C1F]' : 'bg-white'
                        }`}
                      >
                        <div className="pointer-events-none absolute inset-x-2.5 -top-[4px] flex justify-between">
                          {Array.from({ length: 7 }, (_, idx) => (
                            <span
                              key={idx}
                              className="h-2.5 w-[2.5px] rounded-full bg-gradient-to-b from-[#E4E4E7] to-[#8E8E93]"
                            />
                          ))}
                        </div>
                        <div className="mb-1 text-[9px] font-bold">
                          {monthNames[month]} <span className="font-normal text-[#86868B]">{year}</span>
                        </div>
                        <div className="grid grid-cols-7 gap-y-0.5 text-center">
                          {previewData.grid.map((cell) => {
                            const dayOccs = cell.inCurrentMonth
                              ? previewData.byDay.get(cell.day) ?? []
                              : []
                            return (
                              <div key={cell.dateKey} className="flex h-[15px] items-center justify-center">
                                {dayOccs.length > 0 ? (
                                  <PreviewTile sub={dayOccs[0].subscription} size={11} iconStyle={iconStyle} />
                                ) : (
                                  <span
                                    className={`flex h-3.5 w-3.5 items-center justify-center rounded-full text-[7px] tabular-nums ${
                                      !cell.inCurrentMonth
                                        ? 'text-[#A1A1AA]/40'
                                        : cell.isToday
                                          ? isPreviewDark
                                            ? 'bg-white font-bold text-black'
                                            : 'bg-[#18181B] font-bold text-white'
                                          : ''
                                    }`}
                                  >
                                    {cell.day}
                                  </span>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      </div>
                      <div className="col-span-6 space-y-1.5">
                        <div>
                          <div className="text-[17px] font-extrabold leading-none tabular-nums">
                            {formatMoney(previewData.remaining, settings.currency, settings.language)}
                          </div>
                          <div className="mt-0.5 text-[8.5px] text-[#86868B]">{t.remainingThisMonth}</div>
                        </div>
                        <div className="space-y-1">
                          {previewData.upcoming.slice(0, 3).map((occ) => (
                            <div
                              key={occ.occurrenceKey}
                              className={`flex items-center gap-1.5 rounded-[8px] px-1.5 py-1 ${
                                isPreviewDark ? 'bg-[#1C1C1F]' : 'bg-white'
                              }`}
                            >
                              <PreviewTile sub={occ.subscription} size={14} iconStyle={iconStyle} />
                              <span className="min-w-0 flex-1 truncate text-[8.5px] font-semibold">
                                {occ.subscription.name}
                              </span>
                              <span className="text-[8.5px] font-bold tabular-nums">
                                {formatMoney(occ.subscription.price, settings.currency, settings.language)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Small 2x2 */
                    <div
                      className={`relative rounded-[15px] px-2 pt-3 pb-2 ${
                        isPreviewDark ? 'bg-[#1C1C1F]' : 'bg-white'
                      }`}
                    >
                      <div className="pointer-events-none absolute inset-x-2.5 -top-[4px] flex justify-between">
                        {Array.from({ length: 6 }, (_, idx) => (
                          <span
                            key={idx}
                            className="h-2.5 w-[2.5px] rounded-full bg-gradient-to-b from-[#E4E4E7] to-[#8E8E93]"
                          />
                        ))}
                      </div>
                      <div className="mb-1.5 flex items-baseline justify-between">
                        <span className="text-[8.5px] font-semibold text-[#86868B]">
                          {monthNames[month]}
                        </span>
                        <span className="text-[11px] font-extrabold tabular-nums">
                          {formatMoney(previewData.remaining, settings.currency, settings.language)}
                        </span>
                      </div>
                      <div className="grid grid-cols-7 gap-y-0.5 text-center">
                        {previewData.grid.map((cell) => {
                          const dayOccs = cell.inCurrentMonth
                            ? previewData.byDay.get(cell.day) ?? []
                            : []
                          return (
                            <div key={cell.dateKey} className="flex h-[16px] items-center justify-center">
                              {dayOccs.length > 0 ? (
                                <PreviewTile sub={dayOccs[0].subscription} size={11} iconStyle={iconStyle} />
                              ) : (
                                <span
                                  className={`flex h-3.5 w-3.5 items-center justify-center rounded-full text-[7px] tabular-nums ${
                                    !cell.inCurrentMonth
                                      ? 'text-[#A1A1AA]/40'
                                      : cell.isToday
                                        ? isPreviewDark
                                          ? 'bg-white font-bold text-black'
                                          : 'bg-[#18181B] font-bold text-white'
                                        : ''
                                  }`}
                                >
                                  {cell.day}
                                </span>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
                <span className="mt-2.5 text-[11px] font-medium text-[#52525B]">
                  {t.scriptable.previewCaption}
                </span>
              </div>

              {/* Widget Options */}
              <div className="space-y-3.5 rounded-[22px] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                {/* Preview / Default size */}
                <div>
                  <label className="mb-1.5 block text-[12px] font-semibold text-[#63636A]">
                    {t.scriptable.sizeLabel}
                  </label>
                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#F2F2F5] p-1">
                    {SIZES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSize(s)}
                        className={`rounded-lg py-1.5 text-[12px] font-semibold transition-all cursor-pointer ${
                          size === s
                            ? 'bg-white text-[#141416] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                            : 'text-[#71717A] hover:text-[#141416]'
                        }`}
                      >
                        {t.scriptable.sizes[s]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Theme */}
                <div>
                  <label className="mb-1.5 block text-[12px] font-semibold text-[#63636A]">
                    {t.scriptable.themeLabel}
                  </label>
                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#F2F2F5] p-1">
                    {THEMES.map((th) => (
                      <button
                        key={th}
                        type="button"
                        onClick={() => setTheme(th)}
                        className={`rounded-lg py-1.5 text-[12px] font-semibold transition-all cursor-pointer ${
                          theme === th
                            ? 'bg-white text-[#141416] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                            : 'text-[#71717A] hover:text-[#141416]'
                        }`}
                      >
                        {t.scriptable.themes[th]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Icon Style (Brand PNGs vs Predominant Color) */}
                <div>
                  <label className="mb-1.5 block text-[12px] font-semibold text-[#63636A]">
                    {t.scriptable.iconStyleLabel}
                  </label>
                  <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F2F2F5] p-1">
                    {ICON_STYLES.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setIconStyle(st)}
                        className={`rounded-lg py-1.5 text-[12px] font-semibold transition-all cursor-pointer ${
                          iconStyle === st
                            ? 'bg-white text-[#141416] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                            : 'text-[#71717A] hover:text-[#141416]'
                        }`}
                      >
                        {t.scriptable.iconStyles[st]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* App / Sync Host URL */}
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#63636A]">
                    {t.scriptable.urlLabel}
                  </label>
                  <input
                    type="url"
                    value={baseOrigin}
                    onChange={(e) => setBaseOrigin(e.target.value)}
                    placeholder={DEFAULT_PROD_ORIGIN}
                    className="w-full rounded-xl bg-[#F5F5F7] px-3 py-2 text-[13px] text-[#141416] placeholder:text-[#A1A1AA] outline-none focus:ring-2 focus:ring-[#141416]/20"
                  />
                </div>
              </div>

              {/* Primary Copy + Download Actions */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className={`flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl text-[14.5px] font-semibold text-white shadow-[0_6px_18px_rgba(20,20,22,0.2)] transition-all active:scale-[0.98] cursor-pointer ${
                    copied ? 'bg-[#16A34A]' : 'bg-[#141416] hover:bg-[#27272A]'
                  }`}
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4" strokeWidth={2.6} />
                      <span>{t.scriptable.copied}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" strokeWidth={2.2} />
                      <span>{t.scriptable.copyButton}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadJs}
                  title={t.scriptable.downloadJs}
                  aria-label={t.scriptable.downloadJs}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-[#141416] shadow-[0_1px_3px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.06] transition-colors hover:bg-[#FAFAFC] active:scale-95 cursor-pointer"
                >
                  <Download className="h-4.5 w-4.5" />
                </button>
              </div>

              {/* 4-step iPhone instructions */}
              <div className="rounded-[22px] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <div className="mb-2.5 flex items-center gap-2 text-[13px] font-bold text-[#141416]">
                  <Smartphone className="h-4 w-4 text-[#52525B]" />
                  <span>{t.scriptable.howToTitle}</span>
                </div>
                <ol className="space-y-1.5 text-[12.5px] leading-relaxed text-[#52525B]">
                  {t.scriptable.steps.map((step, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#F2F2F5] text-[10.5px] font-bold text-[#141416]">
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
                <p className="mt-3 rounded-xl bg-[#F5F5F7] px-3 py-2 text-[11.5px] leading-relaxed text-[#63636A]">
                  {t.scriptable.refreshHint}
                </p>
              </div>

              {/* Collapsible Code Preview */}
              <div className="overflow-hidden rounded-[20px] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <button
                  type="button"
                  onClick={() => setShowCode((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-3 text-[13px] font-semibold text-[#52525B] transition-colors hover:bg-[#FAFAFC] cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Code2 className="h-4 w-4" />
                    <span>{showCode ? t.scriptable.hideCode : t.scriptable.showCode}</span>
                  </span>
                  <span className="text-[11px] font-medium text-[#86868B] tabular-nums">
                    {subscriptions.filter((s) => s.active).length} {t.scriptable.syncedSubs}
                  </span>
                </button>
                {showCode ? (
                  <pre className="max-h-56 overflow-auto border-t border-black/[0.05] bg-[#141416] p-3.5 text-[11px] leading-relaxed text-[#E4E4E7]">
                    <code>{scriptCode}</code>
                  </pre>
                ) : null}
              </div>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  )
}
