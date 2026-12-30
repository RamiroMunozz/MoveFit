import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Panel",
  robots: { index: false, follow: false },
};

// Los colores y las cifras del panel. No protege nada: cada página llama a
// abrirPanel.
export default function PanelLayout({ children }: LayoutProps<"/panel">) {
  return (
    <div className="panel flex flex-1 flex-col bg-surface-muted text-sm">
      {children}
    </div>
  );
}
