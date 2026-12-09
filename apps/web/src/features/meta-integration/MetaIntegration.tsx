import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PlusIcon } from "lucide-react";
import { ApiError, formatDateTime, http } from "@/shared/lib/index.js";
import { t } from "@/shared/config/index.js";
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Hint,
  ProviderLogo,
  SourceChip,
  Switch,
  TextField,
  type IntegrationProvider,
  type SourceHealthView,
} from "@/shared/ui/index.js";
import { useCan } from "@/features/permissions/index.js";
import { useAuth, useModuleEnabled } from "@/features/auth/index.js";
import { HINTS, useHint } from "@/features/hints/index.js";
import { LeadsSetupInfo } from "./LeadsSetupInfo.js";
import { SourceWarnings, type SourceWarning } from "./SourceWarnings.js";
import { AdConnectionCard, AdSignInReturn, adSignInFailureOf, GOOGLE_ADS, startAdSignIn, YANDEX_DIRECT } from "@/features/ad-sign-in/index.js";
import { AnalyticsReturn, SeoConnectionCard, SeoReturn, seoFailureOf, startAnalyticsSignIn, startSeoSignIn } from "@/features/seo-integration/index.js";
import { useSeoSites } from "@/entities/seo/index.js";
import { tariffRefusal } from "@/entities/tariff/index.js";

export interface Connection {
  id: string;
  provider: "META" | "GOOGLE" | "YANDEX";
  accountId: string;
  currency: string;
  timezone: string;
  status: "QUEUED" | "RUNNING" | "SUCCESS" | "ERROR" | "AUTH_REQUIRED";
  lastSuccessAt: string | null;
  lastError: string | null;
  nextDailyAt: string;
  leadsEnabled: boolean;
  leads: LeadImport;
  health: SourceHealthView;
}
interface LeadImport {
  status: "WAITING" | "OK" | "ACCESS_REQUIRED" | "ERROR";
  lastSuccessAt: string | null;
  lastError: string | null;
}

const PROVIDERS: readonly IntegrationProvider[] = ["META", "GOOGLE", "SEARCH_CONSOLE", "YANDEX", "TIKTOK", "GPT"];
const AVAILABLE: readonly IntegrationProvider[] = ["META", "GOOGLE", "SEARCH_CONSOLE", "YANDEX"];

const integrationsPath = (projectId: string) => `/projects/${projectId}/integrations`;
const integrationsKey = (projectId: string) => ["integrations", projectId];

const leadFailureText = (code: string | null) => {
  switch (code) {
    case null:
    case "TOKEN":
      return null;
    case "ACCESS":
      return t("meta.leads.error.access");
    default:
      return t("meta.leads.error.provider");
  }
};
const failureText = (code: unknown) => {
  switch (code) {
    case "TOKEN":
      return t("meta.error.token");
    case "CURRENCY":
      return t("meta.error.currency");
    case "CONFIGURATION":
      return t("meta.error.configuration");
    case "CONFLICT":
      return t("meta.error.conflict");
    default:
      return t("meta.error.provider");
  }
};
const failureOf = (error: unknown) => {
  const refusal = tariffRefusal(error);
  if (refusal) return refusal;
  if (error instanceof ApiError && error.status === 409) return t("meta.error.duplicate");
  const code = error instanceof ApiError
    ? (error.details[0] as { code?: string } | undefined)?.code
    : undefined;
  return failureText(code);
};

export interface SourceName {
  provider: string;
  accountId: string;
  name: string;
}

const sourceNamesKey = (projectId: string) => ["source-names", projectId];
const SOURCE_PROVIDERS: readonly string[] = ["META", "GOOGLE", "YANDEX"];
export const isNamedProvider = (provider: string) => SOURCE_PROVIDERS.includes(provider);

export function useSourceNames(projectId: string) {
  return useQuery({
    queryKey: sourceNamesKey(projectId),
    queryFn: ({ signal }) => http.get<SourceName[]>(`/projects/${projectId}/source-names`, { signal }),
  });
}

export function useRenameSource(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ provider, accountId, name }: SourceName) =>
      http.put<void>(`/projects/${projectId}/source-names/${provider}/${encodeURIComponent(accountId)}`, { name }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sourceNamesKey(projectId) }),
  });
}

export function useIntegrations(projectId: string, enabled = true) {
  return useQuery({
    queryKey: integrationsKey(projectId),
    queryFn: ({ signal }) => http.get<Connection[]>(integrationsPath(projectId), { signal }),
    enabled,
    refetchInterval: (query) =>
      (query.state.data ?? []).some((connection) => ["QUEUED", "RUNNING"].includes(connection.status))
        ? 2000
        : 60_000,
  });
}

function useRefreshOnImport(projectId: string, connections: Connection[] | undefined) {
  const queryClient = useQueryClient();
  const seen = useRef<Map<string, string | null> | null>(null);
  useEffect(() => {
    seen.current = null;
  }, [projectId]);
  useEffect(() => {
    if (connections == null) return;
    const previous = seen.current;
    const imported = previous != null && connections.some((connection) =>
      connection.lastSuccessAt != null
      && previous.has(connection.id)
      && previous.get(connection.id) !== connection.lastSuccessAt);
    if (imported) {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["projects", projectId] }),
        queryClient.invalidateQueries({ queryKey: ["campaigns"] }),
        queryClient.invalidateQueries({ queryKey: ["ad-sets"] }),
        queryClient.invalidateQueries({ queryKey: ["summary"] }),
      ]);
    }
    seen.current = new Map(connections.map((connection) => [connection.id, connection.lastSuccessAt]));
  }, [connections, projectId, queryClient]);
}

export interface ReconnectRequest {
  provider: string;
  accountId: string;
}

export interface DisconnectedSource extends ReconnectRequest {
  label: string;
}

function DisconnectedChip({ source, onReconnect }: { source: DisconnectedSource; onReconnect: () => void }) {
  return (
    <button
      type="button"
      title={t("source.reconnect")}
      onClick={onReconnect}
      className="flex h-9 items-center gap-2 rounded-md border border-dashed border-border bg-muted/30 px-3 text-sm font-medium text-muted-foreground outline-none hover:border-primary/40 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
    >
      <ProviderLogo provider={source.provider as IntegrationProvider} className="size-4 shrink-0 opacity-50 grayscale" />
      <span className="truncate">{source.label}</span>
      <span className="text-xs font-normal">{t("source.disconnected")}</span>
    </button>
  );
}

export function MetaIntegration({
  projectId,
  reconnect,
  onReconnectHandled,
  disconnected = [],
}: {
  projectId: string;
  reconnect?: ReconnectRequest | null;
  onReconnectHandled?: () => void;
  disconnected?: readonly DisconnectedSource[];
}) {
  const [asked, setAsked] = useState<ReconnectRequest | null>(null);
  const request = reconnect ?? asked;
  const allowed = useCan("update", "integration");
  const connections = useIntegrations(projectId, allowed);
  const sites = useSeoSites(allowed ? projectId : null);
  const [choosing, setChoosing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [signInFailure, setSignInFailure] = useState<string | null>(null);
  const [reconnectingMeta, setReconnectingMeta] = useState<string | null>(null);
  const [presetAccount, setPresetAccount] = useState<string | null>(null);
  useEffect(() => {
    if (!request || !connections.isSuccess) return;
    const existing = connections.data.find(
      (connection) => connection.provider === request.provider && connection.accountId === request.accountId,
    );
    if (request.provider === "META") {
      if (existing) setReconnectingMeta(existing.id);
      else setPresetAccount(request.accountId);
    } else if (request.provider === "GOOGLE" || request.provider === "YANDEX") {
      const network = request.provider === "GOOGLE" ? GOOGLE_ADS : YANDEX_DIRECT;
      setSignInFailure(null);
      startAdSignIn(network, projectId, existing?.id).catch((error: unknown) => setSignInFailure(adSignInFailureOf(network, error)));
    }
    setAsked(null);
    onReconnectHandled?.();
  }, [request, connections.isSuccess, connections.data, projectId, onReconnectHandled]);
  useRefreshOnImport(projectId, connections.data);
  const { role } = useAuth();
  const firstAccount = useHint(
    HINTS.projectsFirstAdAccount,
    (role === "ADMIN" || role === "MANAGER") && connections.isSuccess && connections.data.length === 0,
  );

  const warnings: SourceWarning[] = [
    ...(connections.data ?? []).filter((connection) => connection.health.state === "RED").map((connection) => ({
      key: connection.id,
      name: t(connection.provider === "META" ? "meta.title" : (connection.provider === "GOOGLE" ? GOOGLE_ADS : YANDEX_DIRECT).copy.title),
      reason: connection.health.reason,
      onReconnect: () => {
        if (connection.provider === "META") {
          setReconnectingMeta(connection.id);
          return;
        }
        const network = connection.provider === "GOOGLE" ? GOOGLE_ADS : YANDEX_DIRECT;
        setSignInFailure(null);
        startAdSignIn(network, projectId, connection.id).catch((error: unknown) => setSignInFailure(adSignInFailureOf(network, error)));
      },
    })),
    ...(sites.data ?? []).flatMap((site) => {
      const health = site.health.state === "RED" ? site.health : site.analyticsHealth?.state === "RED" ? site.analyticsHealth : null;
      if (!health) return [];
      return [{
        key: site.id,
        name: `${t("seo.title")} ${site.label}`,
        reason: health.reason,
        onReconnect: () => {
          setSignInFailure(null);
          const again = site.analytics ? startAnalyticsSignIn(projectId, site.id) : startSeoSignIn(projectId, site.id);
          again.catch((error: unknown) => setSignInFailure(seoFailureOf(error)));
        },
      }];
    }),
  ];

  if (!allowed) return null;
  return (
    <section className="flex flex-col gap-2" aria-label={t("source.title")}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-normal text-muted-foreground">{t("source.title")}</h2>
        {connections.isError && (
          <section className="flex items-center gap-2 rounded-lg border border-border glass-card p-3">
            <p role="alert" className="text-xs text-destructive">{t("meta.error.read")}</p>
            <Button variant="outline" size="sm" onClick={() => void connections.refetch()}>
              {t("state.retry")}
            </Button>
          </section>
        )}
        <AdSignInReturn network={GOOGLE_ADS} projectId={projectId} />
        <AdSignInReturn network={YANDEX_DIRECT} projectId={projectId} />
        <SeoReturn projectId={projectId} />
        <AnalyticsReturn projectId={projectId} />
        {signInFailure && (
          <section className="flex items-center gap-2 rounded-lg border border-border glass-card p-3">
            <p role="alert" className="text-xs text-destructive">{signInFailure}</p>
            <Button variant="outline" size="sm" onClick={() => setSignInFailure(null)}>
              {t("action.close")}
            </Button>
          </section>
        )}
        {(connections.data ?? []).map((connection) => connection.provider === "META"
          ? <MetaConnectionCard key={connection.id} projectId={projectId} connection={connection} />
          : <AdConnectionCard key={connection.id} network={connection.provider === "GOOGLE" ? GOOGLE_ADS : YANDEX_DIRECT} projectId={projectId} connection={connection} />)}
        {disconnected.map((source) => (
          <DisconnectedChip
            key={`${source.provider}:${source.accountId}`}
            source={source}
            onReconnect={() => setAsked({ provider: source.provider, accountId: source.accountId })}
          />
        ))}
        {(sites.data ?? []).map((site) => <SeoConnectionCard key={site.id} projectId={projectId} site={site} />)}
        <Hint
          open={firstAccount.open && !choosing && !adding}
          text={t("hint.projects.firstAdAccount")}
          onDismiss={firstAccount.dismiss}
        >
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-9 rounded-md border-[1.5px] border-dashed border-border bg-transparent text-muted-foreground hover:border-primary/40 hover:bg-transparent hover:text-primary"
            disabled={connections.isPending || connections.isError}
            onClick={() => setChoosing(true)}
          >
            <PlusIcon aria-hidden />
            {t("source.add")}
          </Button>
        </Hint>
        <ProviderDialog
          open={choosing}
          onClose={() => setChoosing(false)}
          onChoose={(provider) => {
            setChoosing(false);
            if (provider === "GOOGLE" || provider === "YANDEX") {
              const network = provider === "GOOGLE" ? GOOGLE_ADS : YANDEX_DIRECT;
              setSignInFailure(null);
              startAdSignIn(network, projectId).catch((error: unknown) => setSignInFailure(adSignInFailureOf(network, error)));
              return;
            }
            if (provider === "SEARCH_CONSOLE") {
              setSignInFailure(null);
              startSeoSignIn(projectId).catch((error: unknown) => setSignInFailure(seoFailureOf(error)));
              return;
            }
            setAdding(true);
          }}
        />
        {adding && <MetaConnectionForm projectId={projectId} onClose={() => setAdding(false)} />}
        {presetAccount && (
          <MetaConnectionForm projectId={projectId} presetAccountId={presetAccount} onClose={() => setPresetAccount(null)} />
        )}
        {reconnectingMeta && (
          <MetaConnectionForm
            projectId={projectId}
            connection={(connections.data ?? []).find((candidate) => candidate.id === reconnectingMeta)}
            onClose={() => setReconnectingMeta(null)}
          />
        )}
      </div>
      <SourceWarnings items={warnings} />
    </section>
  );
}

function ProviderDialog({
  open,
  onClose,
  onChoose,
}: {
  open: boolean;
  onClose: () => void;
  onChoose: (provider: IntegrationProvider) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value) onClose(); }}>
      <DialogContent className="h-auto">
        <DialogHeader>
          <DialogTitle>{t("integrations.choose")}</DialogTitle>
        </DialogHeader>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {PROVIDERS.map((provider) => {
            const available = AVAILABLE.includes(provider);
            return (
              <li key={provider}>
                <Button
                  type="button"
                  variant="outline"
                  className="aspect-square h-auto w-full flex-col gap-2 whitespace-normal p-2"
                  disabled={!available}
                  onClick={() => onChoose(provider)}
                >
                  <ProviderLogo provider={provider} className="size-8" />
                  <span className="flex flex-col items-center gap-0.5">
                    <span>{t(`integrations.provider.${provider}`)}</span>
                    {!available && <span className="text-xs text-muted-foreground">{t("integrations.soon")}</span>}
                  </span>
                </Button>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

function MetaConnectionCard({ projectId, connection }: { projectId: string; connection: Connection }) {
  const queryClient = useQueryClient();
  const path = `${integrationsPath(projectId)}/${connection.id}`;
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const busy = connection.status === "QUEUED" || connection.status === "RUNNING";
  const store = (saved: Connection) =>
    queryClient.setQueryData<Connection[]>(integrationsKey(projectId), (list) =>
      list?.map((item) => (item.id === saved.id ? saved : item)));
  const run = async (action: () => Promise<void>) => {
    setPending(true);
    setFailure(null);
    try {
      await action();
    } catch (error) {
      setFailure(failureOf(error));
    } finally {
      setPending(false);
    }
  };
  const leads = connection.leadsEnabled ? connection.leads : null;
  const leadFailure = leads && leadFailureText(leads.lastError);

  return (
    <>
      <SourceChip
        provider="META"
        name={t("meta.title")}
        health={connection.health}
        lastSuccessAt={connection.lastSuccessAt}
        leadsAt={leads?.lastSuccessAt ?? null}
        updating={pending || busy}
        message={failure ?? leadFailure}
        onRefresh={() => void run(async () => { store(await http.post<Connection>(`${path}/sync`, {})); })}
        refreshDisabled={pending}
        apiLabel={t("meta.api")}
        onApi={() => setEditing(true)}
        onReconnect={() => setEditing(true)}
      />
      {editing && (
        <MetaConnectionForm projectId={projectId} connection={connection} onClose={() => setEditing(false)} />
      )}
    </>
  );
}

function MetaConnectionForm({
  projectId,
  connection,
  presetAccountId,
  onClose,
}: {
  projectId: string;
  connection?: Connection;
  presetAccountId?: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [accountId, setAccountId] = useState(connection?.accountId ?? presetAccountId ?? "");
  const [token, setToken] = useState("");
  const tracksLeads = useModuleEnabled("CRM");
  const [leadsEnabled, setLeadsEnabled] = useState(connection?.leadsEnabled ?? false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const key = integrationsKey(projectId);
  const store = (saved: Connection) =>
    queryClient.setQueryData<Connection[]>(key, (list) =>
      list?.map((item) => (item.id === saved.id ? saved : item)));
  const switchLeads = async (enabled: boolean) => {
    setLeadsEnabled(enabled);
    if (!connection) return;
    setFailure(null);
    try {
      store(await http.patch<Connection>(`${integrationsPath(projectId)}/${connection.id}`, { leadsEnabled: enabled }));
    } catch (error) {
      setLeadsEnabled(!enabled);
      setFailure(failureOf(error));
    }
  };
  const run = async (action: () => Promise<void>) => {
    setPending(true);
    setFailure(null);
    try {
      await action();
      onClose();
    } catch (error) {
      setFailure(failureOf(error));
    } finally {
      setPending(false);
    }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const credentials = { accountId: accountId.trim(), token: token.trim() };
    setToken("");
    void run(async () => {
      if (connection) {
        store(await http.put<Connection>(`${integrationsPath(projectId)}/${connection.id}`, credentials));
      } else {
        const saved = await http.post<Connection>(`${integrationsPath(projectId)}/meta`, { ...credentials, leadsEnabled: tracksLeads && leadsEnabled });
        queryClient.setQueryData<Connection[]>(key, (list) => [...(list ?? []), saved]);
      }
    });
  };

  return (
    <Dialog open onOpenChange={(value) => { if (!value) onClose(); }}>
      <DialogContent className="h-auto">
        <DialogHeader>
          <DialogTitle>{t("meta.settings")}</DialogTitle>
        </DialogHeader>
        <form className="grid gap-3" onSubmit={submit}>
          <TextField
            label={t("meta.accountId")}
            value={accountId}
            onChange={(event) => setAccountId(event.target.value)}
            required
            pattern="(act_)?[0-9]{1,30}"
            autoComplete="off"
            placeholder="act_123456789"
            disabled={pending}
          />
          <TextField
            label={t("meta.token")}
            type="password"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            required
            maxLength={8192}
            autoComplete="new-password"
            disabled={pending}
          />
          {tracksLeads && (
            <div className="flex items-center gap-1">
              <label className="flex items-center gap-2 text-sm">
                <Switch
                  checked={leadsEnabled}
                  disabled={pending}
                  onCheckedChange={(enabled) => void switchLeads(enabled)}
                />
                {t("meta.leads.toggle")}
              </label>
              <LeadsSetupInfo />
            </div>
          )}
          <p className="text-xs text-muted-foreground">{t("meta.help")}</p>
          {failure && <p role="alert" className="text-xs text-destructive">{failure}</p>}
          <DialogFooter className="flex-wrap gap-2">
            {connection && (
              <Button
                type="button"
                variant="ghost"
                disabled={pending}
                onClick={() =>
                  void run(async () => {
                    await http.del(`${integrationsPath(projectId)}/${connection.id}`);
                    queryClient.setQueryData<Connection[]>(key, (list) =>
                      list?.filter((item) => item.id !== connection.id));
                  })}
              >
                {t("meta.disconnect")}
              </Button>
            )}
            <Button type="button" variant="outline" onClick={onClose}>
              {t("action.cancel")}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? t("meta.saving") : connection ? t("action.save") : t("meta.connect")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
