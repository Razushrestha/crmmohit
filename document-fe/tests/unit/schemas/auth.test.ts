import { describe, expect, it } from "vitest";

import {
  loginInputSchema,
  requestOtpInputSchema,
  verifyOtpInputSchema,
} from "@/lib/api/schemas/auth";

describe("loginInputSchema", () => {
  it("accepts a valid email and password", () => {
    const result = loginInputSchema.safeParse({
      email: "alice@example.com",
      password: "password123",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an invalid email", () => {
    const result = loginInputSchema.safeParse({
      email: "not-an-email",
      password: "password123",
    });
    expect(result.success).toBe(false);
  });

  it("rejects a password shorter than 8 chars", () => {
    const result = loginInputSchema.safeParse({
      email: "alice@example.com",
      password: "short",
    });
    expect(result.success).toBe(false);
  });
});

describe("requestOtpInputSchema", () => {
  it("accepts an email channel", () => {
    const result = requestOtpInputSchema.safeParse({
      channel: "email",
      identifier: "alice@example.com",
    });
    expect(result.success).toBe(true);
  });

  it("accepts an sms channel", () => {
    const result = requestOtpInputSchema.safeParse({
      channel: "sms",
      identifier: "+61400000000",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an unknown channel", () => {
    const result = requestOtpInputSchema.safeParse({
      channel: "telegram",
      identifier: "alice@example.com",
    });
    expect(result.success).toBe(false);
  });
});

describe("verifyOtpInputSchema", () => {
  it("accepts a 6-digit numeric code", () => {
    const result = verifyOtpInputSchema.safeParse({
      channel: "email",
      identifier: "alice@example.com",
      code: "123456",
    });
    expect(result.success).toBe(true);
  });

  it("rejects a 5-digit code", () => {
    const result = verifyOtpInputSchema.safeParse({
      channel: "email",
      identifier: "alice@example.com",
      code: "12345",
    });
    expect(result.success).toBe(false);
  });

  it("rejects a code containing non-digits", () => {
    const result = verifyOtpInputSchema.safeParse({
      channel: "email",
      identifier: "alice@example.com",
      code: "12a456",
    });
    expect(result.success).toBe(false);
  });
});
