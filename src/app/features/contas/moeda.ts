const formatador = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatarMoeda(valor: number): string {
  return formatador.format(valor);
}

/** Máscara de digitação em centavos: só os dígitos contam; "-" no início indica saldo negativo. */
export function mascararMoeda(texto: string): string {
  const digitos = texto.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  const negativo = texto.trim().startsWith('-');
  if (!digitos) return negativo ? '-' : '';
  const centavos = Number(digitos.slice(0, 15));
  return formatarMoeda((negativo ? -centavos : centavos) / 100);
}

export function lerMoeda(texto: string): number | null {
  const digitos = texto.replace(/\D/g, '');
  if (!digitos) return null;
  const centavos = Number(digitos);
  return (texto.includes('-') ? -centavos : centavos) / 100;
}

/** Maior valor de um lançamento em centavos (R$ 999.999.999,99, RN03). */
export const MAX_CENTAVOS_LANCAMENTO = 99_999_999_999;

/**
 * Máscara de valor de lançamento: só dígitos contam, centavos fixos, sem sinal.
 * Texto digitado ou colado que passe do máximo é recusado e o campo volta ao valor anterior.
 */
export function mascararValorPositivo(texto: string, anterior: string): string {
  const digitos = texto.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  if (!digitos) return '';
  if (digitos.length > 11 || Number(digitos) > MAX_CENTAVOS_LANCAMENTO) return anterior;
  return formatarMoeda(Number(digitos) / 100);
}

export function lerValorPositivo(texto: string): number | null {
  const digitos = texto.replace(/\D/g, '');
  return digitos ? Number(digitos) / 100 : null;
}
