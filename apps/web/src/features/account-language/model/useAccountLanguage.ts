import { useEffect, useState } from "react";
import { adoptLocale, getLocale, reloadForLocale, storedLocale, type Locale } from "@/shared/config/locale.js";
import { useAuth } from "@/features/auth/index.js";

export function useAccountLanguage(): boolean {
  const { user, saveLanguage } = useAuth();
  const language = user?.language;
  const [unstorable, setUnstorable] = useState<Locale | null>(null);

  useEffect(() => {
    if (language === undefined) return;
    if (language === null) {
      const chosen = storedLocale();
      if (chosen) void saveLanguage(chosen).catch(() => {});
      return;
    }
    if (language === getLocale()) return;
    if (adoptLocale(language)) reloadForLocale();
    else setUnstorable(language);
  }, [language, saveLanguage]);

  return Boolean(language) && language !== getLocale() && language !== unstorable;
}
