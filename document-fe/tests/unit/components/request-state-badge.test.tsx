import { describe, expect, it } from "vitest";

import { RequestStateBadge } from "@/components/features/requests/request-state-badge";
import type { RequestState } from "@/lib/api/schemas/requests";

import { renderWithProviders, screen } from "../../setup/test-utils";

function state(partial: Partial<RequestState>): RequestState {
  return {
    value: "draft",
    label: "Draft",
    color: "grey",
    is_terminal: false,
    ...partial,
  };
}

describe("<RequestStateBadge />", () => {
  it("renders the backend label", () => {
    renderWithProviders(
      <RequestStateBadge state={state({ label: "In progress" })} />,
    );
    expect(screen.getByText("In progress")).toBeInTheDocument();
  });

  it("applies success styling for completed", () => {
    const { container } = renderWithProviders(
      <RequestStateBadge
        state={state({ value: "completed", label: "Completed", is_terminal: true })}
      />,
    );
    const root = container.querySelector("span");
    expect(root?.className).toMatch(/emerald/);
  });

  it("applies danger styling for rejected", () => {
    const { container } = renderWithProviders(
      <RequestStateBadge
        state={state({ value: "rejected", label: "Rejected", is_terminal: true })}
      />,
    );
    const root = container.querySelector("span");
    expect(root?.className).toMatch(/destructive/);
  });
});
