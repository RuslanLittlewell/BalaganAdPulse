import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import type { BotMedia } from "../application/ports.js";

export class FileBotMedia implements BotMedia {
  constructor(private readonly directory: string) {}

  async load(file: string): Promise<Uint8Array | null> {
    try {
      return new Uint8Array(await readFile(join(this.directory, basename(file))));
    } catch {
      return null;
    }
  }
}
