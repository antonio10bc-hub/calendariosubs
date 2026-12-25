import { Calendar, PauseCircle, Plus } from 'lucide-react'
import type { CurrencyCode, Language, Subscription } from '../types'
import { COPY, formatMoney, getShortMonthNames } from '../i18n'
import { BrandIcon } from './BrandIcon'

interface SubscriptionsSectionProps {
  otherMonthsSubscriptions: Subscription[]
  pausedSubscriptions: Subscription[]
  currency: CurrencyCode
  language: Language
  onEditSubscription: (sub: Subscription) => void
  onJumpToMonth: (month: number) => void
  onOpenAdd: () => void
}

export function SubscriptionsSection({
  otherMonthsSubscriptions,
  pausedSubscriptions,
  currency,
  language,
  onEditSubscription,
  onJumpToMonth,
  onOpenAdd,
}: SubscriptionsSectionProps) {
  const t = COPY[language]
  const shortMonths = getShortMonthNames(language)

  return (
    <section className="mt-5 pb-10 safe-pb">
      <button
        type="button"
        onClick={onOpenAdd}
        className="flex h-16 w-full items-center justify-center gap-2 rounded-[22px] bg-[#141416] text-[16.5px] font-semibold text-white shadow-[0_6px_18px_rgba(20,20,22,0.16)] transition-all hover:bg-[#27272A] active:scale-[0.985] cursor-pointer"
      >
        <Plus className="h-5 w-5" strokeWidth={2.5} />
        <span>{t.addSubscription}</span>
      </button>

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
    </section>
  )
}
