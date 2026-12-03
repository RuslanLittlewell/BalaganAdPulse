import { randomUUID } from "node:crypto";
import { getObject, putObject, removeObjects } from "#shared/infrastructure/storage.js";
import type { SupportFiles } from "../application/chat-ports.js";

const KEY_PREFIX = "support/";

export class S3SupportFiles implements SupportFiles {
  async store(bytes: Buffer): Promise<string> {
    const key = `${KEY_PREFIX}${randomUUID()}`;
    await putObject(key, bytes, "application/octet-stream");
    return key;
  }

  async read(key: string): Promise<Uint8Array> {
    return (await getObject(key)).body;
  }

  discard(key: string): Promise<void> {
    return removeObjects([key]);
  }
}
