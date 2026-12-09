import { useState } from "react";
import { ChevronRightIcon } from "lucide-react";
import { TARIFFS } from "@adpulse/access-policy";
import {
  onboardingProgress,
  stepTone,
  type StepTone,
  useOrganizationMembers,
  usePlatformOrganizations,
  type PlatformOrganization,
} from "@/entities/platform-organization/index.js";
import {
  OrganizationActions,
  registrationLink,
} from "@/features/organization-admin/index.js";
import { tariffName } from "@/entities/tariff/index.js";
import { t, type MessageKey } from "@/shared/config/index.js";
import {
  ariaSortOf,
  cn,
  formatCalendarDate,
  formatDateTime,
  useTableSort,
  type SortValue,
} from "@/shared/lib/index.js";
import { CopyButton, Loader, SortButton } from "@/shared/ui/index.js";
import WarmTooltip from "@/shared/ui/WarmTooltip/WarmTooltip.js";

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
          <OrganizationRows key={organization.id} organization={organization} />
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

const COLUMN_COUNT = 9;

function OrganizationRows({ organization }: { organization: PlatformOrganization }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <OrganizationRow organization={organization} expanded={expanded} onToggle={() => setExpanded((open) => !open)} />
      {expanded && (
        <tr className="border-b bg-muted/30" data-members-of={organization.id}>
          <td colSpan={COLUMN_COUNT} className="py-2 pl-9 pr-3">
            <OrganizationMembers organizationId={organization.id} />
          </td>
        </tr>
      )}
    </>
  );
}

function OrganizationMembers({ organizationId }: { organizationId: string }) {
  const members = useOrganizationMembers(organizationId, true);
  if (members.isPending) return <Loader />;
  if (members.isError) return <p className="text-sm text-destructive">{t("platform.members.error")}</p>;
  if (members.data.length === 0) return <p className="text-sm text-muted-foreground">{t("platform.members.empty")}</p>;
  return (
    <ul aria-label={t("platform.members.list")} className="flex flex-col gap-1 text-sm">
      {members.data.map((member) => (
        <li key={member.membershipId} className="grid grid-cols-[minmax(0,2fr)_minmax(0,2fr)_9rem_6rem_6rem_9rem] items-center gap-3">
          <span className="truncate font-medium">{member.name}</span>
          <span className="truncate text-muted-foreground">{member.email ?? member.login ?? "—"}</span>
          <span>{t(`role.${member.role}` as MessageKey)}</span>
          <span className={cn("text-xs", member.status === "ACTIVE" ? "text-muted-foreground" : "text-destructive")}>
            {t(`platform.members.status.${member.status}` as MessageKey)}
          </span>
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span
              aria-hidden
              className={cn("size-2 rounded-full", member.telegramLinked ? "bg-emerald-500" : "bg-destructive")}
            />
            Telegram
          </span>
          <span className="text-xs text-muted-foreground">
            {member.lastActiveAt ? formatDateTime(member.lastActiveAt) : "—"}
          </span>
        </li>
      ))}
    </ul>
  );
}

function OrganizationRow({
  organization,
  expanded,
  onToggle,
}: {
  organization: PlatformOrganization;
  expanded: boolean;
  onToggle: () => void;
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
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={organization.name}
          onClick={onToggle}
          className="flex w-full items-center gap-1.5 text-left"
        >
          <ChevronRightIcon
            aria-hidden
            className={cn("size-3 shrink-0 text-muted-foreground transition-transform", expanded && "rotate-90")}
          />
          <span className="flex flex-col">
            <span>{organization.name}</span>
            <span className="text-xs font-normal text-muted-foreground">
              {organization.slug}
            </span>
          </span>
        </button>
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

const TONE_CLASS: Readonly<Record<StepTone, string>> = {
  red: "bg-destructive",
  green: "bg-emerald-500",
  orange: "bg-orange-500",
  gray: "bg-zinc-500",
  open: "bg-muted",
};

function StepLine({ step }: { step: PlatformOrganization["onboarding"]["steps"][number] }) {
  const reminded = step.remindedAt
    ? `: ${t("platform.onboarding.reminded")} ${formatDateTime(step.remindedAt)} (${step.reminders})`
    : "";
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <span aria-hidden className={cn("size-2 shrink-0 rounded-full", TONE_CLASS[stepTone(step)])} />
      <span>{t(`onboarding.step.${step.key}`)}{reminded}</span>
    </span>
  );
}

function OnboardingTracker({ organization }: { organization: PlatformOrganization }) {
  const { steps } = organization.onboarding;
  const progress = onboardingProgress(steps);
  return (
    <WarmTooltip
      side="bottom"
      delay={0}
      content={<span className="flex flex-col gap-1">{steps.map((step) => <StepLine key={step.key} step={step} />)}</span>}
    >
      <span className="flex flex-col gap-1">
        <span
          className={cn("tabular-nums", progress.complete && "text-primary")}
        >
          {progress.done} {t("onboarding.of")} {progress.total}
        </span>
        <span className="flex gap-0.5" aria-hidden="true">
          {steps.map((step) => (
            <span
              key={step.key}
              className={cn("h-1 w-3 rounded-full", TONE_CLASS[stepTone(step)])}
            />
          ))}
        </span>
      </span>
    </WarmTooltip>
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
