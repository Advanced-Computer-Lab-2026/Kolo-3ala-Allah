import createClient from "openapi-fetch";
import type { paths } from "./schema";

export const apiClient = createClient<paths>({ baseUrl: "/", credentials: "include" });
apiClient.use({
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
});
