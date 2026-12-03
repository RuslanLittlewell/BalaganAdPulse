import multer from "multer";
import { Router, type NextFunction, type Request, type RequestHandler, type Response } from "express";
import { AppError } from "#shared/domain/index.js";
import { createRateLimit, type RateLimiter } from "#shared/presentation/rate-limit.js";
import type { SupportUseCases } from "#modules/support/application/support-use-cases.js";
import { MAX_SCREENSHOT_BYTES, MAX_SCREENSHOTS } from "#modules/support/domain/feedback.js";
import type { SupportChat } from "#modules/support/application/chat-use-cases.js";
import { chatAttachmentUpload } from "./chat-attachment-upload.js";
import { chatHistorySchema, feedbackSchema } from "./support-schemas.js";

export const FEEDBACK_WINDOW_MS = 10 * 60 * 1000;
export const FEEDBACK_PER_WINDOW = 5;

const receive = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SCREENSHOT_BYTES, files: MAX_SCREENSHOTS, fields: 10 },
}).array("screenshots", MAX_SCREENSHOTS);

const screenshotUpload: RequestHandler = (req: Request, res: Response, next: NextFunction) => {
  receive(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      next(new AppError("validation", error.code === "LIMIT_FILE_SIZE"
        ? "A screenshot is too large; the limit is 5 MB"
        : `At most ${MAX_SCREENSHOTS} screenshots can be attached`));
      return;
    }
    next(error);
  });
};

function actorOf(req: Request) {
  if (!req.actor) throw new AppError("unauthorized", "Authentication required");
  return req.actor;
}

function handle(action: (req: Request, res: Response) => Promise<void> | void) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve().then(() => action(req, res)).catch(next);
  };
}

export interface SupportRouter extends Router {
  readonly feedbackLimit: RateLimiter;
}

export function createSupportRouter(useCases: SupportUseCases, chat?: Pick<SupportChat, "history" | "sendAttachment" | "attachment">): SupportRouter {
  const router = Router();
  const feedbackLimit = createRateLimit({
    windowMs: FEEDBACK_WINDOW_MS,
    limit: FEEDBACK_PER_WINDOW,
    keyOf: (req) => req.actor?.userId ?? req.ip ?? "unknown",
  });
  router.get("/contacts", handle((req, res) => {
    actorOf(req);
    res.json(useCases.contacts());
  }));
  router.get("/chat", handle(async (req, res) => {
    const actor = actorOf(req);
    if (!chat) throw new AppError("unavailable", "The support chat is not available");
    const { before } = chatHistorySchema.parse(req.query);
    res.json(await chat.history(actor, before ?? null));
  }));
  router.post("/chat/attachments", chatAttachmentUpload, handle(async (req, res) => {
    const actor = actorOf(req);
    if (!chat) throw new AppError("unavailable", "The support chat is not available");
    if (!req.file) throw new AppError("validation", "A file is required");
    const body = req.body as { id?: unknown; text?: unknown };
    const result = await chat.sendAttachment(actor, {
      id: body.id,
      text: body.text,
      name: Buffer.from(req.file.originalname, "latin1").toString("utf8"),
      bytes: req.file.buffer,
    });
    if (result.kind === "sent") {
      res.status(result.duplicate ? 200 : 201).json(result.message);
      return;
    }
    if (result.reason === "rate_limited") {
      res.status(429).json({ error: { message: "Too many messages, try again later" } });
      return;
    }
    if (result.reason === "invalid") throw new AppError("validation", "The message or the file is not valid");
    if (result.reason === "forbidden") throw new AppError("forbidden", "The support chat is not available for this account");
    throw new AppError("unavailable", "The support chat is not available");
  }));
  router.get("/chat/attachments/:messageId", handle(async (req, res) => {
    const actor = actorOf(req);
    if (!chat) throw new AppError("unavailable", "The support chat is not available");
    const file = await chat.attachment(actor, String(req.params.messageId));
    const ascii = file.name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
    res.setHeader("Content-Type", "application/octet-stream");
    res.setHeader("Content-Disposition", `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(file.name)}`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, max-age=3600");
    res.send(Buffer.from(file.body));
  }));
  router.post("/feedback", feedbackLimit, screenshotUpload, handle(async (req, res) => {
    const actor = actorOf(req);
    const { topic, message, page, userAgent, screen } = feedbackSchema.parse(req.body);
    const files = ((req.files as Express.Multer.File[] | undefined) ?? []).map((file) => file.buffer);
    await useCases.sendFeedback(actor, { topic, message, context: { page, userAgent, screen }, files });
    res.status(202).send();
  }));
  return Object.assign(router, { feedbackLimit });
}
