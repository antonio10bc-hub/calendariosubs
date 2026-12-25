import type { AppSettings, Subscription } from '../types'

export type ScriptableWidgetSize = 'large' | 'medium' | 'small'
export type ScriptableWidgetTheme = 'light' | 'dark' | 'auto'

export interface ScriptableOptions {
  previewSize: ScriptableWidgetSize
  theme: ScriptableWidgetTheme
  appUrl?: string
  syncUrl?: string
}

/**
 * Generates a 100% self-contained iOS Scriptable widget script that renders
 * the Calendario Subs spiral-bound subscription calendar using native DrawContext graphics.
 * When syncUrl is provided, the widget automatically fetches fresh subscriptions
 * and settings from the cloud on every refresh, with automatic offline caching!
 */
export function generateScriptableScript(
  subscriptions: Subscription[],
  settings: AppSettings,
  options: ScriptableOptions
): string {
  const activeSubs = subscriptions
    .filter((s) => s.active)
    .map((s) => ({
      id: s.id,
      name: s.name,
      brand: s.brand,
      price: s.price,
      cycle: s.cycle,
      billingDay: s.billingDay,
      billingMonth: s.billingMonth,
      startDate: s.startDate,
      customColor: s.customColor || '#18181B',
      customEmoji: s.customEmoji || '',
      paidOverrides: s.paidOverrides || {},
    }))

  const configObj = {
    language: settings.language,
    currency: settings.currency,
    weekStartsOnMonday: settings.weekStartsOnMonday,
    theme: options.theme,
    previewSize: options.previewSize,
    syncUrl: options.syncUrl?.trim() || '',
    appUrl: options.appUrl?.trim() || '',
  }

  const subsJson = JSON.stringify(activeSubs, null, 2)
  const configJson = JSON.stringify(configObj, null, 2)

  return `// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-gray; icon-glyph: calendar-alt;

// ============================================================
// Calendario Subs — Widget de Calendario de Suscripciones para Scriptable
// Sincronización automática en la nube + caché offline en iPhone
// Compatible con tamaños: Grande (4x4), Mediano (4x2) y Pequeño (2x2)
// ============================================================

const CONFIG = ${configJson};

const FALLBACK_SUBSCRIPTIONS = ${subsJson};

// --- Carga automática desde la nube con caché offline ---
async function loadSyncedData() {
  let fm = null;
  let cachePath = null;
  try {
    fm = FileManager.local();
    const idMatch = String(CONFIG.syncUrl || '').match(/[?&]id=([a-zA-Z0-9_-]+)/);
    const cacheSuffix = idMatch ? '-' + idMatch[1].slice(-12) : '';
    cachePath = fm.joinPath(fm.documentsDirectory(), 'calendariosubs-cache' + cacheSuffix + '.json');
  } catch (e) {}

  if (CONFIG.syncUrl) {
    try {
      const sep = CONFIG.syncUrl.includes('?') ? '&' : '?';
      const req = new Request(CONFIG.syncUrl + sep + '_t=' + Date.now());
      req.timeoutInterval = 12;
      req.headers = {
        'Cache-Control': 'no-cache, no-store',
        'Pragma': 'no-cache',
      };
      const remote = await req.loadJSON();
      if (remote && Array.isArray(remote.subscriptions)) {
        if (fm && cachePath) {
          try {
            fm.writeString(cachePath, JSON.stringify(remote));
          } catch (e) {}
        }
        const active = remote.subscriptions.filter((s) => s && s.active !== false);
        if (!config.runsInWidget) {
          console.log('[Calendario Subs] Nube OK: ' + active.length + ' suscripciones activas');
        }
        return {
          subscriptions: active,
          settings: remote.settings || null,
          synced: true,
        };
      }
    } catch (e) {
      if (!config.runsInWidget) {
        console.log('[Calendario Subs] Error nube, usando caché: ' + String(e));
      }
    }
  }

  if (fm && cachePath && fm.fileExists(cachePath)) {
    try {
      const cached = JSON.parse(fm.readString(cachePath));
      if (cached && Array.isArray(cached.subscriptions)) {
        return {
          subscriptions: cached.subscriptions.filter((s) => s && s.active !== false),
          settings: cached.settings || null,
          synced: false,
        };
      }
    } catch (e) {}
  }

  return {
    subscriptions: FALLBACK_SUBSCRIPTIONS,
    settings: null,
    synced: false,
  };
}

const LIVE = await loadSyncedData();
const SUBSCRIPTIONS = LIVE.subscriptions;
const EFFECTIVE_LANG = (LIVE.settings && LIVE.settings.language) || CONFIG.language;
const EFFECTIVE_CURRENCY = (LIVE.settings && LIVE.settings.currency) || CONFIG.currency;
const EFFECTIVE_MONDAY_FIRST =
  LIVE.settings && typeof LIVE.settings.weekStartsOnMonday === 'boolean'
    ? LIVE.settings.weekStartsOnMonday
    : CONFIG.weekStartsOnMonday;

// --- Internacionalización y formato ---
const MONTHS = {
  es: ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'],
  en: ['January','February','March','April','May','June','July','August','September','October','November','December'],
};
const SHORT_MONTHS = {
  es: ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'],
  en: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],
};
const WEEKDAYS_MON = {
  es: ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'],
  en: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
};
const LABELS = {
  es: {
    title: 'Calendario Subs',
    remaining: 'Restante este mes',
    upcoming: 'Próximas',
    allPaid: 'Todo pagado este mes',
    noSubs: 'Sin suscripciones aún',
    today: 'Hoy',
    tomorrow: 'Mañana',
  },
  en: {
    title: 'Calendario Subs',
    remaining: 'Remaining this month',
    upcoming: 'Upcoming',
    allPaid: 'All paid this month',
    noSubs: 'No subscriptions yet',
    today: 'Today',
    tomorrow: 'Tomorrow',
  },
};

const lang = EFFECTIVE_LANG === 'en' ? 'en' : 'es';
const T = LABELS[lang];

function formatMoney(amount) {
  const map = { EUR: '€', USD: '$', GBP: '£', MXN: '$' };
  const sym = map[EFFECTIVE_CURRENCY] || '€';
  const fixed = Number(amount || 0).toFixed(2);
  if (EFFECTIVE_CURRENCY === 'EUR' && lang === 'es') {
    return fixed.replace('.', ',') + ' ' + sym;
  }
  return sym + fixed;
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatDateKey(y, m, d) {
  return y + '-' + pad2(m + 1) + '-' + pad2(d);
}

function getDaysInMonth(y, m) {
  return new Date(y, m + 1, 0).getDate();
}

function getMonthOccurrences(year, month, now) {
  const daysInMonth = getDaysInMonth(year, month);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const list = [];

  for (const sub of SUBSCRIPTIONS) {
    if (!sub || sub.active === false) continue;
    const bDay = Math.min(Math.max(1, Number(sub.billingDay) || 1), daysInMonth);
    const bMonth = Number(sub.billingMonth) || 0;
    const days = [];
    if (sub.cycle === 'monthly') {
      days.push(bDay);
    } else if (sub.cycle === 'yearly') {
      if (bMonth === month) {
        days.push(bDay);
      }
    } else if (sub.cycle === 'quarterly') {
      const diff = ((month - bMonth) % 12 + 12) % 12;
      if (diff % 3 === 0) {
        days.push(bDay);
      }
    } else if (sub.cycle === 'weekly') {
      const parts = String(sub.startDate || '').split('-').map(Number);
      const anchor = new Date(parts[0] || year, (parts[1] || 1) - 1, parts[2] || 1);
      const wd = anchor.getDay();
      for (let d = 1; d <= daysInMonth; d++) {
        if (new Date(year, month, d).getDay() === wd) days.push(d);
      }
    }

    for (const day of days) {
      const dateKey = formatDateKey(year, month, day);
      const ts = new Date(year, month, day).getTime();
      const delta = Math.round((ts - todayStart) / 86400000);
      const isPast = delta < 0;
      const overrides = sub.paidOverrides || {};
      const isPaid = typeof overrides[dateKey] === 'boolean' ? overrides[dateKey] : isPast;
      list.push({
        dateKey,
        day,
        month,
        year,
        sub,
        isPaid,
        delta,
      });
    }
  }
  return list;
}

// --- Paleta (Claro / Oscuro / Automático) ---
function isDarkMode() {
  if (CONFIG.theme === 'dark') return true;
  if (CONFIG.theme === 'light') return false;
  try {
    return Device.isUsingDarkAppearance();
  } catch (e) {
    return false;
  }
}

const DARK = isDarkMode();
const PALETTE = DARK
  ? {
      bg: new Color('#111113'),
      paper: new Color('#1C1C1F'),
      paperEdge1: new Color('#18181B'),
      paperEdge2: new Color('#151518'),
      paperBorder: new Color('#FFFFFF', 0.08),
      ink: new Color('#F5F5F7'),
      inkSecondary: new Color('#98989F'),
      inkMuted: new Color('#52525B'),
      todayBg: new Color('#F5F5F7'),
      todayInk: new Color('#111113'),
      hole: new Color('#0A0A0C'),
      wire: new Color('#A1A1AA'),
      wireHighlight: new Color('#E4E4E7'),
      badgeBg: new Color('#27272A'),
      badgeInk: new Color('#F5F5F7'),
      badgeBorder: new Color('#FFFFFF', 0.14),
      green: new Color('#22C55E'),
      chipBg: new Color('#26262A'),
    }
  : {
      bg: new Color('#F5F5F7'),
      paper: new Color('#FFFFFF'),
      paperEdge1: new Color('#FAFAFC'),
      paperEdge2: new Color('#F3F3F6'),
      paperBorder: new Color('#000000', 0.06),
      ink: new Color('#141416'),
      inkSecondary: new Color('#86868B'),
      inkMuted: new Color('#C7C7CC'),
      todayBg: new Color('#18181B'),
      todayInk: new Color('#FFFFFF'),
      hole: new Color('#B4B4BC'),
      wire: new Color('#A1A1AA'),
      wireHighlight: new Color('#F4F4F5'),
      badgeBg: new Color('#FFFFFF'),
      badgeInk: new Color('#141416'),
      badgeBorder: new Color('#000000', 0.1),
      green: new Color('#22C55E'),
      chipBg: new Color('#ECECEF'),
    };

// --- Utilidades de dibujo CoreGraphics (DrawContext) ---
function fillRoundRect(ctx, x, y, w, h, r, color) {
  const p = new Path();
  p.addRoundedRect(new Rect(x, y, w, h), r, r);
  ctx.addPath(p);
  ctx.setFillColor(color);
  ctx.fillPath();
}

function strokeRoundRect(ctx, x, y, w, h, r, color, lineWidth) {
  const p = new Path();
  p.addRoundedRect(new Rect(x, y, w, h), r, r);
  ctx.addPath(p);
  ctx.setStrokeColor(color);
  ctx.setLineWidth(lineWidth || 1);
  ctx.strokePath();
}

const BRAND_STYLE = {
  spotify: { bg: '#121212', fg: '#1ED760', label: 'S' },
  notion: { bg: '#FFFFFF', fg: '#191919', label: 'N', light: true },
  'google-one': { bg: '#FFFFFF', fg: '#4285F4', label: '1', light: true },
  dropbox: { bg: '#0061FF', fg: '#FFFFFF', label: '◆' },
  netflix: { bg: '#141414', fg: '#E50914', label: 'N' },
  chatgpt: { bg: '#18181B', fg: '#FFFFFF', label: '✦' },
  claude: { bg: '#D97757', fg: '#FFF8F4', label: '✳' },
  icloud: { bg: '#EEF6FF', fg: '#38A1FF', label: '☁', light: true },
  youtube: { bg: '#FFFFFF', fg: '#FF0033', label: '▶', light: true },
  amazon: { bg: '#00A8E1', fg: '#FFFFFF', label: 'a' },
  disney: { bg: '#0D266A', fg: '#FFFFFF', label: 'D+' },
  figma: { bg: '#1E1E1E', fg: '#A259FF', label: 'F' },
  adobe: { bg: '#FA0F00', fg: '#FFFFFF', label: 'A' },
  github: { bg: '#18181B', fg: '#FFFFFF', label: 'GH' },
  'apple-music': { bg: '#FA243C', fg: '#FFFFFF', label: '♪' },
  xbox: { bg: '#107C10', fg: '#FFFFFF', label: 'X' },
  hbo: { bg: '#002BE7', fg: '#FFFFFF', label: 'max' },
  gym: { bg: '#EA580C', fg: '#FFFFFF', label: '🏋' },
};

function drawBrandTile(ctx, sub, x, y, size) {
  const r = size * 0.28;
  const st = BRAND_STYLE[sub.brand];
  const bgHex = sub.brand === 'custom' ? (sub.customColor || '#18181B') : (st ? st.bg : '#18181B');
  fillRoundRect(ctx, x, y, size, size, r, new Color(bgHex));
  strokeRoundRect(
    ctx,
    x,
    y,
    size,
    size,
    r,
    st && st.light ? new Color('#000000', 0.1) : new Color('#000000', 0.16),
    0.75
  );

  if (sub.brand === 'spotify') {
    const pad = size * 0.16;
    ctx.setFillColor(new Color('#1ED760'));
    ctx.fillEllipse(new Rect(x + pad, y + pad, size - pad * 2, size - pad * 2));
    ctx.setStrokeColor(new Color('#121212'));
    ctx.setLineWidth(Math.max(1.1, size * 0.08));
    for (let i = 0; i < 3; i++) {
      const ly = y + size * (0.37 + i * 0.125);
      const inset = size * (0.28 + i * 0.04);
      const wp = new Path();
      wp.move(new Point(x + inset, ly));
      wp.addQuadCurve(new Point(x + size - inset, ly + size * 0.02), new Point(x + size * 0.5, ly - size * 0.07));
      ctx.addPath(wp);
      ctx.strokePath();
    }
    return;
  }

  if (sub.brand === 'google-one') {
    const bw = Math.max(2.2, size * 0.16);
    const bx = x + size * 0.45;
    fillRoundRect(ctx, bx, y + size * 0.2, bw, size * 0.22, bw / 2, new Color('#4285F4'));
    fillRoundRect(ctx, x + size * 0.3, y + size * 0.25, bw * 1.1, bw * 0.9, bw / 2, new Color('#EA4335'));
    fillRoundRect(ctx, bx, y + size * 0.42, bw, size * 0.2, 0.5, new Color('#FBBC04'));
    fillRoundRect(ctx, bx, y + size * 0.6, bw, size * 0.2, bw / 2, new Color('#34A853'));
    return;
  }

  if (sub.brand === 'dropbox') {
    ctx.setFillColor(new Color('#FFFFFF'));
    const cx = x + size * 0.5;
    const cy = y + size * 0.5;
    const d = size * 0.15;
    const pts = [
      [cx - d, cy - d * 0.8],
      [cx + d, cy - d * 0.8],
      [cx - d, cy + d * 0.55],
      [cx + d, cy + d * 0.55],
    ];
    for (const pt of pts) {
      const dp = new Path();
      dp.move(new Point(pt[0], pt[1] - d * 0.7));
      dp.addLine(new Point(pt[0] + d, pt[1]));
      dp.addLine(new Point(pt[0], pt[1] + d * 0.7));
      dp.addLine(new Point(pt[0] - d, pt[1]));
      dp.closeSubpath();
      ctx.addPath(dp);
      ctx.fillPath();
    }
    return;
  }

  const text =
    sub.brand === 'custom'
      ? (sub.customEmoji && sub.customEmoji.trim() ? sub.customEmoji.trim() : (sub.name || 'S').slice(0, 1).toUpperCase())
      : (st ? st.label : (sub.name || 'S').slice(0, 1).toUpperCase());

  const fgHex = sub.brand === 'custom' ? '#FFFFFF' : (st ? st.fg : '#FFFFFF');
  const glyphLen = Array.from(text).length;
  const isLong = glyphLen >= 3 && !/\\p{Emoji}/u.test(text);
  const fontSize = isLong ? size * 0.34 : glyphLen === 2 && !/\\p{Emoji}/u.test(text) ? size * 0.42 : size * 0.52;
  ctx.setTextColor(new Color(fgHex));
  ctx.setFont(Font.boldSystemFont(fontSize));
  ctx.setTextAlignedCenter();
  ctx.drawTextInRect(text, new Rect(x, y + (size - fontSize * 1.18) / 2, size, fontSize * 1.25));
}

function drawDayBadge(ctx, day, allPaid, isToday, rightX, bottomY) {
  const label = String(day);
  const w = allPaid ? (label.length > 1 ? 18 : 14) : (label.length > 1 ? 13.5 : 10.5);
  const h = 10.5;
  const bx = rightX - w + 3.5;
  const by = bottomY - h + 3;

  fillRoundRect(ctx, bx, by, w, h, h / 2, isToday ? PALETTE.todayBg : PALETTE.badgeBg);
  strokeRoundRect(ctx, bx, by, w, h, h / 2, PALETTE.badgeBorder, 0.7);

  if (allPaid) {
    const cp = new Path();
    cp.move(new Point(bx + 2.6, by + 5.6));
    cp.addLine(new Point(bx + 4.3, by + 7.4));
    cp.addLine(new Point(bx + 7.2, by + 3.4));
    ctx.addPath(cp);
    ctx.setStrokeColor(PALETTE.green);
    ctx.setLineWidth(1.3);
    ctx.strokePath();
  }

  ctx.setTextColor(isToday ? PALETTE.todayInk : PALETTE.badgeInk);
  ctx.setFont(Font.boldSystemFont(7.2));
  ctx.setTextAlignedCenter();
  const tx = allPaid ? bx + 6.8 : bx;
  const tw = allPaid ? w - 6.8 : w;
  ctx.drawTextInRect(label, new Rect(tx, by + 1, tw, 9.5));
}

function drawSpiralPaperCard(ctx, x, y, w, h, ringCount) {
  fillRoundRect(ctx, x + 12, y + h - 8, w - 24, 14, 14, PALETTE.paperEdge2);
  fillRoundRect(ctx, x + 6, y + h - 8, w - 12, 11.5, 16, PALETTE.paperEdge1);

  fillRoundRect(ctx, x, y, w, h, 20, PALETTE.paper);
  strokeRoundRect(ctx, x, y, w, h, 20, PALETTE.paperBorder, 0.8);

  const padX = 16;
  const span = w - padX * 2;
  for (let i = 0; i < ringCount; i++) {
    const rx = ringCount === 1 ? x + w / 2 : x + padX + (span * i) / (ringCount - 1);
    ctx.setFillColor(PALETTE.hole);
    ctx.fillEllipse(new Rect(rx - 3.3, y + 4.5, 6.6, 6.6));
    fillRoundRect(ctx, rx - 2.1, y - 8, 4.2, 16, 2.1, PALETTE.wire);
    fillRoundRect(ctx, rx - 0.8, y - 7.5, 1.5, 14.5, 0.75, PALETTE.wireHighlight);
  }
}

function buildCalendarCells(year, month, mondayFirst) {
  const firstDow = new Date(year, month, 1).getDay();
  const offset = mondayFirst ? (firstDow + 6) % 7 : firstDow;
  const daysInMonth = getDaysInMonth(year, month);
  const prevMonthDays = getDaysInMonth(year, month - 1);
  const total = offset + daysInMonth > 35 ? 42 : 35;
  const cells = [];

  for (let i = 0; i < total; i++) {
    if (i < offset) {
      cells.push({ day: prevMonthDays - offset + i + 1, inMonth: false });
    } else if (i >= offset + daysInMonth) {
      cells.push({ day: i - (offset + daysInMonth) + 1, inMonth: false });
    } else {
      cells.push({ day: i - offset + 1, inMonth: true });
    }
  }
  return cells;
}

// ============================================================
// RENDERIZADO POR TAMAÑO DE WIDGET
// ============================================================
const now = new Date();
const YEAR = now.getFullYear();
const MONTH = now.getMonth();
const TODAY = now.getDate();

const occurrences = getMonthOccurrences(YEAR, MONTH, now);
const byDay = {};
let remainingTotal = 0;
const upcoming = [];

for (const occ of occurrences) {
  if (!byDay[occ.day]) byDay[occ.day] = [];
  byDay[occ.day].push(occ);
  if (!occ.isPaid) {
    remainingTotal += Number(occ.sub.price || 0);
    upcoming.push(occ);
  }
}
upcoming.sort((a, b) => a.day - b.day || Number(b.sub.price || 0) - Number(a.sub.price || 0));

// Si este mes no tiene cobros pendientes pero sí hay suscripciones en meses futuros (ej. anuales), muéstralas
const futureUpcoming = [];
if (upcoming.length === 0 && SUBSCRIPTIONS.length > 0) {
  for (let offset = 1; offset <= 12 && futureUpcoming.length < 3; offset++) {
    const dt = new Date(YEAR, MONTH + offset, 1);
    const nextOccs = getMonthOccurrences(dt.getFullYear(), dt.getMonth(), now);
    nextOccs.sort((a, b) => a.day - b.day || Number(b.sub.price || 0) - Number(a.sub.price || 0));
    for (const o of nextOccs) {
      if (futureUpcoming.length < 3) futureUpcoming.push(o);
    }
  }
}
const displayUpcoming = upcoming.length > 0 ? upcoming : futureUpcoming;
const emptyStateLabel = SUBSCRIPTIONS.length === 0 ? T.noSubs : T.allPaid;
const hhmmNow = pad2(now.getHours()) + ':' + pad2(now.getMinutes());

const weekdaysBase = WEEKDAYS_MON[lang];
const weekdays = EFFECTIVE_MONDAY_FIRST
  ? weekdaysBase
  : [weekdaysBase[6], ...weekdaysBase.slice(0, 6)];

const cells = buildCalendarCells(YEAR, MONTH, EFFECTIVE_MONDAY_FIRST);
const rows = cells.length / 7;

function renderLarge() {
  const W = 364;
  const H = 382;
  const ctx = new DrawContext();
  ctx.size = new Size(W, H);
  ctx.respectScreenScale = true;
  ctx.opaque = true;

  ctx.setFillColor(PALETTE.bg);
  ctx.fillRect(new Rect(0, 0, W, H));

  ctx.setTextColor(PALETTE.inkSecondary);
  ctx.setFont(Font.mediumSystemFont(11));
  ctx.setTextAlignedLeft();
  ctx.drawTextInRect(T.title, new Rect(18, 13, 180, 14));

  ctx.setTextColor(PALETTE.ink);
  ctx.setFont(Font.heavySystemFont(27));
  ctx.drawTextInRect(formatMoney(remainingTotal), new Rect(18, 27, 210, 32));

  ctx.setTextColor(PALETTE.inkSecondary);
  ctx.setFont(Font.mediumSystemFont(10.5));
  ctx.drawTextInRect(T.remaining, new Rect(18, 58, 190, 14));

  const pillText =
    upcoming.length > 0
      ? upcoming.length + ' ' + T.upcoming.toLowerCase()
      : SUBSCRIPTIONS.length === 0
        ? T.noSubs
        : T.allPaid;
  const pillW = Math.min(136, Math.max(82, pillText.length * 6.5 + 18));
  fillRoundRect(ctx, W - pillW - 18, 28, pillW, 24, 12, PALETTE.chipBg);
  ctx.setTextColor(PALETTE.ink);
  ctx.setFont(Font.semiboldSystemFont(11));
  ctx.setTextAlignedCenter();
  ctx.drawTextInRect(pillText, new Rect(W - pillW - 18, 33.5, pillW, 14));

  const cardX = 14;
  const cardY = 82;
  const cardW = W - 28;
  const cardH = 232;
  drawSpiralPaperCard(ctx, cardX, cardY, cardW, cardH, 11);

  const monthLabel = MONTHS[lang][MONTH];
  ctx.setTextAlignedLeft();
  ctx.setTextColor(PALETTE.ink);
  ctx.setFont(Font.boldSystemFont(14));
  ctx.drawTextInRect(monthLabel, new Rect(cardX + 14, cardY + 17, 130, 18));

  const yearOffset = monthLabel.length * 8.2 + 8;
  ctx.setTextColor(PALETTE.inkSecondary);
  ctx.setFont(Font.mediumSystemFont(14));
  ctx.drawTextInRect(String(YEAR), new Rect(cardX + 14 + yearOffset, cardY + 17, 50, 18));

  // Indicador discreto de hora de sincronización (verde = nube en vivo, gris = caché/offline)
  ctx.setFillColor(LIVE.synced ? PALETTE.green : PALETTE.inkMuted);
  ctx.fillEllipse(new Rect(cardX + cardW - 44, cardY + 21.5, 5, 5));
  ctx.setTextColor(PALETTE.inkSecondary);
  ctx.setFont(Font.mediumSystemFont(8.5));
  ctx.setTextAlignedRight();
  ctx.drawTextInRect(hhmmNow, new Rect(cardX + cardW - 38, cardY + 19, 26, 11));

  const gridX = cardX + 12;
  const gridW = cardW - 24;
  const colW = gridW / 7;
  const headerY = cardY + 39;

  ctx.setTextColor(PALETTE.inkSecondary);
  ctx.setFont(Font.mediumSystemFont(9.5));
  ctx.setTextAlignedCenter();
  for (let c = 0; c < 7; c++) {
    ctx.drawTextInRect(weekdays[c], new Rect(gridX + c * colW, headerY, colW, 12));
  }

  const gridTop = cardY + 55;
  const rowH = (cardH - 64) / rows;

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const col = i % 7;
    const row = Math.floor(i / 7);
    const cx = gridX + col * colW + colW / 2;
    const cy = gridTop + row * rowH + rowH / 2;

    const dayOccs = cell.inMonth ? (byDay[cell.day] || []) : [];
    const isToday = cell.inMonth && cell.day === TODAY;

    if (dayOccs.length === 0) {
      if (isToday) {
        ctx.setFillColor(PALETTE.todayBg);
        ctx.fillEllipse(new Rect(cx - 12, cy - 12, 24, 24));
        ctx.setTextColor(PALETTE.todayInk);
        ctx.setFont(Font.boldSystemFont(11.5));
      } else {
        ctx.setTextColor(cell.inMonth ? PALETTE.ink : PALETTE.inkMuted);
        ctx.setFont(Font.mediumSystemFont(11.5));
      }
      ctx.setTextAlignedCenter();
      ctx.drawTextInRect(String(cell.day), new Rect(cx - 14, cy - 7, 28, 15));
    } else if (dayOccs.length === 1) {
      const tile = Math.min(24, rowH - 5);
      const tx = cx - tile / 2;
      const ty = cy - tile / 2;
      drawBrandTile(ctx, dayOccs[0].sub, tx, ty, tile);
      drawDayBadge(ctx, cell.day, dayOccs[0].isPaid, isToday, tx + tile, ty + tile);
    } else {
      const tile = Math.min(22, rowH - 6);
      const baseX = cx - tile / 2 - 3;
      const baseY = cy - tile / 2;
      const visible = Math.min(3, dayOccs.length);
      for (let k = visible - 1; k >= 0; k--) {
        const offsetX = k * 4.5;
        const offsetY = k * 0.6;
        const sz = tile - k * 1.4;
        drawBrandTile(ctx, dayOccs[k].sub, baseX + offsetX, baseY + offsetY + k * 0.7, sz);
      }
      const allPaid = dayOccs.every((o) => o.isPaid);
      drawDayBadge(ctx, cell.day, allPaid, isToday, baseX + tile + (visible - 1) * 3.5, baseY + tile);
    }
  }

  const stripY = 327;
  const stripH = 42;
  if (displayUpcoming.length === 0) {
    fillRoundRect(ctx, 14, stripY, W - 28, stripH, 15, PALETTE.paper);
    strokeRoundRect(ctx, 14, stripY, W - 28, stripH, 15, PALETTE.paperBorder, 0.8);
    ctx.setTextColor(PALETTE.inkSecondary);
    ctx.setFont(Font.mediumSystemFont(12));
    ctx.setTextAlignedCenter();
    ctx.drawTextInRect(emptyStateLabel, new Rect(14, stripY + 13, W - 28, 16));
  } else {
    const shown = displayUpcoming.slice(0, 2);
    const gap = 8;
    const itemW = shown.length === 1 ? W - 28 : (W - 28 - gap) / 2;
    for (let idx = 0; idx < shown.length; idx++) {
      const occ = shown[idx];
      const ix = 14 + idx * (itemW + gap);
      fillRoundRect(ctx, ix, stripY, itemW, stripH, 14, PALETTE.paper);
      strokeRoundRect(ctx, ix, stripY, itemW, stripH, 14, PALETTE.paperBorder, 0.8);
      drawBrandTile(ctx, occ.sub, ix + 8, stripY + 9, 24);

      const textX = ix + 38;
      const textW = itemW - 46;
      ctx.setTextAlignedLeft();
      ctx.setTextColor(PALETTE.ink);
      ctx.setFont(Font.semiboldSystemFont(11));
      const shortName = occ.sub.name.length > 13 ? occ.sub.name.slice(0, 12) + '…' : occ.sub.name;
      ctx.drawTextInRect(shortName, new Rect(textX, stripY + 7, textW, 14));

      const dayStr =
        occ.delta === 0
          ? T.today
          : occ.delta === 1
            ? T.tomorrow
            : occ.day + ' ' + SHORT_MONTHS[lang][occ.month];
      ctx.setTextColor(PALETTE.inkSecondary);
      ctx.setFont(Font.mediumSystemFont(9.5));
      ctx.drawTextInRect(dayStr + ' · ' + formatMoney(occ.sub.price), new Rect(textX, stripY + 22, textW, 13));
    }
  }

  return ctx.getImage();
}

function renderMedium() {
  const W = 364;
  const H = 170;
  const ctx = new DrawContext();
  ctx.size = new Size(W, H);
  ctx.respectScreenScale = true;
  ctx.opaque = true;

  ctx.setFillColor(PALETTE.bg);
  ctx.fillRect(new Rect(0, 0, W, H));

  const cardX = 12;
  const cardY = 14;
  const cardW = 186;
  const cardH = 144;
  drawSpiralPaperCard(ctx, cardX, cardY, cardW, cardH, 7);

  ctx.setTextAlignedLeft();
  ctx.setTextColor(PALETTE.ink);
  ctx.setFont(Font.boldSystemFont(11));
  ctx.drawTextInRect(MONTHS[lang][MONTH] + ' ' + YEAR, new Rect(cardX + 10, cardY + 13, cardW - 52, 14));

  // Indicador discreto de sincronización en Mediano
  ctx.setFillColor(LIVE.synced ? PALETTE.green : PALETTE.inkMuted);
  ctx.fillEllipse(new Rect(cardX + cardW - 38, cardY + 16.5, 4.5, 4.5));
  ctx.setTextColor(PALETTE.inkSecondary);
  ctx.setFont(Font.mediumSystemFont(7.5));
  ctx.setTextAlignedRight();
  ctx.drawTextInRect(hhmmNow, new Rect(cardX + cardW - 33, cardY + 14.5, 24, 10));

  const gridX = cardX + 8;
  const gridW = cardW - 16;
  const colW = gridW / 7;
  ctx.setTextColor(PALETTE.inkSecondary);
  ctx.setFont(Font.mediumSystemFont(7.5));
  ctx.setTextAlignedCenter();
  for (let c = 0; c < 7; c++) {
    ctx.drawTextInRect(weekdays[c].slice(0, 2), new Rect(gridX + c * colW, cardY + 29, colW, 10));
  }

  const gridTop = cardY + 41;
  const rowH = (cardH - 47) / rows;
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const col = i % 7;
    const row = Math.floor(i / 7);
    const cx = gridX + col * colW + colW / 2;
    const cy = gridTop + row * rowH + rowH / 2;
    const dayOccs = cell.inMonth ? (byDay[cell.day] || []) : [];
    const isToday = cell.inMonth && cell.day === TODAY;

    if (dayOccs.length > 0) {
      const tile = Math.min(15.5, rowH - 2);
      if (dayOccs.length > 1) {
        drawBrandTile(ctx, dayOccs[1].sub, cx - tile / 2 + 2.8, cy - tile / 2, tile - 1.5);
      }
      drawBrandTile(ctx, dayOccs[0].sub, cx - tile / 2 - (dayOccs.length > 1 ? 1.8 : 0), cy - tile / 2, tile);
    } else if (isToday) {
      ctx.setFillColor(PALETTE.todayBg);
      ctx.fillEllipse(new Rect(cx - 8, cy - 8, 16, 16));
      ctx.setTextColor(PALETTE.todayInk);
      ctx.setFont(Font.boldSystemFont(8.5));
      ctx.setTextAlignedCenter();
      ctx.drawTextInRect(String(cell.day), new Rect(cx - 9, cy - 5.2, 18, 11));
    } else {
      ctx.setTextColor(cell.inMonth ? PALETTE.ink : PALETTE.inkMuted);
      ctx.setFont(Font.mediumSystemFont(8.5));
      ctx.setTextAlignedCenter();
      ctx.drawTextInRect(String(cell.day), new Rect(cx - 9, cy - 5.2, 18, 11));
    }
  }

  const rx = 210;
  const rw = W - rx - 12;
  ctx.setTextAlignedLeft();
  ctx.setTextColor(PALETTE.ink);
  ctx.setFont(Font.heavySystemFont(22));
  ctx.drawTextInRect(formatMoney(remainingTotal), new Rect(rx, 14, rw, 26));

  ctx.setTextColor(PALETTE.inkSecondary);
  ctx.setFont(Font.mediumSystemFont(9.5));
  ctx.drawTextInRect(T.remaining, new Rect(rx, 40, rw, 13));

  const listTop = 60;
  const shown = displayUpcoming.slice(0, 3);
  if (shown.length === 0) {
    ctx.setTextColor(PALETTE.inkSecondary);
    ctx.setFont(Font.mediumSystemFont(11));
    ctx.drawTextInRect(emptyStateLabel, new Rect(rx, 88, rw, 18));
  } else {
    for (let idx = 0; idx < shown.length; idx++) {
      const occ = shown[idx];
      const ry = listTop + idx * 33;
      fillRoundRect(ctx, rx, ry, rw, 28, 10, PALETTE.paper);
      strokeRoundRect(ctx, rx, ry, rw, 28, 10, PALETTE.paperBorder, 0.7);
      drawBrandTile(ctx, occ.sub, rx + 5, ry + 5, 18);

      ctx.setTextAlignedLeft();
      ctx.setTextColor(PALETTE.ink);
      ctx.setFont(Font.semiboldSystemFont(10));
      const nm = occ.sub.name.length > 10 ? occ.sub.name.slice(0, 9) + '…' : occ.sub.name;
      ctx.drawTextInRect(nm, new Rect(rx + 28, ry + 4, rw - 72, 12));

      ctx.setTextColor(PALETTE.inkSecondary);
      ctx.setFont(Font.mediumSystemFont(8.5));
      ctx.drawTextInRect(occ.day + ' ' + SHORT_MONTHS[lang][occ.month], new Rect(rx + 28, ry + 15.5, 50, 10));

      ctx.setTextAlignedRight();
      ctx.setTextColor(PALETTE.ink);
      ctx.setFont(Font.boldSystemFont(10));
      ctx.drawTextInRect(formatMoney(occ.sub.price), new Rect(rx + rw - 54, ry + 8, 48, 13));
    }
  }

  return ctx.getImage();
}

function renderSmall() {
  const W = 170;
  const H = 170;
  const ctx = new DrawContext();
  ctx.size = new Size(W, H);
  ctx.respectScreenScale = true;
  ctx.opaque = true;

  ctx.setFillColor(PALETTE.bg);
  ctx.fillRect(new Rect(0, 0, W, H));

  const cardX = 10;
  const cardY = 14;
  const cardW = W - 20;
  const cardH = H - 24;
  drawSpiralPaperCard(ctx, cardX, cardY, cardW, cardH, 6);

  ctx.setTextAlignedLeft();
  ctx.setTextColor(PALETTE.inkSecondary);
  ctx.setFont(Font.semiboldSystemFont(9.5));
  ctx.drawTextInRect(MONTHS[lang][MONTH], new Rect(cardX + 10, cardY + 12, 62, 12));

  // Punto sutil de estado nube en Pequeño
  ctx.setFillColor(LIVE.synced ? PALETTE.green : PALETTE.inkMuted);
  ctx.fillEllipse(new Rect(cardX + cardW - 14, cardY + 15, 4, 4));

  ctx.setTextAlignedRight();
  ctx.setTextColor(PALETTE.ink);
  ctx.setFont(Font.heavySystemFont(12.5));
  ctx.drawTextInRect(formatMoney(remainingTotal), new Rect(cardX + 54, cardY + 10.5, cardW - 72, 16));

  const gridX = cardX + 7;
  const gridW = cardW - 14;
  const colW = gridW / 7;
  const gridTop = cardY + 34;
  const rowH = (cardH - 41) / rows;

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const col = i % 7;
    const row = Math.floor(i / 7);
    const cx = gridX + col * colW + colW / 2;
    const cy = gridTop + row * rowH + rowH / 2;
    const dayOccs = cell.inMonth ? (byDay[cell.day] || []) : [];
    const isToday = cell.inMonth && cell.day === TODAY;

    if (dayOccs.length > 0) {
      const tile = Math.min(14, rowH - 2);
      if (dayOccs.length > 1) {
        drawBrandTile(ctx, dayOccs[1].sub, cx - tile / 2 + 2.2, cy - tile / 2, tile - 1.5);
      }
      drawBrandTile(ctx, dayOccs[0].sub, cx - tile / 2 - (dayOccs.length > 1 ? 1.4 : 0), cy - tile / 2, tile);
    } else if (isToday) {
      ctx.setFillColor(PALETTE.todayBg);
      ctx.fillEllipse(new Rect(cx - 7.5, cy - 7.5, 15, 15));
      ctx.setTextColor(PALETTE.todayInk);
      ctx.setFont(Font.boldSystemFont(8));
      ctx.setTextAlignedCenter();
      ctx.drawTextInRect(String(cell.day), new Rect(cx - 8, cy - 4.8, 16, 10));
    } else {
      ctx.setTextColor(cell.inMonth ? PALETTE.ink : PALETTE.inkMuted);
      ctx.setFont(Font.mediumSystemFont(8));
      ctx.setTextAlignedCenter();
      ctx.drawTextInRect(String(cell.day), new Rect(cx - 8, cy - 4.8, 16, 10));
    }
  }

  return ctx.getImage();
}

// --- Crear Widget ---
const family = config.widgetFamily || CONFIG.previewSize || 'large';
const widget = new ListWidget();
widget.setPadding(0, 0, 0, 0);
widget.backgroundImage =
  family === 'small' ? renderSmall() : family === 'medium' ? renderMedium() : renderLarge();
widget.refreshAfterDate = new Date(Date.now() + 1000 * 60 * 15);
if (CONFIG.appUrl) {
  widget.url = CONFIG.appUrl;
}

if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  if (family === 'small') {
    await widget.presentSmall();
  } else if (family === 'medium') {
    await widget.presentMedium();
  } else {
    await widget.presentLarge();
  }
}
Script.complete();
`
}
