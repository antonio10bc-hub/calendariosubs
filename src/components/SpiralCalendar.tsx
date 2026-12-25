import { useMemo, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { CurrencyCode, Language, RenewalOccurrence, Subscription } from '../types'
import { COPY, getMonthNames, getWeekdayLabels } from '../i18n'
import { buildCalendarGrid, type CalendarCell } from '../utils/billing'
import { BrandIcon } from './BrandIcon'
import { DayPopover, type PopoverAnchor } from './DayPopover'

interface SpiralCalendarProps {
  year: number
  month: number
  direction: number
  occurrences: RenewalOccurrence[]
  language: Language
  currency: CurrencyCode
  weekStartsOnMonday: boolean
  activePopover: PopoverAnchor | null
  onSelectPopover: (anchor: PopoverAnchor | null) => void
  onPrevMonth: () => void
  onNextMonth: () => void
  onJumpToToday: () => void
  onEditSubscription: (sub: Subscription) => void
  onTogglePaid: (subId: string, dateKey: string, currentPaid: boolean) => void
  onAddForDay: (day: number, month: number) => void
  isCurrentRealMonth: boolean
}

const SPIRAL_RINGS = Array.from({ length: 12 }, (_, i) => i)

/**
 * Tiny crisp green checkmark + day number badge at bottom-right of calendar icon tiles.
 */
function DayCornerBadge({
  day,
  allPaid,
  isToday,
}: {
  day: number
  allPaid: boolean
  isToday: boolean
}) {
  return (
    <span
      className={`pointer-events-none absolute -right-[5px] -bottom-[4px] z-40 inline-flex items-center gap-[1.5px] rounded-full px-[4px] py-[0.5px] text-[9.5px] font-bold leading-[12px] tabular-nums shadow-[0_1px_3px_rgba(0,0,0,0.16)] ${
        isToday
          ? 'bg-[#18181B] text-white ring-[1.5px] ring-white'
          : 'bg-white text-[#18181B] ring-1 ring-black/[0.06]'
      }`}
    >
      {allPaid ? (
        <svg width="7.5" height="7.5" viewBox="0 0 10 10" fill="none" className="shrink-0">
          <path
            d="M1.8 5.4L4 7.6L8.4 2.5"
            stroke={isToday ? '#4ADE80' : '#22C55E'}
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : null}
      <span>{day}</span>
    </span>
  )
}

export function SpiralCalendar({
  year,
  month,
  direction,
  occurrences,
  language,
  currency,
  weekStartsOnMonday,
  activePopover,
  onSelectPopover,
  onPrevMonth,
  onNextMonth,
  onJumpToToday,
  onEditSubscription,
  onTogglePaid,
  onAddForDay,
  isCurrentRealMonth,
}: SpiralCalendarProps) {
  const cardRef = useRef<HTMLDivElement>(null)
  const t = COPY[language]
  const monthNames = getMonthNames(language)
  const weekdays = getWeekdayLabels(language, weekStartsOnMonday)

  const gridCells = useMemo(
    () => buildCalendarGrid(year, month, weekStartsOnMonday),
    [year, month, weekStartsOnMonday]
  )

  const occurrencesByDate = useMemo(() => {
    const map = new Map<string, RenewalOccurrence[]>()
    for (const occ of occurrences) {
      const existing = map.get(occ.dateKey)
      if (existing) {
        existing.push(occ)
      } else {
        map.set(occ.dateKey, [occ])
      }
    }
    return map
  }, [occurrences])

  const handleCellClick = (
    e: React.MouseEvent<HTMLButtonElement>,
    cell: CalendarCell,
    cellOccurrences: RenewalOccurrence[]
  ) => {
    e.stopPropagation()

    if (!cell.inCurrentMonth) {
      onSelectPopover(null)
      if (cell.year < year || (cell.year === year && cell.month < month)) {
        onPrevMonth()
      } else {
        onNextMonth()
      }
      return
    }

    if (cellOccurrences.length === 0) {
      if (activePopover) {
        onSelectPopover(null)
        return
      }
      onAddForDay(cell.day, cell.month)
      return
    }

    // Toggle off if tapping the currently active day
    if (activePopover?.dateKey === cell.dateKey) {
      onSelectPopover(null)
      return
    }

    const cardEl = cardRef.current
    if (!cardEl) return
    const cardRect = cardEl.getBoundingClientRect()
    const cellRect = e.currentTarget.getBoundingClientRect()

    onSelectPopover({
      dateKey: cell.dateKey,
      day: cell.day,
      month: cell.month,
      year: cell.year,
      cellCenterX: cellRect.left - cardRect.left + cellRect.width / 2,
      cellCenterY: cellRect.top - cardRect.top + cellRect.height / 2,
      cardWidth: cardRect.width,
      rowIndex: cell.rowIndex,
    })
  }

  const activeOccurrences = activePopover ? occurrencesByDate.get(activePopover.dateKey) ?? [] : []
  const monthKey = `${year}-${month}`

  return (
    <div className={`relative mx-auto w-full pt-3 pb-2 ${activePopover ? 'z-40' : 'z-20'}`}>
      {/* Main physical spiral desk calendar card */}
      <div
        ref={cardRef}
        onClick={() => {
          if (activePopover) onSelectPopover(null)
        }}
        className="calendar-paper-shell relative select-none px-4 pt-[26px] pb-4"
      >
        {/* Subtle dim veil over the calendar card itself when popover is open */}
        {activePopover ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-30 rounded-[26px] bg-black/[0.03]"
          />
        ) : null}
        {/* Metallic spiral binder loops across the top edge */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 top-0 flex items-start justify-between px-1"
        >
          {SPIRAL_RINGS.map((ring) => (
            <div key={ring} className="relative flex flex-col items-center">
              <div className="spiral-wire -mt-[11px] z-10" />
              <div className="spiral-hole -mt-[5px]" />
            </div>
          ))}
        </div>

        {/* Calendar Month / Year Header */}
        <div className="mb-3.5 flex items-center justify-between px-1">
          <button
            type="button"
            onClick={onJumpToToday}
            title={!isCurrentRealMonth ? t.jumpToToday : undefined}
            className="group flex items-baseline gap-1.5 rounded-lg py-0.5 text-left transition-opacity active:opacity-70 cursor-pointer"
          >
            <span className="text-[17px] font-bold tracking-[-0.02em] text-[#141416]">
              {monthNames[month]}
            </span>
            <span className="text-[17px] font-medium tracking-[-0.01em] text-[#A1A1AA] tabular-nums">
              {year}
            </span>
            {!isCurrentRealMonth ? (
              <span className="ml-1 rounded-full bg-[#F2F2F5] px-2 py-0.5 text-[10.5px] font-semibold text-[#52525B] transition-colors group-hover:bg-[#E5E5EA]">
                {t.today}
              </span>
            ) : null}
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                onSelectPopover(null)
                onPrevMonth()
              }}
              aria-label="Previous month"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#71717A] transition-colors hover:bg-black/[0.04] hover:text-[#141416] active:scale-90 cursor-pointer"
            >
              <ChevronLeft className="h-[18px] w-[18px]" strokeWidth={2.1} />
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectPopover(null)
                onNextMonth()
              }}
              aria-label="Next month"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#71717A] transition-colors hover:bg-black/[0.04] hover:text-[#141416] active:scale-90 cursor-pointer"
            >
              <ChevronRight className="h-[18px] w-[18px]" strokeWidth={2.1} />
            </button>
          </div>
        </div>

        {/* Weekday labels */}
        <div className="mb-1.5 grid grid-cols-7 text-center">
          {weekdays.map((dayName) => (
            <div
              key={dayName}
              className="text-[11px] font-medium tracking-[0.01em] text-[#9A9AA2]"
            >
              {dayName}
            </div>
          ))}
        </div>

        {/* Animated Calendar Days Grid */}
        <div className="overflow-hidden">
          <AnimatePresence mode="popLayout" initial={false} custom={direction}>
            <motion.div
              key={monthKey}
              custom={direction}
              initial={{ opacity: 0, x: direction >= 0 ? 22 : -22 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction >= 0 ? -22 : 22 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="grid grid-cols-7 gap-y-1"
            >
              {gridCells.map((cell) => {
                const cellOccs = cell.inCurrentMonth
                  ? occurrencesByDate.get(cell.dateKey) ?? []
                  : []
                const hasSubs = cellOccs.length > 0
                const isMulti = cellOccs.length > 1
                const allPaid = hasSubs && cellOccs.every((o) => o.isPaid)
                const isSelected = activePopover?.dateKey === cell.dateKey
                const isDimmed = Boolean(activePopover && !isSelected)

                return (
                  <div
                    key={cell.dateKey}
                    className={`flex h-[46px] items-center justify-center transition-opacity duration-200 ${
                      isDimmed ? 'opacity-35' : 'opacity-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => handleCellClick(e, cell, cellOccs)}
                      aria-label={
                        hasSubs
                          ? `${cell.day} ${monthNames[cell.month]} — ${t.subscriptionsCount(cellOccs.length)}`
                          : `${cell.day} ${monthNames[cell.month]}`
                      }
                      className="group relative flex h-[40px] w-[42px] items-center justify-center rounded-xl focus:outline-none cursor-pointer"
                    >
                      {!hasSubs ? (
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-full text-[14px] tabular-nums transition-all ${
                            !cell.inCurrentMonth
                              ? 'font-normal text-[#C8C8CE]'
                              : cell.isToday
                                ? 'bg-[#18181B] font-semibold text-white shadow-[0_2px_8px_rgba(0,0,0,0.2)]'
                                : 'font-medium text-[#1C1C1E] group-hover:bg-black/[0.045] group-active:scale-90'
                          }`}
                        >
                          {cell.day}
                        </span>
                      ) : isSelected ? (
                        /* Placeholder space while the sculpted DayPopover cradle renders the crisp active circle right here */
                        <span className="h-8 w-8 rounded-full opacity-0">{cell.day}</span>
                      ) : !isMulti ? (
                        /* Single subscription icon tile with subtle badge */
                        <div className="relative transition-transform duration-150 group-hover:scale-105 group-active:scale-95">
                          <BrandIcon
                            brand={cellOccs[0].subscription.brand}
                            name={cellOccs[0].subscription.name}
                            customColor={cellOccs[0].subscription.customColor}
                            customEmoji={cellOccs[0].subscription.customEmoji}
                            size={31}
                          />
                          <DayCornerBadge day={cell.day} allPaid={allPaid} isToday={cell.isToday} />
                        </div>
                      ) : (
                        /* Signature Fanned Multi-Subscription Deck (2 or 3+ renewals on the same day!) */
                        <div className="relative flex h-[32px] w-[38px] items-center justify-center transition-transform duration-200 group-hover:scale-[1.07] group-active:scale-95">
                          {/* Back card (3rd subscription if present) */}
                          {cellOccs.length >= 3 ? (
                            <div
                              className="absolute z-10 origin-bottom-left transition-transform duration-200 group-hover:translate-x-[10px] group-hover:rotate-[13deg]"
                              style={{ transform: 'translateX(8px) translateY(0.5px) rotate(10deg) scale(0.84)' }}
                            >
                              <BrandIcon
                                brand={cellOccs[2].subscription.brand}
                                name={cellOccs[2].subscription.name}
                                customColor={cellOccs[2].subscription.customColor}
                                customEmoji={cellOccs[2].subscription.customEmoji}
                                size={29}
                              />
                            </div>
                          ) : null}

                          {/* Middle card (2nd subscription) */}
                          <div
                            className="absolute z-20 origin-bottom-left transition-transform duration-200 group-hover:translate-x-[6px] group-hover:rotate-[7deg]"
                            style={{ transform: 'translateX(4.5px) translateY(0px) rotate(5deg) scale(0.92)' }}
                          >
                            <BrandIcon
                              brand={cellOccs[1].subscription.brand}
                              name={cellOccs[1].subscription.name}
                              customColor={cellOccs[1].subscription.customColor}
                              customEmoji={cellOccs[1].subscription.customEmoji}
                              size={29}
                            />
                          </div>

                          {/* Front card (1st subscription, e.g., Spotify!) */}
                          <div
                            className="relative z-30 transition-transform duration-200 group-hover:-translate-x-[4px] group-hover:-rotate-[6deg]"
                            style={{ transform: 'translateX(-3.5px) rotate(-4deg)' }}
                          >
                            <BrandIcon
                              brand={cellOccs[0].subscription.brand}
                              name={cellOccs[0].subscription.name}
                              customColor={cellOccs[0].subscription.customColor}
                              customEmoji={cellOccs[0].subscription.customEmoji}
                              size={30}
                            />
                          </div>

                          <DayCornerBadge day={cell.day} allPaid={allPaid} isToday={cell.isToday} />
                        </div>
                      )}
                    </button>
                  </div>
                )
              })}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Sculpted floating Day Popover connected to the selected date */}
        <AnimatePresence>
          {activePopover && activeOccurrences.length > 0 ? (
            <DayPopover
              key={activePopover.dateKey}
              anchor={activePopover}
              occurrences={activeOccurrences}
              currency={currency}
              language={language}
              onClose={() => onSelectPopover(null)}
              onEditSubscription={onEditSubscription}
              onTogglePaid={onTogglePaid}
              onAddForDay={onAddForDay}
            />
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  )
}
