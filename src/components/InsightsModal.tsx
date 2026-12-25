import { useEffect, useMemo } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import type {
  CurrencyCode,
  Language,
  RenewalOccurrence,
  Subscription,
  SubscriptionCategory,
} from '../types'
import { COPY, formatMoney, getMonthNames } from '../i18n'
import { CATEGORY_COLORS } from '../data/presets'
import { getAnnualProjection, getDaysInMonth } from '../utils/billing'
import { BrandIcon } from './BrandIcon'

interface InsightsModalProps {
  open: boolean
  year: number
  month: number
  occurrences: RenewalOccurrence[]
  subscriptions: Subscription[]
  currency: CurrencyCode
  language: Language
  onClose: () => void
}

export function InsightsModal({
  open,
  year,
  month,
  occurrences,
  subscriptions,
  currency,
  language,
  onClose,
}: InsightsModalProps) {
  const t = COPY[language]
  const monthNames = getMonthNames(language)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const stats = useMemo(() => {
    let paid = 0
    let remaining = 0
    const byCategory = new Map<SubscriptionCategory, number>()
    let highest: RenewalOccurrence | null = null

    for (const occ of occurrences) {
      if (occ.isPaid) {
        paid += occ.subscription.price
      } else {
        remaining += occ.subscription.price
      }
      const prev = byCategory.get(occ.subscription.category) ?? 0
      byCategory.set(occ.subscription.category, prev + occ.subscription.price)
      if (!highest || occ.subscription.price > highest.subscription.price) {
        highest = occ
      }
    }

    const total = paid + remaining
    const paidPct = total > 0 ? Math.round((paid / total) * 100) : 0
    const annual = getAnnualProjection(subscriptions)
    const activeCount = subscriptions.filter((s) => s.active).length
    const dailyAvg = total / getDaysInMonth(year, month)

    const categoryRows = Array.from(byCategory.entries())
      .map(([cat, amount]) => ({
        category: cat,
        amount,
        pct: total > 0 ? Math.round((amount / total) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount)

    return { paid, remaining, total, paidPct, annual, activeCount, dailyAvg, categoryRows, highest }
  }, [occurrences, subscriptions, year, month])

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
            aria-label={t.insights.title}
            initial={{ y: '100%', opacity: 0.85 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.8 }}
            transition={{ type: 'spring', stiffness: 390, damping: 35 }}
            className="relative z-10 flex max-h-[88dvh] w-full max-w-[440px] flex-col overflow-hidden rounded-t-[30px] bg-[#F5F5F7] shadow-[0_-12px_40px_rgba(0,0,0,0.16)] sm:rounded-[30px]"
          >
            <div className="shrink-0 px-5 pt-2.5 pb-3">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-black/15 sm:hidden" />
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[#141416]">
                    {t.insights.title}
                  </h2>
                  <p className="text-[12.5px] text-[#86868B]">
                    {monthNames[month]} {year}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={t.insights.close}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.06] text-[#52525B] transition-colors hover:bg-black/[0.1] cursor-pointer"
                >
                  <X className="h-4 w-4" strokeWidth={2.3} />
                </button>
              </div>
            </div>

            <div className="no-scrollbar flex-1 space-y-3.5 overflow-y-auto px-5 pb-6 safe-pb">
              {/* Progress Bar Card */}
              <div className="rounded-[22px] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <div className="mb-2 flex items-baseline justify-between">
                  <span className="text-[12.5px] font-semibold text-[#86868B]">
                    {t.insights.monthlyTotal}
                  </span>
                  <span className="text-[22px] font-extrabold tracking-[-0.03em] text-[#141416] tabular-nums">
                    {formatMoney(stats.total, currency, language)}
                  </span>
                </div>

                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EFEFF3]">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${stats.paidPct}%` }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full rounded-full bg-[#22C55E]"
                  />
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[12px]">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
                    <span className="text-[#86868B]">{t.insights.paidSoFar}:</span>
                    <span className="font-semibold text-[#141416] tabular-nums">
                      {formatMoney(stats.paid, currency, language)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#D4D4D8]" />
                    <span className="text-[#86868B]">{t.insights.remaining}:</span>
                    <span className="font-semibold text-[#141416] tabular-nums">
                      {formatMoney(stats.remaining, currency, language)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Metric Grid */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-[18px] bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  <div className="text-[11px] font-medium text-[#86868B]">
                    {t.insights.yearlyProjection}
                  </div>
                  <div className="mt-1 text-[15px] font-bold tracking-[-0.02em] text-[#141416] tabular-nums">
                    {formatMoney(stats.annual, currency, language)}
                  </div>
                </div>
                <div className="rounded-[18px] bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  <div className="text-[11px] font-medium text-[#86868B]">
                    {t.insights.dailyAvg}
                  </div>
                  <div className="mt-1 text-[15px] font-bold tracking-[-0.02em] text-[#141416] tabular-nums">
                    {formatMoney(stats.dailyAvg, currency, language)}
                  </div>
                </div>
                <div className="rounded-[18px] bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  <div className="text-[11px] font-medium text-[#86868B]">
                    {t.insights.activeSubs}
                  </div>
                  <div className="mt-1 text-[15px] font-bold tracking-[-0.02em] text-[#141416] tabular-nums">
                    {stats.activeCount}
                  </div>
                </div>
              </div>

              {/* Highest Subscription */}
              {stats.highest ? (
                <div className="flex items-center justify-between rounded-[20px] bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  <div className="flex items-center gap-3">
                    <BrandIcon
                      brand={stats.highest.subscription.brand}
                      name={stats.highest.subscription.name}
                      customColor={stats.highest.subscription.customColor}
                      customEmoji={stats.highest.subscription.customEmoji}
                      size={36}
                    />
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-[0.03em] text-[#86868B]">
                        {t.insights.highestSub}
                      </div>
                      <div className="text-[14.5px] font-bold text-[#141416]">
                        {stats.highest.subscription.name}
                      </div>
                    </div>
                  </div>
                  <div className="text-[15.5px] font-extrabold text-[#141416] tabular-nums">
                    {formatMoney(stats.highest.subscription.price, currency, language)}
                  </div>
                </div>
              ) : null}

              {/* Category Breakdown */}
              {stats.categoryRows.length > 0 ? (
                <div className="rounded-[22px] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  <h3 className="mb-3 text-[13px] font-semibold text-[#52525B]">
                    {t.insights.byCategory}
                  </h3>
                  <div className="space-y-3">
                    {stats.categoryRows.map((row) => (
                      <div key={row.category}>
                        <div className="mb-1 flex items-center justify-between text-[13px]">
                          <span className="font-semibold text-[#141416]">
                            {t.categories[row.category]}
                          </span>
                          <span className="font-semibold text-[#52525B] tabular-nums">
                            {formatMoney(row.amount, currency, language)}{' '}
                            <span className="font-normal text-[#A1A1AA]">({row.pct}%)</span>
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#F2F2F5]">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${row.pct}%` }}
                            transition={{ duration: 0.4, ease: 'easeOut' }}
                            style={{ backgroundColor: CATEGORY_COLORS[row.category] }}
                            className="h-full rounded-full"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <button
                type="button"
                onClick={onClose}
                className="flex h-12 w-full items-center justify-center rounded-2xl bg-[#141416] text-[15px] font-semibold text-white transition-transform active:scale-[0.98] cursor-pointer"
              >
                {t.insights.close}
              </button>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  )
}
