// La única entrada al panel. Sus repositorios solo se obtienen con abrirPanel,
// así que una página o acción nueva no puede olvidar el control.
import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { readSupabaseConfig } from "@/adapters/supabase/config";
import {
  createSesionClient,
  esHttps,
  verificarDueno,
} from "@/adapters/supabase/sesion";
import { RUTA_INGRESO } from "./rutas-panel";

/** Lo que recibe el dueño. Los repositorios del panel se suman aquí. */
export interface Panel {
  readonly usuarioId: string;
}

/**
 * Verifica en el servidor que quien pide es el dueño. Si no lo es, redirige al
 * ingreso y no entrega nada. Cada página, acción y ruta del panel la llama; el
 * layout no alcanza, porque no se vuelve a ejecutar al navegar.
 */
export async function abrirPanel(): Promise<Panel> {
  const almacen = await cookies();
  const protocolo = (await headers()).get("x-forwarded-proto");
  const client = createSesionClient(
    readSupabaseConfig(process.env),
    {
      getAll: () => almacen.getAll(),
      setAll: (nuevas) => {
        try {
          for (const { name, value, options } of nuevas) {
            almacen.set(name, value, options);
          }
        } catch {
          // Una página no puede escribir cookies al dibujarse. Las renueva el
          // proxy, que se ejecuta antes.
        }
      },
    },
    { secure: esHttps(protocolo) },
  );

  const dueno = await verificarDueno(client);
  if (!dueno) redirect(RUTA_INGRESO);
  return dueno;
}
