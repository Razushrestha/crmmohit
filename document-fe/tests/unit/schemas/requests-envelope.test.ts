import { describe, expect, it } from "vitest";

import { makeEnvelopeSchema } from "@/lib/api/envelope";
import {
  documentFileSchema,
  documentRequestSchema,
  documentSchema,
  fileDownloadUrlResultSchema,
} from "@/lib/api/schemas/requests";

const envelopeDocument = makeEnvelopeSchema(documentSchema);

describe("makeEnvelope + document / presigned schemas", () => {
  it("accepts a document with active_file.uploaded_by: null (Laravel)", () => {
    const r = envelopeDocument.safeParse({
      data: {
        id: "11111111-1111-4111-8111-111111111111",
        name: "ID",
        category: null,
        description: null,
        is_required: true,
        applies_to_primary: true,
        applies_to_secondary: false,
        accepted_formats: ["pdf"],
        max_size_mb: 10,
        position: 0,
        status: "approved",
        reject_reason: null,
        approved_at: "2026-01-01T00:00:00.000Z",
        rejected_at: null,
        created_at: "2026-01-01T00:00:00.000Z",
        active_file: {
          id: "22222222-2222-4222-8222-222222222222",
          version: 1,
          is_active: true,
          filename: "a.pdf",
          mime_type: "application/pdf",
          size_bytes: 1,
          virus_scan_status: "clean",
          uploaded_at: null,
          uploaded_by: null,
        },
      },
      meta: null,
      error: null,
    });
    expect(r.success).toBe(true);
  });

  it("treats presigned headers [] as { }", () => {
    const s = makeEnvelopeSchema(fileDownloadUrlResultSchema);
    const r = s.safeParse({
      data: {
        url: "https://example.com/o",
        method: "GET",
        headers: [],
        expires_at: "2026-01-01T00:00:00.000Z",
        storage_path: "a/b",
      },
      meta: null,
      error: null,
    });
    expect(r.success).toBe(true);
  });

  it("accepts null secondary_applicant on a request envelope", () => {
    const s = makeEnvelopeSchema(documentRequestSchema);
    const r = s.safeParse({
      data: {
        id: "11111111-1111-4111-8111-111111111111",
        reference: "REQ-111111",
        is_overdue: false,
        template_id: null,
        template_name: null,
        state: {
          value: "draft",
          label: "Draft",
          color: "x",
          is_terminal: false,
        },
        primary_applicant: { name: "A", email: null, phone: null },
        has_secondary_applicant: false,
        secondary_applicant: null,
        loan_scenario: null,
        notes: null,
        assigned_broker: null,
        created_by: null,
        due_at: null,
        allow_portal_upload_after_due_at: null,
        sent_at: null,
        viewed_at: null,
        completed_at: null,
        expired_at: null,
        created_at: null,
        updated_at: null,
        documents: [],
        comments: [],
        progress: {
          total: 0,
          submitted: 0,
          approved: 0,
          percent: 0,
          required_total: 0,
          required_approved: 0,
          required_percent: 0,
          missing_required: 0,
        },
      },
      meta: null,
      error: null,
    });
    expect(r.success).toBe(true);
  });
});

describe("documentFileSchema", () => {
  it("accepts explicit uploaded_by: null", () => {
    const r = documentFileSchema.safeParse({
      id: "33333333-3333-4333-8333-333333333333",
      version: 1,
      is_active: true,
      filename: "f.pdf",
      mime_type: "application/pdf",
      size_bytes: 0,
      virus_scan_status: "clean",
      uploaded_at: null,
      uploaded_by: null,
    });
    expect(r.success).toBe(true);
  });
});
