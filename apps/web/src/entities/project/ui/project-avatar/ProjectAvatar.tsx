import type { Project } from "../../api/api.js";

const SIZES = { sm: "size-6", md: "size-8", lg: "size-11", xl: "size-28" } as const;

const LETTER_SIZES = { sm: "text-xs", md: "text-sm", lg: "text-lg", xl: "text-3xl" } as const;

export interface ProjectAvatarProps {
  project: Project;
  size?: keyof typeof SIZES;
}

export function ProjectAvatar({ project, size = "md" }: ProjectAvatarProps) {
  if (!project.image) {
    return (
      <span
        aria-hidden="true"
        className={`${SIZES[size]} ${LETTER_SIZES[size]} grid shrink-0 place-items-center rounded-md bg-muted font-semibold uppercase text-muted-foreground`}
      >
        {project.name.trim().charAt(0) || "?"}
      </span>
    );
  }

  return (
    <img
      className={`${SIZES[size]} shrink-0 rounded-md object-cover`}
      src={project.image}
      alt={project.name}
    />
  );
}
