import { describe, expect, it } from "vitest";
import { S3SupportFiles } from "../../src/modules/support/infrastructure/s3-support-files.js";

describe("the support file store", () => {
  it("keeps a file under a support key, reads it back and discards it", async () => {
    const files = new S3SupportFiles();
    const bytes = Buffer.from([1, 2, 3, 250]);

    const key = await files.store(bytes);

    expect(key).toMatch(/^support\/[0-9a-f-]{36}$/);
    expect(Buffer.from(await files.read(key))).toEqual(bytes);
    await files.discard(key);
    await expect(files.read(key)).rejects.toThrow();
  });
});
