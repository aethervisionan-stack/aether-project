import { redirect } from "next/navigation";

/** Public alias for the express store creation flow (indexed via sitemap). */
export default function ExpressCreatePage() {
  redirect("/criar-loja");
}
