/**
 * Formulário da área de Revendas: registrar a compra de um aparelho,
 * lançar a venda ou editar tudo. Pensado para uso rápido no celular.
 */
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatarMoeda, hojeISO, valorParaNumero } from "@/lib/formato";
import { CATEGORIAS_REVENDA, custoTotal, useSalvarRevenda, type Revenda } from "@/lib/revendas";

export type ModoRevenda = "compra" | "venda" | "editar";

interface Props {
  aberto: boolean;
  aoFechar: () => void;
  modo: ModoRevenda;
  revenda?: Revenda | null;
}

function paraTexto(n: number | null | undefined): string {
  if (n == null || n === 0) return "";
  return String(n).replace(".", ",");
}

export function RevendaDialog({ aberto, aoFechar, modo, revenda }: Props) {
  const salvar = useSalvarRevenda();

  const [item, setItem] = useState("");
  const [categoria, setCategoria] = useState("");
  const [valorCompra, setValorCompra] = useState("");
  const [dataCompra, setDataCompra] = useState(hojeISO());
  const [despesas, setDespesas] = useState("");
  const [valorVenda, setValorVenda] = useState("");
  const [dataVenda, setDataVenda] = useState(hojeISO());
  const [observacao, setObservacao] = useState("");

  useEffect(() => {
    if (!aberto) return;
    if (revenda) {
      setItem(revenda.item);
      setCategoria(revenda.categoria);
      setValorCompra(paraTexto(revenda.valor_compra));
      setDataCompra(revenda.data_compra);
      setDespesas(paraTexto(revenda.despesas));
      setValorVenda(paraTexto(revenda.valor_venda));
      setDataVenda(revenda.data_venda ?? hojeISO());
      setObservacao(revenda.observacao ?? "");
    } else {
      setItem("");
      setCategoria("");
      setValorCompra("");
      setDataCompra(hojeISO());
      setDespesas("");
      setValorVenda("");
      setDataVenda(hojeISO());
      setObservacao("");
    }
  }, [aberto, revenda]);

  const mostrarCompra = modo !== "venda";
  // A venda é sempre opcional aqui: mesmo numa "Nova compra" dá pra já
  // lançar o valor de venda, caso você compre e revenda no mesmo dia.
  const mostrarVenda = true;

  async function enviar(evento: React.FormEvent) {
    evento.preventDefault();

    let nome = item;
    let cat = categoria;
    let compra = revenda?.valor_compra ?? 0;
    let dataC = revenda?.data_compra ?? dataCompra;
    let gastos = revenda?.despesas ?? 0;

    if (mostrarCompra) {
      nome = item.trim();
      if (!nome) {
        toast.error("Informe o nome do item.");
        return;
      }
      if (!cat) {
        toast.error("Escolha a categoria.");
        return;
      }
      compra = valorParaNumero(valorCompra);
      if (Number.isNaN(compra) || compra <= 0) {
        toast.error("Informe quanto você pagou no item.");
        return;
      }
      gastos = valorParaNumero(despesas);
      if (Number.isNaN(gastos) || gastos < 0) {
        toast.error("Confira o valor dos gastos extras.");
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dataCompra)) {
        toast.error("Informe a data da compra.");
        return;
      }
      dataC = dataCompra;
    }

    let vendaFinal: number | null = null;
    let dataVendaFinal: string | null = null;
    if (mostrarVenda) {
      const temVenda = valorVenda.trim() !== "";
      if (modo === "venda" && !temVenda) {
        toast.error("Informe por quanto vendeu.");
        return;
      }
      if (temVenda) {
        const v = valorParaNumero(valorVenda);
        if (Number.isNaN(v) || v <= 0) {
          toast.error("Informe um valor de venda maior que zero.");
          return;
        }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dataVenda)) {
          toast.error("Informe a data da venda.");
          return;
        }
        if (dataVenda < dataC) {
          toast.error("A data da venda não pode ser antes da compra.");
          return;
        }
        vendaFinal = Number(v.toFixed(2));
        dataVendaFinal = dataVenda;
      }
    } else if (revenda) {
      vendaFinal = revenda.valor_venda;
      dataVendaFinal = revenda.data_venda;
    }

    try {
      await salvar.mutateAsync({
        ...(revenda ? { id: revenda.id } : {}),
        dados: {
          item: nome,
          categoria: cat || revenda?.categoria || "Outros",
          valor_compra: Number(compra.toFixed(2)),
          data_compra: dataC,
          despesas: Number(gastos.toFixed(2)),
          valor_venda: vendaFinal,
          data_venda: dataVendaFinal,
          observacao: mostrarCompra ? observacao.trim() || null : (revenda?.observacao ?? null),
        },
      });
      toast.success(
        modo === "venda"
          ? "Venda registrada com sucesso!"
          : revenda
            ? "Item atualizado com sucesso!"
            : "Compra registrada com sucesso!",
      );
      aoFechar();
    } catch {
      toast.error("Não foi possível salvar. Tente novamente.");
    }
  }

  const titulo = modo === "venda" ? "Registrar venda" : revenda ? "Editar item" : "Nova compra";

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && aoFechar()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className={modo === "venda" ? "text-entrada" : "text-saida"}>
            {titulo}
          </DialogTitle>
          <DialogDescription>
            {modo === "venda"
              ? "Lance por quanto você vendeu para ver o lucro."
              : "Registre o aparelho que comprou. Se já revendeu, informe também o valor da venda logo abaixo."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={enviar} className="space-y-4">
          {modo === "venda" && revenda && (
            <div className="rounded-lg border border-border bg-secondary/40 px-4 py-3">
              <p className="truncate text-sm font-semibold">{revenda.item}</p>
              <p className="text-xs text-muted-foreground">
                Custo total: {formatarMoeda(custoTotal(revenda))}
              </p>
            </div>
          )}

          {mostrarCompra && (
            <>
              <div className="space-y-2">
                <Label htmlFor="rv-item">Item</Label>
                <Input
                  id="rv-item"
                  value={item}
                  onChange={(e) => setItem(e.target.value.slice(0, 80))}
                  placeholder="Ex.: iPhone 12 128GB preto"
                  className="h-12"
                />
              </div>

              <div className="space-y-2">
                <Label>Categoria</Label>
                <Select value={categoria} onValueChange={setCategoria}>
                  <SelectTrigger className="h-12 w-full">
                    <SelectValue placeholder="Escolha a categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIAS_REVENDA.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="rv-compra">Paguei (R$)</Label>
                  <Input
                    id="rv-compra"
                    inputMode="decimal"
                    placeholder="0,00"
                    value={valorCompra}
                    onChange={(e) => setValorCompra(e.target.value)}
                    className="h-auto min-h-12 text-lg font-semibold"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="rv-data-compra">Data da compra</Label>
                  <Input
                    id="rv-data-compra"
                    type="date"
                    value={dataCompra}
                    onChange={(e) => setDataCompra(e.target.value)}
                    className="h-12"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="rv-despesas">Gastos extras (opcional)</Label>
                <Input
                  id="rv-despesas"
                  inputMode="decimal"
                  placeholder="Conserto, peça, frete, capinha..."
                  value={despesas}
                  onChange={(e) => setDespesas(e.target.value)}
                  className="h-12"
                />
              </div>
            </>
          )}

          {mostrarVenda && (
            <div className="space-y-3 rounded-lg border border-border p-3">
              <p className="text-sm font-medium">
                {modo === "venda" ? "Venda" : "Venda (preencha só se já vendeu)"}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="rv-venda">Vendi por (R$)</Label>
                  <Input
                    id="rv-venda"
                    inputMode="decimal"
                    placeholder="0,00"
                    value={valorVenda}
                    onChange={(e) => setValorVenda(e.target.value)}
                    className="h-auto min-h-12 text-lg font-semibold"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="rv-data-venda">Data da venda</Label>
                  <Input
                    id="rv-data-venda"
                    type="date"
                    value={dataVenda}
                    onChange={(e) => setDataVenda(e.target.value)}
                    className="h-12"
                  />
                </div>
              </div>
            </div>
          )}

          {mostrarCompra && (
            <div className="space-y-2">
              <Label htmlFor="rv-obs">Observação (opcional)</Label>
              <Textarea
                id="rv-obs"
                value={observacao}
                onChange={(e) => setObservacao(e.target.value.slice(0, 300))}
                placeholder="Ex.: comprado de fulano na OLX, tela trocada"
                rows={2}
              />
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-2">
            <Button type="button" variant="outline" className="h-12 flex-1" onClick={aoFechar}>
              Cancelar
            </Button>
            <Button type="submit" className="h-12 flex-1" disabled={salvar.isPending}>
              {salvar.isPending ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
