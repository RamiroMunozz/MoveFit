// El único módulo que elige la fuente del catálogo. Las pruebas no deben
// importarlo: "server-only" lo resuelve Next.js, no está instalado.
import "server-only";
import { connection } from "next/server";
import { createSupabaseCatalog } from "@/adapters/supabase/catalog";
import { createSupabaseClient } from "@/adapters/supabase/client";
import { readSupabaseConfig } from "@/adapters/supabase/config";
import type { CatalogRepository } from "@/domain/catalog/repository";

let catalog: CatalogRepository | undefined;

export async function getCatalog(): Promise<CatalogRepository> {
  await connection(); // Precios y stock nunca deben quedar fijos al compilar.
  // La configuración se lee en la primera solicitud, así compilar no la necesita.
  return (catalog ??= createSupabaseCatalog(
    createSupabaseClient(readSupabaseConfig(process.env)),
  ));
}
