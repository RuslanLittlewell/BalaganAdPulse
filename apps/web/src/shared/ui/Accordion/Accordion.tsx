import type { ReactNode } from "react";
import { Accordion as AccordionPrimitive } from "radix-ui";
import { ChevronDownIcon } from "lucide-react";
import { cn } from "@/shared/lib/utils";

export interface AccordionProps {
  defaultOpen?: string[];
  children: ReactNode;
  className?: string;
}

export function Accordion({ defaultOpen = [], children, className }: AccordionProps) {
  return (
    <AccordionPrimitive.Root type="multiple" defaultValue={defaultOpen} className={cn("flex flex-col gap-2", className)}>
      {children}
    </AccordionPrimitive.Root>
  );
}

export interface AccordionItemProps {
  value: string;
  title: string;
  hint?: string;
  children: ReactNode;
}

export function AccordionItem({ value, title, hint, children }: AccordionItemProps) {
  return (
    <AccordionPrimitive.Item value={value} className="rounded-md border border-border">
      <AccordionPrimitive.Header className="flex">
        <AccordionPrimitive.Trigger className="group flex flex-1 items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="min-w-0 flex-1 truncate">{title}</span>
          {hint ? <span className="text-xs font-normal text-muted-foreground">{hint}</span> : null}
          <ChevronDownIcon aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
        </AccordionPrimitive.Trigger>
      </AccordionPrimitive.Header>
      <AccordionPrimitive.Content className="px-3 pb-3 pt-1">{children}</AccordionPrimitive.Content>
    </AccordionPrimitive.Item>
  );
}
