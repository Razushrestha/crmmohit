"use client";

import { useEffect } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryOptions,
} from "@tanstack/react-query";

import { http } from "@/lib/api/http";
import { type DashboardRange, type RequestMetrics } from "@/lib/api/schemas/metrics";
import {
  type Comment,
  type BulkTransitionInput,
  type BulkTransitionResult,
  type CreateCommentInput,
  type CreateRequestInput,
  type DocumentRequest,
  type RequestDocument,
  type RequestStateValue,
  type ReviewInput,
  type SendRequestReminderInput,
  type TransitionInput,
  type UpdateRequestRemindersInput,
  type AddRequestDocumentInput,
  type PatchDocumentRequestInput,
} from "@/lib/api/schemas/requests";
import { buildRequestsSearchParams } from "@/lib/requests/query";

const BASE = "/api/requests";

export const requestKeys = {
  all: ["requests"] as const,
  list: (state?: RequestStateValue | "all", q?: string, perPage?: number) =>
    [
      "requests",
      "list",
      { state: state ?? "all", q: q ?? "", perPage: perPage ?? 25 },
    ] as const,
  metrics: ["requests", "metrics"] as const,
  metricsByRange: (range: DashboardRange) => ["requests", "metrics", range] as const,
  detail: (uuid: string) => ["requests", "detail", uuid] as const,
  comments: (
    uuid: string,
    kind: "all" | "comment" | "system" | "portal" = "all",
  ) => ["requests", "comments", uuid, kind] as const,
};

type ListOptions = {
  state?: RequestStateValue | "all";
  q?: string;
  broker?: string;
  per_page?: number;
  page?: number;
  range?: DashboardRange;
};

export type RequestsListResult = {
  items: DocumentRequest[];
  meta: {
    current_page: number;
    last_page: number;
    total: number;
    per_page: number;
  };
};

export function useRequests(
  options: ListOptions = {},
  queryOptions?: Omit<UseQueryOptions<RequestsListResult>, "queryKey" | "queryFn">,
) {
  return useQuery<RequestsListResult>({
    queryKey: [
      ...requestKeys.list(options.state, options.q, options.per_page),
      options.range ?? "all",
      options.page ?? 1,
    ],
    queryFn: () => {
      const params = buildRequestsSearchParams(options);
      const qs = params.toString();
      return http<RequestsListResult>(qs ? `${BASE}?${qs}` : BASE);
    },
    placeholderData: keepPreviousData,
    ...queryOptions,
  });
}

/** Every request row (paginates through all pages). For cross-request views like /documents. */
export function useRequestsAllPages(
  options: Omit<ListOptions, "page"> = {},
  queryOptions?: Omit<UseQueryOptions<DocumentRequest[]>, "queryKey" | "queryFn">,
) {
  const perPage = options.per_page ?? 100;
  return useQuery<DocumentRequest[]>({
    queryKey: [
      ...requestKeys.all,
      "all-pages",
      options.state ?? "all",
      options.q ?? "",
      perPage,
      options.broker ?? "",
      options.range ?? "none",
    ],
    queryFn: async () => {
      const params = buildRequestsSearchParams({ ...options, per_page: perPage });
      const fetchPage = async (page: number) => {
        const u = new URLSearchParams(params);
        u.set("page", String(page));
        return http<RequestsListResult>(`${BASE}?${u.toString()}`);
      };
      const first = await fetchPage(1);
      const items = [...first.items];
      for (let page = 2; page <= first.meta.last_page; page += 1) {
        const next = await fetchPage(page);
        items.push(...next.items);
      }
      return items;
    },
    staleTime: 30_000,
    ...queryOptions,
  });
}

/** All requests in `range` (paginates until every row is loaded). Used by Analytics. */
export function useRequestsAllInRange(
  range: DashboardRange,
  queryOptions?: Omit<UseQueryOptions<DocumentRequest[]>, "queryKey" | "queryFn">,
) {
  return useQuery<DocumentRequest[]>({
    queryKey: [...requestKeys.all, "analytics-all-pages", range] as const,
    queryFn: async () => {
      const params = buildRequestsSearchParams({
        state: "all",
        per_page: 100,
        range,
      });
      const fetchPage = async (page: number) => {
        const u = new URLSearchParams(params);
        u.set("page", String(page));
        return http<RequestsListResult>(`${BASE}?${u.toString()}`);
      };
      const first = await fetchPage(1);
      const items = [...first.items];
      for (let page = 2; page <= first.meta.last_page; page += 1) {
        const next = await fetchPage(page);
        items.push(...next.items);
      }
      return items;
    },
    staleTime: 30_000,
    ...queryOptions,
  });
}

export function useRequestMetrics(range: DashboardRange = "30d") {
  return useQuery<RequestMetrics>({
    queryKey: requestKeys.metricsByRange(range),
    queryFn: () => http<RequestMetrics>(`${BASE}/metrics?range=${range}`),
    staleTime: 30_000,
  });
}

export function useRequest(uuid: string | undefined) {
  return useQuery<DocumentRequest>({
    queryKey: uuid ? requestKeys.detail(uuid) : ["requests", "detail", "__none__"],
    queryFn: () => http<DocumentRequest>(`${BASE}/${uuid}`),
    enabled: Boolean(uuid),
  });
}

export function useCreateRequest() {
  const qc = useQueryClient();
  return useMutation<DocumentRequest, Error, CreateRequestInput>({
    mutationFn: (input) =>
      http<DocumentRequest>(BASE, { method: "POST", body: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: requestKeys.all }),
  });
}

export function useTransitionRequest(uuid: string) {
  const qc = useQueryClient();
  return useMutation<DocumentRequest, Error, TransitionInput>({
    mutationFn: (input) =>
      http<DocumentRequest>(`${BASE}/${uuid}/transition`, {
        method: "POST",
        body: input,
      }),
    onSuccess: (data) => {
      qc.setQueryData(requestKeys.detail(uuid), data);
      qc.invalidateQueries({ queryKey: requestKeys.all });
    },
  });
}

type ResendInvitationResult = { resent: boolean };
type SendReminderResult = { sent: boolean };

export function useResendRequestInvitation(uuid: string) {
  return useMutation<ResendInvitationResult, Error, void>({
    mutationFn: () =>
      http<ResendInvitationResult>(`${BASE}/${uuid}/resend-invitation`, {
        method: "POST",
      }),
  });
}

export function useSendRequestReminder(uuid: string) {
  const qc = useQueryClient();
  return useMutation<SendReminderResult, Error, SendRequestReminderInput>({
    mutationFn: (input) =>
      http<SendReminderResult>(`${BASE}/${uuid}/send-reminder`, {
        method: "POST",
        body: input,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: requestKeys.detail(uuid) });
      qc.invalidateQueries({ queryKey: ["audit"] });
      qc.invalidateQueries({ queryKey: requestKeys.all });
    },
  });
}

type CommentFilter = "all" | "comment" | "system" | "portal";

export function useComments(
  uuid: string | undefined,
  options: { kind?: CommentFilter } = {},
) {
  const kind = options.kind ?? "all";
  const qc = useQueryClient();
  const query = useQuery<Comment[]>({
    queryKey: uuid
      ? requestKeys.comments(uuid, kind)
      : ["requests", "comments", "__none__", kind],
    queryFn: () => {
      const qs =
        kind === "all" ? "" : `?kind=${encodeURIComponent(kind)}`;
      return http<Comment[]>(`${BASE}/${uuid}/comments${qs}`);
    },
    enabled: Boolean(uuid),
  });

  useEffect(() => {
    if (!query.isSuccess || !uuid) return;
    if (kind !== "all" && kind !== "portal") return;
    void qc.invalidateQueries({ queryKey: requestKeys.all });
  }, [query.isSuccess, query.dataUpdatedAt, kind, qc, uuid]);

  return query;
}

export function useCreateComment(uuid: string) {
  const qc = useQueryClient();
  return useMutation<Comment, Error, CreateCommentInput>({
    mutationFn: (input) =>
      http<Comment>(`${BASE}/${uuid}/comments`, { method: "POST", body: input }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["requests", "comments", uuid] });
      qc.invalidateQueries({ queryKey: requestKeys.detail(uuid) });
    },
  });
}

export function useBulkTransition() {
  const qc = useQueryClient();
  return useMutation<BulkTransitionResult, Error, BulkTransitionInput>({
    mutationFn: (input) =>
      http<BulkTransitionResult>(`${BASE}/bulk-transition`, {
        method: "POST",
        body: input,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: requestKeys.all }),
  });
}

export function useReviewDocument(requestUuid: string) {
  const qc = useQueryClient();
  return useMutation<
    RequestDocument,
    Error,
    { documentUuid: string; input: ReviewInput }
  >({
    mutationFn: ({ documentUuid, input }) =>
      http<RequestDocument>(`/api/documents/${documentUuid}/review`, {
        method: "POST",
        body: input,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: requestKeys.detail(requestUuid) });
      qc.invalidateQueries({ queryKey: requestKeys.all });
    },
  });
}

export function useUpdateRequestReminders(uuid: string) {
  const qc = useQueryClient();
  return useMutation<DocumentRequest, Error, UpdateRequestRemindersInput>({
    mutationFn: (input) =>
      http<DocumentRequest>(`${BASE}/${uuid}/reminders`, {
        method: "PATCH",
        body: input,
      }),
    onSuccess: (data) => {
      qc.setQueryData(requestKeys.detail(uuid), data);
      qc.invalidateQueries({ queryKey: requestKeys.all });
      qc.invalidateQueries({ queryKey: requestKeys.metrics });
    },
  });
}

export function usePatchDocumentRequest(uuid: string) {
  const qc = useQueryClient();
  return useMutation<DocumentRequest, Error, PatchDocumentRequestInput>({
    mutationFn: (input) =>
      http<DocumentRequest>(`${BASE}/${uuid}`, {
        method: "PATCH",
        body: input,
      }),
    onSuccess: (data) => {
      qc.setQueryData(requestKeys.detail(uuid), data);
      qc.invalidateQueries({ queryKey: requestKeys.all });
      qc.invalidateQueries({ queryKey: requestKeys.metrics });
      qc.invalidateQueries({ queryKey: ["audit"] });
    },
  });
}

export function useAddRequestDocument(uuid: string) {
  const qc = useQueryClient();
  return useMutation<RequestDocument, Error, AddRequestDocumentInput>({
    mutationFn: (input) =>
      http<RequestDocument>(`${BASE}/${uuid}/documents`, {
        method: "POST",
        body: input,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: requestKeys.detail(uuid) });
      qc.invalidateQueries({ queryKey: requestKeys.all });
      qc.invalidateQueries({ queryKey: requestKeys.metrics });
    },
  });
}

type ClearSubmissionResult = { cleared: boolean };

export function useClearDocumentSubmission() {
  const qc = useQueryClient();
  return useMutation<ClearSubmissionResult, Error, string>({
    mutationFn: (documentUuid) =>
      http<ClearSubmissionResult>(`/api/documents/${documentUuid}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: requestKeys.all });
    },
  });
}
