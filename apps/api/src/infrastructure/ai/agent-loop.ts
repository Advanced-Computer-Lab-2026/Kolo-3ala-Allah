import {
  analyzePromptSecurity,
  assertToolPermission,
  fenceUntrustedData,
  filterToolsForCaller,
  sanitizeAssistantOutput,
} from "./security.js";
import {
  AiNotConfiguredError,
  AiProviderError,
  AiSecurityError,
  type AiCaller,
  type AiConversationTurn,
  type AiMessage,
  type AiProposedAction,
  type AiProvider,
  type AiStreamEvent,
  type AiToolDeclaration,
  type AiToolDefinition,
  type AiToolResponsePart,
  type AiToolTrace,
} from "./types.js";

export type RunAgentLoopOptions = {
  provider: AiProvider;
  systemPrompt: string;
  history: AiMessage[];
  userMessage: string;
  tools: readonly AiToolDefinition[];
  caller: AiCaller;
  maxSteps?: number;
  temperature?: number;
  model?: string;
  fallbackModels?: readonly string[];
  signal?: AbortSignal;
  /**
   * When true, the first state-changing tool call pauses the loop and is returned
   * as `proposedAction` instead of running. The caller asks the user to confirm it.
   */
  requireConfirmation?: boolean;
  onEvent?: (event: AiStreamEvent) => void;
};

export type RunAgentLoopResult = {
  text: string;
  toolCalls: AiToolTrace[];
  mutated: boolean;
  proposedAction?: AiProposedAction;
};

const MAX_DESCRIBED_ARG_LENGTH = 80;
const MAX_DESCRIPTION_LENGTH = 280;

export function toolCallRequiresConfirmation(
  tool: AiToolDefinition,
  args: Record<string, unknown>,
): boolean {
  return tool.requiresConfirmation ? tool.requiresConfirmation(args) : Boolean(tool.mutatesData);
}

function describeArgValue(value: unknown): string | null {
  if (typeof value === "string") {
    const trimmed = value.replace(/\s+/g, " ").trim();
    if (!trimmed) return null;
    return trimmed.length > MAX_DESCRIBED_ARG_LENGTH
      ? `${trimmed.slice(0, MAX_DESCRIBED_ARG_LENGTH - 1)}…`
      : trimmed;
  }
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return null;
}

/** Plain-language summary of a tool call for the confirmation message. */
export function describeToolCall(tool: AiToolDefinition, args: Record<string, unknown>): string {
  let description: string;
  if (tool.describeCall) {
    description = tool.describeCall(args);
  } else {
    const details = Object.entries(args)
      .map(([key, value]) => {
        const text = describeArgValue(value);
        return text === null ? null : `${key}: ${text}`;
      })
      .filter((entry): entry is string => entry !== null);
    description = details.length > 0 ? `${tool.label} (${details.join(", ")})` : tool.label;
  }
  const trimmed = description.replace(/\s+/g, " ").trim() || tool.label;
  return trimmed.length > MAX_DESCRIPTION_LENGTH
    ? `${trimmed.slice(0, MAX_DESCRIPTION_LENGTH - 1)}…`
    : trimmed;
}

const DEFAULT_MAX_STEPS = 8;

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
    a.localeCompare(b),
  );
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(",")}}`;
}

function buildInitialTurns(history: AiMessage[], userMessage: string): AiConversationTurn[] {
  const turns: AiConversationTurn[] = history.map((msg) =>
    msg.role === "user"
      ? { role: "user", text: msg.content }
      : { role: "model", text: msg.content },
  );
  turns.push({ role: "user", text: userMessage });
  return turns;
}

export async function runAgentLoop(options: RunAgentLoopOptions): Promise<RunAgentLoopResult> {
  const {
    provider,
    systemPrompt,
    history,
    userMessage,
    tools,
    caller,
    temperature,
    model,
    fallbackModels,
    signal,
    requireConfirmation = false,
    onEvent,
  } = options;
  const maxSteps = Math.max(1, options.maxSteps ?? DEFAULT_MAX_STEPS);

  if (!provider.isConfigured()) {
    throw new AiNotConfiguredError();
  }

  const security = analyzePromptSecurity(userMessage);
  if (security.blocked) {
    throw new AiSecurityError(
      security.reason ?? "This request was blocked by prompt security policy.",
      400,
      "PROMPT_INJECTION_BLOCKED",
    );
  }

  const allowedTools = filterToolsForCaller(tools, caller);
  const allToolsByName = new Map<string, AiToolDefinition>(tools.map((tool) => [tool.name, tool]));
  const declarations: AiToolDeclaration[] = allowedTools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    parametersJsonSchema: tool.parametersJsonSchema,
  }));

  const contents = buildInitialTurns(history, security.sanitizedMessage);
  const traces: AiToolTrace[] = [];
  const seenCallSignatures = new Set<string>();
  let mutated = false;
  let finalText = "";
  let repeatedLoopDetected = false;

  for (let step = 0; step < maxSteps; step += 1) {
    if (signal?.aborted) {
      throw new AiProviderError("The AI request was cancelled.", 499, "AI_ABORTED");
    }

    let streamedInTurn = "";
    const turnResponse = await provider.chatTurn({
      systemPrompt,
      contents,
      tools: declarations,
      ...(temperature !== undefined ? { temperature } : {}),
      ...(model ? { model } : {}),
      ...(fallbackModels && fallbackModels.length > 0 ? { fallbackModels } : {}),
      ...(signal ? { signal } : {}),
      ...(onEvent
        ? {
            onTextDelta: (delta: string) => {
              streamedInTurn += delta;
              onEvent({ type: "delta", text: delta });
            },
          }
        : {}),
    });

    if (turnResponse.toolCalls.length === 0) {
      finalText = sanitizeAssistantOutput(turnResponse.text);
      if (onEvent && streamedInTurn.length === 0 && finalText.length > 0) {
        onEvent({ type: "delta", text: finalText });
      }
      onEvent?.({
        type: "done",
        text: finalText,
        toolCalls: traces,
        mutated,
      });
      return { text: finalText, toolCalls: traces, mutated };
    }

    contents.push({
      role: "model",
      ...(turnResponse.text ? { text: turnResponse.text } : {}),
      toolCalls: turnResponse.toolCalls,
      ...(turnResponse.rawParts ? { rawParts: turnResponse.rawParts } : {}),
    });

    const toolResponses: AiToolResponsePart[] = [];

    for (let idx = 0; idx < turnResponse.toolCalls.length; idx += 1) {
      const call = turnResponse.toolCalls[idx]!;
      const callId = call.id ?? `call_${step + 1}_${idx + 1}`;
      const signature = `${call.name}:${stableStringify(call.args)}`;

      if (seenCallSignatures.has(signature)) {
        repeatedLoopDetected = true;
        const summary = `Skipped repeated identical call to "${call.name}".`;
        traces.push({
          callId,
          toolName: call.name,
          label: allToolsByName.get(call.name)?.label ?? call.name,
          ok: false,
          summary,
          mutatesData: false,
        });
        onEvent?.({
          type: "tool_result",
          callId,
          toolName: call.name,
          label: allToolsByName.get(call.name)?.label ?? call.name,
          ok: false,
          summary,
          mutatesData: false,
        });
        toolResponses.push({
          id: callId,
          name: call.name,
          response: {
            ok: false,
            error:
              "Repeated identical tool call detected. Use the information already retrieved to answer the user.",
          },
        });
        continue;
      }

      seenCallSignatures.add(signature);

      const candidate = allToolsByName.get(call.name);
      let validatedTool: AiToolDefinition;
      try {
        assertToolPermission(candidate, caller);
        validatedTool = candidate;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Tool invocation is not permitted.";
        const label = candidate?.label ?? call.name;
        traces.push({
          callId,
          toolName: call.name,
          label,
          ok: false,
          summary: message,
          mutatesData: false,
        });
        onEvent?.({
          type: "tool_result",
          callId,
          toolName: call.name,
          label,
          ok: false,
          summary: message,
          mutatesData: false,
        });
        toolResponses.push({
          id: callId,
          name: call.name,
          response: {
            ok: false,
            error: fenceUntrustedData(`tool_error:${call.name}`, { error: message }),
          },
        });
        continue;
      }

      if (requireConfirmation && toolCallRequiresConfirmation(validatedTool, call.args)) {
        // Pause before any state change. Earlier read-only calls in this turn already ran;
        // the remaining calls are dropped and the user decides whether this one runs.
        const proposedAction: AiProposedAction = {
          toolName: validatedTool.name,
          label: validatedTool.label,
          description: describeToolCall(validatedTool, call.args),
          args: call.args,
        };
        const leadIn = sanitizeAssistantOutput(turnResponse.text);
        const text =
          leadIn ||
          `I'm ready to ${proposedAction.description.charAt(0).toLowerCase()}${proposedAction.description.slice(1)}. Please confirm or cancel below.`;
        if (onEvent && streamedInTurn.length === 0) {
          onEvent({ type: "delta", text });
        }
        return { text, toolCalls: traces, mutated, proposedAction };
      }

      const mutatesData = Boolean(validatedTool.mutatesData);
      onEvent?.({
        type: "tool_start",
        callId,
        toolName: validatedTool.name,
        label: validatedTool.label,
        mutatesData,
      });

      let execResult: { ok: boolean; data?: unknown; error?: string; summary?: string };
      try {
        execResult = await validatedTool.execute(call.args, {
          caller,
          ...(signal ? { signal } : {}),
        });
      } catch (err) {
        const errMessage = err instanceof Error ? err.message : "Tool execution failed.";
        execResult = {
          ok: false,
          error: errMessage,
          summary: errMessage,
        };
      }

      if (execResult.ok && mutatesData) {
        mutated = true;
      }

      const summary =
        execResult.summary ??
        (execResult.ok ? "Completed." : (execResult.error ?? "Tool execution failed."));

      traces.push({
        callId,
        toolName: validatedTool.name,
        label: validatedTool.label,
        ok: execResult.ok,
        summary,
        mutatesData,
      });

      onEvent?.({
        type: "tool_result",
        callId,
        toolName: validatedTool.name,
        label: validatedTool.label,
        ok: execResult.ok,
        summary,
        mutatesData,
      });

      const fencedPayload = fenceUntrustedData(
        `tool:${validatedTool.name}`,
        execResult.ok ? (execResult.data ?? { summary }) : { error: execResult.error ?? summary },
      );

      toolResponses.push({
        id: callId,
        name: validatedTool.name,
        response: {
          ok: execResult.ok,
          result: fencedPayload,
        },
      });
    }

    contents.push({
      role: "tool",
      responses: toolResponses,
    });

    if (repeatedLoopDetected) {
      break;
    }
  }

  // Final synthesis turn without tools if maxSteps was hit or a repeated call loop broke early
  if (signal?.aborted) {
    throw new AiProviderError("The AI request was cancelled.", 499, "AI_ABORTED");
  }

  let streamedInFinal = "";
  const synthesis = await provider.chatTurn({
    systemPrompt,
    contents,
    tools: [],
    ...(temperature !== undefined ? { temperature } : {}),
    ...(signal ? { signal } : {}),
    ...(onEvent
      ? {
          onTextDelta: (delta: string) => {
            streamedInFinal += delta;
            onEvent({ type: "delta", text: delta });
          },
        }
      : {}),
  });

  finalText =
    sanitizeAssistantOutput(synthesis.text) ||
    "I completed the available steps, but could not generate a complete summary. Please try rephrasing your request.";

  if (onEvent && streamedInFinal.length === 0 && finalText.length > 0) {
    onEvent({ type: "delta", text: finalText });
  }
  onEvent?.({
    type: "done",
    text: finalText,
    toolCalls: traces,
    mutated,
  });

  return { text: finalText, toolCalls: traces, mutated };
}
