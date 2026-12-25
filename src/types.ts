export type BillingCycle = 'monthly' | 'yearly' | 'quarterly' | 'weekly'

export type SubscriptionCategory =
  | 'entertainment'
  | 'productivity'
  | 'cloud'
  | 'ai'
  | 'music'
  | 'fitness'
  | 'utilities'

export type BrandKey =
  | 'spotify'
  | 'notion'
  | 'google-one'
  | 'dropbox'
  | 'netflix'
  | 'chatgpt'
  | 'claude'
  | 'icloud'
  | 'youtube'
  | 'amazon'
  | 'disney'
  | 'figma'
  | 'adobe'
  | 'github'
  | 'apple-music'
  | 'xbox'
  | 'hbo'
  | 'gym'
  | 'custom'

export type Language = 'es' | 'en'
export type CurrencyCode = 'EUR' | 'USD' | 'GBP' | 'MXN'

export interface Subscription {
  id: string
  name: string
  brand: BrandKey
  price: number
  cycle: BillingCycle
  /** 1..31 */
  billingDay: number
  /** 0..11 anchor month for yearly/quarterly */
  billingMonth: number
  /** YYYY-MM-DD anchor date (used for weekly cycle & creation reference) */
  startDate: string
  category: SubscriptionCategory
  customColor?: string
  customEmoji?: string
  notes?: string
  active: boolean
  /** Map of YYYY-MM-DD -> explicit paid status override */
  paidOverrides?: Record<string, boolean>
}

export interface RenewalOccurrence {
  occurrenceKey: string
  dateKey: string // YYYY-MM-DD
  day: number
  month: number // 0..11
  year: number
  subscription: Subscription
  isPaid: boolean
  isToday: boolean
  isPast: boolean
  daysFromToday: number
}

export type ScriptableWidgetSize = 'large' | 'medium' | 'small'
export type ScriptableWidgetTheme = 'light' | 'dark' | 'auto'
export type ScriptableIconStyle = 'icons' | 'color'

export interface AppSettings {
  language: Language
  currency: CurrencyCode
  weekStartsOnMonday: boolean
  widgetTheme: ScriptableWidgetTheme
  widgetIconStyle: ScriptableIconStyle
}
