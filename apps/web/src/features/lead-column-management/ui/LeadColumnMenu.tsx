import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import {
  leadColumnLabel,
  OPTION_COLORS,
  OptionSwatch,
  useDeleteLeadColumn,
  useLeadBoards,
  useQColumnChange,
  useUpdateLeadColumn,
  type BoardCapabilities,
  type LeadColumn,
  type OptionColor,
} from "@/entities/lead/index.js";
import { t } from "@/shared/config/index.js";
import {
  Button,
  ConfirmDialog,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  useAlerts,
} from "@/shared/ui/index.js";
import { ColumnNameDialog } from "./ColumnNameDialog.js";

export interface LeadColumnMenuProps {
  boardKey: string;
  column: LeadColumn;
  columns: readonly LeadColumn[];
  leadCount: number;
  capabilities: BoardCapabilities;
}

export function LeadColumnMenu({ boardKey, column, columns, leadCount, capabilities }: LeadColumnMenuProps) {
  const update = useUpdateLeadColumn(boardKey);
  const changeQ = useQColumnChange(boardKey);
  const board = useLeadBoards().data?.find((entry) => entry.key === boardKey);
  const startsQ = (board?.qColumn ?? "QUALIFIED") === column.id;
  const remove = useDeleteLeadColumn(boardKey);
  const { raise } = useAlerts();
  const [renaming, setRenaming] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const index = columns.findIndex((candidate) => candidate.id === column.id);
  const custom = column.kind === "CUSTOM";

  function shift(by: number) {
    update.mutate(
      { id: column.id, body: { position: index + by } },
      { onError: () => raise(t("crm.columns.moveFailed")) },
    );
  }

  function chooseQ() {
    if (startsQ) return;
    changeQ.mutate(column.id, { onError: () => raise(t("crm.columns.qFailed")) });
  }

  function markSuccess(success: boolean) {
    update.mutate(
      { id: column.id, body: { success } },
      { onError: () => raise(t("crm.columns.successFailed")) },
    );
  }

  function recolor(color: OptionColor) {
    if (color === column.color) return;
    update.mutate(
      { id: column.id, body: { color } },
      { onError: () => raise(t("crm.columns.recolorFailed")) },
    );
  }

  async function confirmDelete() {
    try {
      await remove.mutateAsync(column.id);
      setConfirming(false);
    } catch {
      setConfirming(false);
      raise(t("crm.columns.deleteFailed"));
    }
  }

  const description = leadCount > 0
    ? `${t("crm.columns.deleteLeadCount")} ${leadCount}. ${t("crm.columns.deleteMovesLeads")}`
    : t("crm.columns.deleteEmpty");

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-6 shrink-0"
            aria-label={`${t("crm.columns.actions")}: ${leadColumnLabel(column)}`}
          >
            <MoreHorizontal aria-hidden className="size-3" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {capabilities.update ? (
            <DropdownMenuItem onSelect={() => setRenaming(true)}>
              {t("crm.columns.rename")}
            </DropdownMenuItem>
          ) : null}
          {capabilities.update ? (
            <DropdownMenuCheckboxItem checked={startsQ} onSelect={(event) => { event.preventDefault(); chooseQ(); }}>
              {t("crm.columns.qFrom")}
            </DropdownMenuCheckboxItem>
          ) : null}
          {custom && capabilities.update ? (
            <>
              <DropdownMenuCheckboxItem checked={column.success === true} onSelect={(event) => { event.preventDefault(); markSuccess(column.success !== true); }}>
                {t("crm.columns.success")}
              </DropdownMenuCheckboxItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>{t("crm.columns.color")}</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuRadioGroup value={column.color} onValueChange={(color) => recolor(color as OptionColor)}>
                    {OPTION_COLORS.map((color) => (
                      <DropdownMenuRadioItem key={color} value={color}>
                        <OptionSwatch color={color} />
                        {t(`crm.fields.color.${color}`)}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuItem disabled={index <= 0} onSelect={() => shift(-1)}>
                {t("crm.columns.moveLeft")}
              </DropdownMenuItem>
              <DropdownMenuItem disabled={index >= columns.length - 1} onSelect={() => shift(1)}>
                {t("crm.columns.moveRight")}
              </DropdownMenuItem>
            </>
          ) : null}
          {custom && capabilities.delete ? (
            <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>
              {t("crm.columns.delete")}
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      {renaming ? (
        <ColumnNameDialog
          boardKey={boardKey}
          columns={columns}
          column={column}
          onClose={() => setRenaming(false)}
        />
      ) : null}

      <ConfirmDialog
        open={confirming}
        title={t("crm.columns.deleteTitle")}
        description={description}
        confirmLabel={t("crm.columns.deleteConfirm")}
        pending={remove.isPending}
        onConfirm={() => void confirmDelete()}
        onClose={() => setConfirming(false)}
      />
    </>
  );
}
