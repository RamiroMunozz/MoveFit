// Comandos del catálogo local. Se ejecutan con tsx.

import { spawnSync } from "node:child_process";
import { sampleCatalog } from "@/adapters/in-memory/sample-catalog";
import { assertReachable, loadLocalEnv, type LocalEnv } from "./env";
import { subirImagenesMuestra } from "./imagenes";
import { esperarHasta, leerEstadoReinicio, reiniciar } from "./reset";
import { connect, seedCatalog } from "./store";

async function cargarCatalogo(env: LocalEnv): Promise<void> {
  await assertReachable(env);
  const sql = connect(env.databaseUrl);
  try {
    await seedCatalog(sql, sampleCatalog);
  } finally {
    await sql.end();
  }
  // Después de la transacción: si el seed se niega, no se guarda ningún archivo.
  await subirImagenesMuestra(env, sampleCatalog);
  console.log("Se cargó el catálogo ficticio.");
}

// Un comando fijo: ningún texto de la línea de comandos llega al proceso.
async function ejecutarReinicio(): Promise<void> {
  const { status } = spawnSync(
    process.execPath,
    ["node_modules/supabase/dist/supabase.js", "db", "reset"],
    { stdio: "inherit" },
  );
  if (status !== 0) {
    throw new Error("La CLI de Supabase no pudo reiniciar la base de datos.");
  }
}

async function main([comando, ...args]: readonly string[]): Promise<void> {
  if (comando === "seed" && args.length === 0) {
    return cargarCatalogo(loadLocalEnv());
  }
  if (comando === "reset") {
    return reiniciar(args, {
      cargarEntorno: loadLocalEnv,
      leerEstado: leerEstadoReinicio,
      ejecutarReinicio,
      // Los servicios pueden seguir reiniciándose cuando termina la CLI.
      cargarCatalogo: (env) => esperarHasta(() => cargarCatalogo(env)),
    });
  }
  throw new Error("Uso: cli.ts seed | reset [--borrar-datos-store]");
}

main(process.argv.slice(2)).catch((error: unknown) => {
  // Solo el mensaje: un error del cliente puede repetir un valor configurado.
  console.error((error as Error).message);
  process.exitCode = 1;
});
