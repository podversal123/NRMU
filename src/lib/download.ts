/** A PDF kept on our own file store (it is served through /api/pdf, which adds the NRMU watermark). */
export const isOwnPdf = (url: string) => /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/[^?#]+\.pdf$/i.test(url);

/**
 * Other sites whose PDFs the orders link to, served through /api/pdf too so they carry the mark. A fixed list: the
 * server must never be made to fetch an address of a stranger's choosing.
 */
export const MARKED_HOSTS = ["www.airfindia.org", "airfindia.org", "www.staffnews.in", "staffnews.in"];
export const isMarkedPdf = (url: string) => {
  if (isOwnPdf(url)) return true;
  const m = url.match(/^https?:\/\/([^/?#:]+)\/[^?#]+\.pdf$/i);
  return Boolean(m && MARKED_HOSTS.includes(m[1].toLowerCase()));
};

/** The address to open a file at: PDFs we can mark carry the watermark, everything else is opened as it is. */
export const viewUrl = (url: string) => (isMarkedPdf(url) ? `/api/pdf?u=${encodeURIComponent(url)}` : url);

/** A file stored on our blob store downloads straight away with `?download=1`; elsewhere the browser decides. */
export const downloadUrl = (url: string) => {
  if (isMarkedPdf(url)) return `${viewUrl(url)}&download=1`;
  return /\.public\.blob\.vercel-storage\.com\//.test(url) ? `${url}${url.includes("?") ? "&" : "?"}download=1` : url;
};

/** The file's type as printed on its badge (PDF, DOCX, XLSX ...), from its extension; `fallback` when it has none. */
export const typeLabel = (url: string, fallback: string) => {
  const ext = url.split("?")[0].split(".").pop() ?? "";
  return /^[a-z0-9]{2,4}$/i.test(ext) ? ext.toUpperCase() : fallback;
};
