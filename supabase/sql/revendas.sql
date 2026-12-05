-- Área "Revendas": compra e venda de celulares, notebooks, consoles etc.
-- Fica separada das movimentações da barbearia (tabela própria).
-- Cada conta enxerga somente os próprios registros (RLS).

CREATE TABLE IF NOT EXISTS public.revendas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid(),
  item TEXT NOT NULL,
  categoria TEXT NOT NULL,
  valor_compra NUMERIC(12,2) NOT NULL CHECK (valor_compra >= 0),
  data_compra DATE NOT NULL,
  despesas NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (despesas >= 0),
  valor_venda NUMERIC(12,2) CHECK (valor_venda >= 0),
  data_venda DATE,
  observacao TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS revendas_user_data_idx
  ON public.revendas (user_id, data_compra DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.revendas TO authenticated;
GRANT ALL ON public.revendas TO service_role;

ALTER TABLE public.revendas ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "revendas proprias" ON public.revendas;
CREATE POLICY "revendas proprias" ON public.revendas FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
