# Connect an AI agent to Chronos

Chronos serves MCP at `/api/ai/mcp` on the API host. Use a Streamable HTTP
client that can send a custom `Cookie` header. The endpoint works with the
agent's own model and does not require a Gemini key on the Chronos server.
It supports JSON responses over POST and runs without MCP session IDs.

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

## Available tools

| Chronos role                        | Tools                                    |
| ----------------------------------- | ---------------------------------------- |
| Any active role                     | `get_my_profile`                         |
| Normal student, advising student    | `get_my_schedule`, `get_my_course_slots` |
| Advisor, coordinator, administrator | `list_courses`                           |
| Administrator                       | `list_terms`, `list_offerings`           |

Call `tools/list` for the current account's tool names and input schemas.
Successful calls return `structuredContent.data` and a JSON text representation
of the same result. Chronos applies its existing route authorization and
academic rules to the tool calls.
