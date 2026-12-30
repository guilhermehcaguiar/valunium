import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { ptBR } from "@clerk/localizations";
import { shadcn } from "@clerk/ui/themes";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: { default: "Valunium", template: "%s · Valunium" },
  description:
    "Controle financeiro pessoal: contas, cartões com faturas e parcelas, orçamentos e metas.",
  applicationName: "Valunium",
  appleWebApp: { capable: true, title: "Valunium", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f4ef" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0e11" },
  ],
};

export default function RootLayout({ children, transaction }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable} h-full`}
    >
      <body className="flex min-h-full flex-col">
        <ClerkProvider
          localization={ptBR}
          appearance={{ theme: shadcn, options: { unsafe_disableDevelopmentModeWarnings: true } }}
          signInUrl="/entrar"
          signUpUrl="/cadastro"
          signInFallbackRedirectUrl="/painel"
          signUpFallbackRedirectUrl="/painel"
        >
          <ThemeProvider>
            {children}
            {transaction}
            <Toaster position="top-center" />
          </ThemeProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
