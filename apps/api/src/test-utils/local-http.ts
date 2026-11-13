import { request } from "node:http";

type LocalHttpResponse = {
  status: number;
  headers: Headers;
  json: () => Promise<ReturnType<typeof JSON.parse>>;
  arrayBuffer: () => Promise<ArrayBuffer>;
};

/** Uses node:http so tests can reach ephemeral ports restricted by Fetch implementations. */
export function requestLocal(url: string, init: RequestInit = {}) {
  const target = new URL(url);
  const headers: Record<string, string> = {};
  new Headers(init.headers).forEach((value, key) => {
    headers[key] = value;
  });
  const body = typeof init.body === "string" ? Buffer.from(init.body) : undefined;
  if (body && !headers["content-length"]) headers["content-length"] = String(body.byteLength);

  return new Promise<LocalHttpResponse>((resolve, reject) => {
    const outgoing = request(
      {
        host: target.hostname,
        port: Number(target.port),
        path: `${target.pathname}${target.search}`,
        method: init.method ?? "GET",
        headers,
      },
      (incoming) => {
        const chunks: Buffer[] = [];
        incoming.on("data", (chunk: Buffer | string) => {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });
        incoming.on("end", () => {
          const body = Buffer.concat(chunks);
          const responseHeaders = new Headers();
          for (const [key, value] of Object.entries(incoming.headers)) {
            if (value) responseHeaders.set(key, Array.isArray(value) ? value.join(", ") : value);
          }
          resolve({
            status: incoming.statusCode ?? 0,
            headers: responseHeaders,
            json: async () => JSON.parse(body.toString("utf8")) as unknown,
            arrayBuffer: async () =>
              body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) as ArrayBuffer,
          });
        });
      },
    );
    outgoing.on("error", reject);
    outgoing.end(body);
  });
}
