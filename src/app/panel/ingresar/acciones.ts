"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { ingresarAlPanel, salirDelPanel } from "@/composition/panel";
import { RUTA_INGRESO } from "@/composition/rutas-panel";

export interface EstadoIngreso {
  readonly error?: string;
  /** Lo escrito, para no volver a pedirlo. La contraseña no vuelve. */
  readonly correo?: string;
}

// El mismo mensaje para todo rechazo: no revela si el correo existe.
const RECHAZO = "El correo o la contraseña no son correctos.";
const SIN_SERVICIO = "No se pudo ingresar. Pruebe de nuevo en unos minutos.";

const Credenciales = z.object({
  correo: z.string().trim().min(1).max(320),
  contrasena: z.string().min(1).max(200),
});

export async function ingresar(
  _anterior: EstadoIngreso,
  datos: FormData,
): Promise<EstadoIngreso> {
  const escrito = datos.get("correo");
  const correo = typeof escrito === "string" ? escrito : "";
  const leidas = Credenciales.safeParse({
    correo,
    contrasena: datos.get("contrasena"),
  });
  if (!leidas.success) return { error: RECHAZO, correo };

  const resultado = await ingresarAlPanel(
    leidas.data.correo,
    leidas.data.contrasena,
  );
  if (resultado === "ingresado") redirect("/panel");
  return {
    error: resultado === "rechazado" ? RECHAZO : SIN_SERVICIO,
    correo,
  };
}

/** Solo termina la sesión de quien la pide, así que no exige ser el dueño. */
export async function salir(): Promise<void> {
  await salirDelPanel();
  redirect(RUTA_INGRESO);
}
