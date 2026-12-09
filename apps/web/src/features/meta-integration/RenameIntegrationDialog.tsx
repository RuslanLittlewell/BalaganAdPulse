import { useState, type FormEvent } from "react";
import { t } from "@/shared/config/index.js";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  TextField,
  useAlerts,
} from "@/shared/ui/index.js";
import { useRenameIntegration } from "./MetaIntegration.js";

export const INTEGRATION_NAME_LIMIT = 60;

export interface RenamedIntegration {
  id: string;
  name: string | null;
  original: string;
}

export function RenameIntegrationDialog({
  projectId,
  integration,
  onClose,
}: {
  projectId: string;
  integration: RenamedIntegration;
  onClose: () => void;
}) {
  const [name, setName] = useState(integration.name ?? "");
  const rename = useRenameIntegration(projectId);
  const { raise } = useAlerts();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    rename.mutate(
      { id: integration.id, name: name.trim() },
      { onSuccess: onClose, onError: () => raise(t("integration.rename.failed")) },
    );
  };

  return (
    <Dialog open onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent className="w-[min(420px,calc(100vw-2rem))] max-w-none">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{t("integration.rename.title")}</DialogTitle>
            <DialogDescription>{integration.original}</DialogDescription>
          </DialogHeader>
          <TextField
            label={t("integration.rename.name")}
            value={name}
            maxLength={INTEGRATION_NAME_LIMIT}
            placeholder={integration.original}
            autoFocus
            onChange={(event) => setName(event.target.value)}
          />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>{t("action.cancel")}</Button>
            <Button type="submit" disabled={rename.isPending}>{t("action.save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
