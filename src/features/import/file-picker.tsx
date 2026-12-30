"use client";

import { useRef, useState } from "react";
import { FileUp } from "lucide-react";

/** Seletor de arquivo com textos em português (o input nativo segue o idioma do navegador). */
export function FilePicker({ id, name, accept }: { id: string; name: string; accept: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  return (
    <div className="relative">
      <input
        ref={input}
        id={id}
        name={name}
        type="file"
        accept={accept}
        required
        className="peer absolute inset-0 h-full w-full cursor-pointer opacity-0"
        onChange={(e) => setFileName(e.currentTarget.files?.[0]?.name ?? null)}
      />
      <div
        aria-hidden="true"
        className="border-input bg-background peer-focus-visible:ring-ring/50 peer-focus-visible:border-ring flex items-center gap-3 rounded-lg border border-dashed px-3 py-3 text-sm peer-focus-visible:ring-3"
      >
        <span className="bg-muted inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 font-medium">
          <FileUp className="size-4" />
          Escolher arquivo
        </span>
        <span className="text-muted-foreground truncate">{fileName ?? "Nenhum arquivo escolhido"}</span>
      </div>
    </div>
  );
}
