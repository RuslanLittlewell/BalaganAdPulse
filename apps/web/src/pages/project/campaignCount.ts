import { getIntlLocale, t } from "@/shared/config/index.js";

export function campaignCount(count: number): string {
  const category = new Intl.PluralRules(getIntlLocale()).select(count);
  const form = category === "one" ? "one" : category === "few" ? "few" : "many";
  return `${count} ${t(`campaigns.count.${form}`)}`;
}
