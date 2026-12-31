const NAMED: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "-", mdash: "-",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", hellip: "…", bull: "•",
};

/** The site never shows an em dash or an en dash: both characters and their HTML entities become a plain hyphen. */
export const noEmDash = (s: string) => s.replace(/[\u2013\u2014]|&[mn]dash;|&#821[12];|&#x201[34];/gi, "-");

export const decodeEntities = (s: string) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => NAMED[n.toLowerCase()] ?? m);

export const htmlToText = (html: string) =>
  decodeEntities(html.replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

/** Plain text typed in the admin editor becomes paragraphs; HTML is kept as it is. */
export const toHtml = (input: string) => {
  const t = input.trim();
  if (!t) return "";
  if (/<[a-z][\s\S]*>/i.test(t)) return t;
  return t
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br />")}</p>`)
    .join("\n");
};

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

/** The numbers in a phone field, which may hold several ("98..., 94..."): each one gets its own call link. */
export const phonesOf = (v: string) => v.split(/[,/]/).map((p) => p.trim()).filter(Boolean);

/** A typed e-mail address in lower case, or null when it does not look like one. */
export const emailOf = (v: string) => {
  const e = v.trim().toLowerCase();
  return /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(e) ? e : null;
};

/** A stored date of birth (yyyy-mm-dd) as it is written here: dd/mm/yyyy. */
export const dobText = (d: string) => d.split("-").reverse().join("/");

/** A date of birth from a form, or null when it is not a real past date. */
export const dobOf = (v: string) => (/^(19|20)\d\d-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) && v < new Date().toISOString().slice(0, 10) ? v : null);
