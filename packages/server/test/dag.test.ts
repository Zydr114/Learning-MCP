import { afterEach, describe, expect, it } from "vitest";
import { openDatabase, type DatabaseContext } from "../src/db/connection.js";
import { runMigrations } from "../src/db/migrations.js";
import { ConflictError, ValidationError } from "../src/errors.js";
import { FsrsService } from "../src/services/fsrs.js";
import { SubjectService } from "../src/services/subject.js";

describe("DAG progression, mastery gate & safe dynamic mutation", () => {
  let ctx: DatabaseContext;

  afterEach(() => {
    ctx?.close();
  });

  it("rejects cyclic DAG during subject creation", () => {
    ctx = openDatabase(":memory:");
    runMigrations(ctx);
    const subjectService = new SubjectService(ctx);

    expect(() =>
      subjectService.createSubject({
        title: "Cyclic Course",
        description: "",
        category: "test",
        tags: [],
        materials: [],
        nodes: [
          {
            key: "a",
            title: "Node A",
            description: "",
            learning_objectives: [],
            estimated_minutes: 30,
            prerequisites: ["b"],
            knowledge_points: [{ title: "KP A", summary: "", tags: [] }],
          },
          {
            key: "b",
            title: "Node B",
            description: "",
            learning_objectives: [],
            estimated_minutes: 30,
            prerequisites: ["a"],
            knowledge_points: [{ title: "KP B", summary: "", tags: [] }],
          },
        ],
      }),
    ).toThrow(ValidationError);
  });

  it("enforces sequential DAG unlocking, mastery threshold gate, skip override, and safe mutation", () => {
    ctx = openDatabase(":memory:");
    runMigrations(ctx);
    const subjectService = new SubjectService(ctx);
    const fsrsService = new FsrsService(ctx);

    const subject = subjectService.createSubject({
      title: "操作系统",
      description: "OSTEP 路线",
      category: "CS",
      mastery_threshold: "mastered",
      tags: ["os", "systems"],
      materials: [
        {
          title: "OSTEP 电子书",
          material_type: "book",
          location: "https://pages.cs.wisc.edu/~remzi/OSTEP/",
          chapter_ref: "Ch 1-10",
          summary: "核心教材",
          node_key: "proc",
        },
      ],
      nodes: [
        {
          key: "proc",
          title: "进程抽象",
          description: "",
          learning_objectives: ["理解 fork/exec"],
          estimated_minutes: 60,
          prerequisites: [],
          knowledge_points: [
            { title: "进程状态转换", summary: "", tags: [] },
            { title: "受限直接执行", summary: "", tags: [] },
          ],
        },
        {
          key: "sched",
          title: "CPU 调度",
          description: "",
          learning_objectives: [],
          estimated_minutes: 60,
          prerequisites: ["proc"],
          knowledge_points: [{ title: "MLFQ 调度", summary: "", tags: [] }],
        },
        {
          key: "mem",
          title: "虚拟内存",
          description: "",
          learning_objectives: [],
          estimated_minutes: 90,
          prerequisites: ["proc"],
          knowledge_points: [{ title: "分页与 TLB", summary: "", tags: [] }],
        },
        {
          key: "conc",
          title: "并发与锁",
          description: "",
          learning_objectives: [],
          estimated_minutes: 90,
          prerequisites: ["sched", "mem"],
          knowledge_points: [{ title: "互斥锁实现", summary: "", tags: [] }],
        },
      ],
    });

    const nodeByTitle = (t: string) => subject.nodes.find((n) => n.title === t)!;
    const proc = nodeByTitle("进程抽象");
    const sched = nodeByTitle("CPU 调度");
    const mem = nodeByTitle("虚拟内存");
    const conc = nodeByTitle("并发与锁");

    expect(proc.status).toBe("available");
    expect(sched.status).toBe("locked");
    expect(mem.status).toBe("locked");
    expect(conc.status).toBe("locked");
    expect(proc.materials).toHaveLength(1);

    // Cannot start locked node
    expect(() => subjectService.startNode(sched.id)).toThrow(ConflictError);

    // Start proc
    const started = subjectService.startNode(proc.id);
    expect(started.node.status).toBe("in_progress");

    // Cannot complete proc before meeting "mastered" threshold
    fsrsService.applyReview(proc.knowledge_points[0].id, "familiar");
    fsrsService.applyReview(proc.knowledge_points[1].id, "mastered");
    expect(() => subjectService.completeNode(proc.id)).toThrow(ConflictError);

    // Bring first KP to mastered -> now passes and unlocks both sched and mem
    fsrsService.applyReview(proc.knowledge_points[0].id, "mastered");
    const doneProc = subjectService.completeNode(proc.id);
    expect(doneProc.node.status).toBe("completed");
    expect(doneProc.newly_unlocked_nodes.map((n) => n.id).sort()).toEqual(
      [sched.id, mem.id].sort(),
    );
    expect(doneProc.all_nodes_completed).toBe(false);

    // Force-skip sched with explicit reason
    const skippedSched = subjectService.completeNode(sched.id, {
      force_reason: "本科已修过调度算法并有项目实践",
    });
    expect(skippedSched.skipped).toBe(true);
    expect(skippedSched.node.skip_reason).toContain("本科已修过");
    // conc still locked because mem isn't done
    expect(skippedSched.newly_unlocked_nodes).toHaveLength(0);

    // Safe DAG mutation: cannot delete completed node
    expect(() =>
      subjectService.mutateSubjectDag({
        subject_id: subject.id,
        add_nodes: [],
        update_nodes: [],
        remove_node_ids: [proc.id],
        add_edges: [],
        remove_edges: [],
        add_knowledge_points: [],
        update_knowledge_points: [],
        remove_knowledge_point_ids: [],
      }),
    ).toThrow(ConflictError);

    // Safe DAG mutation: cannot introduce cycle (conc -> mem while mem -> conc exists)
    expect(() =>
      subjectService.mutateSubjectDag({
        subject_id: subject.id,
        add_nodes: [],
        update_nodes: [],
        remove_node_ids: [],
        add_edges: [{ from_node_id: conc.id, to_node_id: mem.id }],
        remove_edges: [],
        add_knowledge_points: [],
        update_knowledge_points: [],
        remove_knowledge_point_ids: [],
      }),
    ).toThrow(ValidationError);

    // Safe DAG mutation: add a new node depending on completed proc -> becomes available immediately
    const mutated = subjectService.mutateSubjectDag({
      subject_id: subject.id,
      add_nodes: [
        {
          key: "fs",
          title: "文件系统基础",
          description: "",
          learning_objectives: [],
          estimated_minutes: 60,
          prerequisites: [proc.id],
          knowledge_points: [{ title: "inode 与目录项", summary: "", tags: [] }],
        },
      ],
      update_nodes: [],
      remove_node_ids: [],
      add_edges: [],
      remove_edges: [],
      add_knowledge_points: [
        { node_id: mem.id, title: "多级页表", summary: "", tags: [] },
      ],
      update_knowledge_points: [],
      remove_knowledge_point_ids: [],
    });

    const fsNodeId = mutated.added_node_ids["fs"];
    expect(mutated.newly_unlocked_node_ids).toContain(fsNodeId);
    const fsNode = mutated.subject.nodes.find((n) => n.id === fsNodeId)!;
    expect(fsNode.status).toBe("available");
    const updatedMem = mutated.subject.nodes.find((n) => n.id === mem.id)!;
    expect(updatedMem.knowledge_points).toHaveLength(2);
  });
});
