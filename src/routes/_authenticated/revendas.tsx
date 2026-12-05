/**
 * Área de Revendas: compra e venda de celulares, notebooks, consoles etc.
 * Totalmente separada do caixa da barbearia.
 */
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Tag, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { RevendaDialog, type ModoRevenda } from "@/components/RevendaDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useOcultarValores } from "@/hooks/use-ocultar-valores";
import { formatarData, formatarMoeda, hojeISO, inicioDoMes } from "@/lib/formato";
import {
  custoTotal,
  foiVendido,
  lucroDe,
  resumirRevendas,
  useExcluirRevenda,
  useRevendas,
  type Revenda,
} from "@/lib/revendas";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/revendas")({
  head: () => ({
    meta: [
      { title: "Revendas | D'Sales" },
      {
        name: "description",
        content: "Controle de compra e venda de aparelhos: quanto entrou, quanto saiu e o lucro.",
      },
      { property: "og:title", content: "Revendas | D'Sales" },
      {
        property: "og:description",
        content: "Controle de compra e venda de aparelhos: quanto entrou, quanto saiu e o lucro.",
      },
    ],
  }),
  component: Revendas,
});

type Periodo = "mes" | "total";
type Aba = "estoque" | "vendidos";

const MASCARA = "R$ ••••••";

function Revendas() {
  const { data, isLoading, isError, refetch } = useRevendas();
  const itens = useMemo(() => data?.itens ?? [], [data]);
  const excluir = useExcluirRevenda();
  const { oculto } = useOcultarValores();

  const [periodo, setPeriodo] = useState<Periodo>("mes");
  const [aba, setAba] = useState<Aba>("estoque");
  const [dialogo, setDialogo] = useState<{ modo: ModoRevenda; revenda: Revenda | null } | null>(
    null,
  );
  const [excluindo, setExcluindo] = useState<Revenda | null>(null);

  const hoje = hojeISO();
  const resumo = useMemo(
    () =>
      periodo === "mes" ? resumirRevendas(itens, inicioDoMes(hoje), hoje) : resumirRevendas(itens),
    [itens, periodo, hoje],
  );

  const emEstoque = useMemo(() => itens.filter((r) => !foiVendido(r)), [itens]);
  const vendidos = useMemo(
    () =>
      itens
        .filter((r) => foiVendido(r))
        .sort((a, b) => (b.data_venda ?? "").localeCompare(a.data_venda ?? "")),
    [itens],
  );
  const capitalParado = emEstoque.reduce((total, r) => total + custoTotal(r), 0);
  const lista = aba === "estoque" ? emEstoque : vendidos;

  const moeda = (v: number) => (oculto ? MASCARA : formatarMoeda(v));

  async function confirmarExclusao() {
    if (!excluindo) return;
    try {
      await excluir.mutateAsync(excluindo.id);
      toast.success("Item excluído.");
    } catch {
      toast.error("Não foi possível excluir.");
    } finally {
      setExcluindo(null);
    }
  }

  if (data?.tabelaAusente) {
    return (
      <div className="mx-auto max-w-4xl space-y-5">
        <h1 className="text-xl font-bold sm:text-2xl">Revendas</h1>
        <p className="rounded-lg border border-border bg-secondary/40 px-4 py-6 text-center text-sm text-muted-foreground">
          A área de Revendas está sendo preparada. Em instantes ela estará disponível por aqui.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h1 className="truncate text-xl font-bold sm:text-2xl">Revendas</h1>
        <Button
          onClick={() => setDialogo({ modo: "compra", revenda: null })}
          className="h-12 shrink-0"
        >
          <Plus className="mr-1 h-5 w-5" /> Nova compra
        </Button>
      </header>

      <div className="grid grid-cols-2 gap-1 rounded-lg bg-secondary/40 p-1">
        {(
          [
            ["mes", "Este mês"],
            ["total", "Total"],
          ] as const
        ).map(([valor, rotulo]) => (
          <button
            key={valor}
            type="button"
            onClick={() => setPeriodo(valor)}
            className={cn(
              "h-10 rounded-md text-sm font-medium transition-colors",
              periodo === valor
                ? "bg-primary/15 text-primary"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {rotulo}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Card className="py-4">
          <CardContent className="px-4">
            <p className="text-xs uppercase text-muted-foreground">Entrou (vendas)</p>
            <p className="text-xl font-bold text-entrada">{moeda(resumo.entrou)}</p>
            <p className="text-xs text-muted-foreground">
              {resumo.vendidos} {resumo.vendidos === 1 ? "venda" : "vendas"}
            </p>
          </CardContent>
        </Card>
        <Card className="py-4">
          <CardContent className="px-4">
            <p className="text-xs uppercase text-muted-foreground">Saiu (compras)</p>
            <p className="text-xl font-bold text-saida">{moeda(resumo.saiu)}</p>
            <p className="text-xs text-muted-foreground">
              {resumo.comprados} {resumo.comprados === 1 ? "compra" : "compras"}
            </p>
          </CardContent>
        </Card>
        <Card className="py-4">
          <CardContent className="px-4">
            <p className="text-xs uppercase text-muted-foreground">Lucro</p>
            <p
              className={cn("text-xl font-bold", resumo.lucro >= 0 ? "text-entrada" : "text-saida")}
            >
              {moeda(resumo.lucro)}
            </p>
            <p className="text-xs text-muted-foreground">dos itens vendidos</p>
          </CardContent>
        </Card>
        <Card className="py-4">
          <CardContent className="px-4">
            <p className="text-xs uppercase text-muted-foreground">Em estoque</p>
            <p className="text-xl font-bold">{moeda(capitalParado)}</p>
            <p className="text-xs text-muted-foreground">
              {emEstoque.length} {emEstoque.length === 1 ? "item parado" : "itens parados"}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-lg bg-secondary/40 p-1">
        {(
          [
            ["estoque", `Em estoque (${emEstoque.length})`],
            ["vendidos", `Vendidos (${vendidos.length})`],
          ] as const
        ).map(([valor, rotulo]) => (
          <button
            key={valor}
            type="button"
            onClick={() => setAba(valor)}
            className={cn(
              "h-10 rounded-md text-sm font-medium transition-colors",
              aba === valor
                ? "bg-primary/15 text-primary"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {rotulo}
          </button>
        ))}
      </div>

      {isLoading ? (
        <p className="rounded-lg bg-secondary/40 px-4 py-6 text-center text-sm text-muted-foreground">
          Carregando...
        </p>
      ) : isError ? (
        <div className="rounded-lg bg-secondary/40 px-4 py-6 text-center text-sm text-muted-foreground">
          <p>Não foi possível carregar as revendas.</p>
          <Button variant="outline" className="mt-3" onClick={() => refetch()}>
            Tentar de novo
          </Button>
        </div>
      ) : lista.length === 0 ? (
        <p className="rounded-lg bg-secondary/40 px-4 py-6 text-center text-sm text-muted-foreground">
          {aba === "estoque"
            ? "Nenhum item em estoque. Toque em Nova compra para cadastrar."
            : "Nenhuma venda registrada ainda."}
        </p>
      ) : (
        <div className="space-y-2">
          {lista.map((r) => {
            const lucro = lucroDe(r);
            return (
              <div
                key={r.id}
                className="space-y-3 rounded-lg border border-border bg-card px-3 py-3"
              >
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{oculto ? "••••••" : r.item}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {oculto
                        ? "••••••"
                        : `${r.categoria} · comprado em ${formatarData(r.data_compra)}`}
                    </p>
                    {r.observacao && !oculto && (
                      <p className="truncate text-xs text-muted-foreground/80">{r.observacao}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center">
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Editar"
                      onClick={() => setDialogo({ modo: "editar", revenda: r })}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Excluir"
                      onClick={() => setExcluindo(r)}
                    >
                      <Trash2 className="h-4 w-4 text-saida" />
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
                  <div className="min-w-0 text-xs text-muted-foreground">
                    <p>
                      Custo:{" "}
                      <span className="font-semibold text-saida">{moeda(custoTotal(r))}</span>
                      {r.despesas > 0 && !oculto && (
                        <span> (inclui {formatarMoeda(r.despesas)} de extras)</span>
                      )}
                    </p>
                    {foiVendido(r) && (
                      <p>
                        Vendido por{" "}
                        <span className="font-semibold text-entrada">
                          {moeda(r.valor_venda as number)}
                        </span>
                        {!oculto && r.data_venda && <span> em {formatarData(r.data_venda)}</span>}
                      </p>
                    )}
                  </div>
                  {lucro != null ? (
                    <p
                      className={cn(
                        "text-right text-sm font-bold",
                        lucro >= 0 ? "text-entrada" : "text-saida",
                      )}
                    >
                      {oculto
                        ? MASCARA
                        : `${lucro >= 0 ? "+" : "−"} ${formatarMoeda(Math.abs(lucro))}`}
                    </p>
                  ) : (
                    <Button
                      size="sm"
                      className="h-10 bg-entrada text-background hover:bg-entrada/90"
                      onClick={() => setDialogo({ modo: "venda", revenda: r })}
                    >
                      <Tag className="mr-1 h-4 w-4" /> Vendi
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <RevendaDialog
        aberto={dialogo !== null}
        modo={dialogo?.modo ?? "compra"}
        revenda={dialogo?.revenda ?? null}
        aoFechar={() => setDialogo(null)}
      />

      <AlertDialog open={excluindo !== null} onOpenChange={(v) => !v && setExcluindo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir item?</AlertDialogTitle>
            <AlertDialogDescription>
              {excluindo &&
                `${excluindo.item} — custo de ${formatarMoeda(custoTotal(excluindo))}. Essa ação não pode ser desfeita.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarExclusao}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
