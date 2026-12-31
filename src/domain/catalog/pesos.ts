import { centavos, type Centavos } from "./money";

// Dígitos seguidos, o grupos de tres separados por punto de miles.
const PESOS_ENTEROS = /^(\d+|[1-9]\d{0,2}(\.\d{3})+)$/;

/**
 * Lee un importe escrito en pesos enteros ("12500" o "12.500") y lo devuelve en
 * centavos. Null para cualquier otro texto, incluido el vacío: quien llama
 * distingue un campo sin completar de uno mal escrito.
 */
export function leerPesos(texto: string): Centavos | null {
  const limpio = texto.trim();
  if (!PESOS_ENTEROS.test(limpio)) {
    return null;
  }
  const importe = Number(limpio.replaceAll(".", "")) * 100;
  return Number.isSafeInteger(importe) ? centavos(importe) : null;
}

/**
 * Un importe guardado, como se carga en el formulario; vacío si no hay. Los
 * centavos sueltos se muestran, para que `leerPesos` pida corregirlos.
 */
export function escribirPesos(importe: Centavos | null): string {
  return importe === null ? "" : String(importe / 100).replace(".", ",");
}
