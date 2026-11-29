import { afterEach, describe, expect, it } from "vitest";
import { openDatabase, type DatabaseContext } from "../src/db/connection.js";
import { runMigrations } from "../src/db/migrations.js";
import { ProfileService } from "../src/services/profile.js";

describe("Database migrations & ProfileService", () => {
  let ctx: DatabaseContext;

  afterEach(() => {
    ctx?.close();
  });

  it("initializes schema idempotently and manages learner profile", () => {
    ctx = openDatabase(":memory:");
    runMigrations(ctx);
    // Idempotent second run
    runMigrations(ctx);

    const service = new ProfileService(ctx);
    const initial = service.getProfile();
    expect(initial.display_name).toBe("学习者");
    expect(initial.default_mastery_threshold).toBe("familiar");
    expect(initial.daily_review_limit).toBe(30);

    const updated = service.updateProfile({
      display_name: "Zydr",
      background_summary: "有扎实的计算机基础，正在系统学习数学与算法",
      daily_review_limit: 25,
      default_mastery_threshold: "mastered",
      extra_preferences: [
        { key: "类比风格", value: "优先用工程实现和几何直觉解释抽象定理" },
      ],
    });

    expect(updated.display_name).toBe("Zydr");
    expect(updated.default_mastery_threshold).toBe("mastered");
    expect(updated.extra_preferences).toHaveLength(1);
    expect(service.getProfile().background_summary).toContain("计算机基础");
  });
});
