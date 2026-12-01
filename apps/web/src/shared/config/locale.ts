export type Locale = "ru" | "en";

const STORAGE_KEY = "adpulse.language";

export function storedLocale(): Locale | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === "ru" || value === "en" ? value : null;
  } catch {
    return null;
  }
}

export function getLocale(): Locale {
  return storedLocale() ?? "ru";
}

export function getIntlLocale(): string {
  return getLocale() === "en" ? "en-US" : "ru-RU";
}

export function initializeLocale(): void {
  document.documentElement.lang = getLocale();
}

export function saveLocale(locale: Locale): boolean {
  const changed = getLocale() !== locale;
  localStorage.setItem(STORAGE_KEY, locale);
  initializeLocale();
  return changed;
}

export function adoptLocale(locale: Locale): boolean {
  try {
    saveLocale(locale);
  } catch {
    return false;
  }
  return getLocale() === locale;
}

export function reloadForLocale(): void {
  window.location.reload();
}
