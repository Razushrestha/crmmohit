import { setupServer } from "msw/node";

import { authHandlers } from "./msw.handlers";
import { portalHandlers } from "./msw.portal-handlers";

export const server = setupServer(...authHandlers, ...portalHandlers);
