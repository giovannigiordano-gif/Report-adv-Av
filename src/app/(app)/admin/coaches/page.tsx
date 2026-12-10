import { redirect } from "next/navigation";

/** Vecchio indirizzo: il pannello ora si chiama «Team». */
export default function CoachesRedirect() {
  redirect("/admin/team");
}
