import type { Metadata } from "next";
import Image from "next/image";
import { connection } from "next/server";
import { FormularioDeIngreso } from "./formulario";

export const metadata: Metadata = { title: "Ingresar" };

export default async function Ingreso() {
  // Se dibuja en cada solicitud: ninguna caché compartida debe guardarla.
  await connection();

  return (
    <main className="grid flex-1 place-items-center p-5">
      <div className="w-full max-w-95 rounded-[10px] border border-line bg-surface p-4.5">
        <h1 className="sr-only">Ingresar al panel</h1>
        <div className="mt-1.5 mb-5 flex flex-col items-center gap-2">
          <Image
            src="/marca/isotipo.svg"
            alt=""
            width={193}
            height={83}
            loading="eager"
            className="h-10 w-auto"
          />
          <Image
            src="/marca/nombre.svg"
            alt="MoveFit"
            width={376}
            height={48}
            loading="eager"
            className="h-4 w-auto"
          />
        </div>
        <FormularioDeIngreso />
      </div>
    </main>
  );
}
