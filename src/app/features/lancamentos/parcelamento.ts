export const MIN_PARCELAS = 2;
export const MAX_PARCELAS = 48;

export interface PreviaParcelas {
  parcelas: number;
  valorParcela: number;
  valorUltima: number;
}

/** Lê o campo de parcelas: só inteiro de 2 a 48 vale (RN11); o resto devolve `null`. */
export function lerParcelas(texto: string | number | null): number | null {
  const n = typeof texto === 'number' ? texto : Number(String(texto ?? '').trim());
  if (!Number.isInteger(n) || n < MIN_PARCELAS || n > MAX_PARCELAS) return null;
  return n;
}

/** Prévia da divisão: os centavos que sobram vão para a última parcela (RN11). */
export function previaParcelas(
  valor: number | null,
  parcelas: number | null,
): PreviaParcelas | null {
  if (valor === null || parcelas === null) return null;
  const centavos = Math.round(valor * 100);
  const base = Math.floor(centavos / parcelas);
  if (base < 1) return null;
  return {
    parcelas,
    valorParcela: base / 100,
    valorUltima: (centavos - base * (parcelas - 1)) / 100,
  };
}
