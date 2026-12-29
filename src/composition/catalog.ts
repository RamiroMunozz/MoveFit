// El único módulo que elige la fuente del catálogo. Las pruebas no deben
// importarlo: "server-only" lo resuelve Next.js, no está instalado.
import "server-only";
import { connection } from "next/server";
import { createInMemoryCatalog } from "@/adapters/in-memory/catalog";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import type { CatalogRepository } from "@/domain/catalog/repository";

const repository = createInMemoryCatalog(sampleCatalog);

export async function getCatalog(): Promise<CatalogRepository> {
  await connection(); // Precios y stock nunca deben quedar fijos al compilar.
  return repository;
}
