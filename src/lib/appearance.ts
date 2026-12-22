// Pure helpers for Messenger Pro appearance: themes, accent colours, wallpapers,
// fonts and display density.

export const THEMES = ['light', 'dark', 'system', 'custom'] as const;
export type Theme = (typeof THEMES)[number];

export function normalizeTheme(value: unknown): Theme {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'dark' || raw === 'night') return 'dark';
  if (raw === 'system' || raw === 'auto') return 'system';
  if (raw === 'custom') return 'custom';
  return 'light';
}

export function isDarkTheme(theme: unknown, systemPrefersDark = false): boolean {
  const name = normalizeTheme(theme);
  if (name === 'dark') return true;
  if (name === 'custom') return false;
  return name === 'system' ? systemPrefersDark : false;
}

export function normalizeAccentColor(value: unknown, fallback = '#2563eb'): string {
  const raw = String(value ?? '').trim().replace(/^#/, '');
  if (!raw) return fallback;
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    return `#${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`.toLowerCase();
  }
  if (!/^[0-9a-fA-F]{6}$/.test(raw)) return fallback;
  return `#${raw}`.toLowerCase();
}

export const FONT_SIZES = ['sm', 'md', 'lg', 'xl'] as const;
export type FontSize = (typeof FONT_SIZES)[number];

export function normalizeFontSize(value: unknown): FontSize {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'small' || raw === 'sm') return 'sm';
  if (raw === 'large' || raw === 'lg') return 'lg';
  if (raw === 'xlarge' || raw === 'xl' || raw === 'extra_large') return 'xl';
  return 'md';
}

export function fontSizePx(value: unknown): number {
  const size = normalizeFontSize(value);
  if (size === 'sm') return 14;
  if (size === 'lg') return 18;
  if (size === 'xl') return 20;
  return 16;
}

export const FONT_STYLES = ['sans', 'serif', 'rounded', 'mono'] as const;
export type FontStyle = (typeof FONT_STYLES)[number];

export function normalizeFontStyle(value: unknown): FontStyle {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'serif') return 'serif';
  if (raw === 'rounded' || raw === 'round') return 'rounded';
  if (raw === 'mono' || raw === 'monospace') return 'mono';
  return 'sans';
}

export const DENSITIES = ['compact', 'comfortable', 'spacious'] as const;
export type Density = (typeof DENSITIES)[number];

export function normalizeDensity(value: unknown): Density {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'compact' || raw === 'dense') return 'compact';
  if (raw === 'spacious' || raw === 'relaxed') return 'spacious';
  return 'comfortable';
}

export function densityGap(value: unknown): number {
  const density = normalizeDensity(value);
  if (density === 'compact') return 4;
  if (density === 'spacious') return 14;
  return 8;
}

// ---------- Wallpapers ----------

export const WALLPAPER_PRESETS = [
  'default',
  'plain',
  'dots',
  'waves',
  'mountains',
  'city',
  'green',
  'sunset',
] as const;

export function normalizeWallpaper(value: unknown, fallback = 'default'): string {
  const raw = String(value ?? '').trim();
  if (!raw) return fallback;
  if ((WALLPAPER_PRESETS as readonly string[]).includes(raw.toLowerCase())) return raw.toLowerCase();
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw.toLowerCase();
  if (/^\/api\/uploads\/[a-zA-Z0-9._-]{1,120}$/.test(raw)) return raw;
  return fallback;
}

export function resolveWallpaper(globalWallpaper: unknown, conversationWallpaper: unknown): string {
  const own = String(conversationWallpaper ?? '').trim();
  if (own) return normalizeWallpaper(own, normalizeWallpaper(globalWallpaper));
  return normalizeWallpaper(globalWallpaper);
}

// ---------- Theme tokens ----------

export interface ThemeTokens {
  background: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  accentText: string;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = normalizeAccentColor(hex, '#000000').slice(1);
  return [parseInt(clean.slice(0, 2), 16), parseInt(clean.slice(2, 4), 16), parseInt(clean.slice(4, 6), 16)];
}

export function contrastText(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? '#111111' : '#ffffff';
}

export function normalizeCustomTheme(value: unknown, fallbackAccent = '#2563eb'): { background: string; surface: string } {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  return {
    background: normalizeAccentColor(record.background, '#0b1220'),
    surface: normalizeAccentColor(record.surface, fallbackAccent),
  };
}

export function themeTokens(theme: unknown, accent: unknown, custom?: unknown, systemPrefersDark = false): ThemeTokens {
  const name = normalizeTheme(theme);
  const accentColor = normalizeAccentColor(accent);
  const dark = isDarkTheme(name, systemPrefersDark);
  if (name === 'custom') {
    const colors = normalizeCustomTheme(custom, accentColor);
    return {
      background: colors.background,
      surface: colors.surface,
      text: contrastText(colors.background),
      muted: contrastText(colors.background) === '#ffffff' ? '#9aa4b2' : '#5b6472',
      accent: accentColor,
      accentText: contrastText(accentColor),
    };
  }
  return dark
    ? { background: '#0b1220', surface: '#131c2b', text: '#f8fafc', muted: '#94a3b8', accent: accentColor, accentText: contrastText(accentColor) }
    : { background: '#ffffff', surface: '#f1f5f9', text: '#0f172a', muted: '#64748b', accent: accentColor, accentText: contrastText(accentColor) };
}

export interface AppearanceSettings {
  theme: Theme;
  accent: string;
  font_size: FontSize;
  font_style: FontStyle;
  density: Density;
  wallpaper: string;
  custom: { background: string; surface: string };
}

export function mergeAppearance(value: unknown): AppearanceSettings {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  return {
    theme: normalizeTheme(record.theme),
    accent: normalizeAccentColor(record.accent_color ?? record.accent),
    font_size: normalizeFontSize(record.font_size),
    font_style: normalizeFontStyle(record.font_style),
    density: normalizeDensity(record.density),
    wallpaper: normalizeWallpaper(record.chat_wallpaper ?? record.wallpaper),
    custom: normalizeCustomTheme(record.custom_theme_json ?? record.custom, normalizeAccentColor(record.accent_color ?? record.accent)),
  };
}
