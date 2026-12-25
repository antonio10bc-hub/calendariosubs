import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Trash2, X } from 'lucide-react'
import type {
  BillingCycle,
  BrandKey,
  CurrencyCode,
  Language,
  Subscription,
  SubscriptionCategory,
} from '../types'
import { COPY, CURRENCIES, formatMoney, getMonthNames } from '../i18n'
import { CUSTOM_COLORS, CUSTOM_EMOJIS, SERVICE_PRESETS } from '../data/presets'
import { BrandIcon } from './BrandIcon'

interface SubscriptionModalProps {
  open: boolean
  editing: Subscription | null
  initialDay?: number
  initialMonth?: number
  year: number
  currency: CurrencyCode
  language: Language
  onClose: () => void
  onSave: (sub: Omit<Subscription, 'id'> & { id?: string }) => void
  onDelete: (id: string) => void
}

const CYCLES: BillingCycle[] = ['monthly', 'yearly', 'quarterly', 'weekly']
const CATEGORIES: SubscriptionCategory[] = [
  'entertainment',
  'music',
  'ai',
  'cloud',
  'productivity',
  'fitness',
  'utilities',
]

export function SubscriptionModal({
  open,
  editing,
  initialDay,
  initialMonth,
  year,
  currency,
  language,
  onClose,
  onSave,
  onDelete,
}: SubscriptionModalProps) {
  const t = COPY[language]
  const monthNames = getMonthNames(language)
  const currencyMeta = CURRENCIES[currency]

  const [brand, setBrand] = useState<BrandKey>('spotify')
  const [name, setName] = useState('')
  const [priceStr, setPriceStr] = useState('')
  const [cycle, setCycle] = useState<BillingCycle>('monthly')
  const [billingDay, setBillingDay] = useState(1)
  const [billingMonth, setBillingMonth] = useState(0)
  const [category, setCategory] = useState<SubscriptionCategory>('entertainment')
  const [customColor, setCustomColor] = useState(CUSTOM_COLORS[0])
  const [customEmoji, setCustomEmoji] = useState('')
  const [notes, setNotes] = useState('')
  const [active, setActive] = useState(true)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!open) return
    setConfirmDelete(false)

    if (editing) {
      setBrand(editing.brand)
      setName(editing.name)
      setPriceStr(String(editing.price))
      setCycle(editing.cycle)
      setBillingDay(editing.billingDay)
      setBillingMonth(editing.billingMonth)
      setCategory(editing.category)
      setCustomColor(editing.customColor || CUSTOM_COLORS[0])
      setCustomEmoji(editing.customEmoji || '')
      setNotes(editing.notes || '')
      setActive(editing.active)
    } else {
      const now = new Date()
      setBrand('custom')
      setName('')
      setPriceStr('')
      setCycle('monthly')
      setBillingDay(initialDay ?? now.getDate())
      setBillingMonth(initialMonth ?? now.getMonth())
      setCategory('entertainment')
      setCustomColor(CUSTOM_COLORS[0])
      setCustomEmoji('')
      setNotes('')
      setActive(true)
    }
  }, [open, editing, initialDay, initialMonth])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const applyPreset = (presetBrand: BrandKey) => {
    if (presetBrand === 'custom') {
      setBrand('custom')
      return
    }
    const found = SERVICE_PRESETS.find((p) => p.brand === presetBrand)
    if (!found) return
    setBrand(found.brand)
    if (!editing || !name.trim() || SERVICE_PRESETS.some((p) => p.name === name)) {
      setName(found.name)
    }
    if (!priceStr) {
      setPriceStr(String(found.defaultPrice))
    }
    setCycle(found.defaultCycle)
    setCategory(found.category)
  }

  const parsedPrice = Number.parseFloat(priceStr.replace(',', '.'))
  const isValid = name.trim().length > 0 && Number.isFinite(parsedPrice) && parsedPrice >= 0

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!isValid) return

    const m = String(billingMonth + 1).padStart(2, '0')
    const d = String(Math.min(31, Math.max(1, billingDay))).padStart(2, '0')

    onSave({
      id: editing?.id,
      name: name.trim(),
      brand,
      price: Math.round(parsedPrice * 100) / 100,
      cycle,
      billingDay: Math.min(31, Math.max(1, billingDay)),
      billingMonth,
      startDate: editing?.startDate || `${year}-${m}-${d}`,
      category,
      customColor: brand === 'custom' ? customColor : undefined,
      customEmoji: brand === 'custom' ? customEmoji.trim() || undefined : undefined,
      notes: notes.trim() || undefined,
      active,
      paidOverrides: editing?.paidOverrides,
    })
    onClose()
  }

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/30 backdrop-blur-[2px]"
          />

          {/* Sheet */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={editing ? t.editSubscription : t.newSubscription}
            initial={{ y: '100%', opacity: 0.85 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.8 }}
            transition={{ type: 'spring', stiffness: 390, damping: 35 }}
            className="relative z-10 flex max-h-[90dvh] w-full max-w-[440px] flex-col overflow-hidden rounded-t-[30px] bg-[#F5F5F7] shadow-[0_-12px_40px_rgba(0,0,0,0.16)] sm:rounded-[30px]"
          >
            {/* Grabber + Header */}
            <div className="shrink-0 px-5 pt-2.5 pb-3">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-black/15 sm:hidden" />
              <div className="flex items-center justify-between">
                <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[#141416]">
                  {editing ? t.editSubscription : t.newSubscription}
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={t.form.cancel}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.06] text-[#52525B] transition-colors hover:bg-black/[0.1] cursor-pointer"
                >
                  <X className="h-4 w-4" strokeWidth={2.3} />
                </button>
              </div>
            </div>

            {/* Scrollable Form Body */}
            <form onSubmit={handleSubmit} className="no-scrollbar flex-1 overflow-y-auto px-5 pb-6">
              {/* Live Icon + Name + Price Preview Card */}
              <div className="mb-4 flex items-center gap-3.5 rounded-[20px] bg-white p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
                <BrandIcon
                  brand={brand}
                  name={name || 'S'}
                  customColor={customColor}
                  customEmoji={customEmoji}
                  size={46}
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15.5px] font-bold text-[#141416]">
                    {name.trim() || t.form.namePlaceholder}
                  </div>
                  <div className="text-[12.5px] text-[#86868B]">
                    {t.cycles[cycle]} · {t.categories[category]}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[17px] font-extrabold tracking-[-0.02em] text-[#141416] tabular-nums">
                    {formatMoney(Number.isFinite(parsedPrice) ? parsedPrice : 0, currency, language)}
                  </div>
                </div>
              </div>

              {/* Popular Services Picker */}
              <div className="mb-4">
                <label className="mb-2 block text-[12px] font-semibold uppercase tracking-[0.04em] text-[#86868B]">
                  {t.form.quickPresets}
                </label>
                <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                  <button
                    type="button"
                    onClick={() => applyPreset('custom')}
                    className={`flex shrink-0 items-center gap-2 rounded-2xl px-2.5 py-2 text-[12.5px] font-semibold transition-all cursor-pointer ${
                      brand === 'custom'
                        ? 'bg-[#141416] text-white shadow-sm'
                        : 'bg-white text-[#3F3F46] ring-1 ring-black/[0.06] hover:bg-[#FAFAFC]'
                    }`}
                  >
                    <BrandIcon
                      brand="custom"
                      name={name || '+'}
                      customColor={customColor}
                      customEmoji={customEmoji}
                      size={24}
                    />
                    <span>{t.form.custom}</span>
                  </button>

                  {SERVICE_PRESETS.map((preset) => {
                    const selected = brand === preset.brand
                    return (
                      <button
                        key={preset.brand}
                        type="button"
                        onClick={() => applyPreset(preset.brand)}
                        className={`flex shrink-0 items-center gap-2 rounded-2xl px-2.5 py-2 text-[12.5px] font-semibold transition-all cursor-pointer ${
                          selected
                            ? 'bg-[#141416] text-white shadow-sm'
                            : 'bg-white text-[#3F3F46] ring-1 ring-black/[0.06] hover:bg-[#FAFAFC]'
                        }`}
                      >
                        <BrandIcon brand={preset.brand} size={24} />
                        <span>{preset.name}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Custom icon color & visual emoji picker */}
              {brand === 'custom' ? (
                <div className="mb-4 space-y-3.5 rounded-[20px] bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  <div>
                    <div className="mb-2 text-[12px] font-semibold text-[#52525B]">{t.form.color}</div>
                    <div className="flex flex-wrap gap-2">
                      {CUSTOM_COLORS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setCustomColor(hex)}
                          aria-label={hex}
                          style={{ backgroundColor: hex }}
                          className={`h-7 w-7 rounded-full transition-transform cursor-pointer ${
                            customColor === hex
                              ? 'scale-110 ring-2 ring-[#141416] ring-offset-2'
                              : 'hover:scale-105'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[12px] font-semibold text-[#52525B]">
                        {t.form.emoji}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCustomEmoji('')}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                          customEmoji === ''
                            ? 'bg-[#141416] text-white'
                            : 'bg-[#F2F2F5] text-[#63636A] hover:bg-[#E5E5EA]'
                        }`}
                      >
                        {t.form.noEmoji}
                      </button>
                    </div>
                    <div className="grid grid-cols-8 gap-1.5">
                      {CUSTOM_EMOJIS.map((emoji) => {
                        const selected = customEmoji === emoji
                        return (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => setCustomEmoji(selected ? '' : emoji)}
                            aria-label={emoji}
                            aria-pressed={selected}
                            className={`flex h-9 items-center justify-center rounded-xl text-[18px] transition-all cursor-pointer ${
                              selected
                                ? 'scale-105 bg-[#141416]/10 ring-2 ring-[#141416]'
                                : 'bg-[#F5F5F7] hover:bg-[#EAEAEF] active:scale-95'
                            }`}
                          >
                            {emoji}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Core Fields */}
              <div className="mb-4 space-y-3 rounded-[20px] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                {/* Name & Price */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-[12px] font-semibold text-[#63636A]">
                      {t.form.name}
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t.form.namePlaceholder}
                      className="w-full rounded-xl bg-[#F5F5F7] px-3 py-2.5 text-[14.5px] font-medium text-[#141416] placeholder:text-[#A1A1AA] outline-none focus:ring-2 focus:ring-[#141416]/20"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[12px] font-semibold text-[#63636A]">
                      {t.form.price} ({currencyMeta.symbol})
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      required
                      value={priceStr}
                      onChange={(e) => setPriceStr(e.target.value.replace(/[^0-9.,]/g, ''))}
                      placeholder="10.99"
                      className="w-full rounded-xl bg-[#F5F5F7] px-3 py-2.5 text-[14.5px] font-semibold text-[#141416] placeholder:text-[#A1A1AA] tabular-nums outline-none focus:ring-2 focus:ring-[#141416]/20"
                    />
                  </div>
                </div>

                {/* Billing Cycle Segmented Control */}
                <div>
                  <label className="mb-1.5 block text-[12px] font-semibold text-[#63636A]">
                    {t.form.cycle}
                  </label>
                  <div className="grid grid-cols-4 gap-1 rounded-xl bg-[#F2F2F5] p-1">
                    {CYCLES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCycle(c)}
                        className={`rounded-lg py-1.5 text-[12px] font-semibold transition-all cursor-pointer ${
                          cycle === c
                            ? 'bg-white text-[#141416] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                            : 'text-[#71717A] hover:text-[#141416]'
                        }`}
                      >
                        {t.cycles[c]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Billing Day & optional Billing Month */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold text-[#63636A]">
                      {t.form.billingDay}
                    </label>
                    <select
                      value={billingDay}
                      onChange={(e) => setBillingDay(Number(e.target.value))}
                      className="w-full rounded-xl bg-[#F5F5F7] px-3 py-2.5 text-[14px] font-semibold text-[#141416] tabular-nums outline-none focus:ring-2 focus:ring-[#141416]/20"
                    >
                      {Array.from({ length: 31 }, (_, i) => i + 1).map((dayNum) => (
                        <option key={dayNum} value={dayNum}>
                          {dayNum}
                        </option>
                      ))}
                    </select>
                  </div>

                  {cycle === 'yearly' || cycle === 'quarterly' ? (
                    <div>
                      <label className="mb-1 block text-[12px] font-semibold text-[#63636A]">
                        {t.form.billingMonth}
                      </label>
                      <select
                        value={billingMonth}
                        onChange={(e) => setBillingMonth(Number(e.target.value))}
                        className="w-full rounded-xl bg-[#F5F5F7] px-3 py-2.5 text-[14px] font-semibold text-[#141416] outline-none focus:ring-2 focus:ring-[#141416]/20"
                      >
                        {monthNames.map((mName, idx) => (
                          <option key={mName} value={idx}>
                            {mName}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="mb-1 block text-[12px] font-semibold text-[#63636A]">
                        {t.form.category}
                      </label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value as SubscriptionCategory)}
                        className="w-full rounded-xl bg-[#F5F5F7] px-3 py-2.5 text-[14px] font-semibold text-[#141416] outline-none focus:ring-2 focus:ring-[#141416]/20"
                      >
                        {CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {t.categories[cat]}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* Category row when yearly/quarterly took the second slot */}
                {cycle === 'yearly' || cycle === 'quarterly' ? (
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold text-[#63636A]">
                      {t.form.category}
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as SubscriptionCategory)}
                      className="w-full rounded-xl bg-[#F5F5F7] px-3 py-2.5 text-[14px] font-semibold text-[#141416] outline-none focus:ring-2 focus:ring-[#141416]/20"
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {t.categories[cat]}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}

                {/* Notes */}
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#63636A]">
                    {t.form.notes}
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={t.form.notesPlaceholder}
                    className="w-full rounded-xl bg-[#F5F5F7] px-3 py-2.5 text-[13.5px] text-[#141416] placeholder:text-[#A1A1AA] outline-none focus:ring-2 focus:ring-[#141416]/20"
                  />
                </div>

                {/* Active toggle (when editing) */}
                {editing ? (
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[13.5px] font-semibold text-[#3F3F46]">{t.form.active}</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={active}
                      onClick={() => setActive((v) => !v)}
                      className={`relative h-7 w-12 rounded-full transition-colors cursor-pointer ${
                        active ? 'bg-[#22C55E]' : 'bg-[#D4D4D8]'
                      }`}
                    >
                      <span
                        className={`block h-5.5 w-5.5 rounded-full bg-white shadow transition-transform ${
                          active ? 'translate-x-[22px]' : 'translate-x-[3px]'
                        }`}
                      />
                    </button>
                  </div>
                ) : null}
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-2.5 safe-pb">
                {editing ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (!confirmDelete) {
                        setConfirmDelete(true)
                        return
                      }
                      onDelete(editing.id)
                      onClose()
                    }}
                    className={`flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-2xl px-4 text-[14px] font-semibold transition-all active:scale-95 cursor-pointer ${
                      confirmDelete
                        ? 'bg-red-600 text-white shadow-sm'
                        : 'bg-red-50 text-red-600 hover:bg-red-100'
                    }`}
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>{confirmDelete ? `${t.form.delete}?` : t.form.delete}</span>
                  </button>
                ) : null}

                <button
                  type="submit"
                  disabled={!isValid}
                  className="flex h-12 flex-1 items-center justify-center rounded-2xl bg-[#141416] text-[15px] font-semibold text-white shadow-[0_6px_18px_rgba(20,20,22,0.22)] transition-all hover:bg-[#27272A] active:scale-[0.98] disabled:opacity-40 cursor-pointer"
                >
                  {editing ? t.form.save : t.form.create}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  )
}
