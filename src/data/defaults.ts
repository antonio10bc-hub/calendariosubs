import type { Subscription } from '../types'

function toDateKey(year: number, month: number, day: number): string {
  const m = String(month + 1).padStart(2, '0')
  const d = String(day).padStart(2, '0')
  return `${year}-${m}-${d}`
}

/**
 * Creates a curated sample subscription set anchored gracefully to the current month
 * so that past days show green checkmarks, one upcoming day showcases the
 * 3-card stacked renewal interaction (Spotify + ChatGPT + Netflix),
 * and the remaining balance totals 58.97!
 */
export function createDefaultSubscriptions(referenceDate = new Date()): Subscription[] {
  const year = referenceDate.getFullYear()
  const month = referenceDate.getMonth()
  const today = referenceDate.getDate()
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  // Choose an upcoming day for the iconic 3-subscription stack
  let stackDay: number
  if (today <= 23) {
    stackDay = 24
  } else if (today <= daysInMonth - 3) {
    stackDay = today + 1
  } else {
    stackDay = Math.min(24, daysInMonth)
  }

  // Choose another upcoming day for Dropbox
  const dropboxDay = stackDay + 2 <= daysInMonth ? stackDay + 2 : Math.min(28, daysInMonth)

  // Choose two past days for paid icons (Notion & Google One)
  const notionDay = today > 2 ? 2 : 1
  const googleDay = today > 6 ? 6 : Math.max(1, today - 1)

  const annualMonth = (month + 2) % 12

  return [
    {
      id: 'sub-notion',
      name: 'Notion Plus',
      brand: 'notion',
      price: 9.99,
      cycle: 'monthly',
      billingDay: notionDay,
      billingMonth: month,
      startDate: toDateKey(year, month, notionDay),
      category: 'productivity',
      notes: 'Workspace personal',
      active: true,
    },
    {
      id: 'sub-google-one',
      name: 'Google One',
      brand: 'google-one',
      price: 2.99,
      cycle: 'monthly',
      billingDay: googleDay,
      billingMonth: month,
      startDate: toDateKey(year, month, googleDay),
      category: 'cloud',
      notes: 'Plan 200 GB',
      active: true,
    },
    {
      id: 'sub-spotify',
      name: 'Spotify',
      brand: 'spotify',
      price: 10.99,
      cycle: 'monthly',
      billingDay: stackDay,
      billingMonth: month,
      startDate: toDateKey(year, month, stackDay),
      category: 'music',
      notes: 'Premium Individual',
      active: true,
    },
    {
      id: 'sub-chatgpt',
      name: 'ChatGPT Plus',
      brand: 'chatgpt',
      price: 22.0,
      cycle: 'monthly',
      billingDay: stackDay,
      billingMonth: month,
      startDate: toDateKey(year, month, stackDay),
      category: 'ai',
      notes: 'Renovación mensual',
      active: true,
    },
    {
      id: 'sub-netflix',
      name: 'Netflix',
      brand: 'netflix',
      price: 13.99,
      cycle: 'monthly',
      billingDay: stackDay,
      billingMonth: month,
      startDate: toDateKey(year, month, stackDay),
      category: 'entertainment',
      notes: 'Plan Estándar sin anuncios',
      active: true,
    },
    {
      id: 'sub-dropbox',
      name: 'Dropbox Plus',
      brand: 'dropbox',
      price: 11.99,
      cycle: 'monthly',
      billingDay: dropboxDay,
      billingMonth: month,
      startDate: toDateKey(year, month, dropboxDay),
      category: 'cloud',
      notes: '2 TB almacenamiento',
      active: true,
    },
    {
      id: 'sub-amazon',
      name: 'Amazon Prime',
      brand: 'amazon',
      price: 49.9,
      cycle: 'yearly',
      billingDay: 15,
      billingMonth: annualMonth,
      startDate: toDateKey(year, annualMonth, 15),
      category: 'entertainment',
      notes: 'Suscripción anual',
      active: true,
    },
  ]
}
