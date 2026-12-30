// El único módulo que elige la fuente del catálogo y de sus imágenes. Las pruebas no deben
// importarlo: "server-only" lo resuelve Next.js, no está instalado.
import "server-only";
import { connection } from "next/server";
import { crearAlmacenImagenes } from "@/adapters/supabase/almacen-imagenes";
import { createSupabaseCatalog } from "@/adapters/supabase/catalog";
import { createSupabaseClient } from "@/adapters/supabase/client";
import { readSupabaseConfig } from "@/adapters/supabase/config";
import type {
  AlmacenImagenes,
  CatalogRepository,
} from "@/domain/catalog/repository";

let client: ReturnType<typeof createSupabaseClient> | undefined;
let catalog: CatalogRepository | undefined;
let almacen: AlmacenImagenes | undefined;

// La configuración se lee en la primera solicitud, así compilar no la necesita.
async function obtenerCliente() {
  await connection(); // Precios y stock nunca deben quedar fijos al compilar.
  return (client ??= createSupabaseClient(readSupabaseConfig(process.env)));
}

export async function getCatalog(): Promise<CatalogRepository> {
  const cliente = await obtenerCliente();
  return (catalog ??= createSupabaseCatalog(cliente));
}

export async function obtenerAlmacenImagenes(): Promise<AlmacenImagenes> {
  const cliente = await obtenerCliente();
  return (almacen ??= crearAlmacenImagenes(cliente));
}
