import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createSesionClient } from "@/adapters/supabase/sesion";
import { abrirPanel } from "@/composition/panel";
import { connect, env } from "./support";

// La barrera del panel contra el servicio de autenticación y la base de pruebas:
// la sesión viaja en cookies y la base decide quién es el dueño.
const almacen = vi.hoisted(() => new Map<string, string>());

vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [...almacen].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => void almacen.set(name, value),
  }),
  headers: async () => new Headers(),
}));

const sql = connect();
const admin = createClient(env.supabaseUrl, env.secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const config = {
  url: env.supabaseUrl,
  publishableKey: env.publishableKey,
};

const contrasena = randomUUID();
const nuevaCuenta = () => ({
  id: "",
  correo: `test-fixture-${randomUUID()}@example.com`,
});
const dueno = nuevaCuenta();
const otra = nuevaCuenta();

const registrarDueno = () => sql`
  insert into private.administradores (usuario_id) values (${dueno.id})`;

async function ingresar(correo: string) {
  const cliente = createSesionClient(
    config,
    {
      getAll: () => [],
      setAll: (cookies) => {
        for (const { name, value } of cookies) almacen.set(name, value);
      },
    },
    { secure: false },
  );
  const { error } = await cliente.auth.signInWithPassword({
    email: correo,
    password: contrasena,
  });
  expect(error).toBeNull();
}

beforeAll(async () => {
  vi.stubEnv("SUPABASE_URL", config.url);
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", config.publishableKey);
  await sql`delete from private.administradores`;
  for (const cuenta of [dueno, otra]) {
    const { data, error } = await admin.auth.admin.createUser({
      email: cuenta.correo,
      password: contrasena,
      email_confirm: true,
    });
    if (error) throw error;
    cuenta.id = data.user.id;
  }
});

beforeEach(async () => {
  almacen.clear();
  await sql`delete from private.administradores`;
  await registrarDueno();
});

afterAll(async () => {
  vi.unstubAllEnvs();
  await sql`delete from private.administradores`;
  for (const { id } of [dueno, otra]) {
    if (id) await admin.auth.admin.deleteUser(id);
  }
  await sql.end();
});

const AL_INGRESO = {
  digest: expect.stringContaining("NEXT_REDIRECT;replace;/panel/ingresar;"),
};

describe("abrirPanel con cuentas reales", () => {
  it("entrega el panel al dueño a partir de sus cookies", async () => {
    await ingresar(dueno.correo);

    await expect(abrirPanel()).resolves.toEqual({
      usuarioId: dueno.id,
      correo: dueno.correo,
    });
  });

  it("rechaza a un visitante sin sesión", async () => {
    await expect(abrirPanel()).rejects.toMatchObject(AL_INGRESO);
  });

  it("rechaza a una cuenta que no es la del dueño", async () => {
    await ingresar(otra.correo);

    await expect(abrirPanel()).rejects.toMatchObject(AL_INGRESO);
  });

  it("rechaza al dueño retirado en la siguiente operación", async () => {
    await ingresar(dueno.correo);
    await abrirPanel();

    await sql`delete from private.administradores`;

    await expect(abrirPanel()).rejects.toMatchObject(AL_INGRESO);
  });
});
