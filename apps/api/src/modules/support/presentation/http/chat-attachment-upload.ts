import multer from "multer";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { AppError } from "#shared/domain/index.js";
import { MAX_ATTACHMENT_BYTES } from "#modules/support/domain/chat.js";

const receive = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_ATTACHMENT_BYTES, files: 1, fields: 5 },
}).single("file");

export const chatAttachmentUpload: RequestHandler = (req: Request, res: Response, next: NextFunction) => {
  receive(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      next(new AppError("validation", error.code === "LIMIT_FILE_SIZE"
        ? "The file is too large; the limit is 3 MB"
        : "Send one file"));
      return;
    }
    next(error);
  });
};
