/**
 * Puts the poster photos of the union's leaders (All_Photos_With_Names folder) on their records.
 * Each file goes to the Blob store once and is saved on every row of that person (office bearers and youth committee).
 * Without --apply it only prints the plan.   npx tsx scripts/apply-people-photos.ts <folder> [--apply]
 */
import fs from "node:fs";
import path from "node:path";
import { config } from "dotenv";

config({ path: path.resolve(__dirname, "..", ".env.local") });

// file prefix -> [office_bearers ids, committee_members ids]
const MAP: Record<string, [number[], number[]]> = {
  P1_01: [[157], []],
  P1_02: [[1757], []],
  P1_03: [[158], []],
  P1_04: [[1758], []],
  P1_05: [[1759], []],
  P1_06: [[1760], []],
  P1_08: [[1762, 2731], []],
  P1_09: [[1765], []],
  P1_10: [[1767, 1780], []],
  P1_11: [[1766, 2507], []],
  P1_12: [[1770, 2905], []],
  P1_13: [[1769, 2770], []],
  P1_14: [[1768, 2100], []],
  P1_15: [[1771, 3104], []],
  P1_16: [[1772], []],
  P2_01: [[1773], []],
  P2_02: [[2501], []],
  P2_03: [[2898], []],
  P2_04: [[2763], []],
  P2_05: [[2093], []],
  P2_06: [[2250], []],
  P2_07: [[2382, 1761], []],
  P2_08: [[1764, 3147], []],
  P2_09: [[3097], []],
  P2_10: [[2724], []],
  P2_11: [[], [129]],
  P2_12: [[], [130]],
  P2_13: [[], [127]],
  P2_14: [[], [128]],
  P2_15: [[], [131]],
  P2_16: [[], [124]],
  P2_17: [[], [125]],
  P2_18: [[], [136]],
  P2_19: [[], [138]],
  P2_20: [[], [139]],
  P2_21: [[], [141]],
  P2_22: [[], [277]],
  P2_23: [[], [135]],
  P2_24: [[], [137, 90]],
  P2_25: [[], [134]],
  P2_26: [[2738], [142]],
  P2_27: [[], [143]],
};

async function main() {
  const dir = process.argv[2];
  const apply = process.argv.includes("--apply");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".png"));
  const { put } = await import("@vercel/blob");
  const { getDb, schema } = await import("../src/db");
  const { inArray } = await import("drizzle-orm");
  const db = getDb();
  for (const f of files) {
    const key = f.slice(0, 5);
    const m = MAP[key];
    if (!m) { console.log("NO ROW   ", f); continue; }
    console.log(apply ? "APPLY    " : "PLAN     ", f, "-> office", m[0].join(","), "committee", m[1].join(","));
    if (!apply) continue;
    const blob = await put(`people/2026/12/${f}`, fs.readFileSync(path.join(dir, f)), { access: "public", contentType: "image/png", addRandomSuffix: true });
    if (m[0].length) await db.update(schema.officeBearers).set({ photoUrl: blob.url }).where(inArray(schema.officeBearers.id, m[0]));
    if (m[1].length) await db.update(schema.committeeMembers).set({ photoUrl: blob.url }).where(inArray(schema.committeeMembers.id, m[1]));
  }
  process.exit(0);
}
main();
