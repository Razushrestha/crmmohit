import "@testing-library/jest-dom/vitest";

import { afterAll, afterEach, beforeAll } from "vitest";

import { server } from "./msw.server";

// Start MSW server once for the full test run.
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));

// Reset request handlers between tests so each test gets a clean slate.
afterEach(() => server.resetHandlers());

afterAll(() => server.close());
