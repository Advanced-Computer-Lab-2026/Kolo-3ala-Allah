/**
 * Deterministic graph matching for the Smart Schedule Swap Marketplace.
 *
 * Fairness policy (greedy, not globally optimal):
 * 1. Prefer valid direct (2-student) cycles over three-student cycles.
 * 2. Within the same match type, prefer the cycle whose oldest Open request
 *    was submitted earliest (FIFO by createdAt).
 * 3. Tie-break by lexicographically smallest canonical candidate key
 *    (sorted request IDs in the cycle's minimum rotation).
 *
 * Candidates are partitioned by term, major, semester and registered course-set
 * identity. Within each partition, destination-group indexing builds desire
 * edges only between students whose current groups match a peer's desires —
 * the full eligible partition is considered, so request-list position cannot
 * permanently exclude a compatible pair or triple.
 *
 * Proposal loop (H05): callers must enumerate ordered candidates, check
 * suppression, attempt transactional reservation, and only then mark
 * participants unavailable. Do not greedily discard overlapping alternatives
 * before suppression/reservation outcomes are known.
 *
 * Complexity (per partition of n requests, g distinct current groups, e desire
 * edges, c candidate cycles):
 * - Indexing and edge build: O(n + Σ desires × |group|).
 * - Direct cycles: O(e).
 * - Three-student cycles: O(Σ outdeg(a)×outdeg(b)) over desire successors.
 * - Sort: O(c log c).
 * Dense complete desire graphs are expensive (up to O(n³) circular checks) but
 * university cohorts are sparse in group count; matching remains complete for
 * the partition rather than window-truncated.
 */

export type MatchAlgorithmNode = {
  requestId: string;
  createdAt: Date;
  currentGroup: string;
  desiredGroups: readonly string[];
  /** termId|major|semester|sortedCourseCodes */
  partitionKey: string;
};

export type MatchAlgorithmCycle = {
  matchType: "direct" | "circular";
  /** Canonical identity: sorted request IDs joined with "|". */
  candidateKey: string;
  /**
   * Directed exchange order: participant[i] receives participant[i+1]'s
   * current group (wrapping for circular). For direct matches length is 2.
   */
  participantRequestIds: string[];
  /** Destination group for each participant in the same order. */
  destinationGroups: string[];
  oldestCreatedAt: Date;
};

/** @deprecated Kept for test fixtures that assert late requests sit past historic window sizes. */
export const MARKETPLACE_MATCH_BATCH_SIZE = 500;

function rotateToCanonical(ids: string[]): string[] {
  if (ids.length === 0) return [];
  let best = ids;
  let bestKey = ids.join("|");
  for (let offset = 1; offset < ids.length; offset++) {
    const rotated = [...ids.slice(offset), ...ids.slice(0, offset)];
    const key = rotated.join("|");
    if (key < bestKey) {
      best = rotated;
      bestKey = key;
    }
  }
  return best;
}

function candidateKeyFor(ids: readonly string[]): string {
  return [...ids].sort().join("|");
}

function oldestCreatedAt(nodes: readonly MatchAlgorithmNode[]): Date {
  return nodes.reduce(
    (oldest, node) => (node.createdAt < oldest ? node.createdAt : oldest),
    nodes[0]!.createdAt,
  );
}

function compareNodes(left: MatchAlgorithmNode, right: MatchAlgorithmNode) {
  const timeDelta = left.createdAt.getTime() - right.createdAt.getTime();
  if (timeDelta !== 0) return timeDelta;
  return left.requestId.localeCompare(right.requestId);
}

function compareCycles(left: MatchAlgorithmCycle, right: MatchAlgorithmCycle) {
  if (left.matchType !== right.matchType) {
    return left.matchType === "direct" ? -1 : 1;
  }
  const timeDelta = left.oldestCreatedAt.getTime() - right.oldestCreatedAt.getTime();
  if (timeDelta !== 0) return timeDelta;
  return left.candidateKey.localeCompare(right.candidateKey);
}

/**
 * Enumerate every valid direct and circular candidate in a node set, sorted by
 * the fairness policy. Does not apply disjoint selection.
 * Uses destination-group indexing so unrelated groups are never compared.
 */
export function enumerateMarketplaceCycles(
  nodes: readonly MatchAlgorithmNode[],
): MatchAlgorithmCycle[] {
  if (nodes.length < 2) return [];

  const byId = new Map(nodes.map((node) => [node.requestId, node]));
  const byCurrentGroup = new Map<string, MatchAlgorithmNode[]>();
  for (const node of nodes) {
    const bucket = byCurrentGroup.get(node.currentGroup);
    if (bucket) bucket.push(node);
    else byCurrentGroup.set(node.currentGroup, [node]);
  }

  const successors = new Map<string, Set<string>>();
  for (const node of nodes) {
    const next = new Set<string>();
    for (const desired of node.desiredGroups) {
      if (desired === node.currentGroup) continue;
      for (const peer of byCurrentGroup.get(desired) ?? []) {
        if (peer.requestId === node.requestId) continue;
        next.add(peer.requestId);
      }
    }
    successors.set(node.requestId, next);
  }

  const candidates: MatchAlgorithmCycle[] = [];
  const seenKeys = new Set<string>();

  for (const a of nodes) {
    for (const bId of successors.get(a.requestId) ?? []) {
      if (bId <= a.requestId) continue;
      const bSuccessors = successors.get(bId);
      if (!bSuccessors?.has(a.requestId)) continue;
      const b = byId.get(bId);
      if (!b) continue;
      const ordered = [a.requestId, b.requestId];
      const destinations = [b.currentGroup, a.currentGroup];
      const key = candidateKeyFor(ordered);
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      candidates.push({
        matchType: "direct",
        candidateKey: key,
        participantRequestIds: ordered,
        destinationGroups: destinations,
        oldestCreatedAt: oldestCreatedAt([a, b]),
      });
    }
  }

  for (const a of nodes) {
    for (const bId of successors.get(a.requestId) ?? []) {
      if (bId === a.requestId) continue;
      for (const cId of successors.get(bId) ?? []) {
        if (cId === a.requestId || cId === bId) continue;
        const cSuccessors = successors.get(cId);
        if (!cSuccessors?.has(a.requestId)) continue;
        const b = byId.get(bId);
        const c = byId.get(cId);
        if (!b || !c) continue;
        if (
          a.currentGroup === b.currentGroup ||
          b.currentGroup === c.currentGroup ||
          c.currentGroup === a.currentGroup
        ) {
          continue;
        }
        const rotated = rotateToCanonical([a.requestId, bId, cId]);
        const orderedNodes = rotated.map((id) => byId.get(id)!);
        const destinations = orderedNodes.map((_node, index) => {
          const next = orderedNodes[(index + 1) % orderedNodes.length]!;
          return next.currentGroup;
        });
        const valid = orderedNodes.every((node, index) => {
          const next = orderedNodes[(index + 1) % orderedNodes.length]!;
          return node.desiredGroups.includes(next.currentGroup);
        });
        if (!valid) continue;
        const key = candidateKeyFor(rotated);
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);
        candidates.push({
          matchType: "circular",
          candidateKey: key,
          participantRequestIds: rotated,
          destinationGroups: destinations,
          oldestCreatedAt: oldestCreatedAt(orderedNodes),
        });
      }
    }
  }

  return candidates.sort(compareCycles);
}

/**
 * Build ordered candidate cycles across all partitions using full-partition
 * destination-group indexing. Position in the request list cannot starve a
 * compatible cycle. Options are accepted for backward compatibility and ignored.
 */
export function findMarketplaceCycles(
  nodes: readonly MatchAlgorithmNode[],
  _options: {
    batchSize?: number;
    batchOverlap?: number;
  } = {},
): MatchAlgorithmCycle[] {
  const byPartition = new Map<string, MatchAlgorithmNode[]>();
  for (const node of nodes) {
    const bucket = byPartition.get(node.partitionKey);
    if (bucket) bucket.push(node);
    else byPartition.set(node.partitionKey, [node]);
  }

  const selected: MatchAlgorithmCycle[] = [];
  const seenKeys = new Set<string>();

  for (const partitionNodes of byPartition.values()) {
    if (partitionNodes.length < 2) continue;
    const ordered = [...partitionNodes].sort(compareNodes);
    for (const cycle of enumerateMarketplaceCycles(ordered)) {
      if (seenKeys.has(cycle.candidateKey)) continue;
      seenKeys.add(cycle.candidateKey);
      selected.push(cycle);
    }
  }

  return selected.sort(compareCycles);
}

/**
 * Greedy disjoint selection after a proposal attempt succeeds. Used by tests and
 * by callers that already verified suppression/reservation for earlier picks.
 */
export function selectDisjointCycles(
  candidates: readonly MatchAlgorithmCycle[],
  unavailableRequestIds: ReadonlySet<string> = new Set(),
): MatchAlgorithmCycle[] {
  const used = new Set(unavailableRequestIds);
  const selected: MatchAlgorithmCycle[] = [];
  for (const candidate of candidates) {
    if (candidate.participantRequestIds.some((id) => used.has(id))) continue;
    for (const id of candidate.participantRequestIds) used.add(id);
    selected.push(candidate);
  }
  return selected;
}
