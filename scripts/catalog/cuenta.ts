// La cuenta del dueño en la base local: la crea o le restablece la contraseña,
// la registra como administradora y cierra sus sesiones. La contraseña se pide
// sin mostrarla: nunca llega como argumento ni queda en un archivo.

import { Writable } from "node:stream";
import { createInterface } from "node:readline";
import { createClient } from "@supabase/supabase-js";
import { assertReachable, loadLocalEnv, type LocalEnv } from "./env";
import { connect } from "./store";

/** El mismo mínimo que declara supabase/config.jsonc. */
export const MINIMO_CONTRASENA = 12;

const USO = "Uso: npm run cuenta -- correo@ejemplo.com";

export interface Credenciales {
  readonly correo: string;
  readonly contrasena: string;
}

export type ResultadoCuenta = "creada" | "actualizada";

/** El único argumento es el correo, que Auth guarda en minúsculas. */
export function leerCorreo(args: readonly string[]): string {
  if (args.length > 1) {
    // Sin repetir los argumentos: uno puede ser una contraseña.
    throw new Error(
      `La contraseña no se recibe como argumento; se pide al ejecutar. ${USO}`,
    );
  }
  const [correo = ""] = args;
  if (!/^[^\s@-][^\s@]*@[^\s@]+$/.test(correo)) {
    throw new Error(`Falta un correo válido. ${USO}`);
  }
  return correo.toLowerCase();
}

export function validarContrasena(contrasena: string): void {
  if (contrasena.length < MINIMO_CONTRASENA) {
    throw new Error(
      `La contraseña debe tener al menos ${MINIMO_CONTRASENA} caracteres.`,
    );
  }
}

/** Hay una sola cuenta de dueño: otro correo no la reemplaza. */
export function verificarDueno(actual: string | null, correo: string): void {
  if (actual !== null && actual.toLowerCase() !== correo.toLowerCase()) {
    throw new Error(
      "Ya hay una cuenta de dueño con otro correo, así que no se cambió nada.",
    );
  }
}

// El mensaje del servicio puede repetir datos de la solicitud: solo su código.
function fallo(error: { code?: string; status?: number }): Error {
  return new Error(
    `El servicio de autenticación no guardó la cuenta (${error.code ?? error.status}).`,
  );
}

/**
 * Crea la cuenta del dueño o le restablece la contraseña. La API de
 * administración funciona con el registro público cerrado; el permiso de dueño y
 * el cierre de sesiones se escriben con la conexión directa.
 */
export async function guardarCuenta(
  env: LocalEnv,
  { correo, contrasena }: Credenciales,
): Promise<ResultadoCuenta> {
  validarContrasena(contrasena);
  await assertReachable(env);
  const { auth } = createClient(env.supabaseUrl, env.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const sql = connect(env.databaseUrl);
  try {
    const [dueno] = await sql`
      select u.email from private.administradores a
      join auth.users u on u.id = a.usuario_id`;
    verificarDueno(dueno?.email ?? null, correo);

    const [existente] = await sql`
      select id from auth.users
      where lower(email) = lower(${correo}) and not is_sso_user`;
    const atributos = { password: contrasena, email_confirm: true };
    const { data, error } = existente
      ? await auth.admin.updateUserById(existente.id, atributos)
      : await auth.admin.createUser({ email: correo, ...atributos });
    if (error) throw fallo(error);
    const { id } = data.user;

    await sql`
      insert into private.administradores (usuario_id) values (${id})
      on conflict (usuario_id) do nothing`;
    // Borra también sus tokens de renovación. Auth ya cierra las sesiones al
    // cambiar la contraseña; se borran aquí para no depender de su versión. Un
    // token de acceso ya emitido sirve hasta que vence.
    await sql`delete from auth.sessions where user_id = ${id}`;
    return existente ? "actualizada" : "creada";
  } finally {
    await sql.end();
  }
}

/**
 * Lee una línea por pregunta sin mostrar lo escrito. Las preguntas van a la
 * salida de errores, para que no se mezclen con el resultado.
 */
export async function leerOculto(
  preguntas: readonly string[],
  entrada: NodeJS.ReadableStream & { isTTY?: boolean } = process.stdin,
  salida: NodeJS.WritableStream = process.stderr,
): Promise<string[]> {
  // En una terminal, readline repite cada tecla en su salida: se descarta.
  const muda = new Writable({ write: (_parte, _codificacion, listo) => listo() });
  const lector = createInterface({
    input: entrada,
    output: muda,
    terminal: entrada.isTTY === true,
    historySize: 0,
  });
  const lineas = lector[Symbol.asyncIterator]();
  try {
    const respuestas: string[] = [];
    for (const pregunta of preguntas) {
      salida.write(pregunta);
      const { value, done } = await lineas.next();
      salida.write("\n");
      if (done) throw new Error("No se ingresó la contraseña.");
      respuestas.push(value);
    }
    return respuestas;
  } finally {
    lector.close();
  }
}

export interface DependenciasCuenta {
  /** Falla si algún destino no es este equipo. */
  readonly cargarEntorno: () => LocalEnv;
  readonly pedir: (preguntas: readonly string[]) => Promise<string[]>;
  readonly guardar: typeof guardarCuenta;
}

/** Devuelve el mensaje que informa el resultado. */
export async function cuenta(
  args: readonly string[],
  { cargarEntorno, pedir, guardar }: DependenciasCuenta = {
    cargarEntorno: loadLocalEnv,
    pedir: leerOculto,
    guardar: guardarCuenta,
  },
): Promise<string> {
  const correo = leerCorreo(args);
  // Antes de preguntar: un destino que no es este equipo se rechaza enseguida.
  const env = cargarEntorno();
  const [contrasena = "", repetida] = await pedir([
    `Contraseña (mínimo ${MINIMO_CONTRASENA} caracteres): `,
    "Repita la contraseña: ",
  ]);
  validarContrasena(contrasena);
  if (contrasena !== repetida) {
    throw new Error("Las contraseñas no coinciden, así que no se guardó nada.");
  }
  const resultado = await guardar(env, { correo, contrasena });
  return resultado === "creada"
    ? "Se creó la cuenta del dueño."
    : "Se restableció la contraseña del dueño y se cerraron sus sesiones.";
}
