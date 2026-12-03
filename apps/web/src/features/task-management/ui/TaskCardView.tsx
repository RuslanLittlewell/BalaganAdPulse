import type React from "react";
import type { CSSProperties, Ref, SyntheticEvent } from "react";
import type { DraggableAttributes, DraggableSyntheticListeners } from "@dnd-kit/core";
import { Archive, CalendarClock, GripVertical, ListChecks, Paperclip, Phone, Repeat } from "lucide-react";
import { timeRange, type Task } from "@/entities/task/index.js";
import type { Membership } from "@/entities/membership/index.js";
import { ProjectAvatar, type Project } from "@/entities/project/index.js";
import { t } from "@/shared/config/index.js";
import { cn } from "@/shared/lib/index.js";
import { TaskParticipants } from "./TaskParticipants.js";
import { TaskDoneCheck } from "./TaskDoneCheck.js";

export interface TaskCardDrag {
  attributes: DraggableAttributes;
  listeners: DraggableSyntheticListeners;
}

export interface TaskCardViewProps {
  task: Task;
  project?: Project;
  people?: readonly Membership[];
  drag?: TaskCardDrag;
  placeholder?: boolean;
  showColumn?: boolean;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<HTMLElement>;
  onOpen?: (task: Task) => void;
  onToggleDone?: (task: Task) => void;
  onApprove?: (task: Task) => void;
}

function keepToItself(event: SyntheticEvent) {
  event.stopPropagation();
}

const PRIORITY_TONE: Record<Task["priority"], string> = {
  LOW: "bg-muted text-muted-foreground",
  MEDIUM: "bg-muted text-muted-foreground",
  HIGH: "bg-amber-500/10 text-amber-800 dark:text-amber-300",
  URGENT: "bg-destructive/10 text-destructive",
};

function shortDay(iso: string): string {
  const [, month, day] = iso.split("-");
  return `${day}.${month}`;
}

const PRIORITY_BAR: Record<Task["priority"], string> = {
  LOW: "bg-border",
  MEDIUM: "bg-sky-400",
  HIGH: "bg-amber-400",
  URGENT: "bg-red-500",
};

export function TaskCardView({
  task, project, people = [], drag, placeholder = false, showColumn = false, className, style, ref, onOpen, onToggleDone, onApprove,
}: TaskCardViewProps) {
  const attachments = task.imageIds.length;
  const ticked = task.checklist.filter((item) => item.done).length;

  const { onKeyDown: startKeyboardDrag, ...pointerListeners } = drag?.listeners ?? {};
  const onHandleKeyDown = startKeyboardDrag as React.KeyboardEventHandler<HTMLButtonElement> | undefined;

  function open() {
    onOpen?.(task);
  }

  return (
    <article
      ref={ref}
      style={style}
      className={cn(
        "group relative flex shrink-0 flex-col overflow-hidden rounded-xl border border-border bg-card/50",
        "py-2 pl-5 pr-2 text-left",
        "shadow-sm transition-[border-color,box-shadow,opacity] hover:border-border hover:shadow-md",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
        onOpen && "cursor-pointer",
        placeholder && "border-dashed opacity-40 shadow-none",
        className,
      )}
      data-testid={`task-card-${task.id}`}
      data-draggable={drag ? "true" : undefined}
      data-placeholder={placeholder ? "true" : undefined}
      role={onOpen ? "button" : undefined}
      tabIndex={onOpen ? 0 : undefined}
      aria-label={onOpen ? `${t("tasks.open")}: ${task.title}` : undefined}
      onClick={open}
      onKeyDown={(event) => {
        if (!onOpen || (event.key !== "Enter" && event.key !== " ")) return;
        event.preventDefault();
        open();
      }}
      {...(drag ? pointerListeners : {})}
    >
      <span
        aria-hidden
        className={cn(
          "absolute inset-y-0 left-0 w-1 transition-opacity group-hover:opacity-0",
          PRIORITY_BAR[task.priority],
        )}
      />

      {drag ? (
        <button
          type="button"
          aria-label={t("tasks.drag")}
          data-testid={`task-drag-${task.id}`}
          className={cn(
            "absolute inset-y-0 left-0 grid w-4 place-items-center text-muted-foreground",
            "opacity-0 transition-opacity hover:bg-muted focus-visible:opacity-100 group-hover:opacity-100",
          )}
          onClick={(event) => event.stopPropagation()}
          onKeyDown={onHandleKeyDown}
          {...drag.attributes}
        >
          <GripVertical aria-hidden className="size-3" />
        </button>
      ) : null}

      <div
        className="flex items-start justify-between gap-2"
        data-testid={`task-header-${task.id}`}
      >
        <span className="flex min-w-0 items-start gap-2">
          <h3 className="min-w-0 line-clamp-3 text-sm font-medium leading-snug">{task.title}</h3>
        </span>
        <span className="grid shrink-0 items-start justify-items-end">
          <span
            data-testid={`task-priority-${task.id}`}
            data-priority={task.priority}
            className={cn(
              "col-start-1 row-start-1 rounded-md px-1 py-0.5 text-2xs font-medium leading-tight transition-opacity",
              PRIORITY_TONE[task.priority],
              onToggleDone && "group-hover:opacity-0 group-focus-within:opacity-0",
            )}
          >
            {t(`tasks.priority.${task.priority}`)}
          </span>
          {onToggleDone ? (
            <span className="col-start-1 row-start-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
              <TaskDoneCheck task={task} onToggle={onToggleDone} />
            </span>
          ) : null}
        </span>
      </div>

      {showColumn || task.dueDate || task.checklist.length > 0 || attachments > 0 ? (
        <div className="mt-2 flex flex-wrap items-center gap-1">
          {showColumn ? (
            <span className="inline-flex items-center rounded-md bg-muted px-1 py-0.5 text-2xs text-muted-foreground">
              {t(`tasks.column.${task.column}`)}
            </span>
          ) : null}
          {task.dueDate ? (
            <span
              className="inline-flex items-center gap-1 rounded-md bg-muted px-1 py-0.5 text-2xs text-muted-foreground"
              data-testid={`task-due-${task.id}`}
            >
              <CalendarClock aria-hidden className="size-2" />
              {shortDay(task.dueDate)}
              {task.dueTime ? ` ${timeRange(task)}` : ""}
              {task.repeatEvery === "NONE" ? null : (
                <Repeat aria-hidden={false} aria-label={t("tasks.repeats")} className="size-2" />
              )}
              {task.isCall ? <Phone aria-hidden={false} aria-label={t("tasks.call")} className="size-2" /> : null}
            </span>
          ) : null}

          {task.checklist.length > 0 ? (
            <span
              className="inline-flex items-center gap-1 rounded-md bg-muted px-1 py-0.5 text-2xs text-muted-foreground"
              data-testid={`task-checklist-${task.id}`}
            >
              <ListChecks aria-hidden className="size-2" />
              {`${ticked}/${task.checklist.length}`}
            </span>
          ) : null}
        </div>
      ) : null}

      {attachments > 0 ? (
        <div className="mt-2">
          <span
            className="inline-flex items-center gap-1 rounded-md bg-muted px-1 py-0.5 text-2xs text-muted-foreground"
            data-testid={`task-attachments-${task.id}`}
            aria-label={`${t("tasks.attachments.count")}: ${attachments}`}
          >
            <Paperclip aria-hidden className="size-2" />
            {attachments}
          </span>
        </div>
      ) : null}

      <span aria-hidden className="min-h-2 flex-1" />

      <footer className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
        <span className="flex min-w-0 flex-col">
          <span className="flex min-w-0 items-center gap-1" data-testid={`task-project-${task.id}`}>
            {project ? <ProjectAvatar project={project} size="sm" /> : null}
            <span className="truncate text-2xs text-muted-foreground">
              {project?.name ?? t("tasks.noProject")}
            </span>
          </span>
        </span>

        <span className="flex shrink-0 items-center gap-1">
          {onApprove && task.column === "DONE" ? (
            <button
              type="button"
              data-testid={`task-approve-${task.id}`}
              aria-label={`${t("tasks.approve")}: ${task.title}`}
              title={t("tasks.approve")}
              className={cn(
                "rounded-md p-1 text-muted-foreground transition-colors",
                "hover:bg-muted hover:text-foreground",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              )}
              onClick={(event) => { event.stopPropagation(); onApprove(task); }}
              onKeyDown={keepToItself}
              onPointerDown={keepToItself}
              onMouseDown={keepToItself}
            >
              <Archive aria-hidden className="size-3" />
            </button>
          ) : null}
          <TaskParticipants task={task} people={people} />
        </span>
      </footer>
    </article>
  );
}
