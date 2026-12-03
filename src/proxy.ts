import { clerkMiddleware } from "@clerk/nextjs/server";

/*
 * O proxy só mantém a sessão do Clerk. A autorização é feita onde os dados são
 * acessados (layout do app via requireUserId e toda função de dados), conforme a
 * recomendação do Clerk Core 3 de checagens baseadas em recurso.
 */
export default clerkMiddleware({ signInUrl: "/entrar", signUpUrl: "/cadastro" });

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
