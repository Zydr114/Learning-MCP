import type { ServerConfig } from "../config.js";
import type { DatabaseContext } from "../db/connection.js";
import { FsrsService } from "./fsrs.js";
import { OverviewService } from "./overview.js";
import { ProfileService } from "./profile.js";
import { QuizService } from "./quiz.js";
import { SubjectService } from "./subject.js";

export interface AppServices {
  config: ServerConfig;
  dbCtx: DatabaseContext;
  profile: ProfileService;
  fsrs: FsrsService;
  subject: SubjectService;
  quiz: QuizService;
  overview: OverviewService;
}

export function createAppServices(
  dbCtx: DatabaseContext,
  config: ServerConfig,
): AppServices {
  return {
    config,
    dbCtx,
    profile: new ProfileService(dbCtx),
    fsrs: new FsrsService(dbCtx),
    subject: new SubjectService(dbCtx),
    quiz: new QuizService(dbCtx, config),
    overview: new OverviewService(dbCtx, config),
  };
}
