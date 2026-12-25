import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Info, LayoutGrid, SlidersHorizontal } from 'lucide-react'
import type { AppSettings, HeroDisplayMode, SortMode, Subscription } from './types'
import { COPY, formatMoney } from './i18n'
import { createDefaultSubscriptions } from './data/defaults'
import { getAnnualProjection, getMonthOccurrences } from './utils/billing'
import {
  loadLocalUpdatedAt,
  loadOrCreateSyncId,
  pullCloudVault,
  pushCloudVault,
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
  const [subscriptions, setSubscriptions] = useState<Subscription[]>(loadInitialSubscriptions)
  const [settings, setSettings] = useState<AppSettings>(loadInitialSettings)

  const localUpdatedAtRef = useRef<number>(loadLocalUpdatedAt())
  const hydratedCloudRef = useRef<boolean>(false)
  const skipPushRef = useRef<boolean>(true)
  const latestSubsRef = useRef<Subscription[]>(subscriptions)
  const latestSettingsRef = useRef<AppSettings>(settings)
  latestSubsRef.current = subscriptions
  latestSettingsRef.current = settings

  const today = useMemo(() => new Date(), [])
  const [viewYear, setViewYear] = useState(() => today.getFullYear())
  const [viewMonth, setViewMonth] = useState(() => today.getMonth())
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

  useEffect(() => {
    try {
      localStorage.setItem(SUBS_STORAGE_KEY, JSON.stringify(subscriptions))
    } catch {
      // Ignore storage quota errors
    }
  }, [subscriptions])

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings))
    } catch {
      // Ignore storage quota errors
    }
  }, [settings])

  useEffect(() => {
    document.documentElement.lang = settings.language
    document.title = 'Calendario Subs'
  }, [settings.language])

  // Pull from cloud vault (reused on mount, tab focus, online, and manual sync)
  const syncFromCloud = useCallback(
    async (targetId: string, forceAdoptRemote = false) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setSyncStatus('offline')
        return
      }
      setSyncStatus('syncing')
      try {
        const remote = await pullCloudVault(targetId)
        if (remote?.exists && Array.isArray(remote.subscriptions)) {
          const remoteTs = typeof remote.updatedAt === 'number' ? remote.updatedAt : 0
          const shouldAdopt =
            forceAdoptRemote ||
            localUpdatedAtRef.current === 0 ||
            remoteTs > localUpdatedAtRef.current

          if (shouldAdopt) {
            skipPushRef.current = true
            setSubscriptions(remote.subscriptions)
            if (remote.settings) {
              setSettings((prev) => ({ ...prev, ...remote.settings }))
            }
            const nextTs = remoteTs || Date.now()
            localUpdatedAtRef.current = nextTs
            saveLocalUpdatedAt(nextTs)
          } else if (localUpdatedAtRef.current > remoteTs) {
            await pushCloudVault(
              targetId,
              latestSubsRef.current,
              latestSettingsRef.current,
              localUpdatedAtRef.current
            )
          }
          hydratedCloudRef.current = true
          setSyncStatus('synced')
          return
        }

        // Vault does not exist in cloud yet -> push local snapshot so iPhone & Scriptable can read it immediately
        const ts = localUpdatedAtRef.current || Date.now()
        localUpdatedAtRef.current = ts
        saveLocalUpdatedAt(ts)
        await pushCloudVault(targetId, latestSubsRef.current, latestSettingsRef.current, ts)
        hydratedCloudRef.current = true
        setSyncStatus('synced')
      } catch {
        hydratedCloudRef.current = true
        setSyncStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error')
      }
    },
    []
  )

  // Initial sync on load (adopts cloud immediately if opened via #sync= magic link)
  useEffect(() => {
    void syncFromCloud(syncId, Boolean(initialSyncRef.current?.fromUrl))
  }, [syncId, syncFromCloud])

  // Re-sync cleanly when returning to the app on iPhone/Mac or coming back online
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void syncFromCloud(syncId, false)
      }
    }
    const onOnline = () => {
      void syncFromCloud(syncId, false)
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
    }
  }, [syncId, syncFromCloud])

  // Debounced auto-push to cloud whenever subscriptions or settings change locally
  useEffect(() => {
    if (skipPushRef.current) {
      skipPushRef.current = false
      return
    }
    if (!hydratedCloudRef.current) return

    const ts = Date.now()
    localUpdatedAtRef.current = ts
    saveLocalUpdatedAt(ts)

    const timer = window.setTimeout(() => {
      setSyncStatus('syncing')
      void pushCloudVault(syncId, subscriptions, settings, ts)
        .then(() => setSyncStatus('synced'))
        .catch(() =>
          setSyncStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error')
        )
    }, 150)

    return () => window.clearTimeout(timer)
  }, [subscriptions, settings, syncId])

  const handleEnsureSynced = useCallback(async () => {
    const ts = localUpdatedAtRef.current || Date.now()
    localUpdatedAtRef.current = ts
    saveLocalUpdatedAt(ts)
    setSyncStatus('syncing')
    try {
      await pushCloudVault(syncId, latestSubsRef.current, latestSettingsRef.current, ts)
      setSyncStatus('synced')
    } catch {
      setSyncStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error')
    }
  }, [syncId])

  const handleConnectSyncCode = useCallback(
    async (newCode: string) => {
      try {
        localStorage.setItem(SYNC_ID_STORAGE_KEY, newCode)
      } catch {
        // Ignore storage error
      }
      initialSyncRef.current = { syncId: newCode, fromUrl: true }
      setSyncId(newCode)
      await syncFromCloud(newCode, true)
    },
    [syncFromCloud]
  )

  const t = COPY[settings.language]

  const monthOccurrences = useMemo(
    () => getMonthOccurrences(subscriptions, viewYear, viewMonth),
    [subscriptions, viewYear, viewMonth]
  )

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
    setViewMonth((m) => {
      if (m === 0) {
        setViewYear((y) => y - 1)
        return 11
      }
      return m - 1
    })
  }, [])

  const handleNextMonth = useCallback(() => {
    setMonthDirection(1)
    setActivePopover(null)
    setViewMonth((m) => {
      if (m === 11) {
        setViewYear((y) => y + 1)
        return 0
      }
      return m + 1
    })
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
    setViewYear(targetYear)
    setViewMonth(targetMonth)
  }, [viewYear, viewMonth])

  const handleTogglePaid = useCallback(
    (subId: string, dateKey: string, currentPaid: boolean) => {
      setSubscriptions((prev) =>
        prev.map((sub) => {
          if (sub.id !== subId) return sub
          return {
            ...sub,
            paidOverrides: {
              ...(sub.paidOverrides ?? {}),
              [dateKey]: !currentPaid,
            },
          }
        })
      )
    },
    []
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
      setSubscriptions((prev) => {
        if (data.id) {
          return prev.map((item) =>
            item.id === data.id ? { ...item, ...data, id: item.id } : item
          )
        }
        const id =
          typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? crypto.randomUUID()
            : `sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
        return [...prev, { ...data, id }]
      })
    },
    []
  )

  const handleDeleteSubscription = useCallback((id: string) => {
    setSubscriptions((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }))
  }, [])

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
          <div className="flex w-[76px] items-center justify-start">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label={t.settings.title}
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#71717A] transition-colors hover:bg-black/[0.045] hover:text-[#141416] active:scale-90 cursor-pointer"
            >
              <SlidersHorizontal className="h-[19px] w-[19px]" strokeWidth={1.9} />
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
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${heroMode}-${heroValue.toFixed(2)}-${settings.currency}`}
                initial={{ opacity: 0, y: 6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className="text-[44px] font-extrabold leading-[1.08] tracking-[-0.035em] text-[#141416] tabular-nums"
              >
                {formatMoney(heroValue, settings.currency, settings.language)}
              </motion.div>
            </AnimatePresence>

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
          pausedSubscriptions={pausedSubscriptions}
          sortMode={sortMode}
          onChangeSortMode={setSortMode}
          currency={settings.currency}
          language={settings.language}
          onEditSubscription={handleEditSubscription}
          onTogglePaid={handleTogglePaid}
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
          onUpdateSettings={handleUpdateSettings}
          onImportSubscriptions={(imported) => {
            setSubscriptions(imported)
            const ts = Date.now()
            localUpdatedAtRef.current = ts
            saveLocalUpdatedAt(ts)
            setSyncStatus('syncing')
            void pushCloudVault(syncId, imported, latestSettingsRef.current, ts)
              .then(() => setSyncStatus('synced'))
              .catch(() => setSyncStatus('error'))
          }}
          onResetDemo={() => {
            const demo = createDefaultSubscriptions(new Date())
            setSubscriptions(demo)
            const ts = Date.now()
            localUpdatedAtRef.current = ts
            saveLocalUpdatedAt(ts)
            setSyncStatus('syncing')
            void pushCloudVault(syncId, demo, latestSettingsRef.current, ts)
              .then(() => setSyncStatus('synced'))
              .catch(() => setSyncStatus('error'))
          }}
          onClearAll={() => {
            setSubscriptions([])
            const ts = Date.now()
            localUpdatedAtRef.current = ts
            saveLocalUpdatedAt(ts)
            setSyncStatus('syncing')
            void pushCloudVault(syncId, [], latestSettingsRef.current, ts)
              .then(() => setSyncStatus('synced'))
              .catch(() => setSyncStatus('error'))
          }}
          onOpenScriptable={() => setScriptableOpen(true)}
          onForceSync={() => syncFromCloud(syncId, false)}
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
      </div>
    </div>
  )
}

export default App
