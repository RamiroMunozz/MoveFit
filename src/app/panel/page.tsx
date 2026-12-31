import { redirect } from "next/navigation";
import { abrirPanel } from "@/composition/panel";

// Todavía no hay un resumen: el panel empieza en los productos.
export default async function Panel() {
  await abrirPanel();
  redirect("/panel/productos");
}
