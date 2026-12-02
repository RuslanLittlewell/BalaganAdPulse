import { MaximizeIcon, Share2Icon } from "lucide-react";
import { t } from "@/shared/config/index.js";
import { Button, Switch, ToolbarDivider } from "@/shared/ui/index.js";
import type { Project } from "../../api/api.js";

export interface ProjectHeaderProps {
  project: Project;
  clientName: string;
  onKpiTrackedChange?: (tracked: boolean) => void;
  kpiTrackedPending?: boolean;
  onPreview?: () => void;
  onShare?: () => void;
  showKpi?: boolean;
}

export function ProjectHeader({
  project, clientName, onKpiTrackedChange, kpiTrackedPending = false, onPreview, onShare, showKpi = true,
}: ProjectHeaderProps) {
  return (
    <header className="flex min-h-13 flex-wrap items-center gap-x-4 gap-y-2">
      <div className="grid min-w-0">
        <h1 className="truncate text-2xl font-semibold">{project.name}</h1>
        <p className="truncate text-sm text-muted-foreground">{clientName}</p>
      </div>
      <div className="ml-auto flex shrink-0 flex-wrap items-center gap-3">
          {onShare ? (
            <Button type="button" variant="outline" size="sm" className="border-border bg-transparent shadow-none hover:bg-transparent dark:border-border dark:bg-transparent dark:hover:bg-transparent" onClick={onShare}>
              <Share2Icon aria-hidden />
              {t("share.open")}
            </Button>
          ) : null}
          {onPreview ? (
            <Button type="button" variant="outline" size="sm" className="border-border bg-transparent shadow-none hover:bg-transparent dark:border-border dark:bg-transparent dark:hover:bg-transparent" onClick={onPreview}>
              <MaximizeIcon aria-hidden />
              {t("preview.enter")}
            </Button>
          ) : null}
        {onShare || onPreview ? <ToolbarDivider /> : null}
        {showKpi ? <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <Switch
            checked={project.kpiTracked !== false}
            disabled={onKpiTrackedChange === undefined || kpiTrackedPending}
            aria-label={t("project.kpiTracked")}
            onCheckedChange={onKpiTrackedChange}
          />
          {t("project.kpiTracked")}
        </label> : null}
      </div>
    </header>
  );
}
