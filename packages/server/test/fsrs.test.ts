import { afterEach, describe, expect, it } from "vitest";
import { openDatabase, type DatabaseContext } from "../src/db/connection.js";
import { runMigrations } from "../src/db/migrations.js";
import { FsrsService, mapMasteryToFsrsGrade } from "../src/services/fsrs.js";
import { SubjectService } from "../src/services/subject.js";
import { Rating } from "ts-fsrs";

describe("FsrsService & 5-level mastery scheduling", () => {
  let ctx: DatabaseContext;

  afterEach(() => {
    ctx?.close();
  });

  it("maps 5 mastery levels accurately including regression handling", () => {
    expect(mapMasteryToFsrsGrade("unfamiliar", "New")).toBe(Rating.Again);
    expect(mapMasteryToFsrsGrade("aware", "New")).toBe(Rating.Hard);
    expect(mapMasteryToFsrsGrade("aware", "Review")).toBe(Rating.Again);
    expect(mapMasteryToFsrsGrade("familiar", "Review")).toBe(Rating.Hard);
    expect(mapMasteryToFsrsGrade("mastered", "Review")).toBe(Rating.Good);
    expect(mapMasteryToFsrsGrade("expert", "Review")).toBe(Rating.Easy);
  });

  it("computes real-time retrievability decay and prioritizes review queue", () => {
    ctx = openDatabase(":memory:");
    runMigrations(ctx);

    const subjectService = new SubjectService(ctx);
    const fsrsService = new FsrsService(ctx);

    const day0 = new Date("2026-01-01T08:00:00.000Z");
    const subject = subjectService.createSubject(
      {
        title: "线性代数",
        description: "基础线性代数课程",
        category: "数学",
        tags: ["math"],
        materials: [],
        nodes: [
          {
            key: "n1",
            title: "向量空间",
            description: "",
            learning_objectives: [],
            estimated_minutes: 45,
            prerequisites: [],
            knowledge_points: [
              { title: "线性无关", summary: "", tags: [] },
              { title: "基与维数", summary: "", tags: [] },
              { title: "秩-零度定理", summary: "", tags: [] },
            ],
          },
        ],
      },
      day0,
    );

    const [kp1, kp2, kp3] = subject.nodes[0].knowledge_points;

    // Review kp1 as expert, kp2 as mastered, kp3 as unfamiliar on day0
    fsrsService.applyReview(kp1.id, "expert", { now: day0 });
    fsrsService.applyReview(kp2.id, "mastered", { now: day0 });
    fsrsService.applyReview(kp3.id, "unfamiliar", { now: day0 });

    // 20 days later
    const day20 = new Date("2026-01-21T08:00:00.000Z");
    const queue = fsrsService.getReviewQueue({ now: day20, include_fresh: true });
    expect(queue).toHaveLength(3);
    // unfamiliar (kp3) should be critical and first
    expect(queue[0].knowledge_point_id).toBe(kp3.id);
    expect(queue[0].fsrs.forgetting_status).toBe("critical");

    // Check retrievability decayed noticeably over 20 days for mastered/unfamiliar
    const kp2Item = queue.find((i) => i.knowledge_point_id === kp2.id)!;
    const kp1Item = queue.find((i) => i.knowledge_point_id === kp1.id)!;
    expect(kp1Item.fsrs.stability).toBeGreaterThan(kp2Item.fsrs.stability);
    expect(kp2Item.fsrs.retrievability).toBeLessThan(0.9);

    // Completed subject remains in review queue; archived subject leaves queue
    subjectService.updateSubject({ subject_id: subject.id, status: "completed" }, day20);
    expect(fsrsService.getReviewQueue({ now: day20, include_fresh: true })).toHaveLength(3);

    subjectService.updateSubject({ subject_id: subject.id, status: "archived" }, day20);
    expect(fsrsService.getReviewQueue({ now: day20, include_fresh: true })).toHaveLength(0);

    // Review log history preserved
    const hist = fsrsService.getKnowledgePointHistory(kp2.id, day20);
    expect(hist.logs).toHaveLength(1);
    expect(hist.logs[0].mastery_level).toBe("mastered");
    expect(hist.logs[0].fsrs_rating).toBe("Good");
  });
});
