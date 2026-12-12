import {
  GoogleGenAI,
  type Content,
  type FunctionDeclaration,
  type GenerateContentConfig,
  type Part,
} from "@google/genai";
import {
  AiNotConfiguredError,
  AiProviderError,
  type AiConversationTurn,
  type AiProvider,
  type AiToolCall,
  type AiToolDeclaration,
  type AiTurnResponse,
} from "./types.js";

export type GeminiProviderOptions = {
  apiKey?: string;
  model?: string;
  embeddingModel?: string;
};

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_EMBEDDING_MODEL = "gemini-embedding-001";

function isTransientAvailabilityError(error: unknown): boolean {
  const status = getErrorStatus(error);
  if (status === 503 || status === 502 || status === 429) return true;
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    msg.includes("503") ||
    msg.includes("unavailable") ||
    msg.includes("high demand") ||
    msg.includes("overloaded") ||
    msg.includes("resource_exhausted")
  );
}

function redactKey(text: string): string {
  return text.replace(/\bAIza[0-9A-Za-z_-]{10,}\b/g, "[REDACTED_KEY]");
}

function getErrorStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const record = error as Record<string, unknown>;
  if (typeof record["status"] === "number") return record["status"];
  if (typeof record["statusCode"] === "number") return record["statusCode"];
  if (typeof record["code"] === "number") return record["code"];
  return undefined;
}

const OVERLOAD_RETRY_DELAYS_MS = [800, 2000];

/**
 * Gemini answers 503 when a model is briefly overloaded. Retry those twice with
 * a short backoff; every other failure (quota, auth, abort, bad input) is final.
 */
async function withOverloadRetry<T>(call: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await call();
    } catch (error) {
      const delay = OVERLOAD_RETRY_DELAYS_MS[attempt];
      if (
        delay === undefined ||
        signal?.aborted ||
        mapProviderError(error).code !== "AI_UNAVAILABLE"
      )
        throw error;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

function mapProviderError(error: unknown): AiProviderError {
  if (error instanceof AiProviderError) return error;

  const status = getErrorStatus(error);
  const rawMessage = error instanceof Error ? redactKey(error.message) : redactKey(String(error));
  const lower = rawMessage.toLowerCase();

  if (
    (error instanceof Error && error.name === "AbortError") ||
    lower.includes("aborted") ||
    lower.includes("abort")
  ) {
    return new AiProviderError("The AI request was cancelled.", 499, "AI_ABORTED");
  }

  if (
    status === 429 ||
    lower.includes("429") ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota") ||
    lower.includes("rate limit")
  ) {
    return new AiProviderError(
      "The AI assistant is temporarily rate-limited or out of quota. Please try again in a moment.",
      429,
      "AI_RATE_LIMITED",
    );
  }

  if (
    status === 401 ||
    status === 403 ||
    lower.includes("api_key_invalid") ||
    lower.includes("invalid api key") ||
    lower.includes("permission_denied") ||
    lower.includes("unauthenticated")
  ) {
    return new AiProviderError(
      "AI service authentication failed. Please verify the configured Gemini API key.",
      503,
      "AI_AUTH_ERROR",
    );
  }

  if (status === 503 || lower.includes("unavailable") || lower.includes("overloaded")) {
    return new AiProviderError(
      "The AI service is temporarily unavailable. Please try again shortly.",
      503,
      "AI_UNAVAILABLE",
    );
  }

  return new AiProviderError(
    "The AI service encountered an unexpected error. Please try again.",
    502,
    "AI_PROVIDER_ERROR",
  );
}

function toGeminiContents(turns: AiConversationTurn[]): Content[] {
  return turns.map((turn): Content => {
    if (turn.role === "user") {
      return {
        role: "user",
        parts: [{ text: turn.text }],
      };
    }

    if (turn.role === "tool") {
      return {
        role: "user",
        parts: turn.responses.map((res): Part => ({
          functionResponse: {
            ...(res.id ? { id: res.id } : {}),
            name: res.name,
            response: res.response,
          },
        })),
      };
    }

    if (turn.rawParts && turn.rawParts.length > 0) {
      return {
        role: "model",
        parts: turn.rawParts as Part[],
      };
    }

    const parts: Part[] = [];
    if (turn.text) {
      parts.push({ text: turn.text });
    }
    if (turn.toolCalls) {
      for (const call of turn.toolCalls) {
        parts.push({
          functionCall: {
            ...(call.id ? { id: call.id } : {}),
            name: call.name,
            args: call.args,
          },
        });
      }
    }
    return {
      role: "model",
      parts,
    };
  });
}

function toFunctionDeclarations(tools: AiToolDeclaration[]): FunctionDeclaration[] {
  return tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    parametersJsonSchema: tool.parametersJsonSchema,
  }));
}

function appendRawPart(rawParts: Part[], part: Part): void {
  const prev = rawParts[rawParts.length - 1];
  const isPlainTextPart =
    typeof part.text === "string" && !part.functionCall && !part.thoughtSignature;
  const prevIsMatchingPlainText =
    prev !== undefined &&
    typeof prev.text === "string" &&
    !prev.functionCall &&
    !prev.thoughtSignature &&
    Boolean(prev.thought) === Boolean(part.thought);

  if (isPlainTextPart && prevIsMatchingPlainText) {
    prev.text = `${prev.text ?? ""}${part.text ?? ""}`;
    return;
  }

  rawParts.push(part);
}

function stripJsonCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const match = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return match?.[1] ? match[1].trim() : trimmed;
}

export class GeminiAiProvider implements AiProvider {
  readonly name = "gemini";
  readonly model: string;
  readonly embeddingModel: string;
  private readonly apiKey: string;
  private client: GoogleGenAI | null = null;

  constructor(options: GeminiProviderOptions = {}) {
    this.apiKey = (
      options.apiKey ??
      process.env["GEMINI_API_KEY"] ??
      process.env["GOOGLE_AI_API_KEY"] ??
      ""
    ).trim();
    this.model = (options.model ?? process.env["GEMINI_MODEL"] ?? DEFAULT_MODEL).trim();
    this.embeddingModel = (
      options.embeddingModel ??
      process.env["GEMINI_EMBEDDING_MODEL"] ??
      DEFAULT_EMBEDDING_MODEL
    ).trim();
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  private getClient(): GoogleGenAI {
    if (!this.isConfigured()) {
      throw new AiNotConfiguredError();
    }
    if (!this.client) {
      this.client = new GoogleGenAI({ apiKey: this.apiKey });
    }
    return this.client;
  }

  async generateText(options: {
    systemPrompt?: string;
    prompt: string;
    temperature?: number;
    signal?: AbortSignal;
  }): Promise<string> {
    const ai = this.getClient();
    const config: GenerateContentConfig = {
      ...(options.systemPrompt ? { systemInstruction: options.systemPrompt } : {}),
      ...(options.temperature !== undefined ? { temperature: options.temperature } : {}),
      ...(options.signal ? { abortSignal: options.signal } : {}),
    };

    try {
      const response = await ai.models.generateContent({
        model: this.model,
        contents: options.prompt,
        config,
      });
      return response.text ?? "";
    } catch (error) {
      throw mapProviderError(error);
    }
  }

  async generateStructured<T>(options: {
    systemPrompt?: string;
    prompt: string;
    schema: Record<string, unknown>;
    parse: (raw: unknown) => T;
    temperature?: number;
    signal?: AbortSignal;
  }): Promise<T> {
    const ai = this.getClient();
    const config: GenerateContentConfig = {
      ...(options.systemPrompt ? { systemInstruction: options.systemPrompt } : {}),
      ...(options.temperature !== undefined ? { temperature: options.temperature } : {}),
      ...(options.signal ? { abortSignal: options.signal } : {}),
      responseMimeType: "application/json",
      responseJsonSchema: options.schema,
    };

    try {
      const response = await withOverloadRetry(
        () =>
          ai.models.generateContent({
            model: this.model,
            contents: options.prompt,
            config,
          }),
        options.signal,
      );
      const rawText = stripJsonCodeFence(response.text ?? "");
      if (!rawText) {
        throw new AiProviderError(
          "The AI service returned an empty structured response.",
          502,
          "AI_EMPTY_RESPONSE",
        );
      }
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        throw new AiProviderError(
          "The AI service returned malformed JSON for a structured response.",
          502,
          "AI_INVALID_JSON",
        );
      }
      return options.parse(parsedJson);
    } catch (error) {
      throw mapProviderError(error);
    }
  }

  async chatTurn(options: {
    systemPrompt: string;
    contents: AiConversationTurn[];
    tools?: AiToolDeclaration[];
    temperature?: number;
    model?: string;
    fallbackModels?: readonly string[];
    signal?: AbortSignal;
    onTextDelta?: (delta: string) => void;
  }): Promise<AiTurnResponse> {
    const ai = this.getClient();
    const config: GenerateContentConfig = {
      systemInstruction: options.systemPrompt,
      ...(options.temperature !== undefined ? { temperature: options.temperature } : {}),
      ...(options.signal ? { abortSignal: options.signal } : {}),
      ...(options.tools && options.tools.length > 0
        ? {
            tools: [
              {
                functionDeclarations: toFunctionDeclarations(options.tools),
              },
            ],
          }
        : {}),
    };

    const contents = toGeminiContents(options.contents);
    const primaryModel = options.model?.trim() || this.model;
    const candidateModels = [
      primaryModel,
      ...(options.fallbackModels ?? []).filter((m) => m && m !== primaryModel),
    ];

    let lastError: unknown;
    for (let i = 0; i < candidateModels.length; i += 1) {
      const activeModel = candidateModels[i]!;
      let emittedText = false;
      try {
        if (options.onTextDelta) {
          const stream = await ai.models.generateContentStream({
            model: activeModel,
            contents,
            config,
          });

          let fullText = "";
          const toolCalls: AiToolCall[] = [];
          const rawParts: Part[] = [];

          for await (const chunk of stream) {
            const parts = chunk.candidates?.[0]?.content?.parts;
            if (parts && parts.length > 0) {
              for (const part of parts) {
                appendRawPart(rawParts, part);
                if (typeof part.text === "string" && part.text.length > 0 && !part.thought) {
                  fullText += part.text;
                  emittedText = true;
                  options.onTextDelta(part.text);
                }
                if (part.functionCall?.name) {
                  toolCalls.push({
                    ...(part.functionCall.id ? { id: part.functionCall.id } : {}),
                    name: part.functionCall.name,
                    args: (part.functionCall.args as Record<string, unknown> | undefined) ?? {},
                  });
                }
              }
            } else if (typeof chunk.text === "string" && chunk.text.length > 0) {
              fullText += chunk.text;
              emittedText = true;
              appendRawPart(rawParts, { text: chunk.text });
              options.onTextDelta(chunk.text);
            }
          }

          return {
            text: fullText,
            toolCalls,
            ...(rawParts.length > 0 ? { rawParts } : {}),
          };
        }

        const response = await ai.models.generateContent({
          model: activeModel,
          contents,
          config,
        });

        const rawParts = response.candidates?.[0]?.content?.parts ?? [];
        let fullText = "";
        const toolCalls: AiToolCall[] = [];

        if (rawParts.length > 0) {
          for (const part of rawParts) {
            if (typeof part.text === "string" && part.text.length > 0 && !part.thought) {
              fullText += part.text;
            }
            if (part.functionCall?.name) {
              toolCalls.push({
                ...(part.functionCall.id ? { id: part.functionCall.id } : {}),
                name: part.functionCall.name,
                args: (part.functionCall.args as Record<string, unknown> | undefined) ?? {},
              });
            }
          }
        } else if (typeof response.text === "string") {
          fullText = response.text;
        }

        return {
          text: fullText,
          toolCalls,
          ...(rawParts.length > 0 ? { rawParts } : {}),
        };
      } catch (error) {
        lastError = error;
        const canRetry =
          !emittedText &&
          !options.signal?.aborted &&
          i < candidateModels.length - 1 &&
          isTransientAvailabilityError(error);
        if (!canRetry) {
          throw mapProviderError(error);
        }
      }
    }

    throw mapProviderError(lastError);
  }

  async embedBatch(texts: string[]): Promise<number[][] | null> {
    if (!this.isConfigured()) {
      return null;
    }
    if (texts.length === 0) {
      return [];
    }

    try {
      const ai = this.getClient();
      const response = await ai.models.embedContent({
        model: this.embeddingModel,
        contents: texts,
      });
      const embeddings = response.embeddings;
      if (!embeddings || embeddings.length !== texts.length) {
        return null;
      }
      const vectors = embeddings.map((item) => item.values ?? []);
      if (vectors.some((vec) => vec.length === 0)) {
        return null;
      }
      return vectors;
    } catch {
      return null;
    }
  }
}

export function createDefaultAiProvider(options?: GeminiProviderOptions): AiProvider {
  return new GeminiAiProvider(options);
}
