import { MAX_IMAGE_SIZE_BYTES, type QuizStatus, type SubjectStatus } from "@learning-mcp/shared";
import { Router } from "express";
import multer from "multer";
import { ValidationError } from "../errors.js";
import type { AppServices } from "../services/container.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: 1,
  },
});

export function createApiRouter(
  services: AppServices,
  getMcpSessionCount: () => number,
): Router {
  const router = Router();

  router.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "learning-mcp",
      active_mcp_sessions: getMcpSessionCount(),
      timestamp: new Date().toISOString(),
    });
  });

  router.get("/overview", (_req, res) => {
    res.json(services.overview.getOverview());
  });

  router.get("/profile", (_req, res) => {
    res.json(services.profile.getProfile());
  });

  router.patch("/profile", (req, res) => {
    const updated = services.profile.updateProfile(req.body);
    res.json(updated);
  });

  router.get("/subjects", (req, res) => {
    const status = typeof req.query.status === "string"
      ? (req.query.status as SubjectStatus)
      : undefined;
    res.json(services.subject.listSubjects({ status }));
  });

  router.get("/subjects/:id", (req, res) => {
    const subjectId = String(req.params.id);
    res.json(services.subject.getSubjectDetail(subjectId));
  });

  router.get("/review-queue", (req, res) => {
    const subjectId = typeof req.query.subject_id === "string" && req.query.subject_id.trim() !== ""
      ? req.query.subject_id.trim()
      : undefined;
    const includeUpcoming = req.query.include_upcoming !== "false";
    const includeFresh = req.query.include_fresh === "true";
    const limit = typeof req.query.limit === "string" && req.query.limit !== ""
      ? Number(req.query.limit)
      : undefined;

    res.json(
      services.fsrs.getReviewQueue({
        subject_id: subjectId,
        include_upcoming: includeUpcoming,
        include_fresh: includeFresh,
        limit: Number.isFinite(limit) ? limit : undefined,
      }),
    );
  });

  router.get("/knowledge-points/:id/history", (req, res) => {
    const kpId = String(req.params.id);
    res.json(services.fsrs.getKnowledgePointHistory(kpId));
  });

  router.get("/quizzes", (req, res) => {
    const status = typeof req.query.status === "string" && req.query.status !== ""
      ? (req.query.status as QuizStatus)
      : undefined;
    const subjectId = typeof req.query.subject_id === "string" && req.query.subject_id !== ""
      ? req.query.subject_id
      : undefined;
    const nodeId = typeof req.query.node_id === "string" && req.query.node_id !== ""
      ? req.query.node_id
      : undefined;

    res.json(
      services.quiz.listQuizzes({
        status,
        subject_id: subjectId,
        node_id: nodeId,
      }),
    );
  });

  router.get("/quizzes/:id", (req, res) => {
    const quizId = String(req.params.id);
    // Automatically hides reference answers while quiz is pending, reveals when graded
    res.json(services.quiz.getQuizDetail(quizId));
  });

  router.post("/quizzes/:id/submit", (req, res) => {
    const quizId = String(req.params.id);
    const submitted = services.quiz.submitQuiz(quizId, req.body);
    res.json(submitted);
  });

  router.post(
    "/quizzes/:id/questions/:questionId/images",
    upload.single("image"),
    (req, res) => {
      const quizId = String(req.params.id);
      const questionId = String(req.params.questionId);
      const file = req.file;
      if (!file) {
        throw new ValidationError("Missing 'image' file in multipart form-data.");
      }
      const saved = services.quiz.attachQuestionImage(quizId, questionId, {
        originalname: file.originalname,
        mimetype: file.mimetype,
        buffer: file.buffer,
      });
      res.status(201).json(saved);
    },
  );

  router.delete("/quizzes/:id/images/:imageId", (req, res) => {
    const quizId = String(req.params.id);
    const imageId = String(req.params.imageId);
    services.quiz.deleteQuestionImage(quizId, imageId);
    res.status(204).end();
  });

  router.get("/uploads/:quizId/:filename", (req, res) => {
    const quizId = String(req.params.quizId);
    const filename = String(req.params.filename);
    const { fullPath, mimeType } = services.quiz.resolveUploadedImagePath(
      quizId,
      filename,
    );
    res.setHeader("Content-Type", mimeType);
    res.setHeader("Cache-Control", "private, max-age=3600");
    res.sendFile(fullPath);
  });

  return router;
}
