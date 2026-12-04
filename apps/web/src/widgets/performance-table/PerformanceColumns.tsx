import { useState } from "react";
import { Columns3Icon } from "lucide-react";
import {
  Button,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  MenuSearch,
  MenuSearchEmpty,
  matchesSearch,
} from "@/shared/ui/index.js";
import { t } from "@/shared/config/index.js";
import { useTableColumns, type TableColumnsOptions } from "./columnLayout.js";

export function PerformanceColumns(options: TableColumnsOptions) {
  const layout = useTableColumns(options);
  const [query, setQuery] = useState("");
  const found = layout.choices
    .map((section) => ({
      ...section,
      columns: section.columns.filter((column) => matchesSearch(column.label, query)),
    }))
    .filter((section) => section.columns.length > 0);

  return (
    <DropdownMenu onOpenChange={(open) => { if (!open) setQuery(""); }}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" title={t("table.columns")}>
          <Columns3Icon aria-hidden />
          {t("table.columnsButton")}
          <span className="tabular-nums text-muted-foreground">{layout.shown.length}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-96 overflow-y-auto">
        <MenuSearch value={query} onChange={setQuery} />
        <DropdownMenuLabel>{t("table.columns")}</DropdownMenuLabel>
        <p className="px-2 pb-2 text-xs text-muted-foreground">
          {t("table.minimumColumns")}
        </p>
        {found.map((section) => (
          <DropdownMenuGroup key={section.group ?? "ungrouped"}>
            {section.group !== null && (
              <DropdownMenuLabel className="pt-2 text-xs font-normal text-muted-foreground">
                {t(`table.group.${section.group}`)}
              </DropdownMenuLabel>
            )}
            {section.columns.map((column) => (
              <DropdownMenuCheckboxItem
                key={column.id}
                checked={layout.isShown(column.id)}
                disabled={layout.isLastShown(column.id)}
                onSelect={(event) => event.preventDefault()}
                onCheckedChange={() => layout.toggle(column.id)}
              >
                {column.label}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuGroup>
        ))}
        {found.length === 0 ? <MenuSearchEmpty /> : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
