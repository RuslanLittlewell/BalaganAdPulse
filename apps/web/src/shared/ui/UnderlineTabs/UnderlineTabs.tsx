import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/shared/lib/utils.js";

export interface UnderlineTabItem {
  id: string;
  label: string;
  icon?: ReactNode;
  count?: number;
}

export interface UnderlineTabsProps {
  items: readonly UnderlineTabItem[];
  activeId?: string;
  onSelect: (id: string) => void;
  ariaLabel: string;
  className?: string;
}

interface Bar {
  left: number;
  width: number;
}

export function UnderlineTabs({ items, activeId, onSelect, ariaLabel, className }: UnderlineTabsProps) {
  const list = useRef<HTMLDivElement>(null);
  const tabs = useRef(new Map<string, HTMLButtonElement>());
  const [bar, setBar] = useState<Bar | null>(null);
  const [settled, setSettled] = useState(false);

  useLayoutEffect(() => {
    const measure = () => {
      const tab = activeId ? tabs.current.get(activeId) : undefined;
      const track = list.current;
      if (!tab || !track) {
        setBar(null);
        return;
      }
      const left = tab.getBoundingClientRect().left - track.getBoundingClientRect().left;
      setBar((current) => (current && current.left === left && current.width === tab.offsetWidth ? current : { left, width: tab.offsetWidth }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (list.current) observer.observe(list.current);
    for (const tab of tabs.current.values()) observer.observe(tab);
    return () => observer.disconnect();
  }, [activeId, items]);

  useLayoutEffect(() => {
    if (bar === null || settled) return;
    const frame = requestAnimationFrame(() => setSettled(true));
    return () => cancelAnimationFrame(frame);
  }, [bar, settled]);

  return (
    <div ref={list} role="tablist" aria-label={ariaLabel} className={cn("relative flex items-center gap-6 border-b border-border", className)}>
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            ref={(node) => {
              if (node) tabs.current.set(item.id, node);
              else tabs.current.delete(item.id);
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(item.id)}
            className={cn(
              "flex items-center gap-2 px-1 pb-3 pt-1 text-base outline-none transition-colors",
              "focus-visible:ring-2 focus-visible:ring-ring",
              active ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {item.icon ? <span aria-hidden className="grid place-items-center [&_svg]:size-4">{item.icon}</span> : null}
            {item.label}
            {item.count !== undefined ? (
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                {item.count}
              </span>
            ) : null}
          </button>
        );
      })}
      {bar ? (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute -bottom-px left-0 h-0.5 rounded-full bg-primary",
            settled && "transition-[transform,width] duration-300 ease-out motion-reduce:transition-none",
          )}
          style={{ width: bar.width, transform: `translateX(${bar.left}px)` }}
        />
      ) : null}
    </div>
  );
}
