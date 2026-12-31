import type { PrintList } from "./print-actions";

/*
 * Draws a list of names as an A4 PDF in the browser. Each page is drawn on a canvas, so Hindi and every other
 * script are shaped by the browser exactly as on the website, with the NRMU logo faintly in the middle.
 */
const W = 1240;
const H = 1754; // A4 at 150 dots per inch
const M = 80;
const COLS = [300, 440, 340]; // name, post, phone and e-mail; together W - 2 * M
const LINE = 30;
/* a list with photos: photo, name, post, phone */
const PHOTO_COLS = [130, 260, 350, 340];
const PHOTO_W = 108;
const PHOTO_H = 140;

/** A person's photo at a small size, from our own address so that it can be drawn. A photo that fails is left out. */
async function photo(url: string) {
  const img = new Image();
  img.src = url.startsWith("/") ? url : `/_next/image?url=${encodeURIComponent(url)}&w=256&q=75`;
  try {
    await img.decode();
    return img;
  } catch {
    return null;
  }
}

/**
 * A page table's columns: each first gets room for its longest single word (so a phone number is never cut in two),
 * then what is left is shared by how long the entries are.
 */
function widths(ctx: CanvasRenderingContext2D, rows: string[][]) {
  const cols = (rows[0] ?? []).map((_, i) => rows.map((r) => r[i] ?? ""));
  const least = cols.map((c) => Math.min(230, Math.max(40, ...c.flatMap((t) => t.split(" ")).map((word) => ctx.measureText(word).width)) + 18));
  const weight = cols.map((c) => Math.min(30, Math.max(4, ...c.map((t) => t.length))));
  const sum = weight.reduce((a, b) => a + b, 0);
  const free = W - 2 * M - least.reduce((a, b) => a + b, 0);
  if (free >= 0) return least.map((w, i) => w + (free * weight[i]) / sum);
  // too little room: only the wide columns (emails, long designations) give way, so numbers stay whole
  const spare = least.map((w) => Math.max(0, w - 140));
  const total = spare.reduce((a, b) => a + b, 0);
  return total >= -free ? least.map((w, i) => w + (free * spare[i]) / total) : least.map((w) => ((W - 2 * M) * w) / (W - 2 * M - free));
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  if (text.includes("\n")) return text.split("\n").flatMap((part) => wrap(ctx, part, width));
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= width) line = next;
    else {
      if (line) lines.push(line);
      line = word;
      // a single word wider than its column is cut
      while (ctx.measureText(line).width > width && line.length > 1) {
        let n = line.length - 1;
        while (n > 1 && ctx.measureText(line.slice(0, n)).width > width) n--;
        lines.push(line.slice(0, n));
        line = line.slice(n);
      }
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function listToPdf(list: PrintList, rtl: boolean): Promise<Blob> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const logo = new Image();
  logo.src = "/watermark.png";
  await Promise.all([logo.decode(), document.fonts.ready]);
  const family = getComputedStyle(document.body).fontFamily;
  const pdf = await PDFDocument.create();
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const x = (at: number) => (rtl ? W - at : at);
  const font = (size: number, weight = 400) => (ctx.font = `${weight} ${size}px ${family}`);
  let y = 0;

  const startPage = () => {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, W, H);
    ctx.direction = rtl ? "rtl" : "ltr";
    ctx.textAlign = "start";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#6f1a17";
    font(32, 700);
    ctx.fillText(list.org, x(M), M - 20, W - 2 * M);
    ctx.fillStyle = "#15161a";
    font(24, 600);
    ctx.fillText(list.title, x(M), M + 24, W - 2 * M);
    ctx.fillRect(M, M + 62, W - 2 * M, 2);
    y = M + 84;
  };
  const endPage = async () => {
    ctx.globalAlpha = 0.1;
    ctx.drawImage(logo, W / 2 - 360, H / 2 - 360, 720, 720);
    ctx.globalAlpha = 1;
    // toDataURL, not toBlob: toBlob waits for the browser to be idle, which on a page with moving parts made a long
    // list take minutes
    const img = await pdf.embedJpg(canvas.toDataURL("image/jpeg", 0.75));
    pdf.addPage([595.28, 841.89]).drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
  };
  const room = async (need: number) => {
    if (y + need <= H - M) return;
    await endPage();
    startPage();
  };

  const urls = [...new Set(list.sections.flatMap((s) => s.photos ?? []).filter((u): u is string => Boolean(u)))];
  const photos = new Map(await Promise.all(urls.map(async (u) => [u, await photo(u)] as const)));

  startPage();
  for (const section of list.sections) {
    const pics = (section.photos ?? []).map((u) => (u ? (photos.get(u) ?? null) : null));
    const withPics = pics.some(Boolean);
    await room(withPics ? 130 + PHOTO_H : 130); // a heading is never left alone at the foot of a page
    y += 14;
    ctx.fillStyle = "#6f1a17";
    font(26, 700);
    ctx.fillText(section.heading, x(M), y, W - 2 * M);
    y += 44;
    const cols = section.table ? (font(21, 700), widths(ctx, section.rows)) : withPics ? PHOTO_COLS : COLS;
    for (const [at_row, row] of section.rows.entries()) {
      // bold: the row of column names in a page table, the name in an office bearer list
      const weight = (i: number) => (section.table ? (section.head && at_row === 0 ? 700 : 400) : i === (withPics ? 1 : 0) ? 600 : 400);
      const pic = pics[at_row];
      const cells = (withPics ? ["", ...row] : row).map((text, i) => {
        font(21, weight(i));
        return wrap(ctx, text, cols[i] - 16);
      });
      const height = Math.max(pic ? PHOTO_H : 0, Math.max(1, ...cells.map((c) => c.length)) * LINE) + 14;
      await room(height);
      if (pic) {
        // the whole photo, never cropped: the poster photos carry the person's name under the portrait
        const scale = Math.min(PHOTO_W / pic.naturalWidth, PHOTO_H / pic.naturalHeight);
        const w = pic.naturalWidth * scale;
        ctx.drawImage(pic, rtl ? W - M - w : M, y + 6, w, pic.naturalHeight * scale);
      }
      let at = M;
      cells.forEach((lines, i) => {
        font(21, weight(i));
        ctx.fillStyle = "#15161a";
        lines.forEach((text, n) => ctx.fillText(text, x(at), y + 6 + n * LINE));
        at += cols[i];
      });
      ctx.fillStyle = "#e3e0d8";
      ctx.fillRect(M, y + height - 2, W - 2 * M, 1);
      y += height;
    }
  }
  await endPage();

  const digits = await pdf.embedFont(StandardFonts.Helvetica);
  const pages = pdf.getPages();
  pages.forEach((p, i) => p.drawText(`${i + 1} / ${pages.length}`, { x: 280, y: 18, size: 9, font: digits, color: rgb(0.4, 0.4, 0.4) }));
  return new Blob([(await pdf.save()) as Uint8Array<ArrayBuffer>], { type: "application/pdf" });
}
