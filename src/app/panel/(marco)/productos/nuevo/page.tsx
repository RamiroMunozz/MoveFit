import { randomUUID } from "node:crypto";
import { abrirPanel } from "@/composition/panel";
import { Editor } from "../editor";
import { SIN_DATOS } from "../valores";

export default async function NuevoProducto() {
  const { catalogo } = await abrirPanel();
  const clasificacion = await catalogo.clasificacion();
  // El id nace con el formulario: enviarlo dos veces no duplica el producto.
  const id = randomUUID();

  return (
    <Editor
      key={id}
      id={id}
      version={null}
      estado="draft"
      nombre={null}
      inicial={SIN_DATOS}
      clasificacion={clasificacion}
      conOpciones={false}
      preciosDistintos={false}
    />
  );
}
