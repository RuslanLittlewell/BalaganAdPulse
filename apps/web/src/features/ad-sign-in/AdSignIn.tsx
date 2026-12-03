import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { ApiError, http, navigation } from "@/shared/lib/index.js";
import { t, type MessageKey } from "@/shared/config/index.js";
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Select,
  SourceChip,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  type SourceHealthView,
} from "@/shared/ui/index.js";
import { tariffRefusal } from "@/entities/tariff/index.js";

export interface AdNetwork {
  readonly provider: "GOOGLE" | "YANDEX";
  readonly slug: "google" | "yandex";
  readonly copy: {
    readonly title: MessageKey;
    readonly api: MessageKey;
    readonly settings: MessageKey;
    readonly account: MessageKey;
    readonly choose: MessageKey;
    readonly loading: MessageKey;
    readonly empty: MessageKey;
    readonly signInAgain: MessageKey;
    readonly help: MessageKey;
    readonly token: MessageKey;
    readonly signIn: MessageKey;
    readonly configuration: MessageKey;
    readonly access: MessageKey;
    readonly provider: MessageKey;
    readonly units: MessageKey | null;
  };
}

export const GOOGLE_ADS: AdNetwork = {
  provider: "GOOGLE",
  slug: "google",
  copy: {
    title: "google.title",
    api: "google.api",
    settings: "google.settings",
    account: "google.account",
    choose: "google.choose",
    loading: "google.loading",
    empty: "google.empty",
    signInAgain: "google.signInAgain",
    help: "google.help",
    token: "google.error.token",
    signIn: "google.error.signIn",
    configuration: "google.error.configuration",
    access: "google.error.access",
    provider: "google.error.provider",
    units: null,
  },
};

export const YANDEX_DIRECT: AdNetwork = {
  provider: "YANDEX",
  slug: "yandex",
  copy: {
    title: "yandex.title",
    api: "yandex.api",
    settings: "yandex.settings",
    account: "yandex.account",
    choose: "yandex.choose",
    loading: "yandex.loading",
    empty: "yandex.empty",
    signInAgain: "yandex.signInAgain",
    help: "yandex.help",
    token: "yandex.error.token",
    signIn: "yandex.error.signIn",
    configuration: "yandex.error.configuration",
    access: "yandex.error.access",
    provider: "yandex.error.provider",
    units: "yandex.error.units",
  },
};

export interface AdConnection {
  id: string;
  accountId: string;
  status: "QUEUED" | "RUNNING" | "SUCCESS" | "ERROR" | "AUTH_REQUIRED";
  lastSuccessAt: string | null;
  lastError: string | null;
  health: SourceHealthView;
}

interface AdAccount {
  accountId: string;
  name: string;
  currency: string;
  timezone: string;
  loginCustomerId: string | null;
}

interface AdAccounts {
  renewing: boolean;
  accounts: AdAccount[];
}

const integrationsPath = (projectId: string) => `/projects/${projectId}/integrations`;
const integrationsKey = (projectId: string) => ["integrations", projectId];

const failureText = (network: AdNetwork, code: unknown) => {
  switch (code) {
    case "TOKEN":
      return t(network.copy.token);
    case "ACCESS":
      return t(network.copy.access);
    case "CURRENCY":
      return t("meta.error.currency");
    case "UNITS":
      return t(network.copy.units ?? network.copy.provider);
    case "CONFIGURATION":
      return t(network.copy.configuration);
    case "CONFLICT":
      return t("meta.error.conflict");
    default:
      return t(network.copy.provider);
  }
};

export const adSignInFailureOf = (network: AdNetwork, error: unknown) => {
  const refusal = tariffRefusal(error);
  if (refusal) return refusal;
  if (error instanceof ApiError && error.status === 409) return t("meta.error.duplicate");
  const code = error instanceof ApiError
    ? (error.details[0] as { code?: string } | undefined)?.code
    : undefined;
  return failureText(network, code);
};

export async function startAdSignIn(network: AdNetwork, projectId: string, integrationId?: string): Promise<void> {
  const { url } = await http.post<{ url: string }>(
    `${integrationsPath(projectId)}/${network.slug}/authorize`,
    integrationId ? { integrationId } : {},
  );
  navigation.go(url);
}

export function AdConnectionCard({
  network,
  projectId,
  connection,
}: {
  network: AdNetwork;
  projectId: string;
  connection: AdConnection;
}) {
  const queryClient = useQueryClient();
  const [settings, setSettings] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const busy = connection.status === "QUEUED" || connection.status === "RUNNING";

  const refresh = async () => {
    setPending(true);
    setFailure(null);
    try {
      const saved = await http.post<AdConnection>(`${integrationsPath(projectId)}/${connection.id}/sync`, {});
      queryClient.setQueryData<AdConnection[]>(integrationsKey(projectId), (list) =>
        list?.map((item) => (item.id === saved.id ? saved : item)));
    } catch (error) {
      setFailure(adSignInFailureOf(network, error));
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <SourceChip
        provider={network.provider}
        name={t(network.copy.title)}
        health={connection.health}
        lastSuccessAt={connection.lastSuccessAt}
        updating={pending || busy}
        message={failure}
        onRefresh={() => void refresh()}
        refreshDisabled={pending}
        apiLabel={t(network.copy.api)}
        onApi={() => setSettings(true)}
        onReconnect={() => {
          setFailure(null);
          startAdSignIn(network, projectId, connection.id).catch((error: unknown) => setFailure(adSignInFailureOf(network, error)));
        }}
      />
      {settings && (
        <AdSettingsDialog network={network} projectId={projectId} connection={connection} onClose={() => setSettings(false)} />
      )}
    </>
  );
}

function AdSettingsDialog({
  network,
  projectId,
  connection,
  onClose,
}: {
  network: AdNetwork;
  projectId: string;
  connection: AdConnection;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const signInAgain = async () => {
    setPending(true);
    setFailure(null);
    try {
      await startAdSignIn(network, projectId, connection.id);
    } catch (error) {
      setFailure(adSignInFailureOf(network, error));
      setPending(false);
    }
  };
  const disconnect = async () => {
    setPending(true);
    setFailure(null);
    try {
      await http.del(`${integrationsPath(projectId)}/${connection.id}`);
      queryClient.setQueryData<AdConnection[]>(integrationsKey(projectId), (list) =>
        list?.filter((item) => item.id !== connection.id));
      onClose();
    } catch (error) {
      setFailure(adSignInFailureOf(network, error));
      setPending(false);
    }
  };

  return (
    <Dialog open onOpenChange={(value) => { if (!value) onClose(); }}>
      <DialogContent className="h-auto">
        <DialogHeader>
          <DialogTitle>{t(network.copy.settings)}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <p className="text-sm">
            {t(network.copy.account)}: <span className="font-medium">{connection.accountId}</span>
          </p>
          <p className="text-xs text-muted-foreground">{t(network.copy.help)}</p>
          {failure && <p role="alert" className="text-xs text-destructive">{failure}</p>}
          <DialogFooter className="flex-wrap gap-2">
            <Button type="button" variant="ghost" disabled={pending} onClick={() => void disconnect()}>
              {t("meta.disconnect")}
            </Button>
            <Button type="button" variant="outline" onClick={onClose}>
              {t("action.cancel")}
            </Button>
            <Button type="button" disabled={pending} onClick={() => void signInAgain()}>
              {t(network.copy.signInAgain)}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function AdSignInReturn({ network, projectId }: { network: AdNetwork; projectId: string }) {
  const [params, setParams] = useSearchParams();
  const returned = params.get(network.slug);
  const [authorization, setAuthorization] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (returned === null) return;
    if (returned === "failed") setFailed(true);
    else setAuthorization(returned);
    setParams((current) => {
      current.delete(network.slug);
      return current;
    }, { replace: true });
  }, [returned, setParams, network.slug]);

  return (
    <>
      {failed && (
        <section className="flex items-center gap-2 rounded-lg border border-border glass-card p-3">
          <p role="alert" className="text-xs text-destructive">{t(network.copy.signIn)}</p>
          <Button variant="outline" size="sm" onClick={() => setFailed(false)}>
            {t("action.close")}
          </Button>
        </section>
      )}
      {authorization && (
        <AdAccountDialog
          network={network}
          projectId={projectId}
          authorization={authorization}
          onClose={() => setAuthorization(null)}
        />
      )}
    </>
  );
}

function AdAccountDialog({
  network,
  projectId,
  authorization,
  onClose,
}: {
  network: AdNetwork;
  projectId: string;
  authorization: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const accounts = useQuery({
    queryKey: [`${network.slug}-accounts`, projectId, authorization],
    queryFn: () => http.get<AdAccounts>(
      `${integrationsPath(projectId)}/${network.slug}/accounts?authorization=${authorization}`,
    ),
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
  });
  const [chosen, setChosen] = useState<string>("");
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const renewing = useRef(false);

  const connect = async (account?: AdAccount) => {
    setPending(true);
    setFailure(null);
    try {
      await http.post<AdConnection>(`${integrationsPath(projectId)}/${network.slug}`, {
        authorization,
        ...(account ? { accountId: account.accountId, loginCustomerId: account.loginCustomerId } : {}),
      });
      await queryClient.invalidateQueries({ queryKey: integrationsKey(projectId) });
      onClose();
    } catch (error) {
      setFailure(adSignInFailureOf(network, error));
      setPending(false);
    }
  };

  useEffect(() => {
    if (!accounts.data?.renewing || renewing.current) return;
    renewing.current = true;
    void connect();
  });

  const list = accounts.data?.accounts ?? [];
  const picked = list.find((account) => account.accountId === chosen);
  const loadFailure = accounts.isError ? adSignInFailureOf(network, accounts.error) : null;

  return (
    <Dialog open onOpenChange={(value) => { if (!value && !pending) onClose(); }}>
      <DialogContent className="h-auto">
        <DialogHeader>
          <DialogTitle>{t(network.copy.choose)}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          {accounts.isPending || accounts.data?.renewing ? (
            <p className="text-sm text-muted-foreground">{t(network.copy.loading)}</p>
          ) : loadFailure ? (
            <p role="alert" className="text-xs text-destructive">{loadFailure}</p>
          ) : list.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t(network.copy.empty)}</p>
          ) : (
            <Select value={chosen} onValueChange={setChosen} disabled={pending}>
              <SelectTrigger aria-label={t(network.copy.account)} className="w-full">
                <SelectValue placeholder={t(network.copy.account)} />
              </SelectTrigger>
              <SelectContent>
                {list.map((account) => (
                  <SelectItem key={account.accountId} value={account.accountId}>
                    {`${account.name} · ${account.accountId} · ${account.currency}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <p className="text-xs text-muted-foreground">{t(network.copy.help)}</p>
          {failure && <p role="alert" className="text-xs text-destructive">{failure}</p>}
          <DialogFooter className="flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
              {t("action.cancel")}
            </Button>
            <Button type="button" disabled={pending || !picked} onClick={() => void connect(picked)}>
              {pending ? t("meta.saving") : t("meta.connect")}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
