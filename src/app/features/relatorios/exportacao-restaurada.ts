import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { App, type RestoredListenerEvent } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

const CHAVE_PERIODO = 'minhagrana.periodoExportacao';

export interface Periodo {
  inicio: string;
  fim: string;
}

/** Desfecho de uma exportação cujo retorno se perdeu com a recriação da Activity (MG-218). */
export interface Restaurada {
  /** Ausente quando a gravação falhou. */
  resultado?: 'salvo' | 'cancelado';
  periodo?: Periodo;
}

/** O período em tela se perde com a WebView; o localStorage sobrevive à recriação. */
export function guardarPeriodo(periodo: Periodo): void {
  localStorage.setItem(CHAVE_PERIODO, JSON.stringify(periodo));
}

function lerPeriodo(): Periodo | undefined {
  try {
    const { inicio, fim } = JSON.parse(localStorage.getItem(CHAVE_PERIODO) ?? '') as Periodo;
    return typeof inicio === 'string' && typeof fim === 'string' ? { inicio, fim } : undefined;
  } catch {
    return undefined;
  }
}

@Injectable({ providedIn: 'root' })
export class ExportacaoRestaurada {
  private readonly estado = signal<Restaurada | null>(null);
  readonly pendente = this.estado.asReadonly();

  receber({ success, data }: RestoredListenerEvent): void {
    this.estado.set({
      resultado: success ? (data as Pick<Restaurada, 'resultado'>).resultado : undefined,
      periodo: lerPeriodo(),
    });
  }

  consumir(): void {
    this.estado.set(null);
  }
}

/**
 * Se o Android recria a Activity com o seletor aberto, a promessa da exportação deixa de existir e o
 * app reabre no Dashboard. O Capacitor entrega o desfecho em appRestoredResult (retido até haver
 * ouvinte): guarda-o e volta a Relatórios.
 */
export function registrarExportacaoRestaurada(): void {
  if (!Capacitor.isNativePlatform()) return;

  const router = inject(Router);
  const restaurada = inject(ExportacaoRestaurada);
  void App.addListener('appRestoredResult', (evento) => {
    if (evento.pluginId !== 'ExportadorCsv' || evento.methodName !== 'exportar') return;
    restaurada.receber(evento);
    void router.navigate(['/relatorios']);
  });
}
