import { describe, expect, it } from "vitest";

import {
  ALLOWED_TRANSITIONS,
  REQUEST_STATES,
  REQUEST_STATE_BY_VALUE,
  resolveTone,
  toneClass,
} from "@/lib/requests/state";
import type { RequestState, RequestStateValue } from "@/lib/api/schemas/requests";

describe("request state catalogue", () => {
  it("exposes every state exactly once", () => {
    const values = REQUEST_STATES.map((s) => s.value);
    const unique = new Set(values);
    expect(unique.size).toBe(values.length);
  });

  it("indexes every state by value", () => {
    for (const entry of REQUEST_STATES) {
      expect(REQUEST_STATE_BY_VALUE[entry.value]).toBe(entry);
    }
  });

  it("marks only the closed states as terminal", () => {
    const terminal = REQUEST_STATES.filter((s) => s.isTerminal).map((s) => s.value);
    expect(terminal.sort()).toEqual(
      ["archived", "completed", "expired", "rejected"].sort(),
    );
  });
});

describe("ALLOWED_TRANSITIONS", () => {
  it("has an entry for every state", () => {
    for (const state of REQUEST_STATES) {
      expect(ALLOWED_TRANSITIONS[state.value]).toBeDefined();
    }
  });

  it("never points at an unknown target", () => {
    const known = new Set(REQUEST_STATES.map((s) => s.value));
    for (const targets of Object.values(ALLOWED_TRANSITIONS)) {
      for (const t of targets) expect(known.has(t)).toBe(true);
    }
  });

  it("archived is terminal and cannot transition further", () => {
    expect(ALLOWED_TRANSITIONS.archived).toEqual([]);
  });

  it("awaiting_review can resolve to completed, rejected, back to in_progress, or archived", () => {
    expect(ALLOWED_TRANSITIONS.awaiting_review.sort()).toEqual(
      ["archived", "completed", "in_progress", "rejected"].sort(),
    );
  });
});

describe("tone helpers", () => {
  it("resolveTone maps backend state → catalogue tone", () => {
    const state: RequestState = {
      value: "completed" as RequestStateValue,
      label: "Completed",
      color: "green",
      is_terminal: true,
    };
    expect(resolveTone(state)).toBe("success");
  });

  it("toneClass picks a destructive palette for danger", () => {
    expect(toneClass("danger")).toMatch(/destructive/);
  });
});
