export {
  AiError,
  AiNotConfiguredError,
  AiProviderError,
  AiSecurityError,
  type AiCaller,
  type AiConversationTurn,
  type AiMessage,
  type AiPendingActionView,
  type AiProposedAction,
  type AiProvider,
  type AiRole,
  type AiStreamEvent,
  type AiToolCall,
  type AiToolDeclaration,
  type AiToolDefinition,
  type AiToolExecutionContext,
  type AiToolExecutionResult,
  type AiToolResponsePart,
  type AiToolResult,
  type AiToolTrace,
  type AiTurnContent,
  type AiTurnResponse,
} from "./types.js";

export {
  GeminiAiProvider,
  createDefaultAiProvider,
  type GeminiProviderOptions,
} from "./gemini-provider.js";

export {
  analyzePromptSecurity,
  assertToolPermission,
  fenceUntrustedData,
  filterToolsForCaller,
  sanitizeAssistantOutput,
  type PromptSecurityAnalysis,
} from "./security.js";

export {
  describeToolCall,
  runAgentLoop,
  toolCallRequiresConfirmation,
  type RunAgentLoopOptions,
  type RunAgentLoopResult,
} from "./agent-loop.js";
