import { memo } from "react";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "../ui/context-menu.js";
import { RubberSegment } from "../RubberSegment/RubberSegment.js";
import WarmTooltip from "../WarmTooltip/WarmTooltip.js";

export interface TabItem {
  id: string;
  label: string;
  hint?: string;
  note?: string;
  onEdit?: () => void;
  onReconnect?: () => void;
}

export interface TabsProps {
  items: TabItem[];
  activeId?: string;
  onSelect: (id: string) => void;
  ariaLabel: string;
  editLabel?: string;
  reconnectLabel?: string;
  className?: string;
}

export const HINT_DELAY_MS = 1000;

function TabLabel({ item, editLabel, reconnectLabel }: { item: TabItem; editLabel: string; reconnectLabel: string }) {
  const shown = item.note ? (
    <>
      {item.label}
      <span className="ml-1.5 text-[10px] font-normal uppercase opacity-70">{item.note}</span>
    </>
  ) : item.label;
  const text = item.hint ? (
    <WarmTooltip content={item.hint} delay={HINT_DELAY_MS} side="bottom">
      <span>{shown}</span>
    </WarmTooltip>
  ) : shown;
  if (!item.onEdit && !item.onReconnect) return <>{text}</>;
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <span>{text}</span>
      </ContextMenuTrigger>
      <ContextMenuContent
        onPointerDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.stopPropagation()}
      >
        {item.onEdit && <ContextMenuItem onSelect={item.onEdit}>{editLabel}</ContextMenuItem>}
        {item.onReconnect && <ContextMenuItem onSelect={item.onReconnect}>{reconnectLabel}</ContextMenuItem>}
      </ContextMenuContent>
    </ContextMenu>
  );
}

export const Tabs = memo(function Tabs({ items, activeId, onSelect, ariaLabel, editLabel = "", reconnectLabel = "", className }: TabsProps) {
  return (
    <RubberSegment
      items={items.map((item) => ({
        value: item.id,
        label: item.hint || item.note || item.onEdit || item.onReconnect
          ? <TabLabel item={item} editLabel={editLabel} reconnectLabel={reconnectLabel} />
          : item.label,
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
