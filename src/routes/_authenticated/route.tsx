/**
 * Área protegida: só entra quem está autenticado.
 * Também monta o layout do sistema (menu lateral no computador
 * e menu inferior no celular).
 */
import { createFileRoute, Link, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import {
  BarChart3,
  Eye,
  EyeOff,
  LayoutDashboard,
  ListOrdered,
  Repeat,
  Settings,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

import { Logo } from "@/components/Logo";
import { Relogio } from "@/components/Relogio";
import { useOcultarValores } from "@/hooks/use-ocultar-valores";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: Layout,
});

// "curto" é o rótulo usado no menu inferior do celular, onde o espaço é
// apertado; no menu lateral do computador aparece sempre o nome completo.
const MENU = [
  { titulo: "Painel", curto: undefined, url: "/painel", icone: LayoutDashboard },
  { titulo: "Entradas", curto: undefined, url: "/entradas", icone: TrendingUp },
  { titulo: "Saídas", curto: undefined, url: "/saidas", icone: TrendingDown },
  { titulo: "Histórico", curto: undefined, url: "/historico", icone: ListOrdered },
  { titulo: "Relatórios", curto: undefined, url: "/relatorios", icone: BarChart3 },
  { titulo: "Revendas", curto: undefined, url: "/revendas", icone: Repeat },
  { titulo: "Configurações", curto: "Ajustes", url: "/configuracoes", icone: Settings },
] as const;

function Layout() {
  const caminho = useRouterState({ select: (s) => s.location.pathname });
  const { oculto, alternar } = useOcultarValores();

  return (
    <div className="min-h-screen w-full bg-background">
      {/* Menu lateral (computador) */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-sidebar-border bg-gradient-to-b from-sidebar via-sidebar to-background p-5 lg:flex">
        <div className="flex flex-col items-center gap-3 pb-5 text-center">
          <Logo className="h-auto w-36 drop-shadow-[0_6px_18px_rgba(212,166,60,0.25)]" />
          <div className="filete-dourado w-full" />
          <Relogio />
          <p className="text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
            Controle financeiro
          </p>
        </div>
        <nav className="flex flex-col gap-1">
          {MENU.map((item) => (
            <Link
              key={item.url}
              to={item.url}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
                caminho === item.url
                  ? "bg-primary/12 text-primary shadow-[inset_3px_0_0_0_var(--dourado)]"
                  : "text-muted-foreground hover:translate-x-0.5 hover:bg-accent/60 hover:text-foreground",
              )}
            >
              <item.icone className="h-5 w-5 shrink-0" />
              {item.titulo}
            </Link>
          ))}
        </nav>
        <div className="mt-auto">
          <button
            type="button"
            onClick={alternar}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            {oculto ? (
              <EyeOff className="h-5 w-5 shrink-0" />
            ) : (
              <Eye className="h-5 w-5 shrink-0" />
            )}
            {oculto ? "Mostrar valores" : "Esconder valores"}
          </button>
        </div>
      </aside>

      {/* Cabeçalho (celular) */}
      <header className="vidro sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-primary/15 px-4 py-3 lg:hidden">
        <div className="flex items-center gap-3 min-w-0">
          <Logo className="h-9 w-auto shrink-0" />
          <Relogio />
        </div>
        <button
          type="button"
          onClick={alternar}
          title={oculto ? "Mostrar valores" : "Esconder valores"}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#d4a63c]/40 bg-[#1c1a14] text-[#d4a63c] transition-colors duration-200 hover:bg-[#d4a63c]/10 hover:border-[#d4a63c]"
        >
          {oculto ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        </button>
      </header>

      <main className="px-4 pb-28 pt-4 lg:ml-64 lg:px-10 lg:pb-12 lg:pt-8">
        <div key={caminho} className="animar-entrada">
          <Outlet />
        </div>
      </main>

      {/* Menu inferior (celular) */}
      <nav className="vidro fixed inset-x-0 bottom-0 z-20 grid grid-cols-7 border-t border-primary/20 pb-[env(safe-area-inset-bottom)] lg:hidden">
        {MENU.map((item) => (
          <Link
            key={item.url}
            to={item.url}
            className={cn(
              "relative flex min-w-0 flex-col items-center gap-0.5 px-0.5 py-2.5 text-[9px] leading-tight font-medium transition-colors",
              caminho === item.url ? "text-primary" : "text-muted-foreground",
            )}
          >
            {caminho === item.url && (
              <span className="absolute top-0 h-0.5 w-6 rounded-full bg-primary shadow-[0_0_10px_var(--dourado)]" />
            )}
            <item.icone className="h-5 w-5 shrink-0" />
            <span className="w-full truncate text-center">{item.curto ?? item.titulo}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
