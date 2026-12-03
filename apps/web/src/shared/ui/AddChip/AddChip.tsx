import { PlusIcon } from "lucide-react";
import { cn } from "@/shared/lib/index.js";
import { Button } from "../Button/Button.js";

export interface AddChipProps {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}

export function AddChip({ label, onClick, disabled = false, className }: AddChipProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={cn(
        "h-9 rounded-md border-[1.5px] border-dashed border-border bg-transparent text-muted-foreground hover:border-primary/40 hover:bg-transparent hover:text-primary",
        className,
      )}
      disabled={disabled}
      onClick={onClick}
    >
      <PlusIcon aria-hidden />
      {label}
    </Button>
  );
}
