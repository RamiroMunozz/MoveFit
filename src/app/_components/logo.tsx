import Image from "next/image";
import Link from "next/link";

/** El isotipo y el nombre, que llevan al inicio. */
export function EnlaceDeMarca() {
  return (
    <Link
      href="/"
      aria-label="MoveFit, inicio"
      className="inline-flex min-h-11 items-center gap-2.5"
    >
      <Image
        src="/marca/isotipo.svg"
        alt=""
        width={193}
        height={83}
        loading="eager"
        className="h-6 w-auto md:h-7.5"
      />
      <Image
        src="/marca/nombre.svg"
        alt="MoveFit"
        width={376}
        height={48}
        loading="eager"
        className="h-3.5 w-auto md:h-4.5"
      />
    </Link>
  );
}
