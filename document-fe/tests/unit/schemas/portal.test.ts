import { describe, expect, it } from "vitest";

import {
  portalDocumentSchema,
  portalFinaliseUploadSchema,
  portalIssueUploadSchema,
  portalRequestSchema,
} from "@/lib/api/schemas/portal";

describe("portalDocumentSchema", () => {
  const baseDoc = {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    name: "Payslip",
    category: null,
    description: null,
    is_required: true,
    accepted_formats: ["pdf"],
    max_size_mb: 10,
    position: 0,
    status: "requested",
    reject_reason: null,
    active_file: null,
  };

  it("accepts a minimal requested document", () => {
    const result = portalDocumentSchema.safeParse(baseDoc);
    expect(result.success).toBe(true);
  });

  it("rejects an unknown status", () => {
    const result = portalDocumentSchema.safeParse({
      ...baseDoc,
      status: "deleted",
    });
    expect(result.success).toBe(false);
  });

  it("accepts an active file with metadata", () => {
    const result = portalDocumentSchema.safeParse({
      ...baseDoc,
      status: "submitted",
      active_file: {
        filename: "payslip.pdf",
        size_bytes: 1024,
        uploaded_at: "2026-04-25T00:00:00.000Z",
        virus_scan_status: "clean",
      },
    });
    expect(result.success).toBe(true);
  });
});

describe("portalRequestSchema", () => {
  it("accepts a request with documents and progress", () => {
    const result = portalRequestSchema.safeParse({
      id: "11111111-1111-4111-8111-111111111111",
      state: {
        value: "sent",
        label: "Sent",
        color: "blue",
        is_terminal: false,
      },
      primary_applicant_name: "Alice",
      template_name: null,
      due_at: null,
      sent_at: null,
      completed_at: null,
      portal: {
        unlocked: false,
        next_step: "otp",
        terms_url: "https://example.com/terms",
        privacy_url: "https://example.com/privacy",
        can_use_email: true,
        can_use_sms: false,
        masked_email: "a***@example.com",
        masked_phone: null,
      },
      documents: [],
      progress: { total: 0, submitted: 0, approved: 0, percent: 0 },
    });
    expect(result.success).toBe(true);
  });
});

describe("portalIssueUploadSchema", () => {
  it("accepts a valid payload", () => {
    const result = portalIssueUploadSchema.safeParse({
      filename: "payslip.pdf",
      content_type: "application/pdf",
      size_bytes: 2048,
    });
    expect(result.success).toBe(true);
  });

  it("rejects files larger than 100MB", () => {
    const result = portalIssueUploadSchema.safeParse({
      filename: "big.pdf",
      content_type: "application/pdf",
      size_bytes: 200 * 1024 * 1024,
    });
    expect(result.success).toBe(false);
  });
});

describe("portalFinaliseUploadSchema", () => {
  it("accepts a minimal finalisation", () => {
    const result = portalFinaliseUploadSchema.safeParse({
      storage_path: "tenants/acme/x.pdf",
      filename: "x.pdf",
      mime_type: "application/pdf",
      size_bytes: 1024,
    });
    expect(result.success).toBe(true);
  });

  it("rejects a sha256 that's the wrong length", () => {
    const result = portalFinaliseUploadSchema.safeParse({
      storage_path: "tenants/acme/x.pdf",
      filename: "x.pdf",
      mime_type: "application/pdf",
      size_bytes: 1024,
      sha256: "abc",
    });
    expect(result.success).toBe(false);
  });
});
