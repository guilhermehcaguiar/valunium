"use client";

import { useEffect } from "react";

/** Substitui o layout raiz quando ele falha: sem estilos globais, por isso o CSS é inline. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <html lang="pt-BR">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          fontFamily: "system-ui, sans-serif",
          background: "#0d0e11",
          color: "#ece9e1",
          textAlign: "center",
          padding: 24,
        }}
      >
        <title>Erro · Valunium</title>
        <div style={{ maxWidth: 420 }}>
          <h1 style={{ fontSize: 28, fontWeight: 500 }}>Algo deu errado</h1>
          <p style={{ opacity: 0.7, fontSize: 14 }}>
            O Valunium não conseguiu carregar. Seus dados estão seguros; tente de novo em instantes.
          </p>
          <button
            onClick={() => retry()}
            style={{
              marginTop: 16,
              padding: "10px 18px",
              borderRadius: 10,
              border: 0,
              background: "#d4a84b",
              color: "#14120c",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Tentar de novo
          </button>
        </div>
      </body>
    </html>
  );
}
