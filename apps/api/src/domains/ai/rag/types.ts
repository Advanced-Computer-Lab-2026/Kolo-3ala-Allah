export type KnowledgeCategory = "requirement" | "non-functional" | "policy-doc" | "curriculum";

export type RequirementRecord = {
  id: number;
  dependsOn: string;
  stakeholders: string;
  allowedRoles: string[];
  action: string;
  comments: string;
  sprint: string;
};

export type KnowledgeChunk = {
  id: string;
  category: KnowledgeCategory;
  title: string;
  content: string;
  source: string;
  requirementId?: number;
  allowedRoles?: string[];
  keywords: string[];
};

export type RetrievedChunk = KnowledgeChunk & {
  score: number;
  permittedForRole?: boolean;
};

export type RagSearchOptions = {
  query: string;
  callerRole?: string;
  limit?: number;
  includeCurriculum?: boolean;
};

export type RagEmbeddingProvider = {
  embedBatch: (texts: string[]) => Promise<number[][] | null>;
};

export type ChronosKnowledgeBase = {
  chunks: KnowledgeChunk[];
  requirements: Map<number, RequirementRecord>;
  requirementChunks: Map<number, KnowledgeChunk>;
  loadedFrom: string;
};
