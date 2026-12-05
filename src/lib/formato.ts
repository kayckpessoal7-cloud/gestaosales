/**
 * Funções de formatação brasileira (moeda em R$ e datas dd/mm/aaaa).
 */

export function formatarMoeda(valor: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number.isFinite(valor) ? valor : 0);
}

/** Recebe "2026-09-19" (data do banco) e devolve "19/09/2026". */
export function formatarData(dataISO: string, criadoEm?: string): string {
  const [ano, mes, dia] = dataISO.split("-");
  if (!ano || !mes || !dia) return dataISO;
  const dataStr = `${dia}/${mes}/${ano}`;
  if (!criadoEm) return dataStr;
  const hora = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Cuiaba",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(criadoEm));
  return `${dataStr} às ${hora}`;
}

/** Data de hoje no formato aceito pelo banco (aaaa-mm-dd), no fuso local. */
export function hojeISO(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Cuiaba",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Soma (ou subtrai) dias de uma data no formato aaaa-mm-dd. */
export function somarDias(dataISO: string, dias: number): string {
  const d = new Date(`${dataISO}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Primeiro dia do mês de uma data aaaa-mm-dd. */
export function inicioDoMes(dataISO: string): string {
  return `${dataISO.slice(0, 7)}-01`;
}

/** Último dia do mês de uma data aaaa-mm-dd. */
export function fimDoMes(dataISO: string): string {
  const d = new Date(`${dataISO.slice(0, 7)}-01T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1);
  d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}

/** Segunda-feira da semana da data informada. */
export function inicioDaSemana(dataISO: string): string {
  const d = new Date(`${dataISO}T12:00:00Z`);
  const diaSemana = (d.getUTCDay() + 6) % 7; // 0 = segunda
  d.setUTCDate(d.getUTCDate() - diaSemana);
  return d.toISOString().slice(0, 10);
}

/** Converte o texto digitado no campo de valor em número (aceita vírgula). */
export function valorParaNumero(texto: string): number {
  const limpo = texto.replace(/\s/g, "").replace(/\./g, "").replace(",", ".");
  const numero = Number(limpo);
  return Number.isFinite(numero) ? numero : NaN;
}

/** Variação percentual entre dois períodos. */
export function variacaoPercentual(atual: number, anterior: number): number | null {
  if (anterior === 0) return atual === 0 ? 0 : null;
  return ((atual - anterior) / anterior) * 100;
}

export function formatarPercentual(valor: number): string {
  const sinal = valor > 0 ? "+" : "";
  return `${sinal}${valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

/** Rótulo curto de data para gráficos (dd/mm). */
export function rotuloCurto(dataISO: string): string {
  return dataISO.slice(8, 10) + "/" + dataISO.slice(5, 7);
}

/**
 * Retorna "Hoje", "Ontem", nome do dia da semana (2–3 dias atrás)
 * ou a data formatada DD/MM/AAAA (4+ dias atrás).
 * Compara apenas dia/mês/ano no fuso America/Cuiaba.
 */
export function formatarDataRelativa(dataISO: string, criadoEm?: string): string {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Cuiaba",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const p = (t: string) => partes.find((x) => x.type === t)?.value ?? "00";
  const cuiabaStr = `${p("year")}-${p("month")}-${p("day")}`;
  const dataFormatadaBase = formatarData(dataISO);
  const dataFormatadaCompleta = formatarData(dataISO, criadoEm);

  const dHoje = new Date(`${cuiabaStr}T00:00:00Z`);
  const dData = new Date(`${dataISO}T00:00:00Z`);
  const diffDias = Math.round((dHoje.getTime() - dData.getTime()) / 86400000);

  let textoBase = dataFormatadaBase;
  if (diffDias === 0) textoBase = "Hoje";
  else if (diffDias === 1) textoBase = "Ontem";
  else if (diffDias >= 2 && diffDias <= 3) {
    const diasSemana = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
    textoBase = diasSemana[dData.getUTCDay()] ?? dataFormatadaBase;
  }

  if (!criadoEm) return textoBase === dataFormatadaBase ? dataFormatadaCompleta : textoBase;
  
  if (textoBase === dataFormatadaBase) return dataFormatadaCompleta;

  const hora = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Cuiaba",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(criadoEm));

  return `${textoBase} às ${hora}`;
}

/** Hora (HH:mm) de um instante ISO no fuso de Cuiabá; vazio quando não há instante. */
export function horaCuiaba(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Cuiaba",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(d);
}

/**
 * Combina data (aaaa-mm-dd) e hora (HH:mm) de Cuiabá no instante ISO em UTC
 * que deve ser guardado no banco.
 */
export function deCuiabaParaUTC(dataISO: string, hora: string): string {
  const [h, m] = hora.split(":");
  const hh = String(Number(h) || 0).padStart(2, "0");
  const mm = String(Number(m) || 0).padStart(2, "0");
  const alvo = `${dataISO}T${hh}:${mm}:00Z`;
  let instante = new Date(alvo);
  for (let i = 0; i < 3; i++) {
    const partes = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Cuiaba",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(instante);
    const p = (t: string) => partes.find((x) => x.type === t)?.value ?? "00";
    const atual = `${p("year")}-${p("month")}-${p("day")}T${p("hour")}:${p("minute")}:00Z`;
    const dif = (Date.parse(alvo) - Date.parse(atual)) / 60000;
    if (!Number.isFinite(dif) || dif === 0) break;
    instante = new Date(instante.getTime() + dif * 60000);
  }
  return instante.toISOString();
}

/**
 * Instante exibível da movimentação: só quando o horário foi informado.
 * Registros antigos (sem horário conhecido) exibem apenas a data.
 */
export function instanteDaMovimentacao(m: {
  criado_em?: string | null;
  hora_informada?: boolean;
}): string | undefined {
  return m.hora_informada && m.criado_em ? m.criado_em : undefined;
}
