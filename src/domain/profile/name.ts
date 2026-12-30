export type ParsedPersonName =
  | { ok: true; firstName: string; lastName: string | null }
  | { ok: false; error: string };

const MAX_LENGTH = 60;
// Caracteres de controle e endereços não são nomes: evita lixo e links exibidos na UI.
const CONTROL_CHARS = /\p{Cc}/u;
const LOOKS_LIKE_URL = /(https?:\/\/|www\.)/i;

function clean(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

/** Valida o nome (obrigatório) e o sobrenome (opcional) informados pelo usuário. */
export function parsePersonName(first: string, last: string): ParsedPersonName {
  const firstName = clean(first);
  const lastName = clean(last);
  if (!firstName) return { ok: false, error: "Informe seu nome." };
  if (firstName.length > MAX_LENGTH || lastName.length > MAX_LENGTH)
    return { ok: false, error: "Use no máximo 60 caracteres." };
  if ([first, last].some((v) => CONTROL_CHARS.test(v) || LOOKS_LIKE_URL.test(v)))
    return { ok: false, error: "Use apenas o seu nome." };
  return { ok: true, firstName, lastName: lastName || null };
}
