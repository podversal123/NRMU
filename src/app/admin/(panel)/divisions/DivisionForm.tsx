import Link from "next/link";
import { SubmitButton } from "../../SubmitButton";
import { Card, Field, Notice, PageTitle, inputCls } from "../../ui";
import { backCls } from "../PeopleUi";
import { saveDivision } from "./actions";

type Division = { id: number; nameEn: string; nameHi: string | null; active: boolean };

/** The small form of a division: its name and whether the website shows it. */
export default function DivisionForm({ division, error }: { division?: Division; error?: boolean }) {
  return (
    <>
      <PageTitle title={division ? "Edit division" : "Add division"} action={<Link href={division ? `/admin/divisions/${division.id}` : "/admin/divisions"} className={backCls}><span aria-hidden="true" className="text-xl leading-none">←</span> Back</Link>} />
      {error && <Notice kind="err">Division name is required.</Notice>}
      <form action={saveDivision} className="max-w-2xl">
        <input type="hidden" name="id" value={division?.id ?? ""} />
        <input type="hidden" name="nameHi" defaultValue={division?.nameHi ?? ""} />
        <Card className="space-y-5">
          <Field label="Division name"><input name="nameEn" required defaultValue={division?.nameEn} className={inputCls} /></Field>
          <label className="flex items-center gap-3 text-sm font-semibold"><input type="checkbox" name="active" defaultChecked={division?.active ?? true} className="h-6 w-6" /> Show on website</label>
          <SubmitButton className="btn-primary w-full px-6 py-3">Save</SubmitButton>
        </Card>
      </form>
    </>
  );
}
