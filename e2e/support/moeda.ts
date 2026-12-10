const formatador = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Formata como a tela (pt-BR, BRL), para comparar textos. */
export function brl(valor: number): string {
  return formatador.format(valor);
}

/** Texto com espaço normal no lugar do espaço inquebrável que o Intl usa. */
export function semNbsp(texto: string): string {
  return texto.replace(/ /g, ' ');
}
