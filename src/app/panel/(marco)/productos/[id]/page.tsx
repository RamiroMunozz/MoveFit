import { notFound } from "next/navigation";
import { abrirPanel } from "@/composition/panel";
import { preciosDistintos, tieneOpciones } from "@/domain/catalog/edicion";
import { Editor } from "../editor";
import { valoresDe } from "../valores";

export default async function EditarProducto({
  params,
  searchParams,
}: PageProps<"/panel/productos/[id]">) {
  const { catalogo } = await abrirPanel();
  const { id } = await params;
  const [ficha, clasificacion] = await Promise.all([
    catalogo.obtener(id),
    catalogo.clasificacion(),
  ]);
  if (!ficha) notFound();

  return (
    <Editor
      key={ficha.id}
      id={ficha.id}
      version={ficha.version}
      estado={ficha.estado}
      nombre={ficha.nombre}
      inicial={valoresDe(ficha)}
      clasificacion={clasificacion}
      conOpciones={tieneOpciones(ficha.variantes)}
      preciosDistintos={preciosDistintos(ficha.variantes)}
      recienCreado={(await searchParams).creado === "1"}
    />
  );
}
