import { NextResponse, type NextRequest } from "next/server";
import { degrees, PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { isOwnPdf } from "@/lib/download";

const MARK = "NRMU";

/**
 * Serves one of the union's own PDFs with "NRMU" printed faintly across the middle of every page.
 * Only files from our own store are accepted. A PDF that cannot be rewritten (password protected or damaged)
 * is passed to the reader as it is, so nothing ever becomes impossible to open.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get("u") ?? "";
  // the store's id is the fourth part of its read-write token; it is also the first label of the file addresses
  const store = process.env.BLOB_READ_WRITE_TOKEN?.split("_")[3]?.toLowerCase();
  if (!isOwnPdf(url) || !store || new URL(url).hostname !== `${store}.public.blob.vercel-storage.com`) {
    return new NextResponse(null, { status: 404 });
  }

  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) return new NextResponse(null, { status: 404 });
  const original = await res.arrayBuffer();

  let bytes: Uint8Array;
  try {
    const pdf = await PDFDocument.load(original);
    const font = await pdf.embedFont(StandardFonts.HelveticaBold);
    for (const page of pdf.getPages()) {
      const { x, y, width, height } = page.getCropBox();
      // a page may be stored sideways and turned when shown; the mark follows what the reader sees
      const turn = ((page.getRotation().angle % 360) + 360) % 360;
      const angle = ((45 + turn) * Math.PI) / 180;
      const size = Math.min(width, height) * 0.28;
      const w = font.widthOfTextAtSize(MARK, size);
      const h = size * 0.72;
      page.drawText(MARK, {
        x: x + width / 2 - (Math.cos(angle) * w) / 2 + (Math.sin(angle) * h) / 2,
        y: y + height / 2 - (Math.sin(angle) * w) / 2 - (Math.cos(angle) * h) / 2,
        size,
        font,
        color: rgb(0.44, 0.1, 0.09),
        opacity: 0.14,
        rotate: degrees(45 + turn),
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
