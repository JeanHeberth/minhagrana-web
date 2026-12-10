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
