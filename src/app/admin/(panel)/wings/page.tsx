import { redirect } from "next/navigation";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;

// Women and Youth have a page each; the old single page leads to the first.
export default function WingsIndex() {
  redirect("/admin/wings/women");
}
