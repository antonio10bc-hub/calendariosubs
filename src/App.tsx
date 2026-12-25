import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Info, LayoutGrid, RefreshCw, SlidersHorizontal } from 'lucide-react'
import type { AppSettings, HeroDisplayMode, SortMode, Subscription } from './types'
import { COPY, formatMoney, getMonthNames } from './i18n'
import { createDefaultSubscriptions } from './data/defaults'
import { getAnnualProjection, getMonthOccurrences } from './utils/billing'
import {
  consumeSyncIdFromUrl,
  loadLocalDirty,
  loadLocalUpdatedAt,
  loadOrCreateSyncId,
  pullCloudVault,
  pushCloudVault,
  saveLocalDirty,
  saveLocalUpdatedAt,
  SYNC_ID_STORAGE_KEY,
  type SyncStatus,
} from './utils/cloudSync'
import { SpiralCalendar } from './components/SpiralCalendar'
import type { PopoverAnchor } from './components/DayPopover'
import { UpcomingSection } from './components/UpcomingSection'
import { SubscriptionModal } from './components/SubscriptionModal'
import { InsightsModal } from './components/InsightsModal'
import { SettingsModal } from './components/SettingsModal'
import { ScriptableModal } from './components/ScriptableModal'

const SUBS_STORAGE_KEY = 'calendariosubs_subscriptions_v1'
const SETTINGS_STORAGE_KEY = 'calendariosubs_settings_v1'

const DEFAULT_SETTINGS: AppSettings = {
  language: 'es',
  currency: 'EUR',
  weekStartsOnMonday: true,
}

function loadInitialSubscriptions(): Subscription[] {
  try {
    const raw = localStorage.getItem(SUBS_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed
    }
  } catch {
    // Fallback to seeded demo data
  }
  return createDefaultSubscriptions(new Date())
}

function loadInitialSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      return { ...DEFAULT_SETTINGS, ...parsed }
    }
  } catch {
    // Fallback to defaults
  }
  return DEFAULT_SETTINGS
}

const HERO_MODES: HeroDisplayMode[] = ['remaining', 'total', 'annual']

export function App() {
  const initialSyncRef = useRef<{ syncId: string; fromUrl: boolean } | null>(null)
  if (!initialSyncRef.current) {
    initialSyncRef.current = loadOrCreateSyncId()
  }

  const [syncId, setSyncId] = useState<string>(() => initialSyncRef.current!.syncId)
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle')
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(() => {
    const ts = loadLocalUpdatedAt()
    return ts > 0 ? ts : null
  })
  const [cloudSubCount, setCloudSubCount] = useState<number | null>(null)
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const toastTimerRef = useRef<number | null>(null)

  const [subscriptions, setSubscriptions] = useState<Subscription[]>(loadInitialSubscriptions)
  const [settings, setSettings] = useState<AppSettings>(loadInitialSettings)

  const syncIdRef = useRef<string>(syncId)
  syncIdRef.current = syncId
  const localUpdatedAtRef = useRef<number>(loadLocalUpdatedAt())
  const dirtyRef = useRef<boolean>(loadLocalDirty())
  const pushSeqRef = useRef<number>(0)
  const forceAdoptNextRef = useRef<boolean>(Boolean(initialSyncRef.current?.fromUrl))
  const latestSubsRef = useRef<Subscription[]>(subscriptions)
  const latestSettingsRef = useRef<AppSettings>(settings)
  latestSubsRef.current = subscriptions
  latestSettingsRef.current = settings

  const showToast = useCallback((message: string) => {
    setToastMessage(message)
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current)
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null)
      toastTimerRef.current = null
    }, 3200)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    }
  }, [])

  const today = useMemo(() => new Date(), [])
  const [viewDate, setViewDate] = useState(() => ({
    year: today.getFullYear(),
    month: today.getMonth(),
  }))
  const viewYear = viewDate.year
  const viewMonth = viewDate.month
  const [monthDirection, setMonthDirection] = useState(0)

  const [activePopover, setActivePopover] = useState<PopoverAnchor | null>(null)
  const [sortMode, setSortMode] = useState<SortMode>('date')
  const [heroMode, setHeroMode] = useState<HeroDisplayMode>('remaining')

  // Modals
  const [subModalOpen, setSubModalOpen] = useState(false)
  const [editingSub, setEditingSub] = useState<Subscription | null>(null)
  const [modalInitialDay, setModalInitialDay] = useState<number | undefined>(undefined)
  const [modalInitialMonth, setModalInitialMonth] = useState<number | undefined>(undefined)
  const [insightsOpen, setInsightsOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [scriptableOpen, setScriptableOpen] = useState(false)

  const persistLocal = useCallback((nextSubs: Subscription[], nextSettings: AppSettings) => {
    try {
      localStorage.setItem(SUBS_STORAGE_KEY, JSON.stringify(nextSubs))
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(nextSettings))
    } catch {
      // Ignore storage quota errors
    }
  }, [])

  useEffect(() => {
    document.documentElement.lang = settings.language
    document.title = 'Calendario Subs'
  }, [settings.language])

  // Immediate, race-safe cloud push with monotonic request guard and server-authoritative timestamps
  const pushNow = useCallback(
    async (
      nextSubs: Subscription[],
      nextSettings: AppSettings,
      targetId: string = syncIdRef.current
    ): Promise<{ ok: boolean; count?: number; offline?: boolean }> => {
      latestSubsRef.current = nextSubs
      latestSettingsRef.current = nextSettings
      persistLocal(nextSubs, nextSettings)

      const optimisticTs = Math.max(localUpdatedAtRef.current + 1, Date.now())
      localUpdatedAtRef.current = optimisticTs
      saveLocalUpdatedAt(optimisticTs)
      dirtyRef.current = true
      saveLocalDirty(true)

      const seq = ++pushSeqRef.current

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setSyncStatus('offline')
        return { ok: false, offline: true }
      }

      setSyncStatus('syncing')
      try {
        const res = await pushCloudVault(targetId, nextSubs, nextSettings, optimisticTs)
        if (seq !== pushSeqRef.current || targetId !== syncIdRef.current) {
          return { ok: true, count: nextSubs.length }
        }
        const serverTs =
          typeof res.updatedAt === 'number' && Number.isFinite(res.updatedAt)
            ? res.updatedAt
            : Date.now()
        const count = typeof res.count === 'number' ? res.count : nextSubs.length
        localUpdatedAtRef.current = serverTs
        saveLocalUpdatedAt(serverTs)
        dirtyRef.current = false
        saveLocalDirty(false)
        setLastSyncedAt(serverTs)
        setCloudSubCount(count)
        setSyncStatus('synced')
        return { ok: true, count }
      } catch {
        const offline = typeof navigator !== 'undefined' && !navigator.onLine
        if (seq === pushSeqRef.current && targetId === syncIdRef.current) {
          setSyncStatus(offline ? 'offline' : 'error')
        }
        return { ok: false, offline }
      }
    },
    [persistLocal]
  )

  // Pull from cloud vault (reused on mount, tab focus, online, hashchange, and manual sync)
  const syncFromCloud = useCallback(
    async (
      targetId: string,
      forceAdoptRemote = false
    ): Promise<{ ok: boolean; count?: number; offline?: boolean }> => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setSyncStatus('offline')
        return { ok: false, offline: true }
      }

      // If this device has unpushed offline/local edits, flush them first unless explicitly adopting another vault
      if (!forceAdoptRemote && dirtyRef.current) {
        return pushNow(latestSubsRef.current, latestSettingsRef.current, targetId)
      }

      const seqAtStart = pushSeqRef.current
      setSyncStatus('syncing')
      try {
        const remote = await pullCloudVault(targetId)
        // Bail if user switched vaults or made a new local edit while pull was in flight
        if (targetId !== syncIdRef.current || pushSeqRef.current !== seqAtStart) {
          return { ok: true, count: latestSubsRef.current.length }
        }

        if (remote?.exists && Array.isArray(remote.subscriptions)) {
          const remoteTs = typeof remote.updatedAt === 'number' ? remote.updatedAt : 0
          const shouldAdopt =
            forceAdoptRemote ||
            localUpdatedAtRef.current === 0 ||
            remoteTs > localUpdatedAtRef.current ||
            (!dirtyRef.current && remoteTs > 0 && remoteTs !== localUpdatedAtRef.current)

          if (shouldAdopt) {
            const nextSettings = remote.settings
              ? { ...latestSettingsRef.current, ...remote.settings }
              : latestSettingsRef.current
            latestSubsRef.current = remote.subscriptions
            latestSettingsRef.current = nextSettings
            setSubscriptions(remote.subscriptions)
            if (remote.settings) {
              setSettings(nextSettings)
            }
            persistLocal(remote.subscriptions, nextSettings)
            const nextTs = remoteTs || Date.now()
            localUpdatedAtRef.current = nextTs
            saveLocalUpdatedAt(nextTs)
            dirtyRef.current = false
            saveLocalDirty(false)
          }
          setLastSyncedAt(remoteTs || Date.now())
          setCloudSubCount(remote.subscriptions.length)
          setSyncStatus('synced')
          return { ok: true, count: remote.subscriptions.length }
        }

        // Vault does not exist in cloud yet -> push local snapshot so iPhone & Scriptable can read it immediately
        return pushNow(latestSubsRef.current, latestSettingsRef.current, targetId)
      } catch {
        const offline = typeof navigator !== 'undefined' && !navigator.onLine
        if (targetId === syncIdRef.current) {
          setSyncStatus(offline ? 'offline' : 'error')
        }
        return { ok: false, offline }
      }
    },
    [persistLocal, pushNow]
  )

  // Initial sync on load & whenever switching to a newly connected syncId
  useEffect(() => {
    const forceAdopt = forceAdoptNextRef.current
    forceAdoptNextRef.current = false
    void syncFromCloud(syncId, forceAdopt)
  }, [syncId, syncFromCloud])

  const handleConnectSyncCode = useCallback(
    async (newCode: string) => {
      const clean = newCode.trim()
      try {
        localStorage.setItem(SYNC_ID_STORAGE_KEY, clean)
      } catch {
        // Ignore storage error
      }
      // Invalidate any in-flight PUT for the previous vault and adopt the target vault cleanly
      pushSeqRef.current += 1
      dirtyRef.current = false
      saveLocalDirty(false)
      localUpdatedAtRef.current = 0
      saveLocalUpdatedAt(0)

      if (clean === syncIdRef.current) {
        await syncFromCloud(clean, true)
        return
      }
      syncIdRef.current = clean
      forceAdoptNextRef.current = true
      setSyncId(clean)
    },
    [syncFromCloud]
  )

  // Re-sync cleanly on tab focus, reconnect, or when tapping a #sync=... widget link into an already-open tab
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void syncFromCloud(syncIdRef.current, false)
      }
    }
    const onOnline = () => {
      void syncFromCloud(syncIdRef.current, false)
    }
    const onHashChange = () => {
      const incoming = consumeSyncIdFromUrl()
      if (incoming) {
        void handleConnectSyncCode(incoming).then(() => {
          showToast(COPY[latestSettingsRef.current.language].toastLinked)
        })
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    window.addEventListener('hashchange', onHashChange)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('hashchange', onHashChange)
    }
  }, [syncFromCloud, handleConnectSyncCode, showToast])

  const handleEnsureSynced = useCallback(async () => {
    await pushNow(latestSubsRef.current, latestSettingsRef.current, syncIdRef.current)
  }, [pushNow])

  const handleManualSync = useCallback(async () => {
    const res = await syncFromCloud(syncIdRef.current, false)
    const copy = COPY[latestSettingsRef.current.language]
    if (res.ok) {
      showToast(copy.toastSynced(res.count ?? latestSubsRef.current.length))
    } else if (res.offline) {
      showToast(copy.settings.syncStatus.offline)
    } else {
      showToast(copy.settings.syncStatus.error)
    }
  }, [syncFromCloud, showToast])

  const t = COPY[settings.language]

  const monthOccurrences = useMemo(
    () => getMonthOccurrences(subscriptions, viewYear, viewMonth),
    [subscriptions, viewYear, viewMonth]
  )

  const otherMonthsSubscriptions = useMemo(() => {
    const inViewIds = new Set(monthOccurrences.map((occ) => occ.subscription.id))
    return subscriptions
      .filter((s) => s.active && !inViewIds.has(s.id))
      .sort((a, b) => a.billingMonth - b.billingMonth || a.billingDay - b.billingDay)
  }, [subscriptions, monthOccurrences])

  const pausedSubscriptions = useMemo(
    () => subscriptions.filter((s) => !s.active),
    [subscriptions]
  )

  const { remainingAmount, monthTotalAmount, annualAmount } = useMemo(() => {
    let remaining = 0
    let monthTotal = 0
    for (const occ of monthOccurrences) {
      monthTotal += occ.subscription.price
      if (!occ.isPaid) remaining += occ.subscription.price
    }
    return {
      remainingAmount: remaining,
      monthTotalAmount: monthTotal,
      annualAmount: getAnnualProjection(subscriptions),
    }
  }, [monthOccurrences, subscriptions])

  const heroValue =
    heroMode === 'remaining'
      ? remainingAmount
      : heroMode === 'total'
        ? monthTotalAmount
        : annualAmount

  const heroLabel =
    heroMode === 'remaining'
      ? t.remainingThisMonth
      : heroMode === 'total'
        ? t.totalThisMonth
        : t.estimatedAnnual

  const isCurrentRealMonth = viewYear === today.getFullYear() && viewMonth === today.getMonth()

  const handlePrevMonth = useCallback(() => {
    setMonthDirection(-1)
    setActivePopover(null)
    setViewDate((prev) =>
      prev.month === 0
        ? { year: prev.year - 1, month: 11 }
        : { year: prev.year, month: prev.month - 1 }
    )
  }, [])

  const handleNextMonth = useCallback(() => {
    setMonthDirection(1)
    setActivePopover(null)
    setViewDate((prev) =>
      prev.month === 11
        ? { year: prev.year + 1, month: 0 }
        : { year: prev.year, month: prev.month + 1 }
    )
  }, [])

  const handleJumpToToday = useCallback(() => {
    const now = new Date()
    const targetYear = now.getFullYear()
    const targetMonth = now.getMonth()
    if (targetYear === viewYear && targetMonth === viewMonth) return
    setMonthDirection(
      targetYear > viewYear || (targetYear === viewYear && targetMonth > viewMonth) ? 1 : -1
    )
    setActivePopover(null)
    setViewDate({ year: targetYear, month: targetMonth })
  }, [viewYear, viewMonth])

  const handleJumpToMonth = useCallback(
    (targetMonth: number) => {
      if (targetMonth === viewMonth) return
      setMonthDirection(targetMonth > viewMonth ? 1 : -1)
      setActivePopover(null)
      setViewDate((prev) => ({ year: prev.year, month: targetMonth }))
    },
    [viewMonth]
  )

  const handleTogglePaid = useCallback(
    (subId: string, dateKey: string, currentPaid: boolean) => {
      const nextSubs = latestSubsRef.current.map((sub) => {
        if (sub.id !== subId) return sub
        return {
          ...sub,
          paidOverrides: {
            ...(sub.paidOverrides ?? {}),
            [dateKey]: !currentPaid,
          },
        }
      })
      setSubscriptions(nextSubs)
      void pushNow(nextSubs, latestSettingsRef.current)
    },
    [pushNow]
  )

  const handleOpenAdd = useCallback((day?: number, month?: number) => {
    setActivePopover(null)
    setEditingSub(null)
    setModalInitialDay(day)
    setModalInitialMonth(month)
    setSubModalOpen(true)
  }, [])

  const handleEditSubscription = useCallback((sub: Subscription) => {
    setActivePopover(null)
    setEditingSub(sub)
    setModalInitialDay(undefined)
    setModalInitialMonth(undefined)
    setSubModalOpen(true)
  }, [])

  const handleSaveSubscription = useCallback(
    (data: Omit<Subscription, 'id'> & { id?: string }) => {
      const prev = latestSubsRef.current
      let nextSubs: Subscription[]
      let createdSub: Subscription | null = null

      if (data.id) {
        nextSubs = prev.map((item) =>
          item.id === data.id ? { ...item, ...data, id: item.id } : item
        )
      } else {
        const id =
          typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? crypto.randomUUID()
            : `sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
        createdSub = { ...data, id }
        nextSubs = [...prev, createdSub]
      }

      setSubscriptions(nextSubs)
      void pushNow(nextSubs, latestSettingsRef.current)

      if (createdSub) {
        const currentCopy = COPY[latestSettingsRef.current.language]
        const appearsInView =
          getMonthOccurrences([createdSub], viewYear, viewMonth).length > 0
        if (!appearsInView && createdSub.active) {
          const targetMonth = createdSub.billingMonth
          setMonthDirection(targetMonth > viewMonth ? 1 : -1)
          setViewDate((prev) => ({ year: prev.year, month: targetMonth }))
          const monthNames = getMonthNames(latestSettingsRef.current.language)
          showToast(currentCopy.toastAddedMonth(createdSub.name, monthNames[targetMonth] || ''))
        } else {
          showToast(currentCopy.toastAdded(createdSub.name))
        }
      }
    },
    [pushNow, showToast, viewMonth, viewYear]
  )

  const handleDeleteSubscription = useCallback(
    (id: string) => {
      const nextSubs = latestSubsRef.current.filter((item) => item.id !== id)
      setSubscriptions(nextSubs)
      void pushNow(nextSubs, latestSettingsRef.current)
    },
    [pushNow]
  )

  const handleUpdateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      const nextSettings = { ...latestSettingsRef.current, ...patch }
      setSettings(nextSettings)
      void pushNow(latestSubsRef.current, nextSettings)
    },
    [pushNow]
  )

  const handleCycleHeroMode = () => {
    setHeroMode((prev) => {
      const idx = HERO_MODES.indexOf(prev)
      return HERO_MODES[(idx + 1) % HERO_MODES.length]
    })
  }

  return (
    <div className="flex min-h-[100dvh] w-full justify-center sm:py-6">
      {/* Main mobile-first app surface */}
      <div className="relative flex min-h-[100dvh] w-full max-w-[430px] flex-col bg-[#F5F5F7] px-4 safe-pt sm:min-h-[820px] sm:rounded-[40px] sm:shadow-[0_24px_70px_-15px_rgba(0,0,0,0.14),0_0_0_1px_rgba(0,0,0,0.05)]">
        {/* Global dismissible focus veil when DayPopover is open */}
        <AnimatePresence>
          {activePopover ? (
            <motion.div
              key="popover-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setActivePopover(null)}
              className="fixed inset-0 z-30 bg-black/[0.06]"
            />
          ) : null}
        </AnimatePresence>

        {/* Minimal iOS Top Navigation Bar */}
        <header className="relative z-20 flex h-12 items-center justify-between">
          <div className="flex w-[76px] items-center justify-start gap-0.5">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label={t.settings.title}
              title={t.settings.title}
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#71717A] transition-colors hover:bg-black/[0.045] hover:text-[#141416] active:scale-90 cursor-pointer"
            >
              <SlidersHorizontal className="h-[19px] w-[19px]" strokeWidth={1.9} />
            </button>

            <button
              type="button"
              onClick={() => void handleManualSync()}
              disabled={syncStatus === 'syncing'}
              aria-label={t.settings.syncNow}
              title={t.settings.syncNow}
              className="relative flex h-9 w-9 items-center justify-center rounded-full text-[#71717A] transition-colors hover:bg-black/[0.045] hover:text-[#141416] active:scale-90 disabled:opacity-70 cursor-pointer"
            >
              <RefreshCw
                className={`h-[17.5px] w-[17.5px] ${syncStatus === 'syncing' ? 'animate-spin text-[#141416]' : ''}`}
                strokeWidth={1.95}
              />
              <span
                aria-hidden="true"
                className={`absolute top-[7px] right-[7px] h-[6px] w-[6px] rounded-full ring-[1.5px] ring-[#F5F5F7] ${
                  syncStatus === 'synced'
                    ? 'bg-[#22C55E]'
                    : syncStatus === 'syncing'
                      ? 'animate-pulse bg-amber-500'
                      : syncStatus === 'error'
                        ? 'bg-red-500'
                        : 'bg-[#A1A1AA]'
                }`}
              />
            </button>
          </div>

          <h1 className="text-[16.5px] font-semibold tracking-[-0.015em] text-[#141416]">
            {t.appTitle}
          </h1>

          <div className="flex w-[76px] items-center justify-end gap-0.5">
            <button
              type="button"
              onClick={() => setScriptableOpen(true)}
              aria-label={t.scriptable.title}
              title={t.scriptable.title}
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#71717A] transition-colors hover:bg-black/[0.045] hover:text-[#141416] active:scale-90 cursor-pointer"
            >
              <LayoutGrid className="h-[18.5px] w-[18.5px]" strokeWidth={1.85} />
            </button>

            <button
              type="button"
              onClick={() => setInsightsOpen(true)}
              aria-label={t.insights.title}
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#71717A] transition-colors hover:bg-black/[0.045] hover:text-[#141416] active:scale-90 cursor-pointer"
            >
              <Info className="h-[20px] w-[20px]" strokeWidth={1.85} />
            </button>
          </div>
        </header>

        {/* Hero Remaining / Total Figure */}
        <section className="relative z-10 mt-3 mb-4 flex flex-col items-center text-center">
          <button
            type="button"
            onClick={handleCycleHeroMode}
            title={t.tapToCycleMetric}
            className="group flex flex-col items-center rounded-2xl px-4 py-1 transition-transform active:scale-[0.97] cursor-pointer"
          >
            <div className="relative flex h-[48px] items-center justify-center">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={`${heroMode}-${heroValue.toFixed(2)}-${settings.currency}`}
                  initial={{ opacity: 0, y: 5, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -5, scale: 0.985 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  className="text-[44px] font-extrabold leading-[1.08] tracking-[-0.035em] text-[#141416] tabular-nums"
                >
                  {formatMoney(heroValue, settings.currency, settings.language)}
                </motion.div>
              </AnimatePresence>
            </div>

            <span className="mt-1.5 inline-flex items-center gap-1 text-[13.5px] font-medium text-[#86868B] transition-colors group-hover:text-[#52525B]">
              {heroLabel}
            </span>
          </button>
        </section>

        {/* Spiral Desk Calendar Widget + Connected Multi-Sub Popover */}
        <SpiralCalendar
          year={viewYear}
          month={viewMonth}
          direction={monthDirection}
          occurrences={monthOccurrences}
          language={settings.language}
          currency={settings.currency}
          weekStartsOnMonday={settings.weekStartsOnMonday}
          activePopover={activePopover}
          onSelectPopover={setActivePopover}
          onPrevMonth={handlePrevMonth}
          onNextMonth={handleNextMonth}
          onJumpToToday={handleJumpToToday}
          onEditSubscription={handleEditSubscription}
          onTogglePaid={handleTogglePaid}
          onAddForDay={(day, month) => handleOpenAdd(day, month)}
          isCurrentRealMonth={isCurrentRealMonth}
        />

        {/* Upcoming & Paid Subscriptions Section */}
        <UpcomingSection
          occurrences={monthOccurrences}
          otherMonthsSubscriptions={otherMonthsSubscriptions}
          pausedSubscriptions={pausedSubscriptions}
          sortMode={sortMode}
          onChangeSortMode={setSortMode}
          currency={settings.currency}
          language={settings.language}
          onEditSubscription={handleEditSubscription}
          onTogglePaid={handleTogglePaid}
          onJumpToMonth={handleJumpToMonth}
          onOpenAdd={() => handleOpenAdd(undefined, viewMonth)}
        />

        {/* Modals */}
        <SubscriptionModal
          open={subModalOpen}
          editing={editingSub}
          initialDay={modalInitialDay}
          initialMonth={modalInitialMonth}
          year={viewYear}
          currency={settings.currency}
          language={settings.language}
          onClose={() => setSubModalOpen(false)}
          onSave={handleSaveSubscription}
          onDelete={handleDeleteSubscription}
        />

        <InsightsModal
          open={insightsOpen}
          year={viewYear}
          month={viewMonth}
          occurrences={monthOccurrences}
          subscriptions={subscriptions}
          currency={settings.currency}
          language={settings.language}
          onClose={() => setInsightsOpen(false)}
        />

        <SettingsModal
          open={settingsOpen}
          settings={settings}
          subscriptions={subscriptions}
          syncId={syncId}
          syncStatus={syncStatus}
          lastSyncedAt={lastSyncedAt}
          cloudSubCount={cloudSubCount}
          onUpdateSettings={handleUpdateSettings}
          onImportSubscriptions={(imported) => {
            setSubscriptions(imported)
            void pushNow(imported, latestSettingsRef.current)
          }}
          onResetDemo={() => {
            const demo = createDefaultSubscriptions(new Date())
            setSubscriptions(demo)
            void pushNow(demo, latestSettingsRef.current)
          }}
          onClearAll={() => {
            setSubscriptions([])
            void pushNow([], latestSettingsRef.current)
            showToast(t.toastCleared)
          }}
          onOpenScriptable={() => setScriptableOpen(true)}
          onForceSync={handleManualSync}
          onConnectSyncCode={handleConnectSyncCode}
          onClose={() => setSettingsOpen(false)}
        />

        <ScriptableModal
          open={scriptableOpen}
          year={viewYear}
          month={viewMonth}
          occurrences={monthOccurrences}
          subscriptions={subscriptions}
          settings={settings}
          syncId={syncId}
          syncStatus={syncStatus}
          onEnsureSynced={handleEnsureSynced}
          onClose={() => setScriptableOpen(false)}
        />

        {/* Subtle confirmation toast */}
        <AnimatePresence>
          {toastMessage ? (
            <motion.div
              key={toastMessage}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              role="status"
              aria-live="polite"
              className="pointer-events-none fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#141416]/95 px-4 py-2.5 text-[13px] font-semibold text-white shadow-[0_12px_28px_rgba(0,0,0,0.22)] backdrop-blur-md"
            >
              <Check className="h-3.5 w-3.5 text-[#4ADE80]" strokeWidth={2.8} />
              <span className="whitespace-nowrap">{toastMessage}</span>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  )
}

export default App
