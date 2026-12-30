import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Valunium",
    short_name: "Valunium",
    description: "Controle financeiro pessoal: contas, cartões, orçamentos e metas.",
    lang: "pt-BR",
    start_url: "/painel",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0d0e11",
    theme_color: "#0d0e11",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Novo lançamento", url: "/lancamentos/novo" },
      { name: "Lançamentos", url: "/lancamentos" },
    ],
  };
}
