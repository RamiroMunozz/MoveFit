// The only module that chooses a catalog data source. Tests must not import it:
// "server-only" is resolved by Next.js, not installed.
import "server-only";
import { connection } from "next/server";
import { createInMemoryCatalog } from "@/adapters/in-memory/catalog";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import type { CatalogRepository } from "@/domain/catalog/repository";

const repository = createInMemoryCatalog(sampleCatalog);

export async function getCatalog(): Promise<CatalogRepository> {
  await connection(); // Prices and stock must never be frozen at build time.
  return repository;
}
