import { useMemo, useRef } from 'react'
import { AnimatePresence, motion, useReducedMotion, type Variants } from 'framer-motion'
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
 * Tactile 3D spiral-ring desk calendar page turn:
 * - Forward (dir >= 0): the outgoing sheet peels smoothly up & over the 12 spiral rings (+rotateX 0° → 152°),
 *   catching a traveling paper sheen as it rises while the incoming sheet lifts crisply from the stack
 *   beneath a retracting cast shadow.
 * - Backward (dir < 0): the previous month's sheet arches down from behind the spiral rings (148° → -1.6° → 0°),
 *   landing with an organic micro-cushioned paper settle.
 * NOTE: opacity is NEVER animated on .calendar-paper-sheet itself so preserve-3d stays unflattened!
 */
const sheetVariants: Variants = {
  enter: (dir: number) =>
    dir >= 0
      ? {
          rotateX: 0,
          y: 4,
          scale: 0.984,
          zIndex: 10,
        }
      : {
          rotateX: 132,
          y: -6,
          scale: 0.986,
          zIndex: 25,
        },
  center: (dir: number) =>
    dir >= 0
      ? {
          rotateX: 0,
          y: 0,
          scale: 1,
          zIndex: 15,
          transition: {
            y: { duration: 0.52, ease: [0.22, 1, 0.36, 1] },
            scale: { duration: 0.52, ease: [0.22, 1, 0.36, 1] },
            rotateX: { duration: 0.46, ease: [0.22, 1, 0.36, 1] },
          },
        }
      : {
          rotateX: [132, 26, -1.4, 0],
          y: [-6, -1, 0.5, 0],
          scale: [0.986, 1.003, 1, 1],
          zIndex: 15,
          transition: {
            rotateX: { duration: 0.6, times: [0, 0.56, 0.88, 1], ease: [0.2, 0.9, 0.28, 1] },
            y: { duration: 0.6, times: [0, 0.56, 0.88, 1], ease: [0.2, 0.9, 0.28, 1] },
            scale: { duration: 0.6, times: [0, 0.56, 0.88, 1], ease: 'easeOut' },
          },
        },
  exit: (dir: number) =>
    dir >= 0
      ? {
          rotateX: [0, 14, 144],
          y: [0, -2, -7],
          scale: [1, 1.004, 0.984],
          zIndex: 25,
          transition: {
            rotateX: { duration: 0.58, times: [0, 0.16, 1], ease: [0.34, 0.04, 0.2, 1] },
            y: { duration: 0.58, times: [0, 0.16, 1], ease: [0.34, 0.04, 0.2, 1] },
            scale: { duration: 0.58, times: [0, 0.16, 1], ease: 'easeInOut' },
          },
        }
      : {
          rotateX: 0,
          y: 3,
          scale: 0.986,
          zIndex: 10,
          transition: {
            duration: 0.54,
            ease: [0.22, 1, 0.36, 1],
          },
        },
}

const reducedSheetVariants: Variants = {
  enter: { opacity: 0, y: 4, zIndex: 15 },
  center: { opacity: 1, y: 0, zIndex: 15, transition: { duration: 0.2 } },
  exit: { opacity: 0, y: -4, zIndex: 10, transition: { duration: 0.16 } },
}

/**
 * Feathers the blank matte cardstock underside gracefully as it arches past 95°–144°
 * over the spiral coil (combined with CSS mask fade on the far tip so the hero stays crystal clear).
 */
const backFaceVariants: Variants = {
  enter: (dir: number) => ({
    opacity: dir >= 0 ? 1 : 0,
  }),
  center: (dir: number) => ({
    opacity: dir >= 0 ? 1 : [0, 0.9, 1, 1],
    transition: { duration: 0.58, times: [0, 0.2, 0.42, 1], ease: 'easeOut' },
  }),
  exit: (dir: number) => ({
    opacity: dir >= 0 ? [1, 1, 0.58, 0] : 0,
    transition: { duration: 0.58, times: [0, 0.44, 0.72, 1], ease: 'easeIn' },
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
          transition: { duration: 0.54, times: [0, 0.9, 1] },
        },
}

/**
 * Retracting cast shadow projected by the upper flipping sheet onto the underlying sheet.
 * Pulls smoothly upward (scaleY 1 -> 0.08) as the top page peels off, and sweeps downward on return.
 */
const underShadowVariants: Variants = {
  enter: (dir: number) => ({
    opacity: dir >= 0 ? 0.95 : 0,
    scaleY: dir >= 0 ? 1 : 0.12,
  }),
  center: {
    opacity: 0,
    scaleY: 0.08,
    transition: {
      opacity: { duration: 0.52, ease: [0.22, 1, 0.36, 1] },
      scaleY: { duration: 0.52, ease: [0.26, 0.9, 0.32, 1] },
    },
  },
  exit: (dir: number) => ({
    opacity: dir >= 0 ? 0 : 0.95,
    scaleY: dir >= 0 ? 0.1 : 1,
    transition: {
      duration: 0.52,
      ease: [0.28, 0.12, 0.25, 1],
    },
  }),
}

/**
 * Dynamic paper-bend lighting on the active flipping sheet:
 * deepens softly as the page rises edge-on toward 90°.
 */
const foldShadeVariants: Variants = {
  enter: (dir: number) => ({
    opacity: dir >= 0 ? 0 : 0.92,
  }),
  center: {
    opacity: 0,
    transition: { duration: 0.54, ease: [0.22, 1, 0.36, 1] },
  },
  exit: (dir: number) => ({
    opacity: dir >= 0 ? [0, 0.28, 1] : 0,
    transition: { duration: 0.44, times: [0, 0.35, 1], ease: 'easeIn' },
  }),
}

/**
 * Subtle satin-paper specular light sweep gliding vertically across the cardstock during the bend.
 */
const paperSheenVariants: Variants = {
  enter: (dir: number) => ({
    opacity: dir >= 0 ? 0 : 0.75,
    y: dir >= 0 ? '80%' : '-30%',
  }),
  center: {
    opacity: 0,
    y: '95%',
    transition: { duration: 0.56, ease: [0.22, 1, 0.36, 1] },
  },
  exit: (dir: number) =>
    dir >= 0
      ? {
          opacity: [0, 0.85, 0],
          y: ['80%', '10%', '-45%'],
          transition: { duration: 0.44, times: [0, 0.45, 1], ease: 'easeOut' },
        }
      : { opacity: 0 },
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
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)
  const prefersReducedMotion = useReducedMotion()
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

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (activePopover || e.touches.length !== 1) return
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
  }

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current
    touchStartRef.current = null
    if (!start || activePopover || e.changedTouches.length !== 1) return
    const dx = e.changedTouches[0].clientX - start.x
    const dy = e.changedTouches[0].clientY - start.y
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.35) {
      if (dx < 0) onNextMonth()
      else onPrevMonth()
    }
  }

  return (
    <div className={`relative mx-auto w-full pt-3 pb-2 ${activePopover ? 'z-40' : 'z-20'}`}>
      {/* Outer desk calendar pad wrapper (static base + stacked bottom sheets + popover coordinate frame) */}
      <div
        ref={cardRef}
        onClick={() => {
          if (activePopover) onSelectPopover(null)
        }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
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

        {/* Fixed month navigation chevrons aligned crisply with the month heading */}
        <div className="absolute top-[24px] right-4 z-[38] flex items-center gap-0.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onSelectPopover(null)
              onPrevMonth()
            }}
            aria-label="Previous month"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#71717A] transition-all hover:bg-black/[0.05] hover:text-[#141416] active:scale-85 cursor-pointer"
          >
            <ChevronLeft className="h-[18px] w-[18px]" strokeWidth={2.15} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onSelectPopover(null)
              onNextMonth()
            }}
            aria-label="Next month"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#71717A] transition-all hover:bg-black/[0.05] hover:text-[#141416] active:scale-85 cursor-pointer"
          >
            <ChevronRight className="h-[18px] w-[18px]" strokeWidth={2.15} />
          </button>
        </div>

        {/* 3D Perspective Stage where physical paper sheets flip up & over the spiral rings */}
        <div className="calendar-flip-stage">
          <AnimatePresence initial={false} custom={direction} mode="popLayout">
            <motion.div
              key={monthKey}
              custom={direction}
              variants={prefersReducedMotion ? reducedSheetVariants : sheetVariants}
              initial="enter"
              animate="center"
              exit="exit"
              style={{ transformOrigin: '50% 13px' }}
              className="calendar-paper-sheet w-full"
            >
              {/* Matte blank underside of the cardstock visible cleanly once the sheet passes 90° over the rings */}
              {!prefersReducedMotion ? (
                <motion.div
                  custom={direction}
                  variants={backFaceVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  className="calendar-sheet-back"
                  aria-hidden="true"
                >
                  <div className="absolute inset-x-4 bottom-0 flex items-end justify-between px-1 pb-[8px]">
                    {SPIRAL_RINGS.map((ring) => (
                      <div key={ring} className="spiral-hole opacity-65" />
                    ))}
                  </div>
                </motion.div>
              ) : null}

              {/* Printed front face of the paper sheet */}
              <motion.div
                custom={direction}
                variants={prefersReducedMotion ? undefined : frontFaceVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className="calendar-sheet-front overflow-hidden px-4 pt-[27px] pb-4"
              >
                {/* Punch holes punched directly into this paper sheet (centered exactly on the 13px hinge) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-4 top-[8px] flex items-start justify-between px-1"
                >
                  {SPIRAL_RINGS.map((ring) => (
                    <div key={ring} className="spiral-hole" />
                  ))}
                </div>

                {/* Retracting cast shadow projected by an upper flipping sheet onto this underlying page */}
                {!prefersReducedMotion ? (
                  <motion.div
                    aria-hidden="true"
                    custom={direction}
                    variants={underShadowVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    style={{
                      transformOrigin: '50% 0%',
                      background:
                        'linear-gradient(180deg, rgba(16,16,24,0.2) 0%, rgba(16,16,24,0.11) 42%, rgba(16,16,24,0.03) 76%, rgba(16,16,24,0) 100%)',
                    }}
                    className="pointer-events-none absolute inset-0 z-[24] rounded-[26px]"
                  />
                ) : null}

                {/* Satin-paper specular light sweep gliding across the page as it lifts */}
                {!prefersReducedMotion ? (
                  <motion.div
                    aria-hidden="true"
                    custom={direction}
                    variants={paperSheenVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.58) 48%, rgba(255,255,255,0) 100%)',
                    }}
                    className="pointer-events-none absolute inset-x-0 top-0 z-[25] h-[55%]"
                  />
                ) : null}

                {/* Realistic fold shading across the flipping sheet as it tilts edge-on toward 90° */}
                {!prefersReducedMotion ? (
                  <motion.div
                    aria-hidden="true"
                    custom={direction}
                    variants={foldShadeVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(255,255,255,0.16) 0%, rgba(20,20,30,0.04) 44%, rgba(18,18,28,0.19) 100%)',
                    }}
                    className="pointer-events-none absolute inset-0 z-[26] rounded-[26px]"
                  />
                ) : null}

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

                {/* Calendar Days Grid — locked 252px height across both 5-row and 6-row months so the paper stack never shifts or detaches */}
                <div
                  className={`grid h-[252px] grid-cols-7 ${
                    gridCells.length > 35 ? 'grid-rows-6' : 'grid-rows-5'
                  }`}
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
                        className={`flex items-center justify-center transition-opacity duration-200 ${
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
