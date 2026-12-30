import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { guardarCuenta } from "../../scripts/catalog/cuenta";
import { connect, env } from "./support";

// El alta y la recuperación de la cuenta del dueño, contra el servicio de
// autenticación del entorno de pruebas y con el registro público cerrado.
const sql = connect();
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(env.supabaseUrl, env.secretKey, options);
const nuevoCliente = () =>
  createClient(env.supabaseUrl, env.publishableKey, options);

const nuevoCorreo = () => `test-fixture-${randomUUID()}@example.com`;
const nuevaClave = () => randomUUID();

async function cuentas(): Promise<{ id: string; email: string }[]> {
  return [
    ...(await sql<{ id: string; email: string }[]>`
      select id, email from auth.users
      where email like 'test-fixture-%' order by email`),
  ];
}

async function duenos(): Promise<string[]> {
  const filas = await sql`select usuario_id from private.administradores`;
  return filas.map((fila) => fila.usuario_id as string);
}

async function sesiones(correo: string): Promise<number> {
  const [fila] = await sql`
    select count(*)::int as cantidad from auth.sessions s
    join auth.users u on u.id = s.user_id
    where u.email = ${correo}`;
  return fila!.cantidad;
}

async function ingresar(correo: string, contrasena: string) {
  const cliente = nuevoCliente();
  const { error } = await cliente.auth.signInWithPassword({
    email: correo,
    password: contrasena,
  });
  return { cliente, error };
}

async function limpiar() {
  await sql`delete from private.administradores`;
  for (const { id } of await cuentas()) {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw error;
  }
}

beforeEach(limpiar);

afterAll(async () => {
  await limpiar();
  await sql.end();
});

describe("el registro público cerrado", () => {
  it("rechaza el alta con la clave publicable y no crea la cuenta", async () => {
    const { data, error } = await nuevoCliente().auth.signUp({
      email: nuevoCorreo(),
      password: nuevaClave(),
    });

    expect(error?.code).toBe("signup_disabled");
    expect(data.user).toBeNull();
    expect(await cuentas()).toEqual([]);
  });

  it("no admite cambiar la contraseña por una de menos de 12", async () => {
    const correo = nuevoCorreo();
    const contrasena = nuevaClave();
    await guardarCuenta(env, { correo, contrasena });
    const { cliente } = await ingresar(correo, contrasena);

    const { error } = await cliente.auth.updateUser({
      password: "once-letras",
    });

    expect(error?.code).toBe("weak_password");
    expect((await ingresar(correo, contrasena)).error).toBeNull();
  });
});

describe("el alta de la cuenta del dueño", () => {
  it("crea la cuenta, la registra como dueña y deja ingresar", async () => {
    const correo = nuevoCorreo();
    const contrasena = nuevaClave();

    const resultado = await guardarCuenta(env, { correo, contrasena });

    expect(resultado).toBe("creada");
    const [creada] = await cuentas();
    expect(creada!.email).toBe(correo);
    expect(await duenos()).toEqual([creada!.id]);
    const { cliente, error } = await ingresar(correo, contrasena);
    expect(error).toBeNull();
    expect((await cliente.rpc("es_dueno")).data).toBe(true);
  });

  it("registra como dueña una cuenta que ya existía sin serlo", async () => {
    const correo = nuevoCorreo();
    const { data } = await admin.auth.admin.createUser({
      email: correo,
      password: nuevaClave(),
      email_confirm: true,
    });
    const contrasena = nuevaClave();

    expect(await guardarCuenta(env, { correo, contrasena })).toBe(
      "actualizada",
    );

    expect(await duenos()).toEqual([data.user!.id]);
    expect((await ingresar(correo, contrasena)).error).toBeNull();
  });
});

describe("la recuperación de la cuenta del dueño", () => {
  const correo = nuevoCorreo();
  const anterior = nuevaClave();
  const nueva = nuevaClave();

  beforeEach(async () => {
    await guardarCuenta(env, { correo, contrasena: anterior });
  });

  it("cambia la contraseña sin duplicar la cuenta", async () => {
    const [antes] = await cuentas();

    const resultado = await guardarCuenta(env, { correo, contrasena: nueva });

    expect(resultado).toBe("actualizada");
    expect(await cuentas()).toEqual([antes]);
    expect(await duenos()).toEqual([antes!.id]);
    expect((await ingresar(correo, anterior)).error?.code).toBe(
      "invalid_credentials",
    );
    expect((await ingresar(correo, nueva)).error).toBeNull();
  });

  it("cierra las sesiones abiertas", async () => {
    const { cliente } = await ingresar(correo, anterior);
    const { data: abierta } = await cliente.auth.getSession();
    const token = abierta.session!.access_token;
    expect(await sesiones(correo)).toBe(1);

    await guardarCuenta(env, { correo, contrasena: nueva });

    expect(await sesiones(correo)).toBe(0);
    // El servicio de autenticación ya no reconoce la sesión ni la renueva.
    expect((await nuevoCliente().auth.getUser(token)).error).not.toBeNull();
    expect((await cliente.auth.refreshSession()).error).not.toBeNull();
    // Límite conocido: la base valida solo la firma y el vencimiento, así que el
    // token de acceso ya emitido sirve hasta vencer (jwt_expiry, una hora).
    const respuesta = await fetch(
      new URL("/rest/v1/rpc/es_dueno", env.supabaseUrl),
      {
        method: "POST",
        headers: {
          apikey: env.publishableKey,
          authorization: `Bearer ${token}`,
        },
      },
    );
    expect(await respuesta.json()).toBe(true);
  });

  it("se niega con un segundo correo y no cambia nada", async () => {
    const antes = await cuentas();
    const otro = nuevoCorreo();

    await expect(
      guardarCuenta(env, { correo: otro, contrasena: nueva }),
    ).rejects.toThrow("Ya hay una cuenta de dueño con otro correo");

    expect(await cuentas()).toEqual(antes);
    expect(await duenos()).toEqual([antes[0]!.id]);
    expect((await ingresar(correo, anterior)).error).toBeNull();
  });
});

describe("el comando completo", () => {
  // El proceso hereda las variables del entorno de pruebas, que tienen prioridad
  // sobre los archivos env: no puede alcanzar la base de desarrollo.
  function ejecutar(correo: string, contrasena: string) {
    return spawnSync(
      process.execPath,
      ["node_modules/tsx/dist/cli.mjs", "scripts/catalog/cli.ts", "cuenta", correo],
      {
        encoding: "utf8",
        input: `${contrasena}\n${contrasena}\n`,
        env: process.env,
      },
    );
  }

  it("lee la contraseña de la entrada, crea la cuenta y no la muestra", async () => {
    const correo = nuevoCorreo();
    const contrasena = nuevaClave();

    const { status, stdout, stderr } = ejecutar(correo, contrasena);

    expect(status).toBe(0);
    expect(stdout).toContain("Se creó la cuenta del dueño");
    expect(stdout + stderr).not.toContain(contrasena);
    expect((await ingresar(correo, contrasena)).error).toBeNull();
  });

  it("termina con error y no crea nada con una contraseña corta", async () => {
    const { status, stderr } = ejecutar(nuevoCorreo(), "once-letras");

    expect(status).toBe(1);
    expect(stderr).toContain("12 caracteres");
    expect(await cuentas()).toEqual([]);
  });
});
