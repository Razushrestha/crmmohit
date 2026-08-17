import { describe, expect, it } from "vitest";

import { templateInputSchema } from "@/lib/api/schemas/templates";

const validDocument = {
  name: "Payslip",
  category: "Income",
  description: "Last two payslips.",
  is_required: true,
  applies_to_primary: true,
  applies_to_secondary: false,
  accepted_formats: ["pdf" as const],
  max_size_mb: 20,
};

describe("templateInputSchema", () => {
  it("accepts a valid payload", () => {
    const result = templateInputSchema.safeParse({
      name: "Home loan — FHB",
      description: "",
      default_due_days: 14,
      reminder_schedule: [2, 4, 6],
      documents: [validDocument],
    });
    expect(result.success).toBe(true);
  });

  it("rejects missing name", () => {
    const result = templateInputSchema.safeParse({
      name: "",
      default_due_days: 14,
      documents: [validDocument],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.path.join(".") === "name")).toBe(true);
    }
  });

  it("rejects empty documents", () => {
    const result = templateInputSchema.safeParse({
      name: "ok",
      default_due_days: 14,
      documents: [],
    });
    expect(result.success).toBe(false);
  });

  it("requires at least one accepted format", () => {
    const result = templateInputSchema.safeParse({
      name: "ok",
      default_due_days: 14,
      documents: [{ ...validDocument, accepted_formats: [] }],
    });
    expect(result.success).toBe(false);
  });

  it("bounds default_due_days", () => {
    const tooLow = templateInputSchema.safeParse({
      name: "ok",
      default_due_days: 0,
      documents: [validDocument],
    });
    const tooHigh = templateInputSchema.safeParse({
      name: "ok",
      default_due_days: 500,
      documents: [validDocument],
    });
    expect(tooLow.success).toBe(false);
    expect(tooHigh.success).toBe(false);
  });
});
