# Connect an AI agent to Chronos

Chronos serves MCP at `/api/ai/mcp` on the API host. Use a Streamable HTTP
client that can send a custom `Cookie` header. The endpoint works with the
agent's own model and does not require a Gemini key on the Chronos server.
It supports JSON responses over POST and runs without MCP session IDs.

Signed-in users can find setup steps, their account's tools and example prompts
on the **Connect an AI agent** page (`/ai-agents`). It is linked from the
profile shortcuts, Search and the assistant panel.

## Configure the connection

1. Sign in using Chronos's existing `POST /api/auth/sign-in/email` flow on the
   same deployment. For a scripted sign-in, send the `email` and `password`
   JSON fields and supply the deployment's trusted web or API origin in the
   `Origin` header.
2. Store the returned Chronos session cookie in your MCP client's secret
   configuration. Supply only the cookie name and value, without attributes
   such as `Path` or `HttpOnly`. Use HTTPS for remote connections.
3. Configure the client with the API URL and session cookie. For example, with
   the [MCP TypeScript SDK](https://ts.sdk.modelcontextprotocol.io/):

   ```ts
   import { Client } from "@modelcontextprotocol/sdk/client/index.js";
   import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

   const endpoint = new URL("/api/ai/mcp", process.env.CHRONOS_API_URL);
   const cookie = process.env.CHRONOS_SESSION_COOKIE;
   if (!cookie) throw new Error("Set CHRONOS_SESSION_COOKIE to the session cookie name and value.");

   const client = new Client({ name: "chronos-agent", version: "1.0.0" });
   await client.connect(
     new StreamableHTTPClientTransport(endpoint, {
       requestInit: { headers: { Cookie: cookie } },
     }),
   );
   try {
     console.log(await client.listTools());
     console.log(await client.callTool({ name: "get_my_profile" }));
   } finally {
     await client.close();
   }
   ```

Chronos checks the session and account eligibility on every request. Sign in
again if the session expires. Browser clients that send an `Origin` must use
the configured Chronos web or API origin. This integration uses an existing
session cookie and does not offer MCP OAuth discovery or an OAuth sign-in flow.

A missing, incomplete or expired cookie gets `401`. Some clients, including
Claude Code, then try MCP OAuth discovery and report an error such as "Dynamic
Client Registration rejected (HTTP 404)". Check that the `Cookie` header holds
both the cookie name and its value, for example
`better-auth.session_token=<value>`. The in-app page builds that header from a
pasted value.

## Available tools

| Chronos role                        | Tools                                                                  |
| ----------------------------------- | ---------------------------------------------------------------------- |
| Any active role                     | `get_my_profile`                                                       |
| Normal student, advising student    | `get_my_schedule`, `get_my_course_slots`, `get_my_term_recommendation` |
| Advisor, coordinator, administrator | `list_courses`, `get_insights_summary`, `get_student_recommendations`  |
| Administrator                       | `list_terms`, `list_offerings`                                         |

`list_offerings` requires an `academicTermId` from `list_terms`.
`get_insights_summary` and `get_student_recommendations` return cached AI
insights with `generatedAt` and `isStale` freshness metadata strictly within
the caller's role scope (advisors see assigned students only; coordinators see
all normal and advising students; administrators see the whole university).
`get_my_term_recommendation` returns only the signed-in student's own
per-semester advisory recommendations. Regenerating analyses is a mutating
action and is not exposed over MCP.

Call `tools/list` for the current account's tool names and input schemas.
Successful calls return `structuredContent.data` and a JSON text representation
of the same result. Chronos applies its existing route authorization and
academic rules to the tool calls.

## Verification with a real agent

On 2026-12-11 the endpoint was exercised end to end with Claude Code in
headless mode (`claude -p --model haiku --strict-mcp-config --mcp-config …`),
using demo accounts signed in through `POST /api/auth/sign-in/email`:

- Normal student: `get_my_profile`, `get_my_schedule` and `get_my_course_slots`
  returned the profile, weekly schedule and per-course slots.
- Advisor: only `get_my_profile` and `list_courses` were offered, and both
  succeeded.
- Administrator: `list_terms` and `list_offerings` returned terms and per-term
  offering counts that matched `GET /api/offerings`.
- A student asked for terms. The agent reported that no such tool was
  available. Requests without a session cookie got `401`.

That run found that `list_offerings` sent `termId` instead of the required
`academicTermId`, so every call failed. The tool now requires
`academicTermId`, and `registry.test.ts` covers the fix.
