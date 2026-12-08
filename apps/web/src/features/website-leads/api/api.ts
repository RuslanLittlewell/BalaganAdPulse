import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { http } from "@/shared/lib/index.js";

export interface WebsiteKey {
  key: string;
  allowedSites: string[];
  createdAt: string;
  rotatedAt: string | null;
}

const keyPath = (projectId: string) => `/projects/${encodeURIComponent(projectId)}/website-key`;
const keyId = (projectId: string) => ["website-key", projectId] as const;

export function useWebsiteKey(projectId: string, { enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: keyId(projectId),
    queryFn: ({ signal }) => http.get<WebsiteKey | null>(keyPath(projectId), { signal }),
    enabled,
  });
}

export interface KeyChange {
  create: { mutateAsync: () => Promise<unknown>; isPending: boolean };
  rotate: { mutateAsync: () => Promise<unknown>; isPending: boolean };
  allow: { mutateAsync: (sites: string[]) => Promise<unknown>; isPending: boolean };
  remove: { mutateAsync: () => Promise<unknown>; isPending: boolean };
}

export function useWebsiteKeyChange(projectId: string) {
  const client = useQueryClient();
  const store = (key: WebsiteKey | null) => client.setQueryData(keyId(projectId), key);
  return {
    create: useMutation({ mutationFn: () => http.put<WebsiteKey>(keyPath(projectId), {}), onSuccess: store }),
    rotate: useMutation({ mutationFn: () => http.post<WebsiteKey>(`${keyPath(projectId)}/rotate`, {}), onSuccess: store }),
    allow: useMutation({ mutationFn: (sites: string[]) => http.put<WebsiteKey>(`${keyPath(projectId)}/sites`, { sites }), onSuccess: store }),
    remove: useMutation({ mutationFn: () => http.del(keyPath(projectId)), onSuccess: () => store(null) }),
  };
}

export interface PartnerWebsiteKey {
  membershipId: string;
  name: string;
  key: WebsiteKey | null;
}

const partnersId = (projectId: string) => ["partner-keys", projectId] as const;
const partnerPath = (projectId: string, membershipId: string) =>
  `/projects/${encodeURIComponent(projectId)}/partners/${encodeURIComponent(membershipId)}/website-key`;

export function usePartnerKeys(projectId: string, { enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: partnersId(projectId),
    queryFn: ({ signal }) => http.get<PartnerWebsiteKey[]>(`/projects/${encodeURIComponent(projectId)}/partner-keys`, { signal }),
    enabled,
  });
}

export function usePartnerKeyChange(projectId: string, membershipId: string) {
  const client = useQueryClient();
  const store = (key: WebsiteKey | null) => client.setQueryData<PartnerWebsiteKey[]>(
    partnersId(projectId),
    (list) => list?.map((partner) => (partner.membershipId === membershipId ? { ...partner, key } : partner)),
  );
  const path = partnerPath(projectId, membershipId);
  return {
    create: useMutation({ mutationFn: () => http.put<WebsiteKey>(path, {}), onSuccess: store }),
    rotate: useMutation({ mutationFn: () => http.post<WebsiteKey>(`${path}/rotate`, {}), onSuccess: store }),
    allow: useMutation({ mutationFn: (sites: string[]) => http.put<WebsiteKey>(`${path}/sites`, { sites }), onSuccess: store }),
    remove: useMutation({ mutationFn: () => http.del(path), onSuccess: () => store(null) }),
  };
}
