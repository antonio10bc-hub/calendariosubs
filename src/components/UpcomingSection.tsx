import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Calendar, Check, ChevronDown, PauseCircle, Plus } from 'lucide-react'
import type { CurrencyCode, Language, RenewalOccurrence, SortMode, Subscription } from '../types'
import { COPY, formatMoney, getShortMonthNames } from '../i18n'
import { BrandIcon } from './BrandIcon'

interface UpcomingSectionProps {
  occurrences: RenewalOccurrence[]
  otherMonthsSubscriptions: Subscription[]
  pausedSubscriptions: Subscription[]
  sortMode: SortMode
  onChangeSortMode: (mode: SortMode) => void
  currency: CurrencyCode
  language: Language
  onEditSubscription: (sub: Subscription) => void
  onTogglePaid: (subId: string, dateKey: string, currentPaid: boolean) => void
  onJumpToMonth: (month: number) => void
  onOpenAdd: () => void
}

const SORT_MODES: SortMode[] = ['date', 'price-desc', 'price-asc', 'name']

function sortOccurrences(items: RenewalOccurrence[], mode: SortMode): RenewalOccurrence[] {
  return [...items].sort((a, b) => {
    switch (mode) {
      case 'price-desc':
        return b.subscription.price - a.subscription.price || a.day - b.day
      case 'price-asc':
        return a.subscription.price - b.subscription.price || a.day - b.day
      case 'name':
        return a.subscription.name.localeCompare(b.subscription.name)
      case 'date':
      default:
        return a.day - b.day || b.subscription.price - a.subscription.price
    }
  })
}

export function UpcomingSection({
  occurrences,
  otherMonthsSubscriptions,
  pausedSubscriptions,
  sortMode,
  onChangeSortMode,
  currency,
  language,
  onEditSubscription,
  onTogglePaid,
  onJumpToMonth,
  onOpenAdd,
}: UpcomingSectionProps) {
  const t = COPY[language]
  const shortMonths = getShortMonthNames(language)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [menuOpen])

  const { upcomingList, paidList } = useMemo(() => {
    const upcoming: RenewalOccurrence[] = []
    const paid: RenewalOccurrence[] = []
    for (const occ of occurrences) {
      if (occ.isPaid) {
        paid.push(occ)
      } else {
        upcoming.push(occ)
      }
    }
    return {
      upcomingList: sortOccurrences(upcoming, sortMode),
      paidList: sortOccurrences(paid, sortMode),
    }
  }, [occurrences, sortMode])

  const formatCountdown = (occ: RenewalOccurrence): string => {
    if (occ.daysFromToday === 0) return t.today
    if (occ.daysFromToday === 1) return t.tomorrow
    if (occ.daysFromToday > 1) return t.inDays(occ.daysFromToday)
    if (occ.daysFromToday === -1) return t.yesterday
    return t.daysAgo(Math.abs(occ.daysFromToday))
  }

  const formatShortDate = (occ: RenewalOccurrence): string =>
    language === 'es'
      ? `${occ.day} ${shortMonths[occ.month]}`
      : `${shortMonths[occ.month]} ${occ.day}`

  return (
    <section className="mt-5 pb-10 safe-pb">
      {/* Section Header ("Upcoming" + "By date v" + quick add pill) */}
      <div className="mb-3 flex items-center justify-between px-0.5">
        <div className="flex items-center gap-2">
          <h2 className="text-[18px] font-bold tracking-[-0.02em] text-[#141416]">{t.upcoming}</h2>
          {upcomingList.length > 0 ? (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-black/[0.06] px-1.5 text-[11px] font-semibold text-[#52525B] tabular-nums">
              {upcomingList.length}
            </span>
          ) : null}
        </div>

        {/* Sort Dropdown Pill + Compact Add Button */}
        <div className="flex items-center gap-2">
          <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-full bg-[#ECECEF] px-3 py-1.5 text-[12.5px] font-medium text-[#52525B] transition-colors hover:bg-[#E2E2E7] hover:text-[#141416] active:scale-95 cursor-pointer"
          >
            <span>{t.sortOptions[sortMode]}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-150 ${menuOpen ? 'rotate-180' : ''}`}
              strokeWidth={2.2}
            />
          </button>

          <AnimatePresence>
            {menuOpen ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: -4 }}
                transition={{ duration: 0.14 }}
                className="absolute right-0 z-30 mt-1.5 w-40 overflow-hidden rounded-2xl bg-white p-1 shadow-[0_12px_28px_rgba(0,0,0,0.12),0_0_0_1px_rgba(0,0,0,0.05)]"
              >
                {SORT_MODES.map((mode) => {
                  const active = mode === sortMode
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        onChangeSortMode(mode)
                        setMenuOpen(false)
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-[13px] transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#F3F3F6] font-semibold text-[#141416]'
                          : 'font-medium text-[#52525B] hover:bg-[#F7F7F9]'
                      }`}
                    >
                      <span>{t.sortOptions[mode]}</span>
                      {active ? <Check className="h-3.5 w-3.5 text-[#141416]" strokeWidth={2.4} /> : null}
                    </button>
                  )
                })}
              </motion.div>
            ) : null}
          </AnimatePresence>
          </div>

          <button
            type="button"
            onClick={onOpenAdd}
            aria-label={t.addSubscription}
            title={t.addSubscription}
            className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-[#141416] text-white shadow-[0_2px_8px_rgba(20,20,22,0.2)] transition-transform hover:bg-[#27272A] active:scale-90 cursor-pointer"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
          </button>
        </div>
      </div>

      {/* Upcoming list */}
      {upcomingList.length > 0 ? (
        <div className="overflow-hidden rounded-[22px] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03),0_8px_22px_-6px_rgba(0,0,0,0.05),0_0_0_1px_rgba(0,0,0,0.035)]">
          {upcomingList.map((occ, idx) => (
            <div
              key={occ.occurrenceKey}
              className={`flex items-center gap-3 px-3.5 py-3 transition-colors hover:bg-[#FAFAFC] ${
                idx > 0 ? 'border-t border-black/[0.045]' : ''
              }`}
            >
              <button
                type="button"
                onClick={() => onEditSubscription(occ.subscription)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
              >
                <BrandIcon
                  brand={occ.subscription.brand}
                  name={occ.subscription.name}
                  customColor={occ.subscription.customColor}
                  customEmoji={occ.subscription.customEmoji}
                  size={38}
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14.5px] font-semibold tracking-[-0.01em] text-[#141416]">
                    {occ.subscription.name}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] text-[#86868B]">
                    <span>{formatShortDate(occ)}</span>
                    <span>·</span>
                    <span>{t.cycles[occ.subscription.cycle]}</span>
                    <span
                      className={`rounded-full px-1.5 py-[1px] text-[10.5px] font-semibold ${
                        occ.daysFromToday === 0
                          ? 'bg-[#18181B] text-white'
                          : occ.daysFromToday === 1
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-[#F3F3F6] text-[#63636A]'
                      }`}
                    >
                      {formatCountdown(occ)}
                    </span>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-[15px] font-bold tracking-[-0.01em] text-[#141416] tabular-nums">
                    {formatMoney(occ.subscription.price, currency, language)}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onTogglePaid(occ.subscription.id, occ.dateKey, occ.isPaid)}
                title={t.markAsPaid}
                aria-label={t.markAsPaid}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#DCDCE1] bg-white text-transparent transition-all hover:border-[#22C55E] hover:text-[#22C55E] active:scale-90 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" strokeWidth={2.6} />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-[22px] bg-white px-5 py-7 text-center shadow-[0_1px_2px_rgba(0,0,0,0.03),0_0_0_1px_rgba(0,0,0,0.035)]">
          <p className="text-[14px] font-medium text-[#86868B]">
            {paidList.length > 0 ? t.noUpcoming : t.noSubscriptionsMonth}
          </p>
          <button
            type="button"
            onClick={onOpenAdd}
            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#141416] px-4 py-2 text-[13px] font-semibold text-white transition-transform active:scale-95 cursor-pointer"
          >
            <Plus className="h-4 w-4" strokeWidth={2.2} />
            <span>{t.addSubscription}</span>
          </button>
        </div>
      )}

      {/* Paid this month section */}
      {paidList.length > 0 ? (
        <div className="mt-6">
          <div className="mb-2.5 flex items-center justify-between px-0.5">
            <h3 className="text-[13.5px] font-semibold text-[#86868B]">{t.paidThisMonth}</h3>
            <span className="text-[12.5px] font-semibold text-[#86868B] tabular-nums">
              {formatMoney(
                paidList.reduce((acc, item) => acc + item.subscription.price, 0),
                currency,
                language
              )}
            </span>
          </div>

          <div className="overflow-hidden rounded-[22px] bg-white/85 shadow-[0_1px_2px_rgba(0,0,0,0.02),0_0_0_1px_rgba(0,0,0,0.03)]">
            {paidList.map((occ, idx) => (
              <div
                key={occ.occurrenceKey}
                className={`flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-white ${
                  idx > 0 ? 'border-t border-black/[0.04]' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => onEditSubscription(occ.subscription)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                >
                  <div className="opacity-85">
                    <BrandIcon
                      brand={occ.subscription.brand}
                      name={occ.subscription.name}
                      customColor={occ.subscription.customColor}
                      customEmoji={occ.subscription.customEmoji}
                      size={35}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-semibold text-[#3F3F46]">
                      {occ.subscription.name}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-[#8E8E93]">
                      <span>{formatShortDate(occ)}</span>
                      <span>·</span>
                      <span className="font-medium text-[#16A34A]">{t.paid}</span>
                    </div>
                  </div>
                  <span className="shrink-0 text-[14px] font-semibold text-[#86868B] tabular-nums">
                    {formatMoney(occ.subscription.price, currency, language)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onTogglePaid(occ.subscription.id, occ.dateKey, occ.isPaid)}
                  title={t.markAsPending}
                  aria-label={t.markAsPending}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#22C55E] text-white shadow-[0_1px_4px_rgba(34,197,94,0.35)] transition-transform active:scale-90 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Active subscriptions renewing in other months (yearly/quarterly) so nothing is ever invisible */}
      {otherMonthsSubscriptions.length > 0 ? (
        <div className="mt-6">
          <div className="mb-2.5 flex items-center justify-between px-0.5">
            <div className="flex items-center gap-1.5 text-[13.5px] font-semibold text-[#86868B]">
              <Calendar className="h-3.5 w-3.5" />
              <span>{t.otherMonthsTitle}</span>
            </div>
            <span className="text-[12px] font-semibold text-[#86868B] tabular-nums">
              {otherMonthsSubscriptions.length}
            </span>
          </div>

          <div className="overflow-hidden rounded-[22px] bg-white/85 shadow-[0_1px_2px_rgba(0,0,0,0.02),0_0_0_1px_rgba(0,0,0,0.03)]">
            {otherMonthsSubscriptions.map((sub, idx) => {
              const monthText = shortMonths[sub.billingMonth] ?? ''
              const dateText =
                language === 'es' ? `${sub.billingDay} ${monthText}` : `${monthText} ${sub.billingDay}`
              return (
                <div
                  key={sub.id}
                  className={`flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-white ${
                    idx > 0 ? 'border-t border-black/[0.04]' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onEditSubscription(sub)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                  >
                    <BrandIcon
                      brand={sub.brand}
                      name={sub.name}
                      customColor={sub.customColor}
                      customEmoji={sub.customEmoji}
                      size={35}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[14px] font-semibold text-[#141416]">
                        {sub.name}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-[#86868B]">
                        <span>{dateText}</span>
                        <span>·</span>
                        <span>{t.cycles[sub.cycle]}</span>
                      </div>
                    </div>
                    <span className="shrink-0 text-[14px] font-bold text-[#141416] tabular-nums">
                      {formatMoney(sub.price, currency, language)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onJumpToMonth(sub.billingMonth)}
                    className="shrink-0 rounded-full bg-[#F2F2F5] px-2.5 py-1 text-[11px] font-semibold text-[#52525B] transition-colors hover:bg-[#E5E5EA] hover:text-[#141416] active:scale-95 cursor-pointer"
                  >
                    {t.viewMonth}
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      ) : null}

      {/* Paused subscriptions (so users can reactivate anytime) */}
      {pausedSubscriptions.length > 0 ? (
        <div className="mt-6">
          <div className="mb-2.5 flex items-center gap-1.5 px-0.5 text-[13px] font-semibold text-[#86868B]">
            <PauseCircle className="h-3.5 w-3.5" />
            <span>{t.allPausedNote}</span>
          </div>
          <div className="overflow-hidden rounded-[22px] bg-white/70 shadow-[0_0_0_1px_rgba(0,0,0,0.03)]">
            {pausedSubscriptions.map((sub, idx) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => onEditSubscription(sub)}
                className={`flex w-full items-center gap-3 px-3.5 py-2.5 text-left opacity-70 transition-opacity hover:opacity-100 cursor-pointer ${
                  idx > 0 ? 'border-t border-black/[0.04]' : ''
                }`}
              >
                <BrandIcon
                  brand={sub.brand}
                  name={sub.name}
                  customColor={sub.customColor}
                  customEmoji={sub.customEmoji}
                  size={34}
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-semibold text-[#52525B]">{sub.name}</div>
                  <div className="text-[11.5px] text-[#8E8E93]">{t.form.pausedBadge}</div>
                </div>
                <span className="text-[14px] font-semibold text-[#8E8E93] tabular-nums">
                  {formatMoney(sub.price, currency, language)}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {/* Clean inline Add Subscription CTA below lists — zero overlap over any list row */}
      <div className="mt-6">
        <button
          type="button"
          onClick={onOpenAdd}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-[18px] bg-[#141416] text-[14.5px] font-semibold text-white shadow-[0_6px_18px_rgba(20,20,22,0.16)] transition-all hover:bg-[#27272A] active:scale-[0.985] cursor-pointer"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{t.addSubscription}</span>
        </button>
      </div>
    </section>
  )
}
