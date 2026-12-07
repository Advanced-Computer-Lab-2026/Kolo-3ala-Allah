import createClient, { type Middleware } from "openapi-fetch";
import type { paths } from "./schema";

/** Sends signed-out users to the login page, remembering where they were. */
export const redirectOnUnauthorized: Middleware = {
  onResponse({ response }) {
    if (
      response.status === 401 &&
      window.location.pathname !== "/login" &&
      window.location.pathname !== "/reset-password"
    ) {
      window.location.replace(
        `/login?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`,
      );
    }
  },
};

export const apiClient = createClient<paths>({ baseUrl: "/", credentials: "include" });
apiClient.use(redirectOnUnauthorized);
