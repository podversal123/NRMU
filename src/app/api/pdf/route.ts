import { NextResponse, type NextRequest } from "next/server";
import { degrees, PDFDocument } from "pdf-lib";
import { isMarkedPdf, isOwnPdf, MARKED_HOSTS } from "@/lib/download";
import { WATERMARK_PNG } from "@/lib/watermark";

/**
 * Serves one of the union's own PDFs, or one from a listed site, with the NRMU logo faintly in the middle of every page.
 * Only files from our own store or MARKED_HOSTS are accepted. A PDF that cannot be rewritten (password protected or damaged)
 * is passed to the reader as it is, so nothing ever becomes impossible to open.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get("u") ?? "";
  // the store's id is the fourth part of its read-write token; it is also the first label of the file addresses
  const store = process.env.BLOB_READ_WRITE_TOKEN?.split("_")[3]?.toLowerCase();
  const ours = isOwnPdf(url);
  if (!isMarkedPdf(url) || (ours && (!store || new URL(url).hostname !== `${store}.public.blob.vercel-storage.com`))) {
    return new NextResponse(null, { status: 404 });
  }

  // another site's file that cannot be fetched is left to the reader's own browser, as before
  const source = ours ? url : url.replace(/^http:/i, "https:");
  let original: ArrayBuffer;
  try {
    const res = await fetch(source, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
    // a redirect must not lead the server somewhere outside the list
    if (!res.ok || (!ours && !MARKED_HOSTS.includes(new URL(res.url).hostname)) || Number(res.headers.get("content-length") ?? 0) > 25 * 1024 * 1024) throw new Error(String(res.status));
    original = await res.arrayBuffer();
  } catch {
    return ours ? new NextResponse(null, { status: 404 }) : NextResponse.redirect(source);
  }

  let bytes: Uint8Array;
  try {
    const pdf = await PDFDocument.load(original);
    const mark = await pdf.embedPng(Buffer.from(WATERMARK_PNG, "base64"));
    for (const page of pdf.getPages()) {
      const { x, y, width, height } = page.getCropBox();
      // a page may be stored sideways and turned when shown; the logo stays upright for the reader
      const turn = ((page.getRotation().angle % 360) + 360) % 360;
      const angle = (turn * Math.PI) / 180;
      const half = Math.min(width, height) * 0.3;
      page.drawImage(mark, {
        x: x + width / 2 - Math.cos(angle) * half + Math.sin(angle) * half,
        y: y + height / 2 - Math.sin(angle) * half - Math.cos(angle) * half,
        width: half * 2,
        height: half * 2,
        opacity: 0.1,
        rotate: degrees(turn),
      });
    }
    bytes = await pdf.save();
  } catch {
    return NextResponse.redirect(url);
  }

  const name = decodeURIComponent(new URL(url).pathname.split("/").pop() || "document.pdf").replace(/[^\w.\- ]+/g, "_");
  const how = request.nextUrl.searchParams.has("download") ? "attachment" : "inline";
  return new NextResponse(new Blob([bytes as Uint8Array<ArrayBuffer>]).stream(), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${how}; filename="${name}"`,
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
