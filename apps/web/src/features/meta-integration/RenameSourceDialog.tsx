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
import { useRenameSource } from "./MetaIntegration.js";

export const SOURCE_NAME_LIMIT = 60;

export interface RenamedSource {
  provider: string;
  accountId: string;
  name: string | null;
  original: string;
}

export function RenameSourceDialog({
  projectId,
  source,
  onClose,
}: {
  projectId: string;
  source: RenamedSource;
  onClose: () => void;
}) {
  const [name, setName] = useState(source.name ?? "");
  const rename = useRenameSource(projectId);
  const { raise } = useAlerts();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    rename.mutate(
      { provider: source.provider, accountId: source.accountId, name: name.trim() },
      { onSuccess: onClose, onError: () => raise(t("integration.rename.failed")) },
    );
  };

  return (
    <Dialog open onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent className="w-[min(420px,calc(100vw-2rem))] max-w-none">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{t("integration.rename.title")}</DialogTitle>
            <DialogDescription>{source.original}</DialogDescription>
          </DialogHeader>
          <TextField
            label={t("integration.rename.name")}
            value={name}
            maxLength={SOURCE_NAME_LIMIT}
            placeholder={source.original}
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
