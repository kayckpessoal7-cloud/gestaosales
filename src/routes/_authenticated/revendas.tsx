/**
 * Área de Revendas: compra e venda de celulares, notebooks, consoles etc.
 * Totalmente separada do caixa da barbearia.
 */
import { createFileRoute } from "@tanstack/react-router";
import { Clock, EyeOff, Pencil, Plus, Search, Tag, Trash2, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useOcultarValores } from "@/hooks/use-ocultar-valores";
import { formatarData, formatarMoeda, hojeISO, inicioDoMes } from "@/lib/formato";
import {
  custoTotal,
  diasEntre,
  foiVendido,
  lucroDe,
  lucroPorCategoria,
  lucroPorMes,
  margemDe,
  resumirRevendas,
  useExcluirRevenda,
  useRevendas,
  type LucroMes,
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

function percentual(valor: number): string {
  return `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%`;
}

function Selo({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
        className,
      )}
    >
      {children}
    </span>
  );
}

function Segmentado<T extends string>({
  valor,
  opcoes,
  aoMudar,
}: {
  valor: T;
  opcoes: readonly (readonly [T, string])[];
  aoMudar: (v: T) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-black/20 p-1">
      {opcoes.map(([chave, rotulo]) => (
        <button
          key={chave}
          type="button"
          onClick={() => aoMudar(chave)}
          className={cn(
            "h-10 rounded-lg text-sm font-medium transition-all duration-200",
            valor === chave
              ? "bg-primary/15 text-primary shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--dourado)_35%,transparent)]"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {rotulo}
        </button>
      ))}
    </div>
  );
}

function Revendas() {
  const { data, isLoading, isError, refetch } = useRevendas();
  const itens = useMemo(() => data?.itens ?? [], [data]);
  const excluir = useExcluirRevenda();
  const { oculto } = useOcultarValores();

  const [periodo, setPeriodo] = useState<Periodo>("mes");
  const [aba, setAba] = useState<Aba>("estoque");
  const [busca, setBusca] = useState("");
  const [categoria, setCategoria] = useState<string | null>(null);
  const [dialogo, setDialogo] = useState<{ modo: ModoRevenda; revenda: Revenda | null } | null>(
    null,
  );
  const [excluindo, setExcluindo] = useState<Revenda | null>(null);

  const hoje = hojeISO();
  const de = periodo === "mes" ? inicioDoMes(hoje) : undefined;
  const ate = periodo === "mes" ? hoje : undefined;

  const resumo = useMemo(() => resumirRevendas(itens, de, ate), [itens, de, ate]);
  const porMes = useMemo(() => lucroPorMes(itens, hoje, 6), [itens, hoje]);
  const porCategoria = useMemo(() => lucroPorCategoria(itens, de, ate), [itens, de, ate]);

  const emEstoque = useMemo(() => itens.filter((r) => !foiVendido(r)), [itens]);
  const vendidos = useMemo(
    () =>
      itens
        .filter((r) => foiVendido(r))
        .sort((a, b) => (b.data_venda ?? "").localeCompare(a.data_venda ?? "")),
    [itens],
  );
  const capitalParado = emEstoque.reduce((total, r) => total + custoTotal(r), 0);

  const margemGeral = resumo.custoVendidos > 0 ? (resumo.lucro / resumo.custoVendidos) * 100 : null;
  const lucroMedio = resumo.vendidos > 0 ? resumo.lucro / resumo.vendidos : 0;
  const maiorLucroCategoria = Math.max(1, ...porCategoria.map((c) => Math.abs(c.lucro)));
  const temVendaNosMeses = porMes.some((m) => m.vendas > 0);

  const categoriasPresentes = useMemo(
    () => [...new Set(itens.map((r) => r.categoria))].sort((a, b) => a.localeCompare(b)),
    [itens],
  );

  const lista = useMemo(() => {
    const base = aba === "estoque" ? emEstoque : vendidos;
    const termo = busca.trim().toLowerCase();
    return base.filter((r) => {
      if (categoria && r.categoria !== categoria) return false;
      if (!termo) return true;
      return `${r.item} ${r.categoria} ${r.observacao ?? ""}`.toLowerCase().includes(termo);
    });
  }, [aba, emEstoque, vendidos, busca, categoria]);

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
        <h1 className="text-2xl font-bold sm:text-3xl">Revendas</h1>
        <p className="rounded-2xl border border-border bg-secondary/40 px-4 py-6 text-center text-sm text-muted-foreground">
          A área de Revendas está sendo preparada. Em instantes ela estará disponível por aqui.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-primary">
            Compra e venda
          </p>
          <h1 className="truncate text-2xl font-bold sm:text-3xl">Revendas</h1>
        </div>
        <Button
          onClick={() => setDialogo({ modo: "compra", revenda: null })}
          className="h-12 shrink-0"
        >
          <Plus className="mr-1 h-5 w-5" /> Nova compra
        </Button>
      </header>

      <Segmentado
        valor={periodo}
        aoMudar={setPeriodo}
        opcoes={[
          ["mes", "Este mês"],
          ["total", "Total"],
        ]}
      />

      {/* Destaque: lucro do período */}
      <Card className="relative overflow-hidden border-primary/30 p-5">
        <div className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full bg-primary/20 blur-3xl" />
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Lucro {periodo === "mes" ? "do mês" : "total"}
            </p>
            <p
              className={cn(
                "numero font-display mt-1 truncate text-4xl font-bold sm:text-5xl",
                resumo.lucro >= 0 ? "text-entrada" : "text-saida",
              )}
            >
              {moeda(resumo.lucro)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {resumo.vendidos} {resumo.vendidos === 1 ? "venda" : "vendas"}
              {margemGeral != null &&
                !oculto &&
                ` · margem de ${percentual(margemGeral)} sobre o custo`}
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 text-primary">
            <TrendingUp className="h-5 w-5" />
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Card className="py-4">
          <CardContent className="px-4">
            <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Entrou</p>
            <p className="numero text-xl font-bold text-entrada">{moeda(resumo.entrou)}</p>
            <p className="text-xs text-muted-foreground">em vendas</p>
          </CardContent>
        </Card>
        <Card className="py-4">
          <CardContent className="px-4">
            <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Saiu</p>
            <p className="numero text-xl font-bold text-saida">{moeda(resumo.saiu)}</p>
            <p className="text-xs text-muted-foreground">
              {resumo.comprados} {resumo.comprados === 1 ? "compra" : "compras"}
            </p>
          </CardContent>
        </Card>
        <Card className="py-4">
          <CardContent className="px-4">
            <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
              Em estoque
            </p>
            <p className="numero text-xl font-bold">{moeda(capitalParado)}</p>
            <p className="text-xs text-muted-foreground">
              {emEstoque.length} {emEstoque.length === 1 ? "item parado" : "itens parados"}
            </p>
          </CardContent>
        </Card>
        <Card className="py-4">
          <CardContent className="px-4">
            <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
              Lucro por venda
            </p>
            <p
              className={cn(
                "numero text-xl font-bold",
                lucroMedio >= 0 ? "text-primary" : "text-saida",
              )}
            >
              {moeda(lucroMedio)}
            </p>
            <p className="text-xs text-muted-foreground">média do período</p>
          </CardContent>
        </Card>
      </div>

      {/* Lucro mês a mês */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Lucro nos últimos 6 meses
          </CardTitle>
        </CardHeader>
        <CardContent className="px-2" style={{ height: 220 }}>
          {oculto ? (
            <div className="flex h-full flex-col items-center justify-center gap-2">
              <EyeOff className="h-9 w-9 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">Valores ocultos</p>
            </div>
          ) : temVendaNosMeses ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={porMes} margin={{ top: 12, right: 10, left: -18, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="4 4"
                  vertical={false}
                  stroke="oklch(0.5 0 0)"
                  strokeOpacity={0.15}
                />
                <XAxis
                  dataKey="rotulo"
                  tick={{ fontSize: 11, fill: "oklch(0.65 0.01 90)" }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "oklch(0.65 0.01 90)" }}
                  tickFormatter={(v: number) => (Math.abs(v) >= 1000 ? `${v / 1000}k` : `${v}`)}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: "oklch(0.85 0.02 85)", opacity: 0.08 }}
                  content={({ active, payload }) => {
                    const d = active ? (payload?.[0]?.payload as LucroMes | undefined) : undefined;
                    if (!d) return null;
                    return (
                      <div className="rounded-xl border border-primary/30 bg-[#1c1a14] p-3 text-sm shadow-2xl">
                        <p className="mb-1 font-semibold capitalize text-white">{d.rotulo}</p>
                        <p className={d.lucro >= 0 ? "text-entrada" : "text-saida"}>
                          {formatarMoeda(d.lucro)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {d.vendas} {d.vendas === 1 ? "venda" : "vendas"}
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="lucro" radius={[8, 8, 0, 0]} maxBarSize={44}>
                  {porMes.map((m) => (
                    <Cell
                      key={m.chave}
                      fill={m.lucro >= 0 ? "oklch(0.72 0.17 152)" : "oklch(0.65 0.2 25)"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center px-6 text-center">
              <p className="text-sm text-muted-foreground">
                O gráfico aparece quando você registrar a primeira venda.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Lucro por categoria */}
      {porCategoria.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
              O que mais dá lucro
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pb-5">
            {porCategoria.map((c) => (
              <div key={c.categoria} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-medium">{c.categoria}</span>
                  <span
                    className={cn(
                      "numero shrink-0 font-bold",
                      c.lucro >= 0 ? "text-entrada" : "text-saida",
                    )}
                  >
                    {moeda(c.lucro)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  {!oculto && (
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        c.lucro >= 0 ? "bg-primary" : "bg-saida",
                      )}
                      style={{
                        width: `${Math.max(4, (Math.abs(c.lucro) / maiorLucroCategoria) * 100)}%`,
                      }}
                    />
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {c.vendas} {c.vendas === 1 ? "venda" : "vendas"}
                  {c.margem != null && !oculto && ` · margem ${percentual(c.margem)}`}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Lista de itens */}
      <div className="space-y-3">
        <Segmentado
          valor={aba}
          aoMudar={setAba}
          opcoes={[
            ["estoque", `Em estoque (${emEstoque.length})`],
            ["vendidos", `Vendidos (${vendidos.length})`],
          ]}
        />

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar item..."
            className="h-11 pl-10"
          />
        </div>

        {categoriasPresentes.length > 1 && (
          <div className="-mx-4 flex touch-pan-x gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:px-0">
            {[null, ...categoriasPresentes].map((c) => (
              <button
                key={c ?? "todas"}
                type="button"
                onClick={() => setCategoria(c)}
                className={cn(
                  "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                  categoria === c
                    ? "border-primary/50 bg-primary/15 text-primary"
                    : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                {c ?? "Todas"}
              </button>
            ))}
          </div>
        )}
      </div>

      {isLoading ? (
        <p className="rounded-2xl bg-secondary/40 px-4 py-6 text-center text-sm text-muted-foreground">
          Carregando...
        </p>
      ) : isError ? (
        <div className="rounded-2xl bg-secondary/40 px-4 py-6 text-center text-sm text-muted-foreground">
          <p>Não foi possível carregar as revendas.</p>
          <Button variant="outline" className="mt-3" onClick={() => refetch()}>
            Tentar de novo
          </Button>
        </div>
      ) : lista.length === 0 ? (
        <p className="rounded-2xl bg-secondary/40 px-4 py-6 text-center text-sm text-muted-foreground">
          {busca || categoria
            ? "Nenhum item encontrado com esse filtro."
            : aba === "estoque"
              ? "Nenhum item em estoque. Toque em Nova compra para cadastrar."
              : "Nenhuma venda registrada ainda."}
        </p>
      ) : (
        <div className="space-y-2.5">
          {lista.map((r) => {
            const lucro = lucroDe(r);
            const margem = margemDe(r);
            const diasParado = foiVendido(r) ? null : diasEntre(r.data_compra, hoje);
            const diasParaVender =
              foiVendido(r) && r.data_venda ? diasEntre(r.data_compra, r.data_venda) : null;
            return (
              <div
                key={r.id}
                className="cartao space-y-3 rounded-2xl border px-4 py-3.5 transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{oculto ? "••••••" : r.item}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {!oculto && (
                        <>
                          <Selo className="bg-primary/12 text-primary">{r.categoria}</Selo>
                          <span className="text-xs text-muted-foreground">
                            comprado em {formatarData(r.data_compra)}
                          </span>
                        </>
                      )}
                    </div>
                    {r.observacao && !oculto && (
                      <p className="mt-1 truncate text-xs text-muted-foreground/80">
                        {r.observacao}
                      </p>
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

                <div className="filete-dourado opacity-40" />

                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
                  <div className="min-w-0 space-y-1 text-xs text-muted-foreground">
                    <p>
                      Custo:{" "}
                      <span className="numero font-semibold text-saida">
                        {moeda(custoTotal(r))}
                      </span>
                      {r.despesas > 0 && !oculto && (
                        <span> (inclui {formatarMoeda(r.despesas)} de extras)</span>
                      )}
                    </p>
                    {foiVendido(r) && (
                      <p>
                        Vendido por{" "}
                        <span className="numero font-semibold text-entrada">
                          {moeda(r.valor_venda as number)}
                        </span>
                        {!oculto && r.data_venda && <span> em {formatarData(r.data_venda)}</span>}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {diasParado != null && !oculto && (
                        <Selo
                          className={cn(
                            diasParado > 60
                              ? "bg-saida/15 text-saida"
                              : diasParado > 30
                                ? "bg-amber-400/15 text-amber-400"
                                : "bg-muted text-muted-foreground",
                          )}
                        >
                          <Clock className="h-3 w-3" />
                          {diasParado === 0
                            ? "comprado hoje"
                            : `${diasParado} ${diasParado === 1 ? "dia" : "dias"} parado`}
                        </Selo>
                      )}
                      {diasParaVender != null && !oculto && (
                        <Selo className="bg-muted text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          vendeu em {diasParaVender} {diasParaVender === 1 ? "dia" : "dias"}
                        </Selo>
                      )}
                      {margem != null && !oculto && (
                        <Selo
                          className={
                            margem >= 0 ? "bg-entrada/15 text-entrada" : "bg-saida/15 text-saida"
                          }
                        >
                          margem {percentual(margem)}
                        </Selo>
                      )}
                    </div>
                  </div>
                  {lucro != null ? (
                    <p
                      className={cn(
                        "numero text-right text-base font-bold",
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
                      className="h-10 bg-entrada bg-none text-background hover:bg-entrada/90"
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
