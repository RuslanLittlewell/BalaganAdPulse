import { TARIFFS } from "@adpulse/access-policy";
import {
  onboardingProgress,
  usePlatformOrganizations,
  type PlatformOrganization,
} from "@/entities/platform-organization/index.js";
import {
  OrganizationActions,
  registrationLink,
} from "@/features/organization-admin/index.js";
import { tariffName } from "@/entities/tariff/index.js";
import { t } from "@/shared/config/index.js";
import {
  ariaSortOf,
  cn,
  formatCalendarDate,
  formatDateTime,
  useTableSort,
  type SortValue,
} from "@/shared/lib/index.js";
import { CopyButton, Loader, SortButton } from "@/shared/ui/index.js";

type SortableColumn =
  | "name"
  | "status"
  | "tariff"
  | "members"
  | "firstAdmin"
  | "onboarding"
  | "lastActive"
  | "createdAt";

const SORT_VALUES: Record<
  SortableColumn,
  (organization: PlatformOrganization) => SortValue
> = {
  name: (organization) => organization.name,
  status: (organization) => t(`platform.status.${organization.status}`),
  tariff: (organization) => TARIFFS.indexOf(organization.tariff),
  members: (organization) => organization.activeMembers,
  firstAdmin: (organization) => organization.firstAdmin?.email,
  onboarding: (organization) => onboardingProgress(organization.onboarding.steps).done,
  lastActive: (organization) =>
    organization.lastActiveAt ? Date.parse(organization.lastActiveAt) : null,
  createdAt: (organization) => Date.parse(organization.createdAt),
};

export function OrganizationTable() {
  const organizations = usePlatformOrganizations();
  const sorting = useTableSort(organizations.data ?? [], SORT_VALUES);

  if (organizations.isPending) return <Loader label={t("state.loading")} />;
  if (organizations.isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {t("platform.organizations.loadFailed")}
      </p>
    );
  }
  if (organizations.data.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("platform.organizations.empty")}
      </p>
    );
  }

  return (
    <table
      aria-label={t("platform.organizations.list")}
      className="w-full text-sm"
    >
      <thead className="text-left text-xs text-muted-foreground">
        <tr className="border-b">
          <SortableHeader
            column="name"
            label={t("platform.column.name")}
            sorting={sorting}
            className="pl-3"
          />
          <SortableHeader
            column="status"
            label={t("platform.column.status")}
            sorting={sorting}
          />
          <SortableHeader
            column="tariff"
            label={t("platform.column.tariff")}
            sorting={sorting}
          />
          <SortableHeader
            column="members"
            label={t("platform.column.members")}
            sorting={sorting}
            align="end"
          />
          <SortableHeader
            column="firstAdmin"
            label={t("platform.column.firstAdmin")}
            sorting={sorting}
            className="pl-3"
          />
          <SortableHeader
            column="onboarding"
            label={t("platform.column.onboarding")}
            sorting={sorting}
          />
          <SortableHeader
            column="lastActive"
            label={t("platform.column.lastActive")}
            sorting={sorting}
          />
          <SortableHeader
            column="createdAt"
            label={t("platform.column.createdAt")}
            sorting={sorting}
          />
          <th className="py-2 text-right font-medium">
            {t("platform.column.actions")}
          </th>
        </tr>
      </thead>
      <tbody>
        {sorting.rows.map((organization) => (
          <OrganizationRow key={organization.id} organization={organization} />
        ))}
      </tbody>
    </table>
  );
}

function SortableHeader({
  column,
  label,
  sorting,
  align,
  className,
}: {
  column: SortableColumn;
  label: string;
  sorting: ReturnType<
    typeof useTableSort<PlatformOrganization, SortableColumn>
  >;
  align?: "start" | "end";
  className?: string;
}) {
  const direction = sorting.directionOf(column);
  return (
    <th
      scope="col"
      aria-sort={ariaSortOf(direction)}
      className={cn("py-2 font-medium", className)}
    >
      <SortButton
        label={label}
        direction={direction}
        align={align}
        onSort={() => sorting.toggle(column)}
      />
    </th>
  );
}

function OrganizationRow({
  organization,
}: {
  organization: PlatformOrganization;
}) {
  return (
    <tr className="border-b align-middle" data-status={organization.status}>
      <th
        scope="row"
        className={cn(
          "border-l-4 py-2 pl-2 text-left font-medium",
          organization.status === "ACTIVE"
            ? "border-l-emerald-500"
            : "border-l-red-500",
        )}
      >
        <span className="flex flex-col">
          <span>{organization.name}</span>
          <span className="text-xs font-normal text-muted-foreground">
            {organization.slug}
          </span>
        </span>
      </th>
      <td className="py-2">
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-xs font-medium",
            organization.status === "ACTIVE"
              ? "bg-primary/10 text-primary"
              : "bg-destructive/10 text-destructive",
          )}
        >
          {t(`platform.status.${organization.status}`)}
        </span>
      </td>
      <td className="py-2" data-tariff={organization.tariff}>
        <span className="flex flex-col">
          <span>{tariffName(organization.tariff)}</span>
          {organization.trialEndsAt && (
            <span className="text-xs text-muted-foreground">
              {t("tariff.trial.until")} {formatCalendarDate(organization.trialEndsAt)}
            </span>
          )}
        </span>
      </td>
      <td className="py-2 text-right tabular-nums">
        {organization.activeMembers}
      </td>
      <td className="py-2 pl-3">
        <FirstAdmin organization={organization} />
      </td>
      <td className="py-2">
        <OnboardingTracker organization={organization} />
      </td>
      <td className="py-2 whitespace-nowrap text-muted-foreground">
        {organization.lastActiveAt ? formatDateTime(organization.lastActiveAt) : "—"}
      </td>
      <td className="py-2 text-muted-foreground">
        {formatCalendarDate(organization.createdAt)}
      </td>
      <td className="py-2">
        <OrganizationActions organization={organization} />
      </td>
    </tr>
  );
}

function OnboardingTracker({ organization }: { organization: PlatformOrganization }) {
  const { steps } = organization.onboarding;
  const progress = onboardingProgress(steps);
  return (
    <span
      className="flex flex-col gap-1"
      title={steps
        .map((step) => `${step.done ? "✓" : "○"} ${t(`onboarding.step.${step.key}`)}`)
        .join("\n")}
    >
      <span
        className={cn("tabular-nums", progress.complete && "text-primary")}
      >
        {progress.done} {t("onboarding.of")} {progress.total}
      </span>
      <span className="flex gap-0.5" aria-hidden="true">
        {steps.map((step) => (
          <span
            key={step.key}
            className={cn(
              "h-1 w-3 rounded-full",
              step.done ? "bg-primary" : "bg-muted",
            )}
          />
        ))}
      </span>
    </span>
  );
}

function FirstAdmin({ organization }: { organization: PlatformOrganization }) {
  const firstAdmin = organization.firstAdmin;
  if (!firstAdmin)
    return (
      <span className="text-muted-foreground">
        {t("platform.firstAdmin.none")}
      </span>
    );
  return (
    <span className="flex items-center gap-2">
      <span className="flex flex-col">
        <span>{firstAdmin.email}</span>
        <span className="text-xs text-muted-foreground">
          {t(`platform.firstAdmin.${firstAdmin.state}`)}
        </span>
      </span>
      {firstAdmin.registrationUrl && (
        <CopyButton
          value={registrationLink(firstAdmin.registrationUrl)}
          label={t("platform.copyLink")}
        />
      )}
    </span>
  );
}
