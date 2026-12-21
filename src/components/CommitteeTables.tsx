import SafeHtml from "@/components/SafeHtml";
import { calmTitle } from "@/components/WingParts";
import { cleanTables } from "@/lib/html-tables";

/**
 * The committee lists of a page: each table's title as a heading over it, then the names. A page whose content
 * cannot be read that way is shown as it was written.
 */
export default function CommitteeTables({ html, heading }: { html: string; heading?: string }) {
  const tables = cleanTables(html);
  const card = "overflow-hidden rounded-lg border border-line bg-white shadow-sm";
  const title = heading && <h2 className="mb-3.5 text-[1.375rem] font-semibold leading-snug">{heading}</h2>;
  if (!tables.length)
    return (
      <section className="min-w-0">
        {title}
        <div className={`overflow-x-auto p-3 sm:p-4 ${card}`}>
          <SafeHtml html={html} />
        </div>
      </section>
    );
  return (
    <section className="min-w-0">
      {title}
      <div className="space-y-10">
      {tables.map((t, n) => {
        // an email goes under the person's name: as a column of its own it pushes the table off the screen
        const email = t.columns.indexOf("Email");
        const name = t.columns.findIndex((c) => /^name$/i.test(c));
        const shown = t.columns.map((_, i) => i).filter((i) => i !== email);
        return (
          <section key={n}>
            {!heading && t.title && <h2 className="mb-3.5 text-[1.375rem] font-semibold leading-snug">{calmTitle(t.title)}</h2>}
            <div className={card}>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr>
                      {shown.map((i) => (
                        <th key={i} scope="col" className="!bg-white px-2.5 py-3 font-bold text-ink">
                          {t.columns[i]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {t.rows.map((row, r) => (
                      <tr key={r} className="border-t border-line align-top even:bg-paper/60">
                        {shown.map((i) => (
                          <td key={i} className="px-2.5 py-2.5">
                            {row[i]}
                            {i === name && email >= 0 && row[email] && (
                              <a href={`mailto:${row[email]}`} className="block break-all text-brand hover:underline">
                                {row[email]}
                              </a>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        );
      })}
      </div>
    </section>
  );
}
