import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Check,
  ChevronRight,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  LayoutGrid,
  Link2,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import type { AppSettings, CurrencyCode, Language, Subscription } from '../types'
import { COPY, CURRENCIES } from '../i18n'
import {
  buildMagicLink,
  buildSyncApiUrl,
  isValidSyncId,
  type SyncStatus,
} from '../utils/cloudSync'

interface SettingsModalProps {
  open: boolean
  settings: AppSettings
  subscriptions: Subscription[]
  syncId: string
  syncStatus: SyncStatus
  lastSyncedAt: number | null
  cloudSubCount: number | null
  onUpdateSettings: (patch: Partial<AppSettings>) => void
  onImportSubscriptions: (subs: Subscription[]) => void
  onResetDemo: () => void
  onClearAll: () => void
  onOpenScriptable: () => void
  onForceSync: () => Promise<void>
  onConnectSyncCode: (code: string) => Promise<void>
  onClose: () => void
}

const CURRENCY_LIST: CurrencyCode[] = ['EUR', 'USD', 'GBP', 'MXN']

export function SettingsModal({
  open,
  settings,
  subscriptions,
  syncId,
  syncStatus,
  lastSyncedAt,
  cloudSubCount,
  onUpdateSettings,
  onImportSubscriptions,
  onResetDemo,
  onClearAll,
  onOpenScriptable,
  onForceSync,
  onConnectSyncCode,
  onClose,
}: SettingsModalProps) {
  const t = COPY[settings.language]
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [copiedMagic, setCopiedMagic] = useState(false)
  const [copiedCode, setCopiedCode] = useState(false)
  const [linkInput, setLinkInput] = useState('')
  const [showLinkBox, setShowLinkBox] = useState(false)

  useEffect(() => {
    if (!open) return
    setFeedback(null)
    setConfirmClear(false)
    setCopiedMagic(false)
    setCopiedCode(false)
    setLinkInput('')
    setShowLinkBox(false)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const copyText = async (value: string, onOk: () => void) => {
    try {
      await navigator.clipboard.writeText(value)
      onOk()
    } catch {
      const ta = document.createElement('textarea')
      ta.value = value
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      onOk()
    }
  }

  const getOrigin = () =>
    typeof window !== 'undefined' &&
    !window.location.hostname.includes('localhost') &&
    !window.location.hostname.startsWith('127.') &&
    !window.location.hostname.startsWith('192.168.')
      ? window.location.origin
      : 'https://calendariosubs.vercel.app'

  const handleCopyMagicLink = () => {
    void copyText(buildMagicLink(getOrigin(), syncId), () => {
      setCopiedMagic(true)
      window.setTimeout(() => setCopiedMagic(false), 2200)
    })
  }

  const syncJsonUrl = buildSyncApiUrl(getOrigin(), syncId)
  const lastSyncTimeLabel = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString(settings.language === 'es' ? 'es-ES' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null

  const handleCopyCode = () => {
    void copyText(syncId, () => {
      setCopiedCode(true)
      window.setTimeout(() => setCopiedCode(false), 2200)
    })
  }

  const handleConnectCode = async (e: React.FormEvent) => {
    e.preventDefault()
    let raw = linkInput.trim()
    if (raw.includes('#sync=')) {
      raw = decodeURIComponent(raw.split('#sync=')[1].split('&')[0])
    } else if (raw.includes('sync=')) {
      raw = decodeURIComponent(raw.split('sync=')[1].split('&')[0])
    }
    if (!isValidSyncId(raw)) {
      setFeedback(t.settings.invalidCode)
      return
    }
    await onConnectSyncCode(raw)
    setLinkInput('')
    setShowLinkBox(false)
    setFeedback(t.settings.linkedSuccess)
  }

  const handleExport = () => {
    const payload = JSON.stringify({ version: 1, subscriptions, settings }, null, 2)
    const blob = new Blob([payload], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `calendariosubs-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      const parsed = JSON.parse(text)
      const list = Array.isArray(parsed) ? parsed : parsed?.subscriptions
      if (!Array.isArray(list)) throw new Error('Invalid format')
      const valid = list.filter(
        (item): item is Subscription =>
          item &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          typeof item.price === 'number'
      )
      if (valid.length === 0 && list.length > 0) throw new Error('Invalid items')
      onImportSubscriptions(valid)
      setFeedback(t.settings.importedOk)
    } catch {
      setFeedback(t.settings.importError)
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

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
            aria-label={t.settings.title}
            initial={{ y: '100%', opacity: 0.85 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.8 }}
            transition={{ type: 'spring', stiffness: 390, damping: 35 }}
            className="relative z-10 flex max-h-[88dvh] w-full max-w-[440px] flex-col overflow-hidden rounded-t-[30px] bg-[#F5F5F7] shadow-[0_-12px_40px_rgba(0,0,0,0.16)] sm:rounded-[30px]"
          >
            <div className="shrink-0 px-5 pt-2.5 pb-3">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-black/15 sm:hidden" />
              <div className="flex items-center justify-between">
                <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[#141416]">
                  {t.settings.title}
                </h2>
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
              {/* Preferences Card */}
              <div className="space-y-4 rounded-[22px] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                {/* Language */}
                <div>
                  <label className="mb-2 block text-[12px] font-semibold text-[#63636A]">
                    {t.settings.language}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F2F2F5] p-1">
                    {(['es', 'en'] as Language[]).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => onUpdateSettings({ language: lang })}
                        className={`rounded-lg py-2 text-[13px] font-semibold transition-all cursor-pointer ${
                          settings.language === lang
                            ? 'bg-white text-[#141416] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                            : 'text-[#71717A] hover:text-[#141416]'
                        }`}
                      >
                        {lang === 'es' ? 'Español' : 'English'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Currency */}
                <div>
                  <label className="mb-2 block text-[12px] font-semibold text-[#63636A]">
                    {t.settings.currency}
                  </label>
                  <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-[#F2F2F5] p-1">
                    {CURRENCY_LIST.map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => onUpdateSettings({ currency: code })}
                        className={`rounded-lg py-2 text-[12.5px] font-semibold transition-all cursor-pointer ${
                          settings.currency === code
                            ? 'bg-white text-[#141416] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                            : 'text-[#71717A] hover:text-[#141416]'
                        }`}
                      >
                        {code} {CURRENCIES[code].symbol}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Start of week */}
                <div>
                  <label className="mb-2 block text-[12px] font-semibold text-[#63636A]">
                    {t.settings.weekStart}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F2F2F5] p-1">
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ weekStartsOnMonday: true })}
                      className={`rounded-lg py-2 text-[13px] font-semibold transition-all cursor-pointer ${
                        settings.weekStartsOnMonday
                          ? 'bg-white text-[#141416] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                          : 'text-[#71717A] hover:text-[#141416]'
                      }`}
                    >
                      {t.settings.monday}
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ weekStartsOnMonday: false })}
                      className={`rounded-lg py-2 text-[13px] font-semibold transition-all cursor-pointer ${
                        !settings.weekStartsOnMonday
                          ? 'bg-white text-[#141416] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                          : 'text-[#71717A] hover:text-[#141416]'
                      }`}
                    >
                      {t.settings.sunday}
                    </button>
                  </div>
                </div>
              </div>

              {/* Cloud Sync Card */}
              <div className="space-y-3 rounded-[22px] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                      <Cloud className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <div className="text-[14px] font-bold text-[#141416]">
                        {t.settings.cloudSyncTitle}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#86868B]">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            syncStatus === 'synced'
                              ? 'bg-[#22C55E]'
                              : syncStatus === 'syncing'
                                ? 'animate-pulse bg-amber-500'
                                : syncStatus === 'error'
                                  ? 'bg-red-500'
                                  : 'bg-[#A1A1AA]'
                          }`}
                        />
                        <span>{t.settings.syncStatus[syncStatus]}</span>
                        {cloudSubCount !== null ? (
                          <span>· {t.settings.cloudCountLabel(cloudSubCount)}</span>
                        ) : null}
                        {lastSyncTimeLabel ? <span className="tabular-nums">· {lastSyncTimeLabel}</span> : null}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void onForceSync()}
                    title={t.settings.syncNow}
                    aria-label={t.settings.syncNow}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F4F4F6] text-[#52525B] transition-colors hover:bg-[#EAEAEF] active:scale-90 cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                    />
                  </button>
                </div>

                <p className="text-[12px] leading-relaxed text-[#71717A]">
                  {t.settings.cloudSyncDesc}
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyMagicLink}
                    className={`flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl text-[12.5px] font-semibold transition-colors active:scale-[0.98] cursor-pointer ${
                      copiedMagic
                        ? 'bg-[#16A34A] text-white'
                        : 'bg-[#141416] text-white hover:bg-[#27272A]'
                    }`}
                  >
                    {copiedMagic ? (
                      <>
                        <Check className="h-3.5 w-3.5" strokeWidth={2.6} />
                        <span>{t.settings.magicLinkCopied}</span>
                      </>
                    ) : (
                      <>
                        <Link2 className="h-3.5 w-3.5" />
                        <span>{t.settings.copyMagicLink}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="flex h-9 items-center justify-center gap-1 rounded-xl bg-[#F2F2F5] px-3 text-[12px] font-semibold text-[#3F3F46] transition-colors hover:bg-[#E7E7EC] cursor-pointer"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#16A34A]" strokeWidth={2.6} />
                        <span>{t.settings.codeCopied}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>{t.settings.copySyncCode}</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11.5px]">
                  <code className="rounded-md bg-[#F5F5F7] px-2 py-0.5 font-mono text-[10.5px] text-[#52525B] select-all">
                    {syncId}
                  </code>
                  <div className="flex items-center gap-3">
                    <a
                      href={syncJsonUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-emerald-700 underline-offset-2 hover:underline"
                    >
                      <span>{t.settings.viewCloudJson}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setShowLinkBox((v) => !v)}
                      className="font-semibold text-[#52525B] underline-offset-2 hover:text-[#141416] hover:underline cursor-pointer"
                    >
                      {t.settings.linkOtherDevice}
                    </button>
                  </div>
                </div>

                {showLinkBox ? (
                  <form onSubmit={handleConnectCode} className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={linkInput}
                      onChange={(e) => setLinkInput(e.target.value)}
                      placeholder={t.settings.linkPlaceholder}
                      className="h-9 flex-1 rounded-xl bg-[#F5F5F7] px-3 text-[12.5px] font-mono text-[#141416] placeholder:text-[#A1A1AA] outline-none focus:ring-2 focus:ring-[#141416]/20"
                    />
                    <button
                      type="submit"
                      className="h-9 rounded-xl bg-[#141416] px-3.5 text-[12.5px] font-semibold text-white cursor-pointer"
                    >
                      {t.settings.linkButton}
                    </button>
                  </form>
                ) : null}
              </div>

              {/* iOS Scriptable Widget Shortcut */}
              <button
                type="button"
                onClick={() => {
                  onClose()
                  onOpenScriptable()
                }}
                className="flex w-full items-center justify-between rounded-[22px] bg-white px-4 py-3.5 text-left shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:bg-[#FAFAFC] active:scale-[0.99] cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#141416] text-white">
                    <LayoutGrid className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <div className="text-[14px] font-bold text-[#141416]">
                      {t.settings.scriptableWidget}
                    </div>
                    <div className="text-[11.5px] text-[#86868B]">{t.scriptable.subtitle}</div>
                  </div>
                </div>
                <ChevronRight className="h-4.5 w-4.5 text-[#A1A1AA]" />
              </button>

              {/* Data & Backup */}
              <div className="overflow-hidden rounded-[22px] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <div className="px-4 pt-3.5 pb-1.5 text-[12px] font-semibold text-[#86868B]">
                  {t.settings.dataSection}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={handleExport}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left text-[14px] font-medium text-[#141416] transition-colors hover:bg-[#FAFAFC] cursor-pointer"
                >
                  <Download className="h-4 w-4 text-[#71717A]" />
                  <span>{t.settings.exportJson}</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full items-center gap-3 border-t border-black/[0.045] px-4 py-3 text-left text-[14px] font-medium text-[#141416] transition-colors hover:bg-[#FAFAFC] cursor-pointer"
                >
                  <Upload className="h-4 w-4 text-[#71717A]" />
                  <span>{t.settings.importJson}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onResetDemo()
                    onClose()
                  }}
                  className="flex w-full items-center gap-3 border-t border-black/[0.045] px-4 py-3 text-left text-[14px] font-medium text-[#141416] transition-colors hover:bg-[#FAFAFC] cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4 text-[#71717A]" />
                  <span>{t.settings.loadDemo}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!confirmClear) {
                      setConfirmClear(true)
                      return
                    }
                    onClearAll()
                    onClose()
                  }}
                  className="flex w-full items-center gap-3 border-t border-black/[0.045] px-4 py-3 text-left text-[14px] font-semibold text-red-600 transition-colors hover:bg-red-50/60 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>{confirmClear ? t.settings.confirmClear : t.settings.clearAll}</span>
                </button>
              </div>

              {feedback ? (
                <div className="rounded-2xl bg-[#141416] px-4 py-2.5 text-center text-[13px] font-medium text-white">
                  {feedback}
                </div>
              ) : null}

              {/* PWA Install Tip */}
              <div className="flex items-start gap-2.5 rounded-[18px] bg-white/75 px-3.5 py-3 text-[12px] leading-relaxed text-[#71717A]">
                <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#86868B]" />
                <span>{t.settings.installHint}</span>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="flex h-12 w-full items-center justify-center rounded-2xl bg-[#141416] text-[15px] font-semibold text-white transition-transform active:scale-[0.98] cursor-pointer"
              >
                {t.settings.done}
              </button>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  )
}
