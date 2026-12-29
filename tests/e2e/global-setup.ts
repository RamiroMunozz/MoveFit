import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import { prepararPruebas } from "../../scripts/catalog/pruebas";

// Playwright ejecuta la función devuelta al terminar, también si hubo fallos.
export default async function setup(): Promise<() => Promise<void>> {
  return prepararPruebas(sampleCatalog);
}
