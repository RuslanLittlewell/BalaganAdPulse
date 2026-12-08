import { useState } from "react";
import { t } from "@/shared/config/index.js";
import {
  Accordion, AccordionItem, Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, Loader,
} from "@/shared/ui/index.js";
import { useWebsiteKey, useWebsiteKeyChange } from "../api/api.js";
import { PartnerKeys } from "./PartnerKeys.js";
import { WebsiteKeyEditor } from "./WebsiteKeyEditor.js";

export interface WebsiteLeadsDialogProps {
  projectId: string;
  open: boolean;
  onClose: () => void;
}

export interface WebsiteLeadsPanelProps {
  projectId: string;
  active?: boolean;
}

export function WebsiteLeadsDialog({ projectId, open, onClose }: WebsiteLeadsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent className="max-h-[90vh] w-[min(640px,calc(100vw-2rem))] max-w-none overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("website.title")}</DialogTitle>
          <DialogDescription>{t("website.description")}</DialogDescription>
        </DialogHeader>
        {open ? <WebsiteLeadsPanel key={projectId} projectId={projectId} /> : null}
      </DialogContent>
    </Dialog>
  );
}

export function WebsiteLeadsPanel({ projectId, active = true }: WebsiteLeadsPanelProps) {
  const key = useWebsiteKey(projectId, { enabled: active });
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
              <WebsiteKeyEditor current={current} change={change} idPrefix="website" />
            ) : (
              <div className="flex justify-end">
                <Button type="button" disabled={change.create.isPending} onClick={() => void create()}>
                  {t("website.create")}
                </Button>
              </div>
            )}
            {failed ? <p role="alert" className="text-sm text-destructive">{t("website.failed")}</p> : null}
          </div>
        </AccordionItem>
      </Accordion>
      <PartnerKeys projectId={projectId} kind="website" active={active} />
    </div>
  );
}
