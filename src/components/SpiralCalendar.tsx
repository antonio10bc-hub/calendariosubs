import { useMemo, useRef } from 'react'
import { AnimatePresence, motion, type Variants } from 'framer-motion'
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
 * Physical 3D spiral-ring desk calendar page turn:
 * - Forward (dir >= 0): the outgoing sheet hinges at the top spiral rings and flips UP & OVER (+rotateX),
 *   revealing the new month's sheet already resting flat underneath with a realistic cast shadow clearing away.
 * - Backward (dir < 0): the incoming previous month's sheet swings DOWN from over the spiral rings (+rotateX -> 0)
 *   and settles crisply onto the desk pad over the outgoing sheet.
 */
const sheetVariants: Variants = {
  enter: (dir: number) =>
    dir >= 0
      ? {
          rotateX: 0,
          y: 0,
          scale: 0.992,
          zIndex: 10,
        }
      : {
          rotateX: 126,
          y: -8,
          scale: 0.985,
          zIndex: 25,
        },
  center: {
    rotateX: 0,
    y: 0,
    scale: 1,
    zIndex: 15,
    transition: {
      rotateX: { duration: 0.56, ease: [0.22, 0.92, 0.28, 1] },
      y: { duration: 0.52, ease: [0.22, 0.92, 0.28, 1] },
      scale: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
    },
  },
  exit: (dir: number) =>
    dir >= 0
      ? {
          rotateX: 128,
          y: -8,
          scale: 0.985,
          zIndex: 25,
          transition: {
            rotateX: { duration: 0.54, ease: [0.32, 0.04, 0.22, 1] },
            y: { duration: 0.54, ease: [0.32, 0.04, 0.22, 1] },
            scale: { duration: 0.54, ease: 'easeInOut' },
          },
        }
      : {
          rotateX: 0,
          y: 0,
          scale: 0.992,
          zIndex: 10,
          transition: {
            duration: 0.52,
          },
        },
}

/**
 * Animates the blank matte paper underside smoothly out as it finishes swinging
 * past 105° over the top spiral rings (applied on the child face so the parent's
 * preserve-3d + backface-visibility are NEVER flattened by opacity < 1!).
 */
const backFaceVariants: Variants = {
  enter: (dir: number) => ({
    opacity: dir >= 0 ? 1 : 0,
  }),
  center: {
    opacity: 1,
    transition: { duration: 0.22, ease: 'easeOut' },
  },
  exit: (dir: number) => ({
    opacity: dir >= 0 ? [1, 1, 0] : 0,
    transition: { duration: 0.54, times: [0, 0.72, 1], ease: 'easeIn' },
  }),
}

const frontFaceVariants: Variants = {
  enter: { opacity: 1 },
  center: { opacity: 1 },
  exit: (dir: number) =>
    dir >= 0
      ? { opacity: 1 }
      : {
          opacity: [1, 1, 0],
          transition: { duration: 0.52, times: [0, 0.85, 1] },
        },
}

/**
 * Cast shadow cast by the flipping sheet onto the underlying sheet.
 */
const underShadowVariants: Variants = {
  enter: (dir: number) => ({
    opacity: dir >= 0 ? 1 : 0,
  }),
  center: {
    opacity: 0,
    transition: { duration: 0.48, ease: [0.22, 1, 0.36, 1] },
  },
  exit: (dir: number) => ({
    opacity: dir >= 0 ? 0 : 0.9,
    transition: { duration: 0.46, ease: 'easeInOut' },
  }),
}

/**
 * Dynamic lighting/fold shade across the flipping top page itself as it angles up over the rings.
 */
const foldShadeVariants: Variants = {
  enter: (dir: number) => ({
    opacity: dir >= 0 ? 0 : 0.85,
  }),
  center: {
    opacity: 0,
    transition: { duration: 0.48, ease: [0.22, 1, 0.36, 1] },
  },
  exit: (dir: number) => ({
    opacity: dir >= 0 ? 1 : 0,
    transition: { duration: 0.42, ease: 'easeIn' },
  }),
}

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
      {/* Outer desk calendar pad wrapper (static base + stacked bottom sheets + popover coordinate frame) */}
      <div
        ref={cardRef}
        onClick={() => {
          if (activePopover) onSelectPopover(null)
        }}
        className="calendar-pad-wrapper relative select-none"
      >
        {/* Fixed metallic spiral binder wires anchored at the top hinge (always stay above flipping pages!) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 top-0 z-[35] flex items-start justify-between px-1"
        >
          {SPIRAL_RINGS.map((ring) => (
            <div key={ring} className="relative flex flex-col items-center">
              <div className="spiral-wire -mt-[11px]" />
            </div>
          ))}
        </div>

        {/* Fixed month navigation chevrons so rapid clicks flip multiple pages effortlessly */}
        <div className="absolute top-[22px] right-4 z-[38] flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onSelectPopover(null)
              onPrevMonth()
            }}
            aria-label="Previous month"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#71717A] transition-colors hover:bg-black/[0.045] hover:text-[#141416] active:scale-90 cursor-pointer"
          >
            <ChevronLeft className="h-[18px] w-[18px]" strokeWidth={2.1} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onSelectPopover(null)
              onNextMonth()
            }}
            aria-label="Next month"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#71717A] transition-colors hover:bg-black/[0.045] hover:text-[#141416] active:scale-90 cursor-pointer"
          >
            <ChevronRight className="h-[18px] w-[18px]" strokeWidth={2.1} />
          </button>
        </div>

        {/* 3D Perspective Stage where physical paper sheets flip up & over the spiral rings */}
        <div className="calendar-flip-stage">
          <AnimatePresence initial={false} custom={direction} mode="popLayout">
            <motion.div
              key={monthKey}
              custom={direction}
              variants={sheetVariants}
              initial="enter"
              animate="center"
              exit="exit"
              style={{ transformOrigin: '50% 9px' }}
              className="calendar-paper-sheet w-full"
            >
              {/* Matte blank underside of the paper visible cleanly once the sheet passes 90° over the rings */}
              <motion.div
                custom={direction}
                variants={backFaceVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className="calendar-sheet-back"
                aria-hidden="true"
              >
                <div className="absolute inset-x-4 bottom-0 flex items-end justify-between px-1 pb-[7px]">
                  {SPIRAL_RINGS.map((ring) => (
                    <div key={ring} className="spiral-hole opacity-60" />
                  ))}
                </div>
              </motion.div>

              {/* Printed front face of the paper sheet */}
              <motion.div
                custom={direction}
                variants={frontFaceVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className="calendar-sheet-front px-4 pt-[26px] pb-4"
              >
                {/* Punch holes punched directly into this paper sheet */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-4 top-[7px] flex items-start justify-between px-1"
                >
                  {SPIRAL_RINGS.map((ring) => (
                    <div key={ring} className="spiral-hole" />
                  ))}
                </div>

                {/* Realistic shadow cast by an upper flipping page onto this underlying sheet */}
                <motion.div
                  aria-hidden="true"
                  custom={direction}
                  variants={underShadowVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  className="pointer-events-none absolute inset-0 z-[25] rounded-[26px]"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(15,15,20,0.16) 0%, rgba(15,15,20,0.05) 38%, rgba(15,15,20,0) 78%)',
                  }}
                />

                {/* Realistic fold lighting/shading on the flipping sheet as it tilts toward the viewer & up */}
                <motion.div
                  aria-hidden="true"
                  custom={direction}
                  variants={foldShadeVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  className="pointer-events-none absolute inset-0 z-[25] rounded-[26px]"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(20,20,28,0.04) 45%, rgba(20,20,28,0.18) 100%)',
                  }}
                />

                {/* Subtle dim veil when DayPopover is open */}
                {activePopover ? (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-30 rounded-[26px] bg-black/[0.03]"
                  />
                ) : null}

                {/* Calendar Month / Year Title printed on the paper sheet (padded right for fixed chevrons) */}
                <div className="mb-3.5 flex items-center justify-between pr-20 pl-1">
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

                {/* Calendar Days Grid */}
                <div className="grid grid-cols-7 gap-y-1">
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
                            <span className="h-8 w-8 rounded-full opacity-0">{cell.day}</span>
                          ) : !isMulti ? (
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
                            <div className="relative flex h-[32px] w-[38px] items-center justify-center transition-transform duration-200 group-hover:scale-[1.07] group-active:scale-95">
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
                </div>
              </motion.div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Sculpted floating Day Popover connected to the selected date (outside 3D perspective stage!) */}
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
