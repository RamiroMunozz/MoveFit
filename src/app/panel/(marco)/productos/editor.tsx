"use client";

// El editor de un producto. Guarda lo escrito en su estado, así un rechazo no
// pierde nada: la acción recibe un objeto y devuelve los mensajes.

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";
import type { Clasificacion } from "@/domain/catalog/administracion";
import type { ProductStatus } from "@/domain/catalog/record";
import {
  cambiarEstadoProducto,
  guardarProducto,
  type ResultadoEstado,
  type ResultadoGuardado,
} from "./acciones";
import { Estado } from "./estado";
import type { Valores } from "./valores";

/** Las acciones que admite cada estado. No hay borrado. */
const CAMBIOS: Record<
  ProductStatus,
  readonly { readonly estado: ProductStatus; readonly nombre: string }[]
> = {
  draft: [
    { estado: "published", nombre: "Publicar" },
    { estado: "archived", nombre: "Archivar" },
  ],
  published: [{ estado: "archived", nombre: "Archivar" }],
  archived: [{ estado: "draft", nombre: "Restaurar" }],
};

const BOTON_DE_ESTADO =
  "min-h-11 rounded-lg border border-field bg-surface px-4 font-semibold hover:border-ink disabled:opacity-60";

interface Props {
  readonly id: string;
  /** Null en un alta. */
  readonly version: number | null;
  readonly estado: ProductStatus;
  /** El nombre guardado; null en un alta. */
  readonly nombre: string | null;
  readonly inicial: Valores;
  readonly clasificacion: Clasificacion;
  readonly conOpciones: boolean;
  readonly preciosDistintos: boolean;
  readonly recienCreado?: boolean;
}

// 16 px en el teléfono: con menos, iOS acerca la pantalla al tocar el campo. El
// margen al desplazar evita que las barras fijas tapen el campo enfocado.
const CONTROL =
  "mt-1.5 block min-h-11 w-full scroll-mt-20 scroll-mb-40 rounded-lg border border-field bg-surface px-3 text-base font-normal aria-[invalid]:border-danger sm:text-sm";

function Caja({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="rounded-[10px] border border-line bg-surface">
      <h2 className="border-b border-line px-4.5 py-3 text-[15px] font-semibold">
        {titulo}
      </h2>
      <div className="grid gap-3.5 p-4.5">{children}</div>
    </section>
  );
}

interface PropsDelControl {
  readonly id: string;
  readonly className: string;
  readonly "aria-invalid": true | undefined;
  readonly "aria-describedby": string | undefined;
}

/** Una etiqueta con su control, su ayuda y su error. */
function Campo({
  nombre,
  etiqueta,
  ayuda,
  error,
  children,
}: {
  nombre: keyof Valores;
  etiqueta: string;
  ayuda?: string;
  error?: string;
  children: (control: PropsDelControl) => ReactNode;
}) {
  const idAyuda = `${nombre}-ayuda`;
  const idError = `${nombre}-error`;
  const descripcion = [error && idError, ayuda && idAyuda]
    .filter(Boolean)
    .join(" ");

  return (
    <div>
      <label htmlFor={nombre} className="text-[13px] font-semibold">
        {etiqueta}
      </label>
      {children({
        id: nombre,
        className: CONTROL,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": descripcion || undefined,
      })}
      {error ? (
        <p id={idError} className="mt-1 font-medium text-danger">
          {error}
        </p>
      ) : null}
      {ayuda ? (
        <p id={idAyuda} className="mt-1 text-xs text-ink-muted">
          {ayuda}
        </p>
      ) : null}
    </div>
  );
}

export function Editor({
  id,
  version: versionInicial,
  estado,
  nombre,
  inicial,
  clasificacion,
  conOpciones,
  preciosDistintos,
  recienCreado = false,
}: Props) {
  const [valores, setValores] = useState(inicial);
  // La versión que vio esta pantalla; solo cambia con un guardado propio.
  const [version, setVersion] = useState(versionInicial);
  // Lo último guardado, para saber si hay cambios sin guardar.
  const [guardados, setGuardados] = useState(inicial);
  const [resultado, setResultado] = useState<
    ResultadoGuardado | ResultadoEstado | null
  >(null);
  const [sinTocar, setSinTocar] = useState(true);
  const [guardando, iniciarGuardado] = useTransition();
  const [cambiando, iniciarCambio] = useTransition();
  const enviando = guardando || cambiando;
  const formulario = useRef<HTMLFormElement>(null);

  const errores =
    (resultado && !resultado.ok && "errores" in resultado
      ? resultado.errores
      : undefined) ?? {};
  const sinGuardar = (Object.keys(valores) as (keyof Valores)[]).some(
    (campo) => valores[campo] !== guardados[campo],
  );
  const rechazo = resultado && !resultado.ok ? resultado.mensaje : null;
  let confirmacion = "";
  if (resultado?.ok && sinTocar) {
    confirmacion =
      "mensaje" in resultado ? resultado.mensaje : "Cambios guardados.";
  }
  else if (!resultado && !enviando && recienCreado && sinTocar) {
    confirmacion = "Borrador guardado.";
  }

  const subcategorias =
    clasificacion.categorias.find(
      (categoria) => categoria.id === valores.categoriaId,
    )?.subcategorias ?? [];

  // El primer campo con error, para no buscarlo en una pantalla chica.
  useEffect(() => {
    const campo = formulario.current?.querySelector<HTMLElement>(
      "[aria-invalid]",
    );
    campo?.scrollIntoView({ block: "center" });
    campo?.focus({ preventScroll: true });
  }, [resultado]);

  function cambiar(cambios: Partial<Valores>) {
    setValores((actuales) => ({ ...actuales, ...cambios }));
    setSinTocar(false);
  }

  /** Las propiedades comunes de un campo de texto. */
  const texto = (campo: keyof Valores) => ({
    name: campo,
    value: valores[campo],
    onChange: (evento: { target: { value: string } }) =>
      cambiar({ [campo]: evento.target.value }),
  });

  /** Ejecuta una acción y muestra su resultado; si falla, el mensaje dado. */
  async function pedir(
    accion: () => Promise<ResultadoGuardado | ResultadoEstado>,
    mensajeDeFalla: string,
    alAceptar?: () => void,
  ) {
    try {
      const respuesta = await accion();
      setResultado(respuesta);
      if (respuesta.ok) {
        setVersion(respuesta.version);
        alAceptar?.();
      }
    } catch (error) {
      // Las redirecciones de Next.js siguen su curso.
      unstable_rethrow(error);
      setResultado({ ok: false, mensaje: mensajeDeFalla });
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    setResultado(null);
    setSinTocar(true);
    const enviados = valores;
    iniciarGuardado(() =>
      pedir(
        () =>
          guardarProducto({
            ...enviados,
            id,
            version,
            categoriaId: enviados.categoriaId || null,
            subcategoriaId: enviados.subcategoriaId || null,
            marcaId: enviados.marcaId || null,
          }),
        "No se pudo guardar. Pruebe de nuevo.",
        () => setGuardados(enviados),
      ),
    );
  }

  function cambiarEstado(nuevo: ProductStatus) {
    setResultado(null);
    setSinTocar(true);
    iniciarCambio(() =>
      pedir(
        () => cambiarEstadoProducto({ id, version, estado: nuevo }),
        "No se pudo cambiar el estado. Pruebe de nuevo.",
      ),
    );
  }

  return (
    <>
      <Link
        href="/panel/productos"
        className="inline-flex min-h-11 items-center font-medium text-ink-muted hover:text-ink"
      >
        ← Productos
      </Link>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[22px] font-bold tracking-tight wrap-anywhere">
          {nombre ?? "Nuevo producto"}
        </h1>
        <div
          role="group"
          aria-label="Estado del producto"
          className="flex flex-wrap items-center gap-3"
        >
          <Estado estado={estado} />
          {version === null
            ? null
            : CAMBIOS[estado].map((cambio) => {
                // Se publica lo guardado, no lo que está escrito.
                const faltaGuardar =
                  cambio.estado === "published" && sinGuardar;
                return (
                  <button
                    key={cambio.estado}
                    type="button"
                    disabled={enviando || faltaGuardar}
                    aria-describedby={
                      faltaGuardar ? "publicar-ayuda" : undefined
                    }
                    onClick={() => cambiarEstado(cambio.estado)}
                    className={BOTON_DE_ESTADO}
                  >
                    {cambio.nombre}
                  </button>
                );
              })}
          {version !== null && estado === "draft" && sinGuardar ? (
            <p id="publicar-ayuda" className="w-full text-xs text-ink-muted">
              Guarde los cambios para publicar.
            </p>
          ) : null}
        </div>
      </div>

      <form
        ref={formulario}
        onSubmit={enviar}
        noValidate
        className="grid gap-4 pb-28 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start lg:pb-0"
      >
        <div className="grid gap-4">
          <Caja titulo="Información">
            <Campo nombre="nombre" etiqueta="Nombre" error={errores.nombre}>
              {(control) => (
                <input {...control} {...texto("nombre")} maxLength={200} />
              )}
            </Campo>
            <Campo
              nombre="descripcion"
              etiqueta="Descripción"
              error={errores.descripcion}
            >
              {(control) => (
                <textarea
                  {...control}
                  {...texto("descripcion")}
                  rows={4}
                  maxLength={5000}
                  className={`${control.className} py-2`}
                />
              )}
            </Campo>
          </Caja>

          <Caja titulo="Clasificación">
            <Campo
              nombre="categoriaId"
              etiqueta="Categoría"
              error={errores.categoriaId}
            >
              {(control) => (
                <select
                  {...control}
                  {...texto("categoriaId")}
                  // La subcategoría es de la categoría anterior.
                  onChange={(evento) =>
                    cambiar({
                      categoriaId: evento.target.value,
                      subcategoriaId: "",
                    })
                  }
                >
                  <option value="">Elija una categoría</option>
                  {clasificacion.categorias.map((categoria) => (
                    <option key={categoria.id} value={categoria.id}>
                      {categoria.nombre}
                    </option>
                  ))}
                </select>
              )}
            </Campo>
            {subcategorias.length > 0 ? (
              <Campo nombre="subcategoriaId" etiqueta="Subcategoría">
                {(control) => (
                  <select {...control} {...texto("subcategoriaId")}>
                    <option value="">Sin subcategoría</option>
                    {subcategorias.map((subcategoria) => (
                      <option key={subcategoria.id} value={subcategoria.id}>
                        {subcategoria.nombre}
                      </option>
                    ))}
                  </select>
                )}
              </Campo>
            ) : null}
            <Campo nombre="marcaId" etiqueta="Marca">
              {(control) => (
                <select {...control} {...texto("marcaId")}>
                  <option value="">Sin marca</option>
                  {clasificacion.marcas.map((marca) => (
                    <option key={marca.id} value={marca.id}>
                      {marca.nombre}
                    </option>
                  ))}
                </select>
              )}
            </Campo>
          </Caja>
        </div>

        <Caja titulo={conOpciones ? "Precio" : "Precio y stock"}>
          {preciosDistintos ? (
            <p className="rounded-lg bg-warning-surface px-3 py-2 text-warning">
              Las variantes tienen precios distintos. Para guardar, ingrese el
              precio que tendrán todas.
            </p>
          ) : null}
          <Campo
            nombre="precio"
            etiqueta="Precio"
            ayuda="En pesos, sin centavos."
            error={errores.precio}
          >
            {(control) => (
              <input {...control} {...texto("precio")} inputMode="numeric" />
            )}
          </Campo>
          <Campo
            nombre="costo"
            etiqueta="Costo"
            ayuda="Opcional. Solo lo ve usted."
            error={errores.costo}
          >
            {(control) => (
              <input {...control} {...texto("costo")} inputMode="numeric" />
            )}
          </Campo>
          {conOpciones ? (
            <p className="text-ink-muted">
              Este producto tiene opciones: su stock se maneja por variante y
              todavía no se puede editar aquí.
            </p>
          ) : (
            <Campo nombre="stock" etiqueta="Stock" error={errores.stock}>
              {(control) => (
                <input {...control} {...texto("stock")} inputMode="numeric" />
              )}
            </Campo>
          )}
        </Caja>

        {/* En el teléfono, fija sobre la barra inferior. */}
        <div className="fixed inset-x-0 bottom-[3.8125rem] z-5 flex flex-col gap-1.5 border-t border-line bg-surface px-3.5 py-2 lg:sticky lg:bottom-0 lg:col-span-2 lg:flex-row lg:items-center lg:justify-end lg:gap-3 lg:rounded-[10px] lg:border lg:px-4.5 lg:py-3">
          {rechazo ? (
            <p role="alert" className="font-medium text-danger lg:mr-auto">
              {rechazo}
            </p>
          ) : null}
          <p role="status" className="font-medium text-ok lg:mr-auto">
            {confirmacion}
          </p>
          <button
            type="submit"
            disabled={enviando}
            className="min-h-11 rounded-lg bg-accent px-6 font-semibold text-accent-ink hover:bg-accent-strong disabled:opacity-70"
          >
            {guardando ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </form>
    </>
  );
}
