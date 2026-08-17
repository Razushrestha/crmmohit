import { describe, expect, it } from "vitest";

import { buildRequestsSearchParams } from "@/lib/requests/query";

describe("buildRequestsSearchParams", () => {
  it("omits default state and first page", () => {
    const params = buildRequestsSearchParams({
      state: "all",
      q: "alice",
      page: 1,
      per_page: 25,
    });

    expect(params.toString()).toBe("q=alice&per_page=25");
  });

  it("includes non-default filters and pagination", () => {
    const params = buildRequestsSearchParams({
      state: "awaiting_review",
      q: "bob",
      broker: "d6b52a3a-18c3-41a4-8ec6-db95d583a37e",
      page: 3,
      per_page: 50,
    });

    expect(params.get("state")).toBe("awaiting_review");
    expect(params.get("q")).toBe("bob");
    expect(params.get("broker")).toBe("d6b52a3a-18c3-41a4-8ec6-db95d583a37e");
    expect(params.get("page")).toBe("3");
    expect(params.get("per_page")).toBe("50");
  });
});
