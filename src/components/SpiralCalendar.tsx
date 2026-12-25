import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, useReducedMotion } from 'framer-motion'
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

interface SheetSnapshot {
  year: number
  month: number
  occurrences: RenewalOccurrence[]
  isCurrentRealMonth: boolean
}

interface ActiveCurl {
  id: number
  dir: 1 | -1
  outgoing: SheetSnapshot
  width: number
  height: number
}

const SPIRAL_RINGS = Array.from({ length: 12 }, (_, i) => i)
const FORWARD_DURATION_MS = 560
const BACKWARD_DURATION_MS = 540

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Smooth physical page-peel easing (gentle corner lift -> fluid sweep -> soft ring settle) */
function easePageForward(t: number): number {
  return t < 0.5 ? 2.4 * t * t * t + 0.2 * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

/** Smooth paper unroll easing (swift release from rings -> cushioned air landing at bottom) */
function easePageBackward(t: number): number {
  return 1 - Math.pow(1 - t, 3.1)
}

/** Evaluate cubic Bezier point at parameter s in [0, 1] */
function cubicAt(p0: number, p1: number, p2: number, p3: number, s: number): number {
  const mt = 1 - s
  return mt * mt * mt * p0 + 3 * mt * mt * s * p1 + 3 * mt * s * s * p2 + s * s * s * p3
}

/**
 * Computes exact flexible paper-curl geometry for normalized peel progress u in [0, 1]:
 *   u = 0 -> sheet lies flat on the pad
 *   u = 1 -> sheet has rolled completely up & over the 12 metallic spiral rings
 */
function computePaperCurl(u: number, W: number, H: number) {
  const clampedU = clamp(u, 0, 1)
  const env = Math.sin(Math.PI * clampedU)
  const baseY = H * (1 - clampedU)

  // Right corner leads slightly ahead of left corner, creating a natural organic paper wave
  const tilt = env * Math.min(30, H * 0.085)
  const bow = env * Math.min(18, H * 0.05)

  const yL = clamp(baseY + tilt * 0.52, 8, H)
  const yR = clamp(baseY - tilt * 0.72, 8, H)

  // Hug the exact 26px rounded bottom corners of the paper card when the curl begins/ends at the bottom edge
  const cornerInset = (y: number) => {
    const dy = y - (H - 26)
    if (dy <= 0) return 0
    const r = 26
    const cDy = Math.min(r, dy)
    return r - Math.sqrt(Math.max(0, r * r - cDy * cDy))
  }
  const xL = cornerInset(yL)
  const xR = W - cornerInset(yR)

  // Cubic Bezier control points along the bending crease (left -> right)
  const c1x = lerp(xL, xR, 0.34)
  const c1y = clamp(lerp(yL, yR, 0.34) - bow, 6, H)
  const c2x = lerp(xL, xR, 0.68)
  const c2y = clamp(lerp(yL, yR, 0.68) - bow * 1.08, 6, H)

  // 1) Exact matching CSS clip-path polygon sampled along the same cubic Bezier curve
  const SAMPLES = 14
  const polyPts: string[] = ['0% 0%', '100% 0%']
  for (let i = SAMPLES; i >= 0; i--) {
    const s = i / SAMPLES
    const px = cubicAt(0, W * 0.34, W * 0.68, W, s)
    const py = cubicAt(yL, c1y, c2y, yR, s)
    polyPts.push(`${((px / W) * 100).toFixed(2)}% ${((py / H) * 100).toFixed(2)}%`)
  }
  const clipPolygon = `polygon(${polyPts.join(', ')})`

  // 2) Flexible curled paper underside flap rising smoothly above the curved crease
  const peeledPx = H * clampedU
  const rawCurlH = Math.min(peeledPx * 0.96, 118)
  const topTaper = clampedU > 0.72 ? 1 - 0.52 * smoothstep(0.72, 1, clampedU) : 1
  const curlH = rawCurlH * topTaper * Math.pow(Math.sin(Math.PI * clamp(clampedU * 1.02, 0, 1)), 0.25)

  // Subtle outward 3D paper drape flare on the swinging free edge
  const flare = env * 8.5
  const txL = xL - flare * 0.25
  const txR = xR + flare * 0.85

  const curlHL = curlH * 0.84
  const curlHR = curlH * 1.14
  // Keep top swinging lip softly bounded right over the spiral rings without touching "Restante este mes"
  const tyL = Math.max(-22, yL - curlHL)
  const tyR = Math.max(-28, yR - curlHR)

  const topBow = bow * 1.2
  const tc1x = lerp(txL, txR, 0.32)
  const tc1y = Math.max(-28, lerp(tyL, tyR, 0.32) - topBow * 0.72)
  const tc2x = lerp(txL, txR, 0.68)
  const tc2y = Math.max(-30, lerp(tyL, tyR, 0.68) - topBow * 0.92)

  // Soft curved side edges + gently rounded swinging paper corners (matching the sheet's 26px corners)
  const sideBulgeL = xL - flare * 0.42
  const sideBulgeR = xR + flare * 1.08
  const cornerR = Math.min(20, curlH * 0.36)

  const flapPath = [
    `M ${xL.toFixed(1)} ${yL.toFixed(1)}`,
    `C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${xR.toFixed(1)} ${yR.toFixed(1)}`,
    `C ${sideBulgeR.toFixed(1)} ${lerp(yR, tyR, 0.42).toFixed(1)}, ${(txR + 1.2).toFixed(1)} ${(tyR + cornerR * 1.15).toFixed(1)}, ${txR.toFixed(1)} ${(tyR + cornerR).toFixed(1)}`,
    `Q ${txR.toFixed(1)} ${tyR.toFixed(1)}, ${(txR - cornerR).toFixed(1)} ${tyR.toFixed(1)}`,
    `C ${tc2x.toFixed(1)} ${tc2y.toFixed(1)}, ${tc1x.toFixed(1)} ${tc1y.toFixed(1)}, ${(txL + cornerR).toFixed(1)} ${tyL.toFixed(1)}`,
    `Q ${txL.toFixed(1)} ${tyL.toFixed(1)}, ${txL.toFixed(1)} ${(tyL + cornerR).toFixed(1)}`,
    `C ${(txL - 0.8).toFixed(1)} ${(tyL + cornerR * 1.15).toFixed(1)}, ${sideBulgeL.toFixed(1)} ${lerp(yL, tyL, 0.42).toFixed(1)}, ${xL.toFixed(1)} ${yL.toFixed(1)}`,
    'Z',
  ].join(' ')

  // 3) Curved satin specular rim hugging right along the bending belly just above the crease
  const rimOffset = Math.min(10, curlH * 0.22)
  const creaseRimPath = `M ${(xL + 2).toFixed(1)} ${(yL - rimOffset * 0.8).toFixed(1)} C ${c1x.toFixed(1)} ${(c1y - rimOffset).toFixed(1)}, ${c2x.toFixed(1)} ${(c2y - rimOffset * 1.1).toFixed(1)}, ${(xR - 2).toFixed(1)} ${(yR - rimOffset * 1.15).toFixed(1)}`

  // 4) Soft curved shadow projected BELOW the moving crease onto the newly revealed month sheet
  const shadowDepth = 10 + env * 44
  const castShadowPath = [
    `M 0 ${(yL - 1).toFixed(1)}`,
    `C ${c1x.toFixed(1)} ${(c1y - 1).toFixed(1)}, ${c2x.toFixed(1)} ${(c2y - 1).toFixed(1)}, ${W.toFixed(1)} ${(yR - 1).toFixed(1)}`,
    `L ${W.toFixed(1)} ${(yR + shadowDepth).toFixed(1)}`,
    `C ${c2x.toFixed(1)} ${(c2y + shadowDepth * 1.08).toFixed(1)}, ${c1x.toFixed(1)} ${(c1y + shadowDepth).toFixed(1)}, 0 ${(yL + shadowDepth * 0.88).toFixed(1)}`,
    'Z',
  ].join(' ')

  // 5) Subtle bend shading on the front face right above the moving crease (makes the front page curve into the fold)
  const frontShadeDepth = 12 + env * 20
  const frontShadePath = [
    `M 0 ${Math.max(0, yL - frontShadeDepth).toFixed(1)}`,
    `C ${c1x.toFixed(1)} ${Math.max(0, c1y - frontShadeDepth).toFixed(1)}, ${c2x.toFixed(1)} ${Math.max(0, c2y - frontShadeDepth).toFixed(1)}, ${W.toFixed(1)} ${Math.max(0, yR - frontShadeDepth).toFixed(1)}`,
    `L ${W.toFixed(1)} ${(yR + 1).toFixed(1)}`,
    `C ${c2x.toFixed(1)} ${(c2y + 1).toFixed(1)}, ${c1x.toFixed(1)} ${(c1y + 1).toFixed(1)}, 0 ${(yL + 1).toFixed(1)}`,
    'Z',
  ].join(' ')

  // Smooth fade-in at corner grab and whisper-soft feathering as the paper tucks behind the spiral coil
  const fadeIn = smoothstep(0, 0.045, clampedU)
  const fadeOut = 1 - smoothstep(0.8, 1.0, clampedU)
  const flapOpacity = fadeIn * fadeOut
  const shadowOpacity = fadeIn * (1 - smoothstep(0.86, 1.0, clampedU)) * (0.45 + 0.55 * env)

  return {
    clipPolygon,
    flapPath,
    creaseRimPath,
    castShadowPath,
    frontShadePath,
    flapOpacity,
    shadowOpacity,
    gradTopY: Math.min(tyL, tyR),
    gradBottomY: Math.max(yL, yR),
    shadowTopY: Math.min(yL, yR) - 1,
    shadowBottomY: Math.max(yL, yR) + shadowDepth,
    frontShadeTopY: Math.max(0, Math.min(yL, yR) - frontShadeDepth),
    frontShadeBottomY: Math.max(yL, yR) + 1,
  }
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

interface CalendarSheetProps {
  year: number
  month: number
  occurrences: RenewalOccurrence[]
  isCurrentRealMonth: boolean
  language: Language
  weekStartsOnMonday: boolean
  activePopoverDateKey: string | null
  interactive: boolean
  onJumpToToday: () => void
  onCellClick?: (
    e: React.MouseEvent<HTMLButtonElement>,
    cell: CalendarCell,
    cellOccurrences: RenewalOccurrence[]
  ) => void
}

const CalendarSheetFace = memo(function CalendarSheetFace({
  year,
  month,
  occurrences,
  isCurrentRealMonth,
  language,
  weekStartsOnMonday,
  activePopoverDateKey,
  interactive,
  onJumpToToday,
  onCellClick,
}: CalendarSheetProps) {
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
      if (existing) existing.push(occ)
      else map.set(occ.dateKey, [occ])
    }
    return map
  }, [occurrences])

  return (
    <div className="calendar-sheet-front overflow-hidden px-4 pt-[27px] pb-4">
      {/* Punch holes punched directly into this paper sheet */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-4 top-[8px] flex items-start justify-between px-1"
      >
        {SPIRAL_RINGS.map((ring) => (
          <div key={ring} className="spiral-hole" />
        ))}
      </div>

      {/* Subtle dim veil when DayPopover is open */}
      {interactive && activePopoverDateKey ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 rounded-[26px] bg-black/[0.03]"
        />
      ) : null}

      {/* Month / Year Title printed on the paper sheet */}
      <div className="mb-3.5 flex items-center justify-between pr-20 pl-1">
        <button
          type="button"
          tabIndex={interactive ? 0 : -1}
          onClick={interactive ? onJumpToToday : undefined}
          title={interactive && !isCurrentRealMonth ? t.jumpToToday : undefined}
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
          <div key={dayName} className="text-[11px] font-medium tracking-[0.01em] text-[#9A9AA2]">
            {dayName}
          </div>
        ))}
      </div>

      {/* Calendar Days Grid — locked 252px height across both 5-row and 6-row months */}
      <div
        className={`grid h-[252px] grid-cols-7 ${
          gridCells.length > 35 ? 'grid-rows-6' : 'grid-rows-5'
        }`}
      >
        {gridCells.map((cell) => {
          const cellOccs = cell.inCurrentMonth ? occurrencesByDate.get(cell.dateKey) ?? [] : []
          const hasSubs = cellOccs.length > 0
          const isMulti = cellOccs.length > 1
          const allPaid = hasSubs && cellOccs.every((o) => o.isPaid)
          const isSelected = interactive && activePopoverDateKey === cell.dateKey
          const isDimmed = Boolean(interactive && activePopoverDateKey && !isSelected)

          return (
            <div
              key={cell.dateKey}
              className={`flex items-center justify-center transition-opacity duration-200 ${
                isDimmed ? 'opacity-35' : 'opacity-100'
              }`}
            >
              <button
                type="button"
                tabIndex={interactive ? 0 : -1}
                onClick={
                  interactive && onCellClick ? (e) => onCellClick(e, cell, cellOccs) : undefined
                }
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
                        style={{
                          transform: 'translateX(8px) translateY(0.5px) rotate(10deg) scale(0.84)',
                        }}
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
    </div>
  )
})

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
  const stageRef = useRef<HTMLDivElement>(null)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)
  const prefersReducedMotion = useReducedMotion()

  // Direct DOM refs updated inside rAF for silky 60/120fps flexible paper curl with zero React re-renders
  const overlaySheetRef = useRef<HTMLDivElement>(null)
  const castShadowPathRef = useRef<SVGPathElement>(null)
  const castShadowGradRef = useRef<SVGLinearGradientElement>(null)
  const frontShadePathRef = useRef<SVGPathElement>(null)
  const frontShadeGradRef = useRef<SVGLinearGradientElement>(null)
  const curlFlapGroupRef = useRef<SVGGElement>(null)
  const curlFlapPathRef = useRef<SVGPathElement>(null)
  const curlRimPathRef = useRef<SVGPathElement>(null)
  const curlFlapGradRef = useRef<SVGLinearGradientElement>(null)

  const prevSnapshotRef = useRef<SheetSnapshot>({
    year,
    month,
    occurrences,
    isCurrentRealMonth,
  })
  const curlIdRef = useRef(0)
  const [activeCurl, setActiveCurl] = useState<ActiveCurl | null>(null)

  const monthKey = `${year}-${month}`

  // Trigger a fresh flexible paper curl whenever the displayed month changes
  useLayoutEffect(() => {
    const prev = prevSnapshotRef.current
    const changed = prev.year !== year || prev.month !== month

    if (changed && !prefersReducedMotion) {
      const stageEl = stageRef.current
      const width = stageEl?.offsetWidth || 398
      const height = stageEl?.offsetHeight || 354
      curlIdRef.current += 1
      setActiveCurl({
        id: curlIdRef.current,
        dir: direction < 0 ? -1 : 1,
        outgoing: prev,
        width,
        height,
      })
    }

    prevSnapshotRef.current = { year, month, occurrences, isCurrentRealMonth }
  }, [year, month, direction, occurrences, isCurrentRealMonth, prefersReducedMotion])

  // Run smooth 60/120fps Bezier paper-curl animation directly on DOM/SVG nodes
  useLayoutEffect(() => {
    if (!activeCurl) return

    const { dir, width, height } = activeCurl
    const duration = dir >= 0 ? FORWARD_DURATION_MS : BACKWARD_DURATION_MS
    let rafId = 0
    let startTime: number | null = null

    const applyCurlFrame = (u: number) => {
      const geom = computePaperCurl(u, width, height)

      const overlayEl = overlaySheetRef.current
      if (overlayEl) {
        overlayEl.style.clipPath = geom.clipPolygon
        overlayEl.style.setProperty('-webkit-clip-path', geom.clipPolygon)
      }

      if (castShadowPathRef.current) {
        castShadowPathRef.current.setAttribute('d', geom.castShadowPath)
        castShadowPathRef.current.setAttribute('opacity', geom.shadowOpacity.toFixed(3))
      }
      if (castShadowGradRef.current) {
        castShadowGradRef.current.setAttribute('y1', geom.shadowTopY.toFixed(1))
        castShadowGradRef.current.setAttribute('y2', geom.shadowBottomY.toFixed(1))
      }

      if (frontShadePathRef.current) {
        frontShadePathRef.current.setAttribute('d', geom.frontShadePath)
        frontShadePathRef.current.setAttribute('opacity', (geom.shadowOpacity * 0.85).toFixed(3))
      }
      if (frontShadeGradRef.current) {
        frontShadeGradRef.current.setAttribute('y1', geom.frontShadeTopY.toFixed(1))
        frontShadeGradRef.current.setAttribute('y2', geom.frontShadeBottomY.toFixed(1))
      }

      if (curlFlapGroupRef.current) {
        curlFlapGroupRef.current.setAttribute('opacity', geom.flapOpacity.toFixed(3))
      }
      if (curlFlapPathRef.current) {
        curlFlapPathRef.current.setAttribute('d', geom.flapPath)
      }
      if (curlRimPathRef.current) {
        curlRimPathRef.current.setAttribute('d', geom.creaseRimPath)
      }
      if (curlFlapGradRef.current) {
        curlFlapGradRef.current.setAttribute('y1', geom.gradTopY.toFixed(1))
        curlFlapGradRef.current.setAttribute('y2', geom.gradBottomY.toFixed(1))
      }
    }

    // Paint frame 0 synchronously before browser composites so there is zero visual pop
    applyCurlFrame(dir >= 0 ? 0.001 : 0.999)

    const tick = (now: number) => {
      if (startTime === null) startTime = now
      const elapsed = now - startTime
      const rawT = clamp(elapsed / duration, 0, 1)

      const u = dir >= 0 ? easePageForward(rawT) : 1 - easePageBackward(rawT)
      applyCurlFrame(u)

      if (rawT < 1) {
        rafId = window.requestAnimationFrame(tick)
      } else {
        setActiveCurl(null)
      }
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [activeCurl])

  const occurrencesByDate = useMemo(() => {
    const map = new Map<string, RenewalOccurrence[]>()
    for (const occ of occurrences) {
      const existing = map.get(occ.dateKey)
      if (existing) existing.push(occ)
      else map.set(occ.dateKey, [occ])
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

  const currentSnapshot: SheetSnapshot = {
    year,
    month,
    occurrences,
    isCurrentRealMonth,
  }

  // Forward (dir >= 0): new month sits underneath while old month curls UP off the pad
  // Backward (dir < 0): old month sits underneath while new month unrolls DOWN from the spiral rings
  const baseSheet = activeCurl && activeCurl.dir < 0 ? activeCurl.outgoing : currentSnapshot
  const curlingSheet = activeCurl
    ? activeCurl.dir >= 0
      ? activeCurl.outgoing
      : currentSnapshot
    : null

  const activeOccurrences = activePopover ? occurrencesByDate.get(activePopover.dateKey) ?? [] : []

  return (
    <div className={`relative mx-auto w-full pt-3 pb-2 ${activePopover ? 'z-40' : 'z-20'}`}>
      {/* Outer desk calendar pad wrapper */}
      <div
        ref={cardRef}
        onClick={() => {
          if (activePopover) onSelectPopover(null)
        }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="calendar-pad-wrapper relative select-none"
      >
        {/* Fixed metallic spiral binder wires anchored at the top hinge (always stay above passing pages) */}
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

        {/* Flexible Paper Page-Curl Stage */}
        <div ref={stageRef} className="calendar-curl-stage" data-month-key={monthKey}>
          {/* Base resting sheet */}
          <div className="relative z-10">
            <CalendarSheetFace
              year={baseSheet.year}
              month={baseSheet.month}
              occurrences={baseSheet.occurrences}
              isCurrentRealMonth={baseSheet.isCurrentRealMonth}
              language={language}
              weekStartsOnMonday={weekStartsOnMonday}
              activePopoverDateKey={activeCurl ? null : activePopover?.dateKey ?? null}
              interactive={!activeCurl}
              onJumpToToday={onJumpToToday}
              onCellClick={handleCellClick}
            />
          </div>

          {/* Flexible peeling / unrolling sheet + live curved paper SVG overlay */}
          {activeCurl && curlingSheet ? (
            <>
              <div
                ref={overlaySheetRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-20 will-change-[clip-path]"
                style={{
                  clipPath:
                    activeCurl.dir >= 0 ? 'inset(0px 0px 0px 0px)' : 'inset(0px 0px 100% 0px)',
                }}
              >
                <CalendarSheetFace
                  year={curlingSheet.year}
                  month={curlingSheet.month}
                  occurrences={curlingSheet.occurrences}
                  isCurrentRealMonth={curlingSheet.isCurrentRealMonth}
                  language={language}
                  weekStartsOnMonday={weekStartsOnMonday}
                  activePopoverDateKey={null}
                  interactive={false}
                  onJumpToToday={onJumpToToday}
                />
              </div>

              <svg
                aria-hidden="true"
                viewBox={`0 0 ${activeCurl.width} ${activeCurl.height}`}
                width={activeCurl.width}
                height={activeCurl.height}
                className="pointer-events-none absolute inset-0 z-[28] h-full w-full overflow-visible"
              >
                <defs>
                  {/* Clips cast shadow & front fold shade neatly to the rounded 26px sheet */}
                  <clipPath id={`curl-card-clip-${activeCurl.id}`}>
                    <rect
                      x="0"
                      y="0"
                      width={activeCurl.width}
                      height={activeCurl.height}
                      rx="26"
                      ry="26"
                    />
                  </clipPath>

                  {/* Soft drop shadow beneath the floating curled paper flap */}
                  <filter
                    id={`curl-flap-shadow-${activeCurl.id}`}
                    x="-18%"
                    y="-32%"
                    width="136%"
                    height="170%"
                  >
                    <feDropShadow
                      dx="0"
                      dy="-4"
                      stdDeviation="7"
                      floodColor="#14141C"
                      floodOpacity="0.14"
                    />
                  </filter>

                  {/* Cast shadow projected onto the underlying page below the moving crease */}
                  <linearGradient
                    ref={castShadowGradRef}
                    id={`curl-cast-grad-${activeCurl.id}`}
                    gradientUnits="userSpaceOnUse"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="48"
                  >
                    <stop offset="0%" stopColor="#12121B" stopOpacity="0.24" />
                    <stop offset="28%" stopColor="#12121B" stopOpacity="0.11" />
                    <stop offset="68%" stopColor="#12121B" stopOpacity="0.03" />
                    <stop offset="100%" stopColor="#12121B" stopOpacity="0" />
                  </linearGradient>

                  {/* Subtle front-face curvature shade right above the moving crease */}
                  <linearGradient
                    ref={frontShadeGradRef}
                    id={`curl-front-grad-${activeCurl.id}`}
                    gradientUnits="userSpaceOnUse"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="24"
                  >
                    <stop offset="0%" stopColor="#14141E" stopOpacity="0" />
                    <stop offset="65%" stopColor="#14141E" stopOpacity="0.045" />
                    <stop offset="100%" stopColor="#14141E" stopOpacity="0.13" />
                  </linearGradient>

                  {/* Cylindrical satin-paper lighting across the curved underside of the passing leaf */}
                  <linearGradient
                    ref={curlFlapGradRef}
                    id={`curl-flap-grad-${activeCurl.id}`}
                    gradientUnits="userSpaceOnUse"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="110"
                  >
                    <stop offset="0%" stopColor="#EAEAEF" />
                    <stop offset="22%" stopColor="#F7F7FA" />
                    <stop offset="56%" stopColor="#FFFFFF" />
                    <stop offset="82%" stopColor="#EFEFF4" />
                    <stop offset="94%" stopColor="#E1E1E9" />
                    <stop offset="100%" stopColor="#D5D5DF" />
                  </linearGradient>
                </defs>

                {/* Curved cast shadow on underlying sheet + subtle bend shade on peeling front */}
                <g clipPath={`url(#curl-card-clip-${activeCurl.id})`}>
                  <path
                    ref={castShadowPathRef}
                    fill={`url(#curl-cast-grad-${activeCurl.id})`}
                    opacity="0"
                  />
                  <path
                    ref={frontShadePathRef}
                    fill={`url(#curl-front-grad-${activeCurl.id})`}
                    opacity="0"
                  />
                </g>

                {/* Curled flexible paper underside floating in 3D above the moving fold */}
                <g
                  ref={curlFlapGroupRef}
                  filter={`url(#curl-flap-shadow-${activeCurl.id})`}
                  opacity="0"
                >
                  <path
                    ref={curlFlapPathRef}
                    fill={`url(#curl-flap-grad-${activeCurl.id})`}
                    stroke="rgba(20,20,28,0.085)"
                    strokeWidth="0.9"
                    strokeLinejoin="round"
                  />
                  <path
                    ref={curlRimPathRef}
                    fill="none"
                    stroke="rgba(255,255,255,0.88)"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </g>
              </svg>
            </>
          ) : null}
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
