import { describe, expect, it } from "vitest";

import {
  bulkTransitionInputSchema,
  createRequestInputSchema,
  reviewInputSchema,
  transitionInputSchema,
} from "@/lib/api/schemas/requests";

describe("createRequestInputSchema", () => {
  it("accepts a template-based request", () => {
    const result = createRequestInputSchema.safeParse({
      template_uuid: "9f2a1d4e-8b8e-4f7a-9c2d-7e8a1d4e8b8e",
      primary_applicant: { name: "Alice" },
      has_secondary_applicant: false,
    });
    expect(result.success).toBe(true);
  });

  it("requires at least one document for manual requests", () => {
    const result = createRequestInputSchema.safeParse({
      primary_applicant: { name: "Alice" },
      has_secondary_applicant: false,
      documents: [],
    });
    expect(result.success).toBe(false);
  });

  it("accepts manual requests with documents", () => {
    const result = createRequestInputSchema.safeParse({
      primary_applicant: { name: "Alice" },
      has_secondary_applicant: false,
      documents: [
        {
          name: "Bank statement",
          is_required: true,
          max_size_mb: 10,
          applies_to_primary: true,
          applies_to_secondary: false,
        },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid applicant email", () => {
    const result = createRequestInputSchema.safeParse({
      template_uuid: "9f2a1d4e-8b8e-4f7a-9c2d-7e8a1d4e8b8e",
      primary_applicant: { name: "Alice", email: "not-an-email" },
      has_secondary_applicant: false,
    });
    expect(result.success).toBe(false);
  });
});

describe("transitionInputSchema", () => {
  it("accepts a bare target", () => {
    expect(transitionInputSchema.safeParse({ target: "sent" }).success).toBe(true);
  });

  it("rejects unknown targets", () => {
    expect(
      transitionInputSchema.safeParse({ target: "nonsense" }).success,
    ).toBe(false);
  });
});

describe("bulkTransitionInputSchema", () => {
  it("accepts a list of uuids and target", () => {
    const result = bulkTransitionInputSchema.safeParse({
      uuids: [
        "9f2a1d4e-8b8e-4f7a-9c2d-7e8a1d4e8b8e",
        "1f2a1d4e-8b8e-4f7a-9c2d-7e8a1d4e8b8f",
      ],
      target: "archived",
    });
    expect(result.success).toBe(true);
  });

  it("rejects empty uuid list", () => {
    const result = bulkTransitionInputSchema.safeParse({
      uuids: [],
      target: "archived",
    });
    expect(result.success).toBe(false);
  });
});

describe("reviewInputSchema", () => {
  it("approves without a reason", () => {
    expect(
      reviewInputSchema.safeParse({ decision: "approved" }).success,
    ).toBe(true);
  });

  it("requires a reason to reject", () => {
    expect(
      reviewInputSchema.safeParse({ decision: "rejected" }).success,
    ).toBe(false);
  });

  it("requires a reason to request a replacement", () => {
    expect(
      reviewInputSchema.safeParse({ decision: "replacement_requested" }).success,
    ).toBe(false);
  });
});
