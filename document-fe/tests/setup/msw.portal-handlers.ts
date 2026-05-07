import { http, HttpResponse } from "msw";

import type { PortalRequest } from "@/lib/api/schemas/portal";

/**
 * Canned portal fixtures. The value `valid` for a `X-Portal-Token` header
 * is accepted as authentic; anything else yields a 401 response.
 *
 * Test files can call `seedPortalRequest` to override the in-memory
 * store between scenarios (e.g. for completion state, rejection,
 * etc.) without rebuilding the whole handler graph.
 */

let portalStore: Record<string, PortalRequest> = {};

export const PORTAL_TOKEN = "valid-portal-token";
export const PORTAL_REQUEST_ID = "11111111-1111-4111-8111-111111111111";

export function seedPortalRequest(req: PortalRequest) {
  portalStore[req.id] = req;
}

export function resetPortal() {
  portalStore = {};
  seedPortalRequest(defaultRequest());
}

function defaultRequest(): PortalRequest {
  return {
    id: PORTAL_REQUEST_ID,
    state: {
      value: "sent",
      label: "Sent",
      color: "blue",
      is_terminal: false,
    },
    organization_name: "Acme Mortgage",
    primary_applicant_name: "Alice Applicant",
    template_name: "First home buyer",
    due_at: "2026-05-15T00:00:00.000Z",
    sent_at: "2026-04-25T10:00:00.000Z",
    completed_at: null,
    portal: {
      unlocked: true,
      is_staff_preview: false,
      next_step: null,
      terms_url: "https://example.com/terms",
      privacy_url: "https://example.com/privacy",
      can_use_email: true,
      can_use_sms: true,
      masked_email: "al***@example.com",
      masked_phone: "***1000",
    },
    documents: [
      {
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        name: "Most recent payslip",
        category: "Income",
        description: "Within the last 60 days.",
        is_required: true,
        accepted_formats: ["pdf", "jpg", "png"],
        max_size_mb: 10,
        position: 0,
        status: "requested",
        reject_reason: null,
        active_file: null,
      },
      {
        id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        name: "Driver's licence",
        category: "Identity",
        description: null,
        is_required: true,
        accepted_formats: ["pdf", "jpg"],
        max_size_mb: 5,
        position: 1,
        status: "rejected",
        reject_reason: "Image is blurry — please re-upload.",
        active_file: {
          filename: "licence.jpg",
          size_bytes: 1024 * 200,
          uploaded_at: "2026-04-24T09:00:00.000Z",
          virus_scan_status: "clean",
        },
      },
      {
        id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        name: "Tax return",
        category: "Income",
        description: null,
        is_required: false,
        accepted_formats: ["pdf"],
        max_size_mb: 25,
        position: 2,
        status: "requested",
        reject_reason: null,
        active_file: null,
      },
    ],
    progress: { total: 3, submitted: 0, approved: 0, percent: 0 },
  };
}

function authFail() {
  return HttpResponse.json(
    {
      data: null,
      meta: null,
      error: {
        code: "portal_unauthenticated",
        message: "Missing portal token.",
        details: null,
      },
    },
    { status: 401 },
  );
}

function isAuthed(req: Request): boolean {
  if (req.headers.get("x-portal-token") === PORTAL_TOKEN) return true;
  const auth = req.headers.get("authorization") ?? "";
  return auth === `Portal ${PORTAL_TOKEN}`;
}

export const portalHandlers = [
  http.get("/api/portal/requests/:uuid", async ({ request, params }) => {
    if (!isAuthed(request)) return authFail();
    const uuid = String(params.uuid);
    const stored = portalStore[uuid];
    if (!stored) {
      return HttpResponse.json(
        {
          data: null,
          meta: null,
          error: {
            code: "not_found",
            message: "Request not found.",
            details: null,
          },
        },
        { status: 404 },
      );
    }
    return HttpResponse.json({ data: stored, meta: null, error: null });
  }),

  http.post(
    "/api/portal/requests/:uuid/documents/:documentUuid/upload-url",
    async ({ request, params }) => {
      if (!isAuthed(request)) return authFail();
      const documentUuid = String(params.documentUuid);
      return HttpResponse.json({
        data: {
          url: "https://storage.example.test/upload",
          method: "PUT",
          headers: { "Content-Type": "application/pdf" },
          expires_at: "2026-04-25T10:30:00.000Z",
          storage_path: `tenants/acme/documents/${documentUuid}/v1/file.pdf`,
        },
        meta: null,
        error: null,
      });
    },
  ),

  http.post(
    "/api/portal/requests/:uuid/documents/:documentUuid/files",
    async ({ request }) => {
      if (!isAuthed(request)) return authFail();
      return HttpResponse.json({
        data: {
          id: "99999999-9999-4999-8999-999999999999",
          version: 1,
          is_active: true,
          filename: "file.pdf",
          mime_type: "application/pdf",
          size_bytes: 1234,
          virus_scan_status: "pending",
          uploaded_at: "2026-04-25T10:15:00.000Z",
        },
        meta: null,
        error: null,
      });
    },
  ),

  http.post(
    "/api/portal/requests/:uuid/documents/:documentUuid/unavailable",
    async ({ request, params }) => {
      if (!isAuthed(request)) return authFail();
      const uuid = String(params.uuid);
      const documentUuid = String(params.documentUuid);
      const stored = portalStore[uuid];
      if (!stored) {
        return HttpResponse.json(
          {
            data: null,
            meta: null,
            error: { code: "not_found", message: "Nope", details: null },
          },
          { status: 404 },
        );
      }
      const doc = stored.documents.find((d) => d.id === documentUuid);
      if (doc) {
        doc.status = "not_applicable";
        (doc as { active_file?: null }).active_file = null;
      }
      return HttpResponse.json({ data: doc, meta: null, error: null });
    },
  ),

  http.post("/api/portal/requests/:uuid/comments", async ({ request }) => {
    if (!isAuthed(request)) return authFail();
    return HttpResponse.json(
      {
        data: {
          id: "44444444-4444-4444-8444-444444444444",
          kind: "portal",
          body: "Test message from applicant",
          meta: null,
          document_id: null,
          author: null,
          created_at: "2026-04-25T10:00:00.000Z",
        },
        meta: null,
        error: null,
      },
      { status: 201 },
    );
  }),
];
