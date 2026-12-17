import "server-only";
import { randomUUID } from "node:crypto";
import { put } from "@vercel/blob";

/** The browser sends a small square JPEG (see components/PhotoInput.tsx); anything else is refused. */
const MAX_BYTES = 400 * 1024;

export type Avatar = { url?: string; error?: "type" };

/** Stores a member's picture from a form field. Returns an empty object when no picture was chosen. */
export async function saveAvatar(value: FormDataEntryValue | null): Promise<Avatar> {
  if (!(value instanceof File) || !value.size) return {};
  if (value.size > MAX_BYTES) return { error: "type" };
  const bytes = Buffer.from(await value.arrayBuffer());
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return { error: "type" };
  const { url } = await put(`members/${randomUUID()}.jpg`, bytes, { access: "public", contentType: "image/jpeg" });
  return { url };
}
