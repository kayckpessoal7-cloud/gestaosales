/**
 * Camada de dados da área de Revendas (compra e venda de aparelhos).
 * Usa a tabela própria "revendas", separada das movimentações da barbearia.
 * Se a tabela ainda não existir no banco, a tela mostra um aviso em vez de quebrar.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface Revenda {
  id: string;
  item: string;
  categoria: string;
  valor_compra: number;
  data_compra: string; // aaaa-mm-dd
  despesas: number;
  valor_venda: number | null;
  data_venda: string | null; // aaaa-mm-dd
  observacao: string | null;
  criado_em?: string;
}

export type NovaRevenda = Omit<Revenda, "id" | "criado_em">;

export const CATEGORIAS_REVENDA = [
  "iPhone",
  "Celular Android",
  "Notebook",
  "PS5",
  "PS4",
  "Outros consoles",
  "Outros",
] as const;

const COLUNAS =
  "id, item, categoria, valor_compra, data_compra, despesas, valor_venda, data_venda, observacao, criado_em";

// A tabela é nova e ainda não consta nos tipos gerados do banco.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const tabela = () => (supabase as any).from("revendas");

function tabelaNaoExiste(erro: { code?: string; message?: string } | null): boolean {
  if (!erro) return false;
  if (erro.code === "42P01" || erro.code === "PGRST205") return true;
  return (
    /revendas/i.test(erro.message ?? "") &&
    /(schema cache|does not exist)/i.test(erro.message ?? "")
  );
}

/* ------------------------------------ Consultas ------------------------------------ */

export function useRevendas() {
  return useQuery({
    queryKey: ["revendas"],
    queryFn: async (): Promise<{ itens: Revenda[]; tabelaAusente: boolean }> => {
      const { data, error } = await tabela()
        .select(COLUNAS)
        .order("data_compra", { ascending: false })
        .order("criado_em", { ascending: false })
        .limit(5000);
      if (error) {
        if (tabelaNaoExiste(error)) return { itens: [], tabelaAusente: true };
        throw error;
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const itens = ((data ?? []) as any[]).map((r) => ({
        ...r,
        valor_compra: Number(r.valor_compra),
        despesas: Number(r.despesas ?? 0),
        valor_venda: r.valor_venda == null ? null : Number(r.valor_venda),
      })) as Revenda[];
      return { itens, tabelaAusente: false };
    },
  });
}

export function useSalvarRevenda() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, dados }: { id?: string; dados: NovaRevenda }) => {
      if (id) {
        const { error } = await tabela().update(dados).eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await tabela().insert(dados);
        if (error) throw error;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["revendas"] }),
  });
}

export function useExcluirRevenda() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await tabela().delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["revendas"] }),
  });
}

/* ------------------------------------- Cálculos ------------------------------------ */

/** Quanto custou ao todo: compra + gastos extras (conserto, peça, frete). */
export function custoTotal(r: Revenda): number {
  return r.valor_compra + r.despesas;
}

export function foiVendido(r: Revenda): boolean {
  return r.valor_venda != null && r.data_venda != null;
}

/** Lucro de um item vendido (null se ainda está em estoque). */
export function lucroDe(r: Revenda): number | null {
  return foiVendido(r) ? (r.valor_venda as number) - custoTotal(r) : null;
}

export interface ResumoRevendas {
  /** Dinheiro que entrou com vendas. */
  entrou: number;
  /** Dinheiro que saiu em compras e gastos extras. */
  saiu: number;
  /** Lucro dos itens vendidos. */
  lucro: number;
  vendidos: number;
  comprados: number;
}

/** Resumo do período (datas inclusivas). Sem datas = tudo. */
export function resumirRevendas(itens: Revenda[], de?: string, ate?: string): ResumoRevendas {
  const dentro = (d: string | null) =>
    d != null && (de == null || d >= de) && (ate == null || d <= ate);
  let entrou = 0;
  let saiu = 0;
  let lucro = 0;
  let vendidos = 0;
  let comprados = 0;
  for (const r of itens) {
    if (dentro(r.data_compra)) {
      saiu += custoTotal(r);
      comprados += 1;
    }
    if (foiVendido(r) && dentro(r.data_venda)) {
      entrou += r.valor_venda as number;
      lucro += lucroDe(r) ?? 0;
      vendidos += 1;
    }
  }
  return { entrou, saiu, lucro, vendidos, comprados };
}
