import http from "node:http";
import { Socket } from "node:net";
import type { Express } from "express";

export interface InternalRequestContext {
  cookieHeader?: string;
  origin?: string;
}

export interface InternalDispatchOptions {
  method: string;
  path: string;
  query?: Record<string, unknown>;
  body?: unknown;
  context: InternalRequestContext;
}

export interface InternalDispatchResult {
  status: number;
  ok: boolean;
  data: unknown;
}

const ALLOWED_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);

const FORBIDDEN_PATH_PREFIXES = [
  "/api/auth",
  "/api/ai",
  "/api/finance/stripe/webhook",
  "/api/calendar/google/callback",
];

function normalizeAndValidatePath(rawPath: string): { pathname: string; existingQuery: string } {
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith("/api/") || trimmed.startsWith("//")) {
    throw new Error(`Invalid internal API path: "${rawPath}". Path must start with "/api/".`);
  }
  if (/[\r\n\0]/.test(trimmed)) {
    throw new Error("Invalid control characters in internal API path.");
  }

  const queryIndex = trimmed.indexOf("?");
  const pathname = queryIndex >= 0 ? trimmed.slice(0, queryIndex) : trimmed;
  const existingQuery = queryIndex >= 0 ? trimmed.slice(queryIndex + 1) : "";

  let decodedPathname: string;
  try {
    decodedPathname = decodeURIComponent(pathname);
  } catch {
    throw new Error(`Malformed URL encoding in internal API path: "${rawPath}".`);
  }

  const normalized = decodedPathname.replace(/\/+/g, "/").replace(/\/+$/, "") || "/";
  if (normalized.split("/").includes("..")) {
    throw new Error(`Path traversal is not allowed in internal API path: "${rawPath}".`);
  }

  for (const forbidden of FORBIDDEN_PATH_PREFIXES) {
    if (normalized === forbidden || normalized.startsWith(`${forbidden}/`)) {
      throw new Error(`Internal dispatch to "${pathname}" is forbidden.`);
    }
  }

  return { pathname, existingQuery };
}

function buildRequestUrl(
  pathname: string,
  existingQuery: string,
  query?: Record<string, unknown>,
): string {
  const params = new URLSearchParams(existingQuery);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item !== undefined && item !== null) {
            params.append(key, String(item));
          }
        }
      } else {
        params.set(key, String(value));
      }
    }
  }
  const qs = params.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

function parseResponseBody(chunks: Buffer[], contentType: string | undefined): unknown {
  if (chunks.length === 0) return null;
  const buffer = Buffer.concat(chunks);
  if (buffer.length === 0) return null;

  const normalizedContentType = (contentType ?? "").toLowerCase();
  if (
    normalizedContentType.includes("application/pdf") ||
    normalizedContentType.includes("application/octet-stream") ||
    normalizedContentType.startsWith("image/")
  ) {
    return {
      binary: true,
      contentType: contentType ?? "application/octet-stream",
      byteLength: buffer.byteLength,
    };
  }

  const text = buffer.toString("utf8");
  if (normalizedContentType.includes("application/json")) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

  if (text.startsWith("{") || text.startsWith("[")) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

  return text;
}

export function isForbiddenInternalPath(rawPath: string): boolean {
  try {
    normalizeAndValidatePath(rawPath);
    return false;
  } catch {
    return true;
  }
}

/**
 * Dispatches an HTTP request directly into the Chronos Express 5 `app` in-process,
 * preserving the caller's session cookies and trusted Origin header so all Express
 * authentication, authorization, and academic domain rules run identically to a
 * real browser request.
 */
export async function dispatchInternalApiRequest(
  app: Express,
  options: InternalDispatchOptions,
): Promise<InternalDispatchResult> {
  const method = options.method.trim().toUpperCase();
  if (!ALLOWED_METHODS.has(method)) {
    throw new Error(`Unsupported HTTP method for internal dispatch: "${options.method}".`);
  }

  const { pathname, existingQuery } = normalizeAndValidatePath(options.path);
  const url = buildRequestUrl(pathname, existingQuery, options.query);
  const origin = options.context.origin ?? process.env.WEB_ORIGIN ?? "http://localhost:5173";

  const hasBody =
    options.body !== undefined && options.body !== null && method !== "GET" && method !== "HEAD";
  const bodyBuffer = hasBody ? Buffer.from(JSON.stringify(options.body), "utf8") : null;

  const headers: http.IncomingHttpHeaders = {
    host: "localhost",
    accept: "application/json",
    origin,
  };
  if (options.context.cookieHeader) {
    headers.cookie = options.context.cookieHeader;
  }
  if (bodyBuffer) {
    headers["content-type"] = "application/json";
    headers["content-length"] = String(bodyBuffer.byteLength);
  }

  return new Promise<InternalDispatchResult>((resolve, reject) => {
    const socket = new Socket();
    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = headers;
    req.httpVersion = "1.1";
    req.httpVersionMajor = 1;
    req.httpVersionMinor = 1;

    // Populate rawHeaders for any middleware that inspects them
    const rawHeaders: string[] = [];
    for (const [k, v] of Object.entries(headers)) {
      if (typeof v === "string") {
        rawHeaders.push(k, v);
      } else if (Array.isArray(v)) {
        for (const item of v) rawHeaders.push(k, item);
      }
    }
    req.rawHeaders = rawHeaders;

    // Push body chunks so express.json() / raw-body can read the stream cleanly
    if (bodyBuffer) {
      req.push(bodyBuffer);
    }
    req.push(null);

    const res = new http.ServerResponse(req);
    const chunks: Buffer[] = [];
    let settled = false;

    const finalize = () => {
      if (settled) return;
      settled = true;
      const status = res.statusCode || 200;
      const contentTypeHeader = res.getHeader("content-type");
      const contentType = Array.isArray(contentTypeHeader)
        ? contentTypeHeader.join("; ")
        : typeof contentTypeHeader === "number"
          ? String(contentTypeHeader)
          : contentTypeHeader;

      const data = parseResponseBody(chunks, contentType);
      socket.destroy();
      resolve({
        status,
        ok: status >= 200 && status < 300,
        data,
      });
    };

    const appendChunk = (chunk: unknown, encoding?: BufferEncoding) => {
      if (chunk === undefined || chunk === null) return;
      if (Buffer.isBuffer(chunk)) {
        chunks.push(chunk);
      } else if (typeof chunk === "string") {
        chunks.push(Buffer.from(chunk, encoding ?? "utf8"));
      } else if (chunk instanceof Uint8Array) {
        chunks.push(Buffer.from(chunk));
      }
    };

    // Intercept write/end on ServerResponse to capture body bytes without HTTP/1.1 framing
    res.write = ((
      chunk: unknown,
      encodingOrCb?: BufferEncoding | ((error: Error | null | undefined) => void),
      cb?: (error: Error | null | undefined) => void,
    ) => {
      const encoding = typeof encodingOrCb === "string" ? encodingOrCb : undefined;
      const callback = typeof encodingOrCb === "function" ? encodingOrCb : cb;
      appendChunk(chunk, encoding);
      if (callback) callback(null);
      return true;
    }) as typeof res.write;

    res.end = ((
      chunkOrCb?: unknown,
      encodingOrCb?: BufferEncoding | (() => void),
      cb?: () => void,
    ) => {
      if (typeof chunkOrCb === "function") {
        chunkOrCb();
      } else {
        const encoding = typeof encodingOrCb === "string" ? encodingOrCb : undefined;
        appendChunk(chunkOrCb, encoding);
        if (typeof encodingOrCb === "function") encodingOrCb();
        if (typeof cb === "function") cb();
      }
      res.emit("finish");
      finalize();
      return res;
    }) as typeof res.end;

    res.on("error", (err) => {
      if (!settled) {
        settled = true;
        socket.destroy();
        reject(err);
      }
    });

    try {
      app(
        req as unknown as Parameters<Express>[0],
        res as unknown as Parameters<Express>[1],
        (err?: unknown) => {
          if (settled) return;
          if (err) {
            settled = true;
            socket.destroy();
            reject(err);
            return;
          }
          // Express reached the end of middleware stack without handling the route
          res.statusCode = 404;
          chunks.push(
            Buffer.from(JSON.stringify({ message: `Route not found: ${method} ${pathname}` })),
          );
          res.setHeader("content-type", "application/json");
          finalize();
        },
      );
    } catch (err) {
      if (!settled) {
        settled = true;
        socket.destroy();
        reject(err);
      }
    }
  });
}
