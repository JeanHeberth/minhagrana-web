import { InjectionToken } from '@angular/core';
import { Capacitor, registerPlugin } from '@capacitor/core';

type ResultadoExportacao = 'download' | 'salvo' | 'compartilhado' | 'cancelado';

interface ExportadorCsv {
  exportar(dados: { nome: string; base64: string }): Promise<{
    resultado: Exclude<ResultadoExportacao, 'download'>;
  }>;
}

export const EXPORTADOR_CSV = new InjectionToken<ExportadorCsv>('ExportadorCsv', {
  providedIn: 'root',
  factory: () => {
    const plugin = registerPlugin<ExportadorCsv>('ExportadorCsv');
    return { exportar: (dados) => plugin.exportar(dados) };
  },
});

/** Entrega o CSV sem recodificar os bytes retornados pela API, incluindo o BOM. */
export function baixarArquivo(
  blob: Blob,
  nome: string,
  exportadorCsv: ExportadorCsv,
): ResultadoExportacao | Promise<ResultadoExportacao> {
  if (Capacitor.isNativePlatform()) {
    return new Promise<string>((resolve, reject) => {
      const leitor = new FileReader();
      leitor.onload = () => resolve(String(leitor.result).split(',')[1]);
      leitor.onerror = () => reject(leitor.error);
      leitor.readAsDataURL(blob);
    })
      .then((base64) => exportadorCsv.exportar({ nome, base64 }))
      .then(({ resultado }) => resultado);
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  link.hidden = true;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return 'download';
}
