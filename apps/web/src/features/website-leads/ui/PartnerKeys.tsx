import { useState } from "react";
import { t } from "@/shared/config/index.js";
import { Accordion, AccordionItem, Button } from "@/shared/ui/index.js";
import { usePartnerKeyChange, usePartnerKeys, type PartnerWebsiteKey } from "../api/api.js";
import { Snippet } from "./Snippet.js";
import { WebsiteKeyEditor } from "./WebsiteKeyEditor.js";

export type PartnerKeyKind = "website" | "marquiz";

export interface PartnerKeysProps {
  projectId: string;
  kind: PartnerKeyKind;
  active?: boolean;
}

const marquizAddressOf = (key: string) => `${window.location.origin}/api/intake/marquiz/${key}`;

function PartnerBlock({ projectId, partner, kind }: { projectId: string; partner: PartnerWebsiteKey; kind: PartnerKeyKind }) {
  const change = usePartnerKeyChange(projectId, partner.membershipId);
  const [failed, setFailed] = useState(false);

  async function create() {
    setFailed(false);
    try {
      await change.create.mutateAsync();
    } catch {
      setFailed(true);
    }
  }

  return (
    <AccordionItem value={partner.membershipId} title={partner.name} hint={partner.key === null ? t("partnerKeys.noKeyShort") : undefined}>
      <div className="flex flex-col gap-3">
        {partner.key === null ? (
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">{t("partnerKeys.noKey")}</p>
            <Button type="button" disabled={change.create.isPending} onClick={() => void create()}>{t("website.create")}</Button>
          </div>
        ) : kind === "marquiz" ? (
          <div className="flex flex-col gap-2">
            <Snippet value={marquizAddressOf(partner.key.key)} label={t("marquiz.copy")} />
            <p className="text-xs text-muted-foreground">{t("partnerKeys.marquizHint")}</p>
          </div>
        ) : (
          <WebsiteKeyEditor current={partner.key} change={change} idPrefix={`partner-${partner.membershipId}`} />
        )}
        {failed ? <p role="alert" className="text-sm text-destructive">{t("website.failed")}</p> : null}
      </div>
    </AccordionItem>
  );
}

export function PartnerKeys({ projectId, kind, active = true }: PartnerKeysProps) {
  const partners = usePartnerKeys(projectId, { enabled: active });
  const list = partners.data ?? [];
  if (list.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold">{t("partnerKeys.title")}</h2>
      <Accordion>
        {list.map((partner) => <PartnerBlock key={partner.membershipId} projectId={projectId} partner={partner} kind={kind} />)}
      </Accordion>
    </div>
  );
}
