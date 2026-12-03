import { avatarPng } from "@/features/avatar-editor/index.js";
import type { ChosenAvatar } from "./AvatarStep.js";

export const MIN_PASSWORD = 8;

export function optional(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

export async function saveChosenAvatar(
  avatar: ChosenAvatar,
  save: (png: Blob, avatarPath: string) => Promise<void>,
): Promise<void> {
  try {
    if (avatar.file != null) {
      await save(avatar.file, "");
      return;
    }
    if (avatar.options != null) {
      await save(await avatarPng(avatar.options), JSON.stringify(avatar.options));
    }
  } catch {
  }
}

const STASH_KEY = "adpulse.registration.avatar";

interface StashedAvatar {
  email: string;
  options: unknown | null;
  dataUrl: string | null;
}

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export async function stashAvatar(email: string, avatar: ChosenAvatar): Promise<void> {
  try {
    if (avatar.file == null && avatar.options == null) {
      localStorage.removeItem(STASH_KEY);
      return;
    }
    const value: StashedAvatar = {
      email,
      options: avatar.options,
      dataUrl: avatar.file != null ? await readFile(avatar.file) : null,
    };
    localStorage.setItem(STASH_KEY, JSON.stringify(value));
  } catch {
  }
}

export async function saveStashedAvatar(
  email: string | null,
  save: (png: Blob, avatarPath: string) => Promise<void>,
): Promise<void> {
  try {
    const raw = localStorage.getItem(STASH_KEY);
    if (raw == null) return;
    localStorage.removeItem(STASH_KEY);
    const stashed = JSON.parse(raw) as StashedAvatar;
    if (email != null && stashed.email !== email) return;
    if (stashed.dataUrl != null) {
      const blob = await (await fetch(stashed.dataUrl)).blob();
      await save(blob, "");
      return;
    }
    if (stashed.options != null) {
      await save(await avatarPng(stashed.options as Parameters<typeof avatarPng>[0]), JSON.stringify(stashed.options));
    }
  } catch {
  }
}
