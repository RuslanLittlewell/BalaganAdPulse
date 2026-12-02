import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { applyLeadMove } from "../lib/ordering.js";
import { leadsApi, type CountingPeriod, type Lead, type LeadBoard, type LeadColumn, type LeadColumnInput, type LeadField, type LeadFieldInput, type LeadInput, type LeadMove } from "./api.js";

export const leadActivityKey = (boardKey: string, leadId?: string) =>
  (leadId ? ["crm", "lead-activity", boardKey, leadId] : ["crm", "lead-activity", boardKey]) as readonly string[];

export const leadFilesKey = (boardKey: string, leadId?: string) =>
  (leadId ? ["crm", "lead-files", boardKey, leadId] : ["crm", "lead-files", boardKey]) as readonly string[];

export const leadNotesKey = (boardKey: string, leadId?: string) =>
  (leadId ? ["crm", "lead-notes", boardKey, leadId] : ["crm", "lead-notes", boardKey]) as readonly string[];

export const BOARDS_KEY = ["crm", "boards"] as const;

export const leadsKey = (boardKey: string) => ["crm", "leads", boardKey] as const;

export const leadColumnsKey = (boardKey: string) => ["crm", "columns", boardKey] as const;

export const leadFieldsKey = (boardKey: string) => ["crm", "fields", boardKey] as const;

export function useLeadBoards() {
  return useQuery({ queryKey: BOARDS_KEY, queryFn: ({ signal }) => leadsApi.boards(signal) });
}

export function useCampaignCrmChange(boardKey: string) {
  const qc = useQueryClient();
  const apply = (campaignCrm: boolean) =>
    qc.setQueryData<LeadBoard[]>(BOARDS_KEY, (boards) => boards?.map((entry) => entry.key === boardKey ? { ...entry, campaignCrm } : entry));
  return useMutation({
    mutationFn: (campaignCrm: boolean) => leadsApi.setCampaignCrm(boardKey, campaignCrm),
    onMutate: async (campaignCrm) => {
      await qc.cancelQueries({ queryKey: BOARDS_KEY });
      const before = qc.getQueryData<LeadBoard[]>(BOARDS_KEY)?.find((entry) => entry.key === boardKey)?.campaignCrm ?? false;
      apply(campaignCrm);
      return { before };
    },
    onError: (_error, _campaignCrm, context) => { if (context) apply(context.before); },
    onSettled: () => qc.invalidateQueries({ queryKey: BOARDS_KEY }),
  });
}

export function useQColumnChange(boardKey: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (qColumn: string) => leadsApi.setQColumn(boardKey, qColumn),
    onSettled: () => Promise.all([
      qc.invalidateQueries({ queryKey: BOARDS_KEY }),
      qc.invalidateQueries({ queryKey: ["crm", "project-crm-figures"] }),
    ]),
  });
}

export function useProjectCrmFigures({ from, to }: CountingPeriod, { enabled = true } = {}) {
  return useQuery({
    queryKey: ["crm", "project-crm-figures", { from, to }],
    queryFn: ({ signal }) => leadsApi.projectCrmFigures({ from, to }, signal),
    enabled,
  });
}

export function useLeads(boardKey: string | undefined) {
  return useQuery({
    queryKey: leadsKey(boardKey ?? ""),
    queryFn: ({ signal }) => leadsApi.list(boardKey!, signal),
    enabled: Boolean(boardKey),
  });
}

export function useProjectStageCounts({ from, to }: CountingPeriod, { enabled = true } = {}) {
  return useQuery({
    queryKey: ["crm", "project-stage-counts", { from, to }],
    queryFn: ({ signal }) => leadsApi.projectStageCounts({ from, to }, signal),
    enabled,
  });
}

export function useBoardStageCounts(boardKey: string | undefined, { from, to }: CountingPeriod, { enabled = true } = {}) {
  return useQuery({
    queryKey: ["crm", "board-stage-counts", boardKey ?? "", { from, to }],
    queryFn: ({ signal }) => leadsApi.boardStageCounts(boardKey!, { from, to }, signal),
    enabled: enabled && Boolean(boardKey),
  });
}

export function useLeadColumns(boardKey: string | undefined) {
  return useQuery({
    queryKey: leadColumnsKey(boardKey ?? ""),
    queryFn: ({ signal }) => leadsApi.columns(boardKey!, signal),
    enabled: Boolean(boardKey),
    staleTime: 5 * 60_000,
  });
}

export function useCreateLeadColumn(boardKey: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => leadsApi.createColumn(boardKey, name),
    onSuccess: () => qc.invalidateQueries({ queryKey: leadColumnsKey(boardKey) }),
  });
}

export function useUpdateLeadColumn(boardKey: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: LeadColumnInput }) =>
      leadsApi.updateColumn(boardKey, id, body),
    onSuccess: (columns) => {
      qc.setQueryData<LeadColumn[]>(leadColumnsKey(boardKey), columns);
      void qc.invalidateQueries({ queryKey: ["crm", "project-crm-figures"] });
    },
  });
}

export function useDeleteLeadColumn(boardKey: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => leadsApi.removeColumn(boardKey, id),
    onSuccess: () => Promise.all([
      qc.invalidateQueries({ queryKey: leadColumnsKey(boardKey) }),
      qc.invalidateQueries({ queryKey: leadsKey(boardKey) }),
    ]),
  });
}

export function useLeadFields(boardKey: string | undefined) {
  return useQuery({
    queryKey: leadFieldsKey(boardKey ?? ""),
    queryFn: ({ signal }) => leadsApi.fields(boardKey!, signal),
    enabled: Boolean(boardKey),
  });
}

export function useCreateLeadField(boardKey: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: LeadFieldInput) => leadsApi.createField(boardKey, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: leadFieldsKey(boardKey) }),
  });
}

export function useUpdateLeadField(boardKey: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: LeadFieldInput }) => leadsApi.updateField(boardKey, id, body),
    onSuccess: (fields) => {
      qc.setQueryData<LeadField[]>(leadFieldsKey(boardKey), fields);
      return qc.invalidateQueries({ queryKey: leadsKey(boardKey) });
    },
  });
}

export function useDeleteLeadField(boardKey: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => leadsApi.removeField(boardKey, id),
    onSuccess: () => Promise.all([
      qc.invalidateQueries({ queryKey: leadFieldsKey(boardKey) }),
      qc.invalidateQueries({ queryKey: leadsKey(boardKey) }),
    ]),
  });
}

export function useCreateLead(boardKey: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: LeadInput) => leadsApi.create(boardKey, body),
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: leadsKey(boardKey) }), qc.invalidateQueries({ queryKey: ["crm", "records"] })]),
  });
}

export function useUpdateLead(boardKey: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: LeadInput }) =>
      leadsApi.update(boardKey, id, body),
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: leadsKey(boardKey) }), qc.invalidateQueries({ queryKey: ["crm", "records"] })]),
  });
}

export function usePatchLead(boardKey: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: LeadInput }) => leadsApi.update(boardKey, id, body),
    onSuccess: (lead) => {
      qc.setQueryData<Lead[]>(leadsKey(boardKey), (board) => board?.map((entry) => (entry.id === lead.id ? lead : entry)));
      return Promise.all([qc.invalidateQueries({ queryKey: leadActivityKey(boardKey, lead.id) }), qc.invalidateQueries({ queryKey: ["crm", "records"] })]);
    },
  });
}

export function useDeleteLead(boardKey: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => leadsApi.remove(boardKey, id),
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: leadsKey(boardKey) }), qc.invalidateQueries({ queryKey: ["crm", "records"] })]),
  });
}

export function useLeadActivity(boardKey: string, leadId: string | undefined) {
  return useQuery({
    queryKey: leadActivityKey(boardKey, leadId ?? ""),
    queryFn: ({ signal }) => leadsApi.activity(boardKey, leadId!, signal),
    enabled: Boolean(leadId),
  });
}

export function useLeadFiles(boardKey: string, leadId: string | undefined) {
  return useQuery({
    queryKey: leadFilesKey(boardKey, leadId ?? ""),
    queryFn: ({ signal }) => leadsApi.files(boardKey, leadId!, signal),
    enabled: Boolean(leadId),
  });
}

export function useLeadNotes(boardKey: string, leadId: string | undefined) {
  return useQuery({
    queryKey: leadNotesKey(boardKey, leadId ?? ""),
    queryFn: ({ signal }) => leadsApi.notes(boardKey, leadId!, signal),
    enabled: Boolean(leadId),
  });
}

export function useAddLeadNote(boardKey: string, leadId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => leadsApi.addNote(boardKey, leadId, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: leadNotesKey(boardKey, leadId) }),
  });
}

export function useEditLeadNote(boardKey: string, leadId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) => leadsApi.editNote(boardKey, leadId, id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: leadNotesKey(boardKey, leadId) }),
  });
}

export function useRemoveLeadNote(boardKey: string, leadId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => leadsApi.removeNote(boardKey, leadId, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: leadNotesKey(boardKey, leadId) }),
  });
}

function useRefreshLeadRecord(boardKey: string) {
  const qc = useQueryClient();
  return (leadId: string) => Promise.all([
    qc.invalidateQueries({ queryKey: leadFilesKey(boardKey, leadId) }),
    qc.invalidateQueries({ queryKey: leadActivityKey(boardKey, leadId) }),
  ]);
}

export function useAttachLeadFile(boardKey: string, leadId: string) {
  const refresh = useRefreshLeadRecord(boardKey);
  return useMutation({
    mutationFn: (file: File) => leadsApi.attachFile(boardKey, leadId, file),
    onSuccess: () => refresh(leadId),
  });
}

export function useRemoveLeadFile(boardKey: string, leadId: string) {
  const refresh = useRefreshLeadRecord(boardKey);
  return useMutation({
    mutationFn: (fileId: string) => leadsApi.removeFile(boardKey, leadId, fileId),
    onSuccess: () => refresh(leadId),
  });
}

export function useMoveLead(boardKey: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: LeadMove }) =>
      leadsApi.move(boardKey, id, body),
    onMutate: async ({ id, body }) => {
      const key = leadsKey(boardKey);
      await qc.cancelQueries({ queryKey: key });
      const snapshot = qc.getQueryData<Lead[]>(key);
      if (snapshot) qc.setQueryData<Lead[]>(key, applyLeadMove(snapshot, id, body));
      return { snapshot };
    },
    onSuccess: (board) => qc.setQueryData<Lead[]>(leadsKey(boardKey), board),
    onError: (_error, _variables, context) => {
      if (context?.snapshot) qc.setQueryData<Lead[]>(leadsKey(boardKey), context.snapshot);
      void qc.invalidateQueries({ queryKey: leadsKey(boardKey) });
    },
  });
}
