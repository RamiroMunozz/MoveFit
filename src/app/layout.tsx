import type { Metadata } from "next";
import { Saira } from "next/font/google";
import "./globals.css";

// next/font descarga la fuente al compilar y la sirve desde el propio sitio. El
// eje de ancho y la cursiva son los de los títulos.
const saira = Saira({
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["wdth"],
  variable: "--font-saira",
});

export const metadata: Metadata = {
  title: { template: "%s | MoveFit", default: "MoveFit" },
  description:
    "Tienda de suplementos, indumentaria deportiva y accesorios.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR" className={saira.variable}>
      <body>{children}</body>
    </html>
  );
}
