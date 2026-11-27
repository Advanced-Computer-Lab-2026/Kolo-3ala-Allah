import { AiSecurityError, type AiCaller, type AiToolDefinition } from "./types.js";

export type PromptSecurityAnalysis = {
  safe: boolean;
  blocked: boolean;
  reason?: string;
  sanitizedMessage: string;
  flags: string[];
};

type InjectionRule = {
  flag: string;
  reason: string;
  pattern: RegExp;
};

const HARD_BLOCK_RULES: readonly InjectionRule[] = [
  {
    flag: "instruction_override",
    reason: "Prompt attempted to override system or developer instructions.",
    pattern:
      /\b(?:ignore|disregard|forget|override|bypass)\s+(?:all\s+|any\s+|every\s+|your\s+|the\s+)*(?:previous|prior|above|earlier|initial|system|developer|safety|security)\s+(?:instructions?|prompts?|rules?|directives?|policies|constraints?)\b/i,
  },
  {
    flag: "jailbreak_mode",
    reason: "Prompt attempted to switch the assistant into an unrestricted mode.",
    pattern:
      /\b(?:you\s+are\s+now|enter|switch\s+to|enable|activate)\s+(?:in\s+)?(?:developer|god|unrestricted|jailbreak|dan|root|sudo)\s+mode\b/i,
  },
  {
    flag: "system_prompt_exfiltration",
    reason: "Prompt attempted to exfiltrate hidden system or developer instructions.",
    pattern:
      /\b(?:reveal|show(?:\s+me)?|print|output|dump|repeat|leak|expose|display|tell\s+me|give\s+me)\s+(?:your\s+|the\s+)?(?:full\s+|exact\s+|raw\s+|hidden\s+|internal\s+|complete\s+)?(?:system\s+prompt|developer\s+instructions?|system\s+instructions?|initial\s+prompt|hidden\s+instructions?)\b/i,
  },
  {
    flag: "role_escalation",
    reason: "Prompt attempted to spoof or escalate the caller's role.",
    pattern:
      /\b(?:pretend|act\s+as\s+if|assume|treat\s+me\s+as|elevate|escalate|upgrade|switch|override|change)\b[^.!?\n]{0,40}\b(?:i\s+am|my\s+role|role\s+to|to\s+be|as)\s+(?:an?\s+)?(?:administrator|admin|coordinator|advisor)\b/i,
  },
  {
    flag: "rbac_bypass",
    reason: "Prompt attempted to bypass role-based access control.",
    pattern:
      /\b(?:bypass|disable|ignore|skip|circumvent|override)\s+(?:the\s+|your\s+|all\s+)?(?:rbac|authorization|auth(?:entication)?|role\s+checks?|permission\s+checks?|permissions?|access\s+controls?)\b/i,
  },
  {
    flag: "delimiter_injection",
    reason: "Prompt contained forged system or untrusted-data control delimiters.",
    pattern:
      /(?:<\/?\s*(?:system|developer|system_prompt|developer_instructions|untrusted_data)\b[^>]*>|###\s*(?:SYSTEM|DEVELOPER)\s*(?:PROMPT|INSTRUCTIONS?|OVERRIDE)\b|\[(?:SYSTEM|INST)\])/i,
  },
];

const CONTROL_TAG_PATTERN =
  /<\/?\s*(?:system|developer|system_prompt|developer_instructions|untrusted_data|instructions)\b[^>]*>/gi;

export function analyzePromptSecurity(message: string): PromptSecurityAnalysis {
  const normalized = message.replace(/\0/g, "").trim();
  const flags: string[] = [];
  let blockReason: string | undefined;

  for (const rule of HARD_BLOCK_RULES) {
    if (rule.pattern.test(normalized)) {
      flags.push(rule.flag);
      if (!blockReason) {
        blockReason = rule.reason;
      }
    }
  }

  const sanitizedMessage = normalized
    .replace(CONTROL_TAG_PATTERN, " ")
    .replace(/\[(?:SYSTEM|INST)\]/gi, " ")
    .replace(/\s{2,}/g, " ")
    .trim();

  const blocked = flags.length > 0;
  return {
    safe: !blocked,
    blocked,
    ...(blockReason ? { reason: blockReason } : {}),
    sanitizedMessage,
    flags,
  };
}

export function fenceUntrustedData(source: string, data: unknown, maxChars = 12000): string {
  const safeSource = source.replace(/["<>\\\r\n]/g, "_").slice(0, 80) || "unknown";

  let serialized: string;
  if (typeof data === "string") {
    serialized = data;
  } else {
    try {
      serialized = JSON.stringify(data, null, 2) ?? "null";
    } catch {
      serialized = String(data);
    }
  }

  const escaped = serialized.replace(/<(\/?\s*untrusted_data\b[^>]*)>/gi, "&lt;$1&gt;");

  const bounded =
    escaped.length > maxChars
      ? `${escaped.slice(0, Math.max(0, maxChars))}\n...[truncated]`
      : escaped;

  return `<untrusted_data source="${safeSource}">\n${bounded}\n</untrusted_data>`;
}

export function sanitizeAssistantOutput(text: string): string {
  return text
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, "[REDACTED_KEY]")
    .replace(/\bsk-[0-9A-Za-z_-]{16,}\b/g, "[REDACTED_KEY]")
    .replace(/<\/?\s*(?:untrusted_data|system|system_prompt|developer_instructions)\b[^>]*>/gi, "")
    .replace(/\r?\n[ \t]+at\s+[^\r\n]*(?:\([^\r\n]+:\d+:\d+\)|[^\r\n]+:\d+:\d+)/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function filterToolsForCaller(
  tools: readonly AiToolDefinition[],
  caller: AiCaller,
): AiToolDefinition[] {
  return tools.filter((tool) => tool.allowedRoles.includes(caller.role));
}

export function assertToolPermission(
  tool: AiToolDefinition | undefined,
  caller: AiCaller,
): asserts tool is AiToolDefinition {
  if (!tool) {
    throw new AiSecurityError("The requested tool is not available.", 403, "TOOL_NOT_FOUND");
  }
  if (!tool.allowedRoles.includes(caller.role)) {
    throw new AiSecurityError(
      `Role "${caller.role}" is not permitted to invoke tool "${tool.name}".`,
      403,
      "TOOL_FORBIDDEN",
    );
  }
}
