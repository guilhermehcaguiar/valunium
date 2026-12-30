import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  CreditCard,
  FileUp,
  ListFilter,
  MessageCircle,
  Target,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";
import { formatMoney, money } from "@/domain/money/money";

const features = [
  {
    icon: CreditCard,
    title: "Cartão sem complicação",
    description: "Acompanhe faturas e parcelas nos meses certos.",
  },
  {
    icon: CalendarClock,
    title: "Recorrências e previstos",
    description: "Veja o que está por vir e confirme quando acontecer.",
  },
  {
    icon: ListFilter,
    title: "Lançamentos à mão",
    description: "Encontre movimentações com filtros e busca.",
  },
  {
    icon: Target,
    title: "Orçamentos e metas",
    description: "Planeje seus gastos e acompanhe seus objetivos.",
    soon: true,
  },
  {
    icon: FileUp,
    title: "Importação OFX e CSV",
    description: "Traga lançamentos de arquivos para revisão.",
    soon: true,
  },
  {
    icon: MessageCircle,
    title: "Assistente no Telegram",
    description: "Conte com uma ajuda para registrar e consultar informações.",
    soon: true,
  },
];

const categories = [
  { name: "Moradia", amount: 180000, width: "w-[75%]" },
  { name: "Alimentação", amount: 96000, width: "w-[48%]" },
  { name: "Transporte", amount: 48000, width: "w-[25%]" },
];

function ProductPreview() {
  return (
    <div
      className="bg-card shadow-card rounded-2xl border p-5 sm:p-7"
      aria-label="Prévia ilustrativa do painel"
    >
      <div className="flex items-center justify-between gap-3 border-b pb-5">
        <div>
          <p className="text-sm font-medium">Seu painel</p>
          <p className="text-muted-foreground mt-1 text-xs">Uma visão do seu mês</p>
        </div>
        <span className="text-muted-foreground rounded-full border px-3 py-1 text-xs">
          Exemplo ilustrativo
        </span>
      </div>
      <div className="py-6">
        <p className="text-muted-foreground text-sm">Saldo total</p>
        <p className="font-display tabular mt-1 text-4xl sm:text-5xl">
          {formatMoney(money(1248500))}
        </p>
        <div className="mt-6 flex flex-wrap gap-x-10 gap-y-4">
          <div>
            <p className="text-muted-foreground text-xs">Receitas do mês</p>
            <p className="text-positive tabular mt-1 text-sm font-medium">
              {formatMoney(money(650000))}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Despesas do mês</p>
            <p className="text-negative tabular mt-1 text-sm font-medium">
              {formatMoney(money(324000))}
            </p>
          </div>
        </div>
      </div>
      <div className="border-t pt-5">
        <p className="text-sm font-medium">Gastos por categoria</p>
        <div className="mt-4 space-y-4">
          {categories.map((category) => (
            <div key={category.name}>
              <div className="mb-2 flex justify-between gap-3 text-xs">
                <span className="text-muted-foreground">{category.name}</span>
                <span className="tabular">{formatMoney(money(category.amount))}</span>
              </div>
              <div className="bg-muted h-1.5 rounded-full">
                <div className={`bg-foreground/40 h-full rounded-full ${category.width}`} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  return (
    <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-12">
      <header className="flex items-center justify-between gap-4 py-6">
        <Link
          href="/"
          aria-label="Valunium, página inicial"
          className="focus-visible:outline-ring rounded-md focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          <Logo />
        </Link>
        <nav aria-label="Acesso" className="flex items-center gap-3 sm:gap-6">
          <Link
            href="/entrar"
            className="focus-visible:outline-ring rounded-md text-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            Entrar
          </Link>
          <Link href="/cadastro" className={buttonVariants({ size: "lg", className: "px-4" })}>
            Criar conta grátis
          </Link>
        </nav>
      </header>
      <main>
        <section className="grid grid-cols-1 items-center gap-12 py-16 sm:py-24 lg:grid-cols-2 lg:gap-20 lg:py-32">
          <div>
            <p className="text-gold text-sm font-medium">Seu dinheiro, com clareza</p>
            <h1 className="mt-5 max-w-xl text-4xl leading-[1.1] font-medium tracking-tight sm:text-5xl lg:text-6xl">
              Controle financeiro para a vida como ela é.
            </h1>
            <p className="text-muted-foreground mt-6 max-w-lg text-base leading-relaxed sm:text-lg">
              Cuide das suas contas com regras corretas para cartões, parcelas e recorrências. Seus
              saldos são sempre derivados dos lançamentos.
            </p>
            <Link
              href="/cadastro"
              className={buttonVariants({ size: "lg", className: "mt-8 h-11 px-5" })}
            >
              Criar conta grátis <ArrowRight aria-hidden="true" />
            </Link>
          </div>
          <ProductPreview />
        </section>
        <section aria-labelledby="features-title" className="border-t py-16 sm:py-24">
          <p className="text-gold text-sm font-medium">Feito para o dia a dia</p>
          <h2
            id="features-title"
            className="mt-3 max-w-2xl text-3xl font-medium tracking-tight sm:text-4xl"
          >
            Tudo no seu lugar, com espaço para planejar.
          </h2>
          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ icon: Icon, title, description, soon }) => (
              <article key={title} className="bg-card shadow-card rounded-2xl border p-6">
                <div className="flex items-start justify-between gap-3">
                  <Icon className="text-muted-foreground size-5" aria-hidden="true" />
                  {soon && (
                    <span className="text-muted-foreground rounded-full border px-2.5 py-1 text-xs">
                      Em breve
                    </span>
                  )}
                </div>
                <h3 className="mt-7 text-lg font-medium">{title}</h3>
                <p className="text-muted-foreground mt-2 text-sm leading-relaxed">{description}</p>
              </article>
            ))}
          </div>
        </section>
        <section
          aria-labelledby="data-title"
          className="grid grid-cols-1 gap-5 border-t py-16 sm:py-24 lg:grid-cols-2 lg:gap-20"
        >
          <div>
            <p className="text-gold text-sm font-medium">Privacidade</p>
            <h2 id="data-title" className="mt-3 text-3xl font-medium tracking-tight sm:text-4xl">
              Seus dados são seus.
            </h2>
          </div>
          <div className="text-muted-foreground max-w-xl space-y-4 leading-relaxed">
            <p>
              Suas informações ficam isoladas por usuário, para que cada pessoa acesse apenas os
              próprios dados.
            </p>
            <p>
              Exportar seus dados e excluir sua conta são recursos{" "}
              <span className="text-foreground font-medium">em breve</span>.
            </p>
          </div>
        </section>
        <section className="bg-card shadow-card rounded-2xl border px-6 py-12 text-center sm:px-12 sm:py-16">
          <h2 className="text-3xl font-medium tracking-tight sm:text-4xl">
            Comece com uma visão mais clara.
          </h2>
          <p className="text-muted-foreground mx-auto mt-4 max-w-lg leading-relaxed">
            Organize suas contas e acompanhe seu dinheiro em um só lugar.
          </p>
          <Link
            href="/cadastro"
            className={buttonVariants({ size: "lg", className: "mt-7 h-11 px-5" })}
          >
            Criar conta grátis <ArrowRight aria-hidden="true" />
          </Link>
        </section>
      </main>
      <footer className="text-muted-foreground flex flex-wrap items-center justify-between gap-4 py-10 text-sm">
        <p>© Valunium</p>
        <nav aria-label="Rodapé" className="flex gap-6">
          <Link
            className="focus-visible:outline-ring rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-4"
            href="/entrar"
          >
            Entrar
          </Link>
          <Link
            className="focus-visible:outline-ring rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-4"
            href="/cadastro"
          >
            Criar conta
          </Link>
        </nav>
      </footer>
    </div>
  );
}
