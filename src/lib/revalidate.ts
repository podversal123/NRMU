import "server-only";
import { refresh, revalidateTag, updateTag } from "next/cache";

/**
 * The same write is made by a website form (a server action) and by the mobile app (a route handler).
 * `updateTag` and `refresh` work only in the first; in the second the cache is expired the route handler way.
 */
export function expireNow(tag: string) {
  try {
    updateTag(tag);
  } catch {
    revalidateTag(tag, { expire: 0 });
  }
}

export function refreshPage() {
  try {
    refresh();
  } catch {
    // no page behind an app request
  }
}
