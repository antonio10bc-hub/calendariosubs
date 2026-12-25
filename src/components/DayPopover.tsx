import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Check, Plus } from 'lucide-react'
import type { CurrencyCode, Language, RenewalOccurrence, Subscription } from '../types'
import { COPY, formatMoney, getShortMonthNames } from '../i18n'
import { BrandIcon } from './BrandIcon'

export interface PopoverAnchor {
  dateKey: string
  day: number
  month: number
  year: number
  /** Center of the tapped day cell relative to the calendar card container */
  cellCenterX: number
  cellCenterY: number
  cardWidth: number
  rowIndex: number
}

interface DayPopoverProps {
  anchor: PopoverAnchor
  occurrences: RenewalOccurrence[]
  currency: CurrencyCode
  language: Language
  onClose: () => void
  onEditSubscription: (sub: Subscription) => void
  onTogglePaid: (subId: string, dateKey: string, currentPaid: boolean) => void
  onAddForDay: (day: number, month: number) => void
}

const CRADLE_RADIUS = 21
const CRADLE_OFFSET = 16 // distance from card edge to circle center (keeps 32px black badge 100% clear of content)
const CARD_RADIUS = 20

/**
 * Generates a single seamless unified SVG path combining the rounded popover box
 * with a curved circular cradle lobe hugging the selected dark date circle.
 */
function buildUnifiedBubblePath(
  w: number,
  h: number,
  cx: number,
  placement: 'above' | 'below'
): string {
  const r = CRADLE_RADIUS
  const R = CARD_RADIUS
  const safeCx = Math.max(r + 8, Math.min(w - r - 8, cx))
  const shoulderSpread = 13

  if (placement === 'above') {
    const cy = h + CRADLE_OFFSET
    const xRightOuter = Math.min(w - R, safeCx + r + shoulderSpread)
    const xLeftOuter = Math.max(R, safeCx - r - shoulderSpread)
    const brR = Math.min(R, Math.max(6, w - xRightOuter))
    const blR = Math.min(R, Math.max(6, xLeftOuter))

    return [
      `M ${R} 0`,
      `H ${w - R}`,
      `Q ${w} 0 ${w} ${R}`,
      `V ${h - brR}`,
      `Q ${w} ${h} ${w - brR} ${h}`,
      `L ${xRightOuter} ${h}`,
      `C ${safeCx + r + 3} ${h} ${safeCx + r} ${h + 4} ${safeCx + r} ${cy}`,
      `A ${r} ${r} 0 0 1 ${safeCx - r} ${cy}`,
      `C ${safeCx - r} ${h + 4} ${safeCx - r - 3} ${h} ${xLeftOuter} ${h}`,
      `L ${blR} ${h}`,
      `Q 0 ${h} 0 ${h - blR}`,
      `V ${R}`,
      `Q 0 0 ${R} 0`,
      'Z',
    ].join(' ')
  }

  // placement === 'below': cradle protrudes UP centered at (safeCx, CRADLE_RADIUS)
  const cy = r
  const yTop = r + CRADLE_OFFSET
  const yBot = yTop + h
  const xLeftOuter = Math.max(R, safeCx - r - shoulderSpread)
  const xRightOuter = Math.min(w - R, safeCx + r + shoulderSpread)
  const tlR = Math.min(R, Math.max(6, xLeftOuter))
  const trR = Math.min(R, Math.max(6, w - xRightOuter))

  return [
    `M ${tlR} ${yTop}`,
    `L ${xLeftOuter} ${yTop}`,
    `C ${safeCx - r - 3} ${yTop} ${safeCx - r} ${yTop - 4} ${safeCx - r} ${cy}`,
    `A ${r} ${r} 0 0 1 ${safeCx + r} ${cy}`,
    `C ${safeCx + r} ${yTop - 4} ${safeCx + r + 3} ${yTop} ${xRightOuter} ${yTop}`,
    `L ${w - trR} ${yTop}`,
    `Q ${w} ${yTop} ${w} ${yTop + trR}`,
    `V ${yBot - R}`,
    `Q ${w} ${yBot} ${w - R} ${yBot}`,
    `H ${R}`,
    `Q 0 ${yBot} 0 ${yBot - R}`,
    `V ${yTop + tlR}`,
    `Q 0 ${yTop} ${tlR} ${yTop}`,
    'Z',
  ].join(' ')
}

export function DayPopover({
  anchor,
  occurrences,
  currency,
  language,
  onClose,
  onEditSubscription,
  onTogglePaid,
  onAddForDay,
}: DayPopoverProps) {
  const t = COPY[language]
  const shortMonths = getShortMonthNames(language)
  const contentRef = useRef<HTMLDivElement>(null)
  const [contentHeight, setContentHeight] = useState(140)

  const placement: 'above' | 'below' = anchor.rowIndex <= 1 ? 'below' : 'above'

  const popoverWidth = Math.min(Math.max(256, anchor.cardWidth - 20), 336)
  const idealLeft = anchor.cellCenterX - popoverWidth / 2
  const popoverLeft = Math.max(10, Math.min(anchor.cardWidth - popoverWidth - 10, idealLeft))
  const cradleLocalX = anchor.cellCenterX - popoverLeft
  const clampedCradleX = Math.max(
    CRADLE_RADIUS + 8,
    Math.min(popoverWidth - CRADLE_RADIUS - 8, cradleLocalX)
  )

  useLayoutEffect(() => {
    const el = contentRef.current
    if (!el) return
    const update = () => {
      // offsetHeight returns the exact un-transformed CSS layout height even during Framer Motion scale animations!
      const h = Math.ceil(el.offsetHeight)
      if (h > 0) setContentHeight(h)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [occurrences.length, language, currency])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const dayTotal = occurrences.reduce((sum, o) => sum + o.subscription.price, 0)
  const totalSvgHeight = contentHeight + CRADLE_RADIUS + CRADLE_OFFSET
  const bubblePath = buildUnifiedBubblePath(popoverWidth, contentHeight, clampedCradleX, placement)

  const topPosition =
    placement === 'above'
      ? anchor.cellCenterY - (contentHeight + CRADLE_OFFSET)
      : anchor.cellCenterY - CRADLE_RADIUS

  const originX = `${Math.round((clampedCradleX / popoverWidth) * 100)}%`
  const originY = placement === 'above' ? '92%' : '8%'

  const dateLabel =
    language === 'es'
      ? `${anchor.day} ${shortMonths[anchor.month]}`
      : `${shortMonths[anchor.month]} ${anchor.day}`

  return (
    <motion.div
      role="dialog"
      aria-label={`${dateLabel} — ${t.subscriptionsCount(occurrences.length)}`}
      initial={{ opacity: 0, scale: 0.86, y: placement === 'above' ? 8 : -8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9, y: placement === 'above' ? 6 : -6 }}
      transition={{ type: 'spring', stiffness: 520, damping: 34, mass: 0.72 }}
      style={{
        position: 'absolute',
        left: popoverLeft,
        top: topPosition,
        width: popoverWidth,
        height: totalSvgHeight,
        transformOrigin: `${originX} ${originY}`,
        zIndex: 50,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Unified sculpted white card + circular date cradle SVG */}
      <svg
        width={popoverWidth}
        height={totalSvgHeight}
        viewBox={`0 0 ${popoverWidth} ${totalSvgHeight}`}
        className="pointer-events-none absolute inset-0 overflow-visible"
        style={{
          filter:
            'drop-shadow(0 16px 34px rgba(0, 0, 0, 0.14)) drop-shadow(0 3px 8px rgba(0, 0, 0, 0.06))',
        }}
      >
        <path d={bubblePath} fill="#FFFFFF" stroke="rgba(0,0,0,0.045)" strokeWidth="1" />
      </svg>

      {/* Active black circular date badge nestled cleanly inside the white cradle */}
      <button
        type="button"
        onClick={onClose}
        aria-label={t.insights.close}
        style={{
          left: clampedCradleX - 16,
          top:
            placement === 'above'
              ? contentHeight + CRADLE_OFFSET - 16
              : CRADLE_RADIUS - 16,
        }}
        className="absolute z-20 flex h-8 w-8 items-center justify-center rounded-full bg-[#18181B] text-[13.5px] font-semibold text-white shadow-[0_2px_6px_rgba(0,0,0,0.22)] transition-transform active:scale-95 tabular-nums cursor-pointer"
      >
        {anchor.day}
      </button>

      {/* Popover inner content */}
      <div
        ref={contentRef}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: placement === 'above' ? 0 : CRADLE_RADIUS + CRADLE_OFFSET,
        }}
        className="z-10 px-3.5 pt-3 pb-3.5"
      >
        {/* Subtle header */}
        <div className="mb-2 flex items-center justify-between px-0.5">
          <span className="text-[11.5px] font-semibold tracking-tight text-[#86868B]">
            {dateLabel} · {t.subscriptionsCount(occurrences.length)}
          </span>
          <span className="rounded-full bg-[#F3F3F5] px-2 py-0.5 text-[11.5px] font-semibold text-[#141416] tabular-nums">
            {formatMoney(dayTotal, currency, language)}
          </span>
        </div>

        {/* Subscription rows */}
        <div className="flex flex-col gap-1">
          {occurrences.map((occ, index) => (
            <motion.div
              key={occ.occurrenceKey}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.02, duration: 0.14, ease: 'easeOut' }}
              className="group flex items-center gap-2.5 rounded-[14px] px-1.5 py-1.5 transition-colors hover:bg-[#F5F5F7]"
            >
              <button
                type="button"
                onClick={() => onEditSubscription(occ.subscription)}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
              >
                <BrandIcon
                  brand={occ.subscription.brand}
                  name={occ.subscription.name}
                  customColor={occ.subscription.customColor}
                  customEmoji={occ.subscription.customEmoji}
                  size={34}
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13.5px] font-semibold leading-tight text-[#141416]">
                    {occ.subscription.name}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#86868B]">
                    <span>{t.cycles[occ.subscription.cycle]}</span>
                    {occ.isPaid ? (
                      <span className="inline-flex items-center gap-0.5 font-medium text-[#16A34A]">
                        · {t.paid}
                      </span>
                    ) : null}
                  </div>
                </div>
                <span
                  className={`shrink-0 text-[13.5px] font-semibold tabular-nums ${
                    occ.isPaid ? 'text-[#86868B] line-through decoration-[#C4C4CA]' : 'text-[#141416]'
                  }`}
                >
                  {formatMoney(occ.subscription.price, currency, language)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onTogglePaid(occ.subscription.id, occ.dateKey, occ.isPaid)}
                title={occ.isPaid ? t.markAsPending : t.markAsPaid}
                aria-label={occ.isPaid ? t.markAsPending : t.markAsPaid}
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-all active:scale-90 cursor-pointer ${
                  occ.isPaid
                    ? 'border-[#22C55E] bg-[#22C55E] text-white shadow-[0_1px_4px_rgba(34,197,94,0.35)]'
                    : 'border-[#D4D4D8] bg-white text-transparent hover:border-[#A1A1AA]'
                }`}
              >
                <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
              </button>
            </motion.div>
          ))}
        </div>

        {/* Add another subscription on this same day */}
        <button
          type="button"
          onClick={() => onAddForDay(anchor.day, anchor.month)}
          className="mt-2 flex w-full items-center justify-center gap-1 rounded-[12px] bg-[#F4F4F6] py-1.5 text-[12px] font-medium text-[#52525B] transition-colors hover:bg-[#EAEAEF] hover:text-[#141416] active:scale-[0.98] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
          <span>{t.addOnThisDay}</span>
        </button>
      </div>
    </motion.div>
  )
}
