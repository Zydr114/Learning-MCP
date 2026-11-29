import type { DagEdge, NodeStatus } from "@learning-mcp/shared";
import type { DatabaseContext } from "../db/connection.js";
import { ValidationError } from "../errors.js";

/**
 * Validates that a directed graph is a DAG (no self-loops, no cycles) and
 * returns a deterministic topological ordering of node IDs.
 */
export function topologicalSortDag(
  nodeIds: string[],
  edges: DagEdge[],
): string[] {
  const nodeSet = new Set(nodeIds);
  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();

  for (const id of nodeIds) {
    inDegree.set(id, 0);
    adjacency.set(id, []);
  }

  const seenEdges = new Set<string>();
  for (const edge of edges) {
    if (!nodeSet.has(edge.from_node_id) || !nodeSet.has(edge.to_node_id)) {
      throw new ValidationError(
        `DAG edge references unknown node: ${edge.from_node_id} -> ${edge.to_node_id}`,
      );
    }
    if (edge.from_node_id === edge.to_node_id) {
      throw new ValidationError(`Self-loop detected on node: ${edge.from_node_id}`);
    }
    const edgeKey = `${edge.from_node_id}->${edge.to_node_id}`;
    if (seenEdges.has(edgeKey)) continue;
    seenEdges.add(edgeKey);

    adjacency.get(edge.from_node_id)!.push(edge.to_node_id);
    inDegree.set(edge.to_node_id, (inDegree.get(edge.to_node_id) ?? 0) + 1);
  }

  const queue: string[] = [];
  for (const id of nodeIds) {
    if ((inDegree.get(id) ?? 0) === 0) {
      queue.push(id);
    }
  }

  const sorted: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    sorted.push(current);
    for (const next of adjacency.get(current) ?? []) {
      const nextDeg = (inDegree.get(next) ?? 0) - 1;
      inDegree.set(next, nextDeg);
      if (nextDeg === 0) {
        queue.push(next);
      }
    }
  }

  if (sorted.length !== nodeIds.length) {
    const cycleNodes = nodeIds.filter((id) => !sorted.includes(id));
    throw new ValidationError(
      `Cycle detected in subject DAG involving nodes: ${cycleNodes.join(", ")}`,
      { cycle_nodes: cycleNodes },
    );
  }

  return sorted;
}

/**
 * Recomputes locked / available statuses for all non-completed nodes in a subject.
 * - Completed nodes remain completed.
 * - In-progress nodes remain in_progress unless an uncompleted prerequisite was added (in which case they revert to locked).
 * - Locked / available nodes are set to available iff all prerequisite nodes are completed.
 * Returns IDs of nodes that newly transitioned from locked -> available.
 */
export function recomputeSubjectNodeStatuses(
  ctx: DatabaseContext,
  subjectId: string,
): string[] {
  const nodes = ctx.db
    .prepare("SELECT id, status FROM dag_nodes WHERE subject_id = ?")
    .all(subjectId) as Array<{ id: string; status: NodeStatus }>;

  const edges = ctx.db
    .prepare("SELECT from_node_id, to_node_id FROM dag_edges WHERE subject_id = ?")
    .all(subjectId) as unknown as DagEdge[];

  const statusMap = new Map<string, NodeStatus>();
  for (const n of nodes) {
    statusMap.set(n.id, n.status);
  }

  const prereqMap = new Map<string, string[]>();
  for (const n of nodes) {
    prereqMap.set(n.id, []);
  }
  for (const e of edges) {
    prereqMap.get(e.to_node_id)?.push(e.from_node_id);
  }

  const now = new Date().toISOString();
  const newlyUnlocked: string[] = [];
  const updateStmt = ctx.db.prepare(
    "UPDATE dag_nodes SET status = ?, updated_at = ? WHERE id = ?",
  );

  for (const node of nodes) {
    if (node.status === "completed") continue;

    const prereqs = prereqMap.get(node.id) ?? [];
    const allPrereqsDone = prereqs.every((pId) => statusMap.get(pId) === "completed");

    let targetStatus: NodeStatus;
    if (node.status === "in_progress") {
      targetStatus = allPrereqsDone ? "in_progress" : "locked";
    } else {
      targetStatus = allPrereqsDone ? "available" : "locked";
    }

    if (targetStatus !== node.status) {
      updateStmt.run(targetStatus, now, node.id);
      if (node.status === "locked" && targetStatus === "available") {
        newlyUnlocked.push(node.id);
      }
    }
  }

  return newlyUnlocked;
}
