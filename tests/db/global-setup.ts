import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import { prepararPruebas } from "../../scripts/catalog/pruebas";

// Las pruebas de base de datos fallan aquí, nunca se omiten, si el entorno local
// no sirve o tiene datos que no deben borrar. Empiezan sin productos y después
// se restaura el catálogo ficticio.
export default async function setup(): Promise<() => Promise<void>> {
  return prepararPruebas({ ...sampleCatalog, products: [] });
}
