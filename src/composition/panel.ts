// La única entrada al panel. Sus repositorios solo se obtienen con abrirPanel,
// así que una página o acción nueva no puede olvidar el control.
import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createSupabaseAdministracion } from "@/adapters/supabase/administracion";
import { readSupabaseConfig } from "@/adapters/supabase/config";
import {
  createSesionClient,
  esHttps,
  verificarDueno,
} from "@/adapters/supabase/sesion";
import type { AdministracionCatalogo } from "@/domain/catalog/administracion";
import { RUTA_INGRESO } from "./rutas-panel";

/** Lo que recibe el dueño. Los repositorios del panel se suman aquí. */
export interface Panel {
  readonly usuarioId: string;
  readonly correo: string;
  readonly catalogo: AdministracionCatalogo;
}

export type ResultadoIngreso = "ingresado" | "rechazado" | "no_disponible";

/** El cliente de esta solicitud, con las cookies de quien la hizo. */
async function abrirSesion() {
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
  return { client, almacen };
}

type Sesion = Awaited<ReturnType<typeof abrirSesion>>;

const COOKIE_DE_SESION = /^sb-.+-auth-token(\.\d+)?$/;

/**
 * Cierra la sesión solo en este dispositivo. Si el servicio no responde, borra
 * igual las cookies: quien pidió salir no puede quedar dentro.
 */
async function cerrarSesion({ client, almacen }: Sesion): Promise<void> {
  const { error } = await client.auth.signOut({ scope: "local" });
  if (!error) return;
  for (const { name } of almacen.getAll()) {
    if (COOKIE_DE_SESION.test(name)) {
      almacen.set(name, "", { path: "/", maxAge: 0 });
    }
  }
}

/**
 * Verifica en el servidor que quien pide es el dueño. Si no lo es, redirige al
 * ingreso y no entrega nada. Cada página, acción y ruta del panel la llama; el
 * layout no alcanza, porque no se vuelve a ejecutar al navegar.
 */
export async function abrirPanel(): Promise<Panel> {
  const { client } = await abrirSesion();
  const dueno = await verificarDueno(client);
  if (!dueno) redirect(RUTA_INGRESO);
  return { ...dueno, catalogo: createSupabaseAdministracion(client) };
}

/**
 * Abre la sesión del dueño; desde una acción. Otra cuenta recibe el mismo
 * resultado que una contraseña incorrecta y queda sin sesión.
 */
export async function ingresarAlPanel(
  correo: string,
  contrasena: string,
): Promise<ResultadoIngreso> {
  const sesion = await abrirSesion();
  const { error } = await sesion.client.auth.signInWithPassword({
    email: correo,
    password: contrasena,
  });
  if (error) {
    // Un rechazo de las credenciales, no una falla ni el límite de intentos.
    const { status = 0 } = error;
    return status >= 400 && status < 500 && status !== 429
      ? "rechazado"
      : "no_disponible";
  }

  let resultado: ResultadoIngreso;
  try {
    resultado = (await verificarDueno(sesion.client))
      ? "ingresado"
      : "rechazado";
  } catch (causa) {
    console.error(causa);
    resultado = "no_disponible";
  }
  if (resultado !== "ingresado") await cerrarSesion(sesion);
  return resultado;
}

export async function salirDelPanel(): Promise<void> {
  await cerrarSesion(await abrirSesion());
}
