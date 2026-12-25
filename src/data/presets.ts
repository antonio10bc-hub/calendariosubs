import type { BillingCycle, BrandKey, SubscriptionCategory } from '../types'

export interface ServicePreset {
  brand: BrandKey
  name: string
  defaultPrice: number
  defaultCycle: BillingCycle
  category: SubscriptionCategory
  accentColor: string
}

export const SERVICE_PRESETS: ServicePreset[] = [
  { brand: 'spotify', name: 'Spotify', defaultPrice: 10.99, defaultCycle: 'monthly', category: 'music', accentColor: '#1DB954' },
  { brand: 'chatgpt', name: 'ChatGPT Plus', defaultPrice: 22.0, defaultCycle: 'monthly', category: 'ai', accentColor: '#101012' },
  { brand: 'netflix', name: 'Netflix', defaultPrice: 13.99, defaultCycle: 'monthly', category: 'entertainment', accentColor: '#E50914' },
  { brand: 'dropbox', name: 'Dropbox', defaultPrice: 11.99, defaultCycle: 'monthly', category: 'cloud', accentColor: '#0061FF' },
  { brand: 'notion', name: 'Notion', defaultPrice: 9.99, defaultCycle: 'monthly', category: 'productivity', accentColor: '#191919' },
  { brand: 'google-one', name: 'Google One', defaultPrice: 2.99, defaultCycle: 'monthly', category: 'cloud', accentColor: '#4285F4' },
  { brand: 'claude', name: 'Claude Pro', defaultPrice: 20.0, defaultCycle: 'monthly', category: 'ai', accentColor: '#D97757' },
  { brand: 'icloud', name: 'iCloud+', defaultPrice: 2.99, defaultCycle: 'monthly', category: 'cloud', accentColor: '#3B9EFF' },
  { brand: 'youtube', name: 'YouTube Premium', defaultPrice: 13.99, defaultCycle: 'monthly', category: 'entertainment', accentColor: '#FF0033' },
  { brand: 'amazon', name: 'Amazon Prime', defaultPrice: 49.9, defaultCycle: 'yearly', category: 'entertainment', accentColor: '#00A8E1' },
  { brand: 'disney', name: 'Disney+', defaultPrice: 9.99, defaultCycle: 'monthly', category: 'entertainment', accentColor: '#0D266A' },
  { brand: 'figma', name: 'Figma Pro', defaultPrice: 15.0, defaultCycle: 'monthly', category: 'productivity', accentColor: '#A259FF' },
  { brand: 'adobe', name: 'Adobe CC', defaultPrice: 36.29, defaultCycle: 'monthly', category: 'productivity', accentColor: '#FA0F00' },
  { brand: 'github', name: 'GitHub Copilot', defaultPrice: 10.0, defaultCycle: 'monthly', category: 'ai', accentColor: '#18181B' },
  { brand: 'apple-music', name: 'Apple Music', defaultPrice: 10.99, defaultCycle: 'monthly', category: 'music', accentColor: '#FA243C' },
  { brand: 'xbox', name: 'Game Pass', defaultPrice: 14.99, defaultCycle: 'monthly', category: 'entertainment', accentColor: '#107C10' },
  { brand: 'hbo', name: 'Max', defaultPrice: 9.99, defaultCycle: 'monthly', category: 'entertainment', accentColor: '#002BE7' },
  { brand: 'gym', name: 'Gimnasio', defaultPrice: 39.9, defaultCycle: 'monthly', category: 'fitness', accentColor: '#F97316' },
]

export const CUSTOM_COLORS = [
  '#18181B',
  '#2563EB',
  '#16A34A',
  '#DC2626',
  '#EA580C',
  '#7C3AED',
  '#DB2777',
  '#0D9488',
]

export const CUSTOM_EMOJIS = [
  '🎵', '🎬', '📺', '🎮', '🤖', '☁️', '💻', '📱',
  '🏋️', '🏃', '🧘', '📚', '📰', '🎧', '☕', '🍕',
  '🛒', '🚗', '✈️', '🏠', '⚡', '🌐', '🔒', '🎨',
  '📷', '🐾', '💊', '🎓', '💳', '📦', '💼', '⭐',
]

export const CATEGORY_COLORS: Record<SubscriptionCategory, string> = {
  ai: '#18181B',
  entertainment: '#E11D48',
  cloud: '#2563EB',
  music: '#16A34A',
  productivity: '#7C3AED',
  fitness: '#EA580C',
  utilities: '#0D9488',
}
