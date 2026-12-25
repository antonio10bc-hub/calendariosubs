import type { RenewalOccurrence, Subscription } from '../types'

export function formatDateKey(year: number, month: number, day: number): string {
  const m = String(month + 1).padStart(2, '0')
  const d = String(day).padStart(2, '0')
  return `${year}-${m}-${d}`
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate()
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function diffInDays(a: Date, b: Date): number {
  const msPerDay = 86_400_000
  return Math.round((startOfDay(a).getTime() - startOfDay(b).getTime()) / msPerDay)
}

function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

/**
 * Returns every active renewal occurrence falling inside the given (year, month).
 */
export function getMonthOccurrences(
  subscriptions: Subscription[],
  year: number,
  month: number,
  now = new Date()
): RenewalOccurrence[] {
  const daysInMonth = getDaysInMonth(year, month)
  const todayStart = startOfDay(now)
  const results: RenewalOccurrence[] = []

  for (const sub of subscriptions) {
    if (!sub.active) continue

    const days: number[] = []

    if (sub.cycle === 'monthly') {
      days.push(Math.min(Math.max(1, sub.billingDay), daysInMonth))
    } else if (sub.cycle === 'yearly') {
      if (sub.billingMonth === month) {
        days.push(Math.min(Math.max(1, sub.billingDay), daysInMonth))
      }
    } else if (sub.cycle === 'quarterly') {
      const monthDiff = ((month - sub.billingMonth) % 12 + 12) % 12
      if (monthDiff % 3 === 0) {
        days.push(Math.min(Math.max(1, sub.billingDay), daysInMonth))
      }
    } else if (sub.cycle === 'weekly') {
      const anchor = parseDateKey(sub.startDate)
      const targetWeekday = anchor.getDay()
      for (let d = 1; d <= daysInMonth; d++) {
        const candidate = new Date(year, month, d)
        if (candidate.getDay() === targetWeekday) {
          days.push(d)
        }
      }
    }

    for (const day of days) {
      const dateObj = new Date(year, month, day)
      const dateKey = formatDateKey(year, month, day)
      const delta = diffInDays(dateObj, todayStart)
      const isPast = delta < 0
      const isToday = delta === 0
      const override = sub.paidOverrides?.[dateKey]
      const isPaid = typeof override === 'boolean' ? override : isPast

      results.push({
        occurrenceKey: `${sub.id}__${dateKey}`,
        dateKey,
        day,
        month,
        year,
        subscription: sub,
        isPaid,
        isToday,
        isPast,
        daysFromToday: delta,
      })
    }
  }

  return results
}

export function getAnnualProjection(subscriptions: Subscription[]): number {
  let total = 0
  for (const sub of subscriptions) {
    if (!sub.active) continue
    switch (sub.cycle) {
      case 'monthly':
        total += sub.price * 12
        break
      case 'yearly':
        total += sub.price
        break
      case 'quarterly':
        total += sub.price * 4
        break
      case 'weekly':
        total += sub.price * 52
        break
    }
  }
  return total
}

export interface CalendarCell {
  dateKey: string
  year: number
  month: number
  day: number
  inCurrentMonth: boolean
  isToday: boolean
  colIndex: number // 0..6
  rowIndex: number // 0..5
}

export function buildCalendarGrid(
  year: number,
  month: number,
  mondayFirst: boolean,
  now = new Date()
): CalendarCell[] {
  const firstDayOfMonth = new Date(year, month, 1).getDay() // 0 Sun..6 Sat
  const leadingOffset = mondayFirst ? (firstDayOfMonth + 6) % 7 : firstDayOfMonth
  const daysInMonth = getDaysInMonth(year, month)
  const prevMonthDate = new Date(year, month - 1, 1)
  const daysInPrevMonth = getDaysInMonth(prevMonthDate.getFullYear(), prevMonthDate.getMonth())

  const totalCells = leadingOffset + daysInMonth > 35 ? 42 : 35
  const todayKey = formatDateKey(now.getFullYear(), now.getMonth(), now.getDate())
  const cells: CalendarCell[] = []

  for (let i = 0; i < totalCells; i++) {
    let cellYear = year
    let cellMonth = month
    let cellDay: number
    let inCurrentMonth = true

    if (i < leadingOffset) {
      inCurrentMonth = false
      const d = new Date(year, month - 1, daysInPrevMonth - leadingOffset + i + 1)
      cellYear = d.getFullYear()
      cellMonth = d.getMonth()
      cellDay = d.getDate()
    } else if (i >= leadingOffset + daysInMonth) {
      inCurrentMonth = false
      const d = new Date(year, month + 1, i - (leadingOffset + daysInMonth) + 1)
      cellYear = d.getFullYear()
      cellMonth = d.getMonth()
      cellDay = d.getDate()
    } else {
      cellDay = i - leadingOffset + 1
    }

    const dateKey = formatDateKey(cellYear, cellMonth, cellDay)
    cells.push({
      dateKey,
      year: cellYear,
      month: cellMonth,
      day: cellDay,
      inCurrentMonth,
      isToday: dateKey === todayKey,
      colIndex: i % 7,
      rowIndex: Math.floor(i / 7),
    })
  }

  return cells
}
