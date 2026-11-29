import crypto from "node:crypto";
import {
  type CreateSubjectInput,
  type DagEdge,
  type DagNodeDetail,
  type KnowledgePoint,
  MASTERY_META,
  type MasteryThreshold,
  type MaterialType,
  type MutateSubjectDagInput,
  type NodeStatus,
  type SourceMaterial,
  type SubjectDetail,
  type SubjectStatus,
  type SubjectSummary,
  type UpdateSubjectInput,
  createSubjectInputSchema,
  meetsMasteryThreshold,
  mutateSubjectDagInputSchema,
  updateSubjectInputSchema,
} from "@learning-mcp/shared";
import type { DatabaseContext } from "../db/connection.js";
import { ConflictError, NotFoundError, ValidationError } from "../errors.js";
import { recomputeSubjectNodeStatuses, topologicalSortDag } from "./dag.js";
import {
  type KnowledgePointRow,
  hydrateKnowledgePoint,
} from "./fsrs.js";
import { ProfileService } from "./profile.js";

interface SubjectRow {
  id: string;
  title: string;
  description: string;
  category: string;
  status: SubjectStatus;
  mastery_threshold: MasteryThreshold;
  tags_json: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

interface DagNodeRow {
  id: string;
  subject_id: string;
  title: string;
  description: string;
  learning_objectives_json: string;
  status: NodeStatus;
  estimated_minutes: number;
  started_at: string | null;
  completed_at: string | null;
  skip_reason: string | null;
  created_at: string;
  updated_at: string;
}

interface MaterialRow {
  id: string;
  subject_id: string;
  node_id: string | null;
  title: string;
  material_type: MaterialType;
  location: string;
  chapter_ref: string;
  summary: string;
  created_at: string;
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
}

export class SubjectService {
  private readonly profileService: ProfileService;

  constructor(private readonly ctx: DatabaseContext) {
    this.profileService = new ProfileService(ctx);
  }

  createSubject(rawInput: CreateSubjectInput, now = new Date()): SubjectDetail {
    const input = createSubjectInputSchema.parse(rawInput);
    const nowIso = now.toISOString();

    // Validate unique node keys
    const keyToNodeId = new Map<string, string>();
    for (const node of input.nodes) {
      if (keyToNodeId.has(node.key)) {
        throw new ValidationError(`Duplicate node key in subject definition: ${node.key}`);
      }
      keyToNodeId.set(node.key, makeId("node"));
    }

    // Build and validate DAG edges before touching DB
    const nodeIds = [...keyToNodeId.values()];
    const edges: DagEdge[] = [];
    for (const node of input.nodes) {
      const toId = keyToNodeId.get(node.key)!;
      for (const prereqKey of node.prerequisites) {
        const fromId = keyToNodeId.get(prereqKey);
        if (!fromId) {
          throw new ValidationError(
            `Node "${node.key}" references unknown prerequisite key "${prereqKey}"`,
          );
        }
        edges.push({ from_node_id: fromId, to_node_id: toId });
      }
    }

    // Validate acyclic DAG
    topologicalSortDag(nodeIds, edges);

    // Validate material node_keys
    for (const mat of input.materials) {
      if (mat.node_key && !keyToNodeId.has(mat.node_key)) {
        throw new ValidationError(
          `Source material "${mat.title}" references unknown node_key "${mat.node_key}"`,
        );
      }
    }

    const defaultThreshold = this.profileService.getProfile().default_mastery_threshold;
    const masteryThreshold = input.mastery_threshold ?? defaultThreshold;
    const subjectId = makeId("subj");

    this.ctx.transaction(() => {
      this.ctx.db
        .prepare(
          `INSERT INTO subjects (
             id, title, description, category, status, mastery_threshold,
             tags_json, created_at, updated_at
           ) VALUES (?, ?, ?, ?, 'active', ?, ?, ?, ?)`,
        )
        .run(
          subjectId,
          input.title,
          input.description,
          input.category,
          masteryThreshold,
          JSON.stringify(input.tags),
          nowIso,
          nowIso,
        );

      const insertNode = this.ctx.db.prepare(
        `INSERT INTO dag_nodes (
           id, subject_id, title, description, learning_objectives_json,
           status, estimated_minutes, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, 'locked', ?, ?, ?)`,
      );
      const insertKp = this.ctx.db.prepare(
        `INSERT INTO knowledge_points (
           id, subject_id, node_id, title, summary, tags_json,
           mastery_level, fsrs_state, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, 'unlearned', 'New', ?, ?)`,
      );

      for (const node of input.nodes) {
        const nodeId = keyToNodeId.get(node.key)!;
        insertNode.run(
          nodeId,
          subjectId,
          node.title,
          node.description,
          JSON.stringify(node.learning_objectives),
          node.estimated_minutes,
          nowIso,
          nowIso,
        );
        for (const kp of node.knowledge_points) {
          insertKp.run(
            makeId("kp"),
            subjectId,
            nodeId,
            kp.title,
            kp.summary,
            JSON.stringify(kp.tags),
            nowIso,
            nowIso,
          );
        }
      }

      const insertEdge = this.ctx.db.prepare(
        `INSERT OR IGNORE INTO dag_edges (subject_id, from_node_id, to_node_id)
         VALUES (?, ?, ?)`,
      );
      for (const e of edges) {
        insertEdge.run(subjectId, e.from_node_id, e.to_node_id);
      }

      const insertMat = this.ctx.db.prepare(
        `INSERT INTO source_materials (
           id, subject_id, node_id, title, material_type, location,
           chapter_ref, summary, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const mat of input.materials) {
        insertMat.run(
          makeId("mat"),
          subjectId,
          mat.node_key ? keyToNodeId.get(mat.node_key)! : null,
          mat.title,
          mat.material_type,
          mat.location,
          mat.chapter_ref,
          mat.summary,
          nowIso,
        );
      }

      recomputeSubjectNodeStatuses(this.ctx, subjectId);
    });

    return this.getSubjectDetail(subjectId, now);
  }

  listSubjects(
    filter: { status?: SubjectStatus } = {},
    now = new Date(),
  ): SubjectSummary[] {
    const rows = (
      filter.status
        ? this.ctx.db
            .prepare("SELECT * FROM subjects WHERE status = ? ORDER BY updated_at DESC")
            .all(filter.status)
        : this.ctx.db.prepare("SELECT * FROM subjects ORDER BY updated_at DESC").all()
    ) as unknown as SubjectRow[];

    return rows.map((row) => this.buildSubjectSummary(row, now));
  }

  getSubjectDetail(subjectId: string, now = new Date()): SubjectDetail {
    const row = this.ctx.db
      .prepare("SELECT * FROM subjects WHERE id = ?")
      .get(subjectId) as SubjectRow | undefined;

    if (!row) {
      throw new NotFoundError(`Subject not found: ${subjectId}`);
    }

    const summary = this.buildSubjectSummary(row, now);
    const nodeRows = this.ctx.db
      .prepare("SELECT * FROM dag_nodes WHERE subject_id = ?")
      .all(subjectId) as unknown as DagNodeRow[];

    const edgeRows = this.ctx.db
      .prepare("SELECT from_node_id, to_node_id FROM dag_edges WHERE subject_id = ?")
      .all(subjectId) as unknown as DagEdge[];

    const kpRows = this.ctx.db
      .prepare("SELECT * FROM knowledge_points WHERE subject_id = ? ORDER BY created_at ASC")
      .all(subjectId) as unknown as KnowledgePointRow[];

    const matRows = this.ctx.db
      .prepare("SELECT * FROM source_materials WHERE subject_id = ? ORDER BY created_at ASC")
      .all(subjectId) as unknown as MaterialRow[];

    const kpsByNode = new Map<string, KnowledgePoint[]>();
    for (const kpRow of kpRows) {
      const kp = hydrateKnowledgePoint(kpRow, now);
      const list = kpsByNode.get(kp.node_id) ?? [];
      list.push(kp);
      kpsByNode.set(kp.node_id, list);
    }

    const materials: SourceMaterial[] = matRows.map((m) => ({
      id: m.id,
      subject_id: m.subject_id,
      node_id: m.node_id,
      title: m.title,
      material_type: m.material_type,
      location: m.location,
      chapter_ref: m.chapter_ref,
      summary: m.summary,
      created_at: m.created_at,
    }));

    const matsByNode = new Map<string, SourceMaterial[]>();
    for (const m of materials) {
      if (!m.node_id) continue;
      const list = matsByNode.get(m.node_id) ?? [];
      list.push(m);
      matsByNode.set(m.node_id, list);
    }

    const prereqsByNode = new Map<string, string[]>();
    const dependentsByNode = new Map<string, string[]>();
    for (const n of nodeRows) {
      prereqsByNode.set(n.id, []);
      dependentsByNode.set(n.id, []);
    }
    for (const e of edgeRows) {
      prereqsByNode.get(e.to_node_id)?.push(e.from_node_id);
      dependentsByNode.get(e.from_node_id)?.push(e.to_node_id);
    }

    const sortedIds = topologicalSortDag(
      nodeRows.map((n) => n.id),
      edgeRows,
    );
    const nodeRowById = new Map(nodeRows.map((n) => [n.id, n]));

    const nodes: DagNodeDetail[] = sortedIds.map((id) => {
      const n = nodeRowById.get(id)!;
      return {
        id: n.id,
        subject_id: n.subject_id,
        title: n.title,
        description: n.description,
        learning_objectives: JSON.parse(n.learning_objectives_json || "[]"),
        status: n.status,
        estimated_minutes: Number(n.estimated_minutes),
        started_at: n.started_at,
        completed_at: n.completed_at,
        skip_reason: n.skip_reason,
        prerequisite_ids: prereqsByNode.get(id) ?? [],
        dependent_ids: dependentsByNode.get(id) ?? [],
        knowledge_points: kpsByNode.get(id) ?? [],
        materials: matsByNode.get(id) ?? [],
        created_at: n.created_at,
        updated_at: n.updated_at,
      };
    });

    return {
      ...summary,
      materials,
      nodes,
      edges: edgeRows,
    };
  }

  updateSubject(rawInput: UpdateSubjectInput, now = new Date()): SubjectDetail {
    const input = updateSubjectInputSchema.parse(rawInput);
    const nowIso = now.toISOString();

    this.ctx.transaction(() => {
      const existing = this.ctx.db
        .prepare("SELECT * FROM subjects WHERE id = ?")
        .get(input.subject_id) as SubjectRow | undefined;
      if (!existing) {
        throw new NotFoundError(`Subject not found: ${input.subject_id}`);
      }

      const nextStatus = input.status ?? existing.status;
      let completedAt = existing.completed_at;
      if (nextStatus === "completed" && !completedAt) {
        completedAt = nowIso;
      } else if (nextStatus === "active") {
        completedAt = null;
      }

      this.ctx.db
        .prepare(
          `UPDATE subjects
           SET title = ?,
               description = ?,
               category = ?,
               status = ?,
               mastery_threshold = ?,
               tags_json = ?,
               completed_at = ?,
               updated_at = ?
           WHERE id = ?`,
        )
        .run(
          input.title ?? existing.title,
          input.description ?? existing.description,
          input.category ?? existing.category,
          nextStatus,
          input.mastery_threshold ?? existing.mastery_threshold,
          input.tags ? JSON.stringify(input.tags) : existing.tags_json,
          completedAt,
          nowIso,
          input.subject_id,
        );

      if (input.add_materials && input.add_materials.length > 0) {
        const insertMat = this.ctx.db.prepare(
          `INSERT INTO source_materials (
             id, subject_id, node_id, title, material_type, location,
             chapter_ref, summary, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        );
        for (const mat of input.add_materials) {
          if (mat.node_id) {
            const nodeExists = this.ctx.db
              .prepare("SELECT id FROM dag_nodes WHERE id = ? AND subject_id = ?")
              .get(mat.node_id, input.subject_id);
            if (!nodeExists) {
              throw new ValidationError(
                `Material node_id "${mat.node_id}" does not belong to subject "${input.subject_id}"`,
              );
            }
          }
          insertMat.run(
            makeId("mat"),
            input.subject_id,
            mat.node_id ?? null,
            mat.title,
            mat.material_type,
            mat.location,
            mat.chapter_ref,
            mat.summary,
            nowIso,
          );
        }
      }

      if (input.remove_material_ids && input.remove_material_ids.length > 0) {
        const delMat = this.ctx.db.prepare(
          "DELETE FROM source_materials WHERE id = ? AND subject_id = ?",
        );
        for (const matId of input.remove_material_ids) {
          delMat.run(matId, input.subject_id);
        }
      }
    });

    return this.getSubjectDetail(input.subject_id, now);
  }

  mutateSubjectDag(
    rawInput: MutateSubjectDagInput,
    now = new Date(),
  ): {
    subject: SubjectDetail;
    added_node_ids: Record<string, string>;
    newly_unlocked_node_ids: string[];
  } {
    const input = mutateSubjectDagInputSchema.parse(rawInput);
    const nowIso = now.toISOString();
    const addedNodeIds: Record<string, string> = {};
    let newlyUnlocked: string[] = [];

    this.ctx.transaction(() => {
      const subjectRow = this.ctx.db
        .prepare("SELECT id FROM subjects WHERE id = ?")
        .get(input.subject_id);
      if (!subjectRow) {
        throw new NotFoundError(`Subject not found: ${input.subject_id}`);
      }

      const existingNodes = this.ctx.db
        .prepare("SELECT id, status FROM dag_nodes WHERE subject_id = ?")
        .all(input.subject_id) as Array<{ id: string; status: NodeStatus }>;
      const statusById = new Map(existingNodes.map((n) => [n.id, n.status]));

      // 1. Protect completed nodes from removal
      const removeSet = new Set(input.remove_node_ids);
      for (const removeId of removeSet) {
        const status = statusById.get(removeId);
        if (!status) {
          throw new NotFoundError(`Node not found in subject: ${removeId}`);
        }
        if (status === "completed") {
          throw new ConflictError(
            `Cannot remove completed node "${removeId}" because doing so would break completed learning history.`,
          );
        }
      }

      // 2. Remove edges requested
      const delEdge = this.ctx.db.prepare(
        "DELETE FROM dag_edges WHERE subject_id = ? AND from_node_id = ? AND to_node_id = ?",
      );
      for (const edge of input.remove_edges) {
        delEdge.run(input.subject_id, edge.from_node_id, edge.to_node_id);
      }

      // 3. Remove nodes requested (cascades their edges & knowledge points)
      const delNode = this.ctx.db.prepare(
        "DELETE FROM dag_nodes WHERE id = ? AND subject_id = ?",
      );
      for (const removeId of removeSet) {
        delNode.run(removeId, input.subject_id);
        statusById.delete(removeId);
      }

      // 4. Add new nodes
      const insertNode = this.ctx.db.prepare(
        `INSERT INTO dag_nodes (
           id, subject_id, title, description, learning_objectives_json,
           status, estimated_minutes, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, 'locked', ?, ?, ?)`,
      );
      const insertKp = this.ctx.db.prepare(
        `INSERT INTO knowledge_points (
           id, subject_id, node_id, title, summary, tags_json,
           mastery_level, fsrs_state, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, 'unlearned', 'New', ?, ?)`,
      );

      for (const newNode of input.add_nodes) {
        if (addedNodeIds[newNode.key]) {
          throw new ValidationError(`Duplicate new node key: ${newNode.key}`);
        }
        const nodeId = makeId("node");
        addedNodeIds[newNode.key] = nodeId;
        statusById.set(nodeId, "locked");

        insertNode.run(
          nodeId,
          input.subject_id,
          newNode.title,
          newNode.description,
          JSON.stringify(newNode.learning_objectives),
          newNode.estimated_minutes,
          nowIso,
          nowIso,
        );
        for (const kp of newNode.knowledge_points) {
          insertKp.run(
            makeId("kp"),
            input.subject_id,
            nodeId,
            kp.title,
            kp.summary,
            JSON.stringify(kp.tags),
            nowIso,
            nowIso,
          );
        }
      }

      // 5. Update existing node metadata
      for (const upd of input.update_nodes) {
        const cur = this.ctx.db
          .prepare("SELECT * FROM dag_nodes WHERE id = ? AND subject_id = ?")
          .get(upd.node_id, input.subject_id) as DagNodeRow | undefined;
        if (!cur) {
          throw new NotFoundError(`Node not found in subject: ${upd.node_id}`);
        }
        this.ctx.db
          .prepare(
            `UPDATE dag_nodes
             SET title = ?, description = ?, learning_objectives_json = ?,
                 estimated_minutes = ?, updated_at = ?
             WHERE id = ?`,
          )
          .run(
            upd.title ?? cur.title,
            upd.description ?? cur.description,
            upd.learning_objectives
              ? JSON.stringify(upd.learning_objectives)
              : cur.learning_objectives_json,
            upd.estimated_minutes ?? cur.estimated_minutes,
            nowIso,
            upd.node_id,
          );
      }

      // 6. Insert edges from add_nodes prerequisites and explicit add_edges
      const insertEdge = this.ctx.db.prepare(
        `INSERT OR IGNORE INTO dag_edges (subject_id, from_node_id, to_node_id)
         VALUES (?, ?, ?)`,
      );

      const resolveNodeRef = (ref: string): string => {
        if (addedNodeIds[ref]) return addedNodeIds[ref];
        if (statusById.has(ref)) return ref;
        throw new ValidationError(
          `Unknown node reference "${ref}" in subject "${input.subject_id}"`,
        );
      };

      const pendingEdges: DagEdge[] = [];
      for (const newNode of input.add_nodes) {
        const toId = addedNodeIds[newNode.key]!;
        for (const prereqRef of newNode.prerequisites) {
          pendingEdges.push({ from_node_id: resolveNodeRef(prereqRef), to_node_id: toId });
        }
      }
      for (const edge of input.add_edges) {
        pendingEdges.push({
          from_node_id: resolveNodeRef(edge.from_node_id),
          to_node_id: resolveNodeRef(edge.to_node_id),
        });
      }

      for (const edge of pendingEdges) {
        const fromStatus = statusById.get(edge.from_node_id);
        const toStatus = statusById.get(edge.to_node_id);
        if (toStatus === "completed" && fromStatus !== "completed") {
          throw new ConflictError(
            `Cannot add uncompleted prerequisite "${edge.from_node_id}" into already completed node "${edge.to_node_id}".`,
          );
        }
        insertEdge.run(input.subject_id, edge.from_node_id, edge.to_node_id);
      }

      // 7. Knowledge point mutations
      for (const addKp of input.add_knowledge_points) {
        const targetNodeId = resolveNodeRef(addKp.node_id);
        insertKp.run(
          makeId("kp"),
          input.subject_id,
          targetNodeId,
          addKp.title,
          addKp.summary,
          JSON.stringify(addKp.tags),
          nowIso,
          nowIso,
        );
      }

      for (const updKp of input.update_knowledge_points) {
        const cur = this.ctx.db
          .prepare("SELECT * FROM knowledge_points WHERE id = ? AND subject_id = ?")
          .get(updKp.knowledge_point_id, input.subject_id) as KnowledgePointRow | undefined;
        if (!cur) {
          throw new NotFoundError(
            `Knowledge point not found in subject: ${updKp.knowledge_point_id}`,
          );
        }
        this.ctx.db
          .prepare(
            `UPDATE knowledge_points
             SET title = ?, summary = ?, tags_json = ?, updated_at = ?
             WHERE id = ?`,
          )
          .run(
            updKp.title ?? cur.title,
            updKp.summary ?? cur.summary,
            updKp.tags ? JSON.stringify(updKp.tags) : cur.tags_json,
            nowIso,
            updKp.knowledge_point_id,
          );
      }

      if (input.remove_knowledge_point_ids.length > 0) {
        const delKp = this.ctx.db.prepare(
          "DELETE FROM knowledge_points WHERE id = ? AND subject_id = ?",
        );
        for (const kpId of input.remove_knowledge_point_ids) {
          delKp.run(kpId, input.subject_id);
        }
      }

      // 8. Validate the resulting DAG has no cycles & at least 1 node
      const finalNodes = this.ctx.db
        .prepare("SELECT id FROM dag_nodes WHERE subject_id = ?")
        .all(input.subject_id) as Array<{ id: string }>;
      if (finalNodes.length === 0) {
        throw new ValidationError("Subject DAG must contain at least one node.");
      }

      const finalEdges = this.ctx.db
        .prepare("SELECT from_node_id, to_node_id FROM dag_edges WHERE subject_id = ?")
        .all(input.subject_id) as unknown as DagEdge[];

      topologicalSortDag(
        finalNodes.map((n) => n.id),
        finalEdges,
      );

      newlyUnlocked = recomputeSubjectNodeStatuses(this.ctx, input.subject_id);

      this.ctx.db
        .prepare("UPDATE subjects SET updated_at = ? WHERE id = ?")
        .run(nowIso, input.subject_id);
    });

    return {
      subject: this.getSubjectDetail(input.subject_id, now),
      added_node_ids: addedNodeIds,
      newly_unlocked_node_ids: newlyUnlocked,
    };
  }

  startNode(
    nodeId: string,
    now = new Date(),
  ): {
    node: DagNodeDetail;
    subject_title: string;
    subject_materials: SourceMaterial[];
    prerequisite_nodes: Array<{ id: string; title: string; status: NodeStatus }>;
    warnings: string[];
  } {
    const nowIso = now.toISOString();

    const row = this.ctx.db
      .prepare("SELECT * FROM dag_nodes WHERE id = ?")
      .get(nodeId) as DagNodeRow | undefined;

    if (!row) {
      throw new NotFoundError(`Node not found: ${nodeId}`);
    }

    if (row.status === "locked") {
      const prereqs = this.ctx.db
        .prepare(
          `SELECT n.id, n.title, n.status
           FROM dag_edges e
           JOIN dag_nodes n ON n.id = e.from_node_id
           WHERE e.to_node_id = ? AND n.status != 'completed'`,
        )
        .all(nodeId) as Array<{ id: string; title: string; status: NodeStatus }>;

      throw new ConflictError(
        `Node "${row.title}" is locked. Complete prerequisite node(s) first: ${prereqs
          .map((p) => `${p.title} (${p.id})`)
          .join(", ")}`,
        { blocking_prerequisites: prereqs },
      );
    }

    if (row.status === "completed") {
      throw new ConflictError(
        `Node "${row.title}" is already completed. Use review tools to review its knowledge points instead.`,
      );
    }

    if (row.status === "available") {
      this.ctx.transaction(() => {
        this.ctx.db
          .prepare(
            `UPDATE dag_nodes
             SET status = 'in_progress', started_at = COALESCE(started_at, ?), updated_at = ?
             WHERE id = ?`,
          )
          .run(nowIso, nowIso, nodeId);
        this.ctx.db
          .prepare("UPDATE subjects SET updated_at = ? WHERE id = ?")
          .run(nowIso, row.subject_id);
      });
    }

    const detail = this.getSubjectDetail(row.subject_id, now);
    const node = detail.nodes.find((n) => n.id === nodeId)!;
    const warnings: string[] = [];

    const activeCount = detail.nodes.filter((n) => n.status === "in_progress").length;
    if (activeCount > 2) {
      warnings.push(
        `当前科目同时有 ${activeCount} 个节点处于学习中，建议优先收尾当前节点再开启新分支。`,
      );
    }

    const prerequisiteNodes = node.prerequisite_ids
      .map((pid) => detail.nodes.find((n) => n.id === pid))
      .filter((n): n is DagNodeDetail => Boolean(n))
      .map((n) => ({ id: n.id, title: n.title, status: n.status }));

    return {
      node,
      subject_title: detail.title,
      subject_materials: detail.materials.filter(
        (m) => m.node_id === null || m.node_id === nodeId,
      ),
      prerequisite_nodes: prerequisiteNodes,
      warnings,
    };
  }

  evaluateNodeReadiness(
    nodeId: string,
    now = new Date(),
  ): {
    node_id: string;
    node_title: string;
    threshold: MasteryThreshold;
    passed: boolean;
    unmet_knowledge_points: Array<{
      id: string;
      title: string;
      mastery_level: KnowledgePoint["mastery_level"];
      mastery_label: string;
    }>;
  } {
    const nodeRow = this.ctx.db
      .prepare("SELECT id, subject_id, title FROM dag_nodes WHERE id = ?")
      .get(nodeId) as { id: string; subject_id: string; title: string } | undefined;

    if (!nodeRow) {
      throw new NotFoundError(`Node not found: ${nodeId}`);
    }

    const subjectRow = this.ctx.db
      .prepare("SELECT mastery_threshold FROM subjects WHERE id = ?")
      .get(nodeRow.subject_id) as { mastery_threshold: MasteryThreshold };

    const kpRows = this.ctx.db
      .prepare("SELECT * FROM knowledge_points WHERE node_id = ?")
      .all(nodeId) as unknown as KnowledgePointRow[];

    const unmet = kpRows
      .map((r) => hydrateKnowledgePoint(r, now))
      .filter((kp) => !meetsMasteryThreshold(kp.mastery_level, subjectRow.mastery_threshold))
      .map((kp) => ({
        id: kp.id,
        title: kp.title,
        mastery_level: kp.mastery_level,
        mastery_label: MASTERY_META[kp.mastery_level].label,
      }));

    return {
      node_id: nodeRow.id,
      node_title: nodeRow.title,
      threshold: subjectRow.mastery_threshold,
      passed: unmet.length === 0,
      unmet_knowledge_points: unmet,
    };
  }

  completeNode(
    nodeId: string,
    options: { force_reason?: string; now?: Date } = {},
  ): {
    node: DagNodeDetail;
    newly_unlocked_nodes: Array<{ id: string; title: string }>;
    all_nodes_completed: boolean;
    skipped: boolean;
  } {
    const now = options.now ?? new Date();
    const nowIso = now.toISOString();
    const forceReason = options.force_reason?.trim() || null;

    const row = this.ctx.db
      .prepare("SELECT * FROM dag_nodes WHERE id = ?")
      .get(nodeId) as DagNodeRow | undefined;

    if (!row) {
      throw new NotFoundError(`Node not found: ${nodeId}`);
    }

    if (row.status === "locked") {
      throw new ConflictError(
        `Cannot complete locked node "${row.title}". Complete prerequisite nodes first.`,
      );
    }

    if (row.status === "completed") {
      const detail = this.getSubjectDetail(row.subject_id, now);
      return {
        node: detail.nodes.find((n) => n.id === nodeId)!,
        newly_unlocked_nodes: [],
        all_nodes_completed: detail.nodes.every((n) => n.status === "completed"),
        skipped: Boolean(row.skip_reason),
      };
    }

    const readiness = this.evaluateNodeReadiness(nodeId, now);
    if (!readiness.passed && !forceReason) {
      throw new ConflictError(
        `Node "${row.title}" does not meet mastery threshold "${MASTERY_META[readiness.threshold].label}" (${readiness.threshold}). ${readiness.unmet_knowledge_points.length} knowledge point(s) need further study/testing, or provide an explicit force_reason to skip.`,
        {
          threshold: readiness.threshold,
          unmet_knowledge_points: readiness.unmet_knowledge_points,
        },
      );
    }

    let newlyUnlockedIds: string[] = [];
    this.ctx.transaction(() => {
      this.ctx.db
        .prepare(
          `UPDATE dag_nodes
           SET status = 'completed',
               started_at = COALESCE(started_at, ?),
               completed_at = ?,
               skip_reason = ?,
               updated_at = ?
           WHERE id = ?`,
        )
        .run(nowIso, nowIso, forceReason, nowIso, nodeId);

      newlyUnlockedIds = recomputeSubjectNodeStatuses(this.ctx, row.subject_id);

      this.ctx.db
        .prepare("UPDATE subjects SET updated_at = ? WHERE id = ?")
        .run(nowIso, row.subject_id);
    });

    const detail = this.getSubjectDetail(row.subject_id, now);
    const newlyUnlockedNodes = newlyUnlockedIds
      .map((id) => detail.nodes.find((n) => n.id === id))
      .filter((n): n is DagNodeDetail => Boolean(n))
      .map((n) => ({ id: n.id, title: n.title }));

    return {
      node: detail.nodes.find((n) => n.id === nodeId)!,
      newly_unlocked_nodes: newlyUnlockedNodes,
      all_nodes_completed: detail.nodes.every((n) => n.status === "completed"),
      skipped: !readiness.passed && Boolean(forceReason),
    };
  }

  private buildSubjectSummary(row: SubjectRow, now: Date): SubjectSummary {
    const nodeRows = this.ctx.db
      .prepare("SELECT status FROM dag_nodes WHERE subject_id = ?")
      .all(row.id) as Array<{ status: NodeStatus }>;

    const kpRows = this.ctx.db
      .prepare("SELECT * FROM knowledge_points WHERE subject_id = ?")
      .all(row.id) as unknown as KnowledgePointRow[];

    let completedNodes = 0;
    let inProgressNodes = 0;
    let availableNodes = 0;
    for (const n of nodeRows) {
      if (n.status === "completed") completedNodes += 1;
      else if (n.status === "in_progress") inProgressNodes += 1;
      else if (n.status === "available") availableNodes += 1;
    }

    let masteredKps = 0;
    let dueCount = 0;
    let criticalCount = 0;
    let retrSum = 0;
    let retrCount = 0;

    for (const kpRow of kpRows) {
      const kp = hydrateKnowledgePoint(kpRow, now);
      if (meetsMasteryThreshold(kp.mastery_level, row.mastery_threshold)) {
        masteredKps += 1;
      }
      if (kp.fsrs.forgetting_status === "critical") {
        criticalCount += 1;
        dueCount += 1;
      } else if (kp.fsrs.forgetting_status === "due") {
        dueCount += 1;
      }
      if (kp.mastery_level !== "unlearned") {
        retrSum += kp.fsrs.retrievability;
        retrCount += 1;
      }
    }

    return {
      id: row.id,
      title: row.title,
      description: row.description,
      category: row.category,
      status: row.status,
      mastery_threshold: row.mastery_threshold,
      tags: JSON.parse(row.tags_json || "[]"),
      total_nodes: nodeRows.length,
      completed_nodes: completedNodes,
      in_progress_nodes: inProgressNodes,
      available_nodes: availableNodes,
      total_knowledge_points: kpRows.length,
      mastered_knowledge_points: masteredKps,
      due_review_count: row.status === "archived" ? 0 : dueCount,
      critical_review_count: row.status === "archived" ? 0 : criticalCount,
      average_retrievability:
        retrCount > 0 ? Number((retrSum / retrCount).toFixed(4)) : null,
      created_at: row.created_at,
      updated_at: row.updated_at,
      completed_at: row.completed_at,
    };
  }
}
