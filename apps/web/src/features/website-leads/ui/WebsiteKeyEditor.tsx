import { useEffect, useState } from "react";
import { t } from "@/shared/config/index.js";
import { Button, Label } from "@/shared/ui/index.js";
import type { KeyChange, WebsiteKey } from "../api/api.js";
import { Snippet } from "./Snippet.js";

type Asking = "replace" | "remove";

const MANUAL_EXAMPLE = `balagan.lead({
  name: "Анна",
  phone: "+375291234567",
  email: "anna@example.com",
  fields: { "Комментарий": "Нужен замер" },
}).then((sent) => console.log(sent));`;

export interface WebsiteKeyEditorProps {
  current: WebsiteKey;
  change: KeyChange;
  idPrefix: string;
}

export function WebsiteKeyEditor({ current, change, idPrefix }: WebsiteKeyEditorProps) {
  const [asking, setAsking] = useState<Asking | null>(null);
  const [failed, setFailed] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [sites, setSites] = useState("");
  const pending = change.rotate.isPending || change.remove.isPending || change.allow.isPending;
  const tag = `<script async src="${window.location.origin}/api/intake/script.js" data-key="${current.key}"></script>`;

  useEffect(() => {
    setSites(current.allowedSites.join("\n"));
  }, [current]);

  async function confirm(choice: Asking) {
    setFailed(false);
    try {
      await (choice === "replace" ? change.rotate.mutateAsync() : change.remove.mutateAsync());
      setAsking(null);
    } catch {
      setFailed(true);
    }
  }

  async function saveSites() {
    const list = sites.split(/[\n,;]+/).map((site) => site.trim()).filter(Boolean);
    setFailed(false);
    try {
      await change.allow.mutateAsync(list);
      setInvalid(false);
    } catch (error) {
      const refused = error instanceof Error && "status" in error && (error as { status?: number }).status === 400;
      setInvalid(refused);
      setFailed(!refused);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t("website.script")}</h3>
        <Snippet value={tag} label={t("website.copy")} />
        <p className="text-xs text-muted-foreground">{t("website.script.hint")}</p>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t("website.manual")}</h3>
        <p className="text-xs text-muted-foreground">{t("website.manual.hint")}</p>
        <Snippet value={MANUAL_EXAMPLE} label={t("website.manual.copy")} />
      </section>

      <section className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-sites`} className="text-sm font-semibold">{t("website.sites")}</Label>
        <textarea
          id={`${idPrefix}-sites`}
          value={sites}
          rows={3}
          spellCheck={false}
          placeholder="example.com"
          onChange={(event) => setSites(event.target.value)}
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <p className="text-xs text-muted-foreground">{t("website.sites.hint")}</p>
        {invalid ? <p role="alert" className="text-sm text-destructive">{t("website.sites.invalid")}</p> : null}
        <div className="flex justify-end">
          <Button type="button" variant="outline" disabled={pending} onClick={() => void saveSites()}>{t("website.sites.save")}</Button>
        </div>
      </section>

      {asking ? (
        <div role="group" aria-label={t(`website.${asking}`)} className="flex flex-col gap-2 rounded-md border border-destructive/40 p-3">
          <p className="text-sm">{t(`website.${asking}.warning`)}</p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAsking(null)}>{t("action.cancel")}</Button>
            <Button type="button" variant="destructive" disabled={pending} onClick={() => void confirm(asking)}>
              {t(`website.${asking}.confirm`)}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => setAsking("replace")}>{t("website.replace")}</Button>
          <Button type="button" variant="outline" onClick={() => setAsking("remove")}>{t("website.remove")}</Button>
        </div>
      )}

      {failed ? <p role="alert" className="text-sm text-destructive">{t("website.failed")}</p> : null}
    </div>
  );
}
