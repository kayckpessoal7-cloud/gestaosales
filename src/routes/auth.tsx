/**
 * Tela de acesso do proprietário (e-mail e senha).
 * Nenhuma informação financeira aparece antes do login.
 */
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { semearDadosIniciais } from "@/lib/dados";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar | D'Sales Barbearia" },
      {
        name: "description",
        content: "Acesso do proprietário ao controle financeiro da D'Sales Barbearia.",
      },
      { property: "og:title", content: "Entrar | D'Sales Barbearia" },
      {
        property: "og:description",
        content: "Acesso do proprietário ao controle financeiro da D'Sales Barbearia.",
      },
    ],
  }),
  component: Auth,
});

function Auth() {
  const navegar = useNavigate();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);

  // Se já estiver logado, vai direto para o painel
  useEffect(() => {
    let ativo = true;

    void supabase.auth
      .getUser()
      .then(({ data }) => {
        if (ativo && data.user) navegar({ to: "/painel", replace: true });
      })
      .catch((erro: unknown) => {
        console.error("Não foi possível verificar a sessão.", erro);
      });

    return () => {
      ativo = false;
    };
  }, [navegar]);

  async function enviar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!email.trim() || !senha) {
      toast.error("Preencha e-mail e senha.");
      return;
    }

    setCarregando(true);
    try {
      // Somente o proprietário entra — novos cadastros estão bloqueados no sistema
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: senha,
      });
      if (error) throw error;

      // Na primeira entrada cria as categorias padrão e os dados de exemplo
      await semearDadosIniciais();
      toast.success("Bem-vindo à D'Sales!");
      navegar({ to: "/painel", replace: true });
    } catch (erro) {
      const mensagem = erro instanceof Error ? erro.message : "";
      toast.error(
        mensagem.includes("Invalid login")
          ? "E-mail ou senha incorretos."
          : mensagem.includes("already registered")
            ? "Esse e-mail já tem conta. Use a opção Entrar."
            : "Não foi possível continuar. Tente novamente.",
      );
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-10">
      {/* Brilho dourado de fundo */}
      <div className="pointer-events-none absolute -top-40 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-primary/20 blur-[110px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-24 h-80 w-80 rounded-full bg-primary/10 blur-[100px]" />

      <div className="animar-entrada relative w-full max-w-sm">
        <div className="flex flex-col items-center gap-4 pb-7 text-center">
          <Logo className="h-auto w-60 drop-shadow-[0_10px_30px_rgba(212,166,60,0.35)]" />
          <div className="filete-dourado w-40" />
          <h1 className="sr-only">D'Sales Barbearia</h1>
          <p className="text-[11px] font-medium uppercase tracking-[0.3em] text-muted-foreground">
            Controle financeiro
          </p>
        </div>

        <div className="cartao vidro rounded-3xl border border-primary/25 p-6 shadow-2xl">
          <div className="pb-5">
            <h2 className="text-2xl font-bold">Bem-vindo de volta</h2>
            <p className="text-sm text-muted-foreground">Entre para ver o caixa de hoje.</p>
          </div>

          <form onSubmit={enviar} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@exemplo.com"
                  className="h-12 pl-10"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="senha">Senha</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="senha"
                  type={mostrarSenha ? "text" : "password"}
                  autoComplete="current-password"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="••••••"
                  className="h-12 pl-10 pr-12"
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenha((v) => !v)}
                  aria-label={mostrarSenha ? "Esconder senha" : "Mostrar senha"}
                  className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-primary"
                >
                  {mostrarSenha ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" className="h-12 w-full text-base" disabled={carregando}>
              {carregando ? "Aguarde..." : "Entrar"}
            </Button>
          </form>
        </div>

        <p className="mt-5 text-center text-xs text-muted-foreground">
          Área privada — acesso apenas do proprietário.
        </p>
      </div>
    </div>
  );
}
