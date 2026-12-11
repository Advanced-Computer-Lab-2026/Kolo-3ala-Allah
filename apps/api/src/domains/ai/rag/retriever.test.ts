import { describe, expect, it, vi } from "vitest";

import { loadChronosKnowledgeBase, mapStakeholdersToRoles } from "./parser.js";
import {
  ChronosRagRetriever,
  extractRequirementNumbers,
  formatRetrievedContext,
  getChronosRagRetriever,
} from "./retriever.js";
import type { RagEmbeddingProvider } from "./types.js";

describe("Chronos RAG knowledge base parser", () => {
  it("parses all 126+ functional requirements plus NFRs, policy docs, and curriculum", () => {
    const kb = loadChronosKnowledgeBase();

    expect(kb.requirements.size).toBeGreaterThanOrEqual(126);
    expect(kb.requirementChunks.size).toBe(kb.requirements.size);

    const req1 = kb.requirements.get(1);
    expect(req1).toBeDefined();
    expect(req1?.allowedRoles).toEqual([
      "normal-student",
      "advising-student",
      "advisor",
      "coordinator",
      "administrator",
    ]);

    const req10 = kb.requirements.get(10);
    expect(req10).toBeDefined();
    expect(req10?.allowedRoles).toEqual(["administrator"]);

    const categories = new Set(kb.chunks.map((c) => c.category));
    expect(categories.has("requirement")).toBe(true);
    expect(categories.has("non-functional")).toBe(true);
    expect(categories.has("policy-doc")).toBe(true);
    expect(categories.has("curriculum")).toBe(true);
  });

  it("maps stakeholder strings to normalized Chronos role slugs", () => {
    expect(
      mapStakeholdersToRoles(
        "Normal Student / Advising Student / Advisor / Coordinator / Administrator",
      ),
    ).toEqual(["normal-student", "advising-student", "advisor", "coordinator", "administrator"]);
    expect(mapStakeholdersToRoles("Advising Student / Advisor")).toEqual([
      "advising-student",
      "advisor",
    ]);
    expect(mapStakeholdersToRoles("Coordinator")).toEqual(["coordinator"]);
  });
});

describe("extractRequirementNumbers", () => {
  it("extracts requirement numbers from common patterns", () => {
    expect(extractRequirementNumbers("Explain REQ-40")).toEqual([40]);
    expect(extractRequirementNumbers("What is requirement 83?")).toEqual([83]);
    expect(extractRequirementNumbers("Check req 6 and 7")).toEqual([6, 7]);
    expect(extractRequirementNumbers("Compare requirements 6, 7 and 8")).toEqual([6, 7, 8]);
    expect(extractRequirementNumbers("Details on requirement #40")).toEqual([40]);
    expect(extractRequirementNumbers("See #102 for rules")).toEqual([102]);
  });

  it("does not misparse course codes or student IDs as requirement numbers", () => {
    expect(extractRequirementNumbers("Prerequisites for CSEN 501")).toEqual([]);
    expect(extractRequirementNumbers("Look up student 58-1234")).toEqual([]);
    expect(extractRequirementNumbers("Can student 58-1234 take CSEN 501 and DMET 502?")).toEqual(
      [],
    );
    expect(extractRequirementNumbers("Check requirement 83 for CSEN 501 and 58-1234")).toEqual([
      83,
    ]);
  });
});

describe("ChronosRagRetriever", () => {
  const retriever = getChronosRagRetriever();

  it("performs O(1) requirement lookup annotated with role permissions", () => {
    const denied = retriever.getRequirementById(10, "normal-student");
    expect(denied).not.toBeNull();
    expect(denied?.requirementId).toBe(10);
    expect(denied?.permittedForRole).toBe(false);

    const allowed = retriever.getRequirementById(10, "administrator");
    expect(allowed).not.toBeNull();
    expect(allowed?.requirementId).toBe(10);
    expect(allowed?.permittedForRole).toBe(true);

    expect(retriever.getRequirementById(9999, "administrator")).toBeNull();
  });

  it("prioritizes exact requirement numbers and boosts dependencies", async () => {
    const results = await retriever.search({
      query: "Tell me about REQ-10",
      callerRole: "normal-student",
      limit: 5,
    });

    expect(results.length).toBeGreaterThan(0);
    expect(results[0]?.requirementId).toBe(10);
    expect(results[0]?.permittedForRole).toBe(false);

    // REQ-10 depends on REQ-9
    const depResult = results.find((r) => r.requirementId === 9);
    expect(depResult).toBeDefined();
  });

  it("retrieves the feature guide for rooms, halls, events and confirmations", async () => {
    const sourceFor = async (query: string, callerRole: string) =>
      (await retriever.search({ query, callerRole, limit: 6 })).map((chunk) => chunk.source);

    expect(await sourceFor("can I book a room for tomorrow at 10?", "normal-student")).toContain(
      "docs/assistant-feature-guide.md#room-search-and-booking",
    );
    expect(await sourceFor("request a lecture hall for my club", "normal-student")).toContain(
      "docs/assistant-feature-guide.md#lecture-hall-requests",
    );
    expect(
      await sourceFor("what happens to bookings when a room closure is created", "coordinator"),
    ).toContain("docs/assistant-feature-guide.md#staff-reservation-oversight-and-closures");
    expect(await sourceFor("why do I need to confirm actions?", "advisor")).toContain(
      "docs/assistant-feature-guide.md#confirming-assistant-actions",
    );
  });

  it("retrieves the Academic insights and recommendations guide for trends, staleness, and recommendations", async () => {
    const insightsSource = "docs/assistant-feature-guide.md#academic-insights-and-recommendations";
    const sourceFor = async (query: string, callerRole: string) =>
      (await retriever.search({ query, callerRole, limit: 6 })).map((chunk) => chunk.source);

    expect(await sourceFor("how do academic insights and analytics work?", "advisor")).toContain(
      insightsSource,
    );
    expect(await sourceFor("show me gpa trend and probation trend rules", "coordinator")).toContain(
      insightsSource,
    );
    expect(
      await sourceFor("when do I get my semester recommendation notification?", "normal-student"),
    ).toContain(insightsSource);
    expect(
      await sourceFor("what does out of date mean on cached insights?", "administrator"),
    ).toContain(insightsSource);
    expect(
      await sourceFor(
        "how do I regenerate stale AI recommendations for at-risk students?",
        "advisor",
      ),
    ).toContain(insightsSource);

    // A student asking about staff insights only learns that it is staff-only and sees no student data.
    const studentChunks = await retriever.search({
      query: "can I open the academic insights page for staff trends?",
      callerRole: "normal-student",
      limit: 6,
    });
    const guideChunk = studentChunks.find((c) => c.source === insightsSource);
    expect(guideChunk).toBeDefined();
    expect(guideChunk?.content).toMatch(/cannot open the \*\*Academic\s+insights\*\* page/i);
    expect(guideChunk?.content).not.toMatch(/\b\d{2}-\d{4,6}\b/);
  });

  it("retrieves relevant requirements for natural-language Chronos queries", async () => {
    const swapResults = await retriever.search({
      query: "how do I swap my group?",
      callerRole: "normal-student",
      limit: 6,
    });
    expect(swapResults.some((c) => /group.*swap|swap.*group/i.test(c.content))).toBe(true);

    const refundResults = await retriever.search({
      query: "extra credit hours refund",
      callerRole: "advising-student",
      limit: 6,
    });
    expect(
      refundResults.some(
        (c) =>
          /extra.*hour|extra.*credit/i.test(c.content) && /refund|wallet|fee|pay/i.test(c.content),
      ),
    ).toBe(true);

    const probationResults = await retriever.search({
      query: "probation warning email",
      callerRole: "advisor",
      limit: 6,
    });
    expect(probationResults.some((c) => /probation/i.test(c.content))).toBe(true);

    const graduationResults = await retriever.search({
      query: "graduation plan exit exam",
      callerRole: "advising-student",
      limit: 6,
    });
    expect(
      graduationResults.some(
        (c) => /graduation\s+plan/i.test(c.content) || /exit\s+exam/i.test(c.content),
      ),
    ).toBe(true);
  });

  it("filters out curriculum chunks when includeCurriculum is false", async () => {
    const results = await retriever.search({
      query: "CSEN 102 Introduction to Computer Science",
      includeCurriculum: false,
      limit: 6,
    });
    expect(results.every((c) => c.category !== "curriculum")).toBe(true);

    const withCurriculum = await retriever.search({
      query: "CSEN 102 Introduction to Computer Science",
      includeCurriculum: true,
      limit: 6,
    });
    expect(withCurriculum.some((c) => c.category === "curriculum")).toBe(true);
  });

  it("supports optional semantic embedding boost with lazy caching and graceful fallback", async () => {
    const embedBatch = vi.fn(async (texts: string[]) =>
      texts.map((text) => (/swap/i.test(text) ? [1, 0, 0] : [0, 1, 0])),
    );
    const provider: RagEmbeddingProvider = { embedBatch };
    const semanticRetriever = new ChronosRagRetriever(loadChronosKnowledgeBase(), provider);

    const first = await semanticRetriever.search({
      query: "swap group",
      callerRole: "normal-student",
      limit: 5,
    });
    expect(first.length).toBeGreaterThan(0);
    expect(embedBatch).toHaveBeenCalledTimes(1);
    const firstBatchSize = embedBatch.mock.calls[0]?.[0]?.length ?? 0;

    // Second identical search should only embed the query (chunks are cached)
    await semanticRetriever.search({
      query: "swap group",
      callerRole: "normal-student",
      limit: 5,
    });
    expect(embedBatch).toHaveBeenCalledTimes(2);
    const secondBatchSize = embedBatch.mock.calls[1]?.[0]?.length ?? 0;
    expect(secondBatchSize).toBeLessThan(firstBatchSize);
    expect(secondBatchSize).toBe(1);

    // Graceful fallback when provider returns null
    const nullRetriever = new ChronosRagRetriever(loadChronosKnowledgeBase(), {
      embedBatch: async () => null,
    });
    const fallbackResults = await nullRetriever.search({
      query: "probation warning email",
      limit: 4,
    });
    expect(fallbackResults.length).toBeGreaterThan(0);
  });

  it("formats retrieved context with explicit role permission annotations", () => {
    const req1 = retriever.getRequirementById(1, "normal-student");
    const req10 = retriever.getRequirementById(10, "normal-student");
    expect(req1).not.toBeNull();
    expect(req10).not.toBeNull();

    const formatted = formatRetrievedContext([req1!, req10!], "normal-student");
    expect(formatted).toContain("PERMITTED for normal-student");
    expect(formatted).toContain("RESTRICTED for normal-student");
    expect(formatted).toContain("REQ-1");
    expect(formatted).toContain("REQ-10");
  });
});
