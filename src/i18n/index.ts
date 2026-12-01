/**
 * Two languages: English (default, CrazyGames requires it) and Turkish (when the portal or
 * browser locale is Turkish). Texts are written inline as `L('Türkçe', 'English')`.
 *
 * The locale is fixed once at boot (main.ts, after the portal SDK reports it) and before any
 * screen is built, so L() must only run at runtime: never in a module-level constant.
 */
export type Locale = 'en' | 'tr'

let current: Locale = 'en'

export function setLocale(l: Locale): void {
  current = l
}

export function locale(): Locale {
  return current
}

/** Picks the text for the current language. */
export function L(tr: string, en: string): string {
  return current === 'tr' ? tr : en
}

/** 'tr' for any Turkish locale code (tr, tr-TR), otherwise 'en'. `?lang=` in the URL wins. */
export function pickLocale(code: string | null | undefined, query?: string): Locale {
  const forced = query === undefined ? null : new URLSearchParams(query).get('lang')
  const c = (forced ?? code ?? '').toLowerCase()
  return c.startsWith('tr') ? 'tr' : 'en'
}
