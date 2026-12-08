import { useState } from "react";
import { t } from "@/shared/config/index.js";
import { Accordion, AccordionItem, Button, Loader } from "@/shared/ui/index.js";
import { useWebsiteKey, useWebsiteKeyChange } from "../api/api.js";
import { PartnerKeys } from "./PartnerKeys.js";
import { Snippet } from "./Snippet.js";

export interface MarquizPanelProps {
  projectId: string;
}

const addressOf = (websiteKey: string) => `${window.location.origin}/api/intake/marquiz/${websiteKey}`;

function WebhookAddress({ address }: { address: string }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{t("marquiz.address")}</h3>
      <Snippet value={address} label={t("marquiz.copy")} />
      <p className="text-xs text-muted-foreground">{t("marquiz.hint")}</p>
    </section>
  );
}

export function MarquizPanel({ projectId }: MarquizPanelProps) {
  const key = useWebsiteKey(projectId);
  const change = useWebsiteKeyChange(projectId);
  const [failed, setFailed] = useState(false);
  const current = key.data ?? null;

  async function create() {
    setFailed(false);
    try {
      await change.create.mutateAsync();
    } catch {
      setFailed(true);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Accordion defaultOpen={["project"]}>
        <AccordionItem value="project" title={t("partnerKeys.project")}>
          <div className="flex flex-col gap-4">
            {key.isPending ? (
              <Loader label={t("state.loading")} />
            ) : key.isError ? (
              <p role="alert" className="text-sm text-destructive">{t("website.loadFailed")}</p>
            ) : current ? (
              <WebhookAddress address={addressOf(current.key)} />
            ) : (
              <div className="flex flex-col gap-2">
                <p className="text-sm">{t("marquiz.noKey")}</p>
                <div className="flex justify-end">
                  <Button type="button" disabled={change.create.isPending} onClick={() => void create()}>
                    {t("website.create")}
                  </Button>
                </div>
              </div>
            )}
            {failed ? <p role="alert" className="text-sm text-destructive">{t("website.failed")}</p> : null}
          </div>
        </AccordionItem>
      </Accordion>
      <PartnerKeys projectId={projectId} kind="marquiz" />
    </div>
  );
}
