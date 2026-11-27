import { request as httpRequest } from "node:http";

const nativeFetch = globalThis.fetch;

// HTTP route tests bind Express to 127.0.0.1 on an OS-assigned port. Windows can
// assign one of Fetch's blocked ports even though the server is listening.
globalThis.fetch = async (input, init) => {
  try {
    return await nativeFetch(input, init);
  } catch (error) {
    if (
      !(
        error instanceof TypeError &&
        error.cause instanceof Error &&
        error.cause.message === "bad port"
      )
    ) {
      throw error;
    }

    const request = new Request(input, init);
    const url = new URL(request.url);
    if (url.protocol !== "http:" || url.hostname !== "127.0.0.1") throw error;

    const body = request.body ? new Uint8Array(await request.arrayBuffer()) : undefined;
    return new Promise<Response>((resolve, reject) => {
      const outgoing = httpRequest(
        url,
        {
          method: request.method,
          headers: Object.fromEntries(request.headers),
          signal: request.signal,
        },
        (incoming) => {
          const headers = new Headers();
          for (const [name, values] of Object.entries(incoming.headersDistinct)) {
            for (const value of values ?? []) headers.append(name, value);
          }
          const chunks: Buffer[] = [];
          incoming.on("data", (chunk: Buffer) => chunks.push(chunk));
          incoming.once("error", reject);
          incoming.once("end", () => {
            const status = incoming.statusCode ?? 500;
            const noBody = request.method === "HEAD" || [204, 205, 304].includes(status);
            resolve(
              new Response(noBody ? null : new Uint8Array(Buffer.concat(chunks)), {
                status,
                headers,
              }),
            );
          });
        },
      );
      outgoing.once("error", reject);
      outgoing.end(body);
    });
  }
};
