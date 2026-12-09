import { memo } from "react";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "../ui/context-menu.js";
import { RubberSegment } from "../RubberSegment/RubberSegment.js";
import WarmTooltip from "../WarmTooltip/WarmTooltip.js";

export interface TabItem {
  id: string;
  label: string;
  hint?: string;
  onEdit?: () => void;
}

export interface TabsProps {
  items: TabItem[];
  activeId?: string;
  onSelect: (id: string) => void;
  ariaLabel: string;
  editLabel?: string;
  className?: string;
}

export const HINT_DELAY_MS = 1000;

function TabLabel({ item, editLabel }: { item: TabItem; editLabel: string }) {
  const text = item.hint ? (
    <WarmTooltip content={item.hint} delay={HINT_DELAY_MS} side="bottom">
      <span>{item.label}</span>
    </WarmTooltip>
  ) : item.label;
  if (!item.onEdit) return <>{text}</>;
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <span>{text}</span>
      </ContextMenuTrigger>
      <ContextMenuContent
        onPointerDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <ContextMenuItem onSelect={item.onEdit}>{editLabel}</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

export const Tabs = memo(function Tabs({ items, activeId, onSelect, ariaLabel, editLabel = "", className }: TabsProps) {
  return (
    <RubberSegment
      items={items.map((item) => ({
        value: item.id,
        label: item.hint || item.onEdit ? <TabLabel item={item} editLabel={editLabel} /> : item.label,
      }))}
      value={activeId}
      onChange={(value) => onSelect(value)}
      trackColor="var(--muted)"
      thumbColor="var(--primary)"
      textColor="var(--muted-foreground)"
      activeTextColor="var(--primary-foreground)"
      aria-label={ariaLabel}
      className={className}
    />
  );
});
