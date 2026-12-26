import { Location } from '@angular/common';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

/** Telas raiz: o botão voltar do Android fecha o app em vez de navegar. */
const ROTAS_RAIZ = ['/', '/login'];

/** Ignora query, fragmento e barra final; rota vazia equivale a '/'. */
function normalizarRota(url: string): string {
  return url.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
}

/** No app Android, o botão voltar navega no histórico do Angular e só sai nas telas raiz. */
export function registrarBotaoVoltar(): void {
  if (!Capacitor.isNativePlatform()) return;

  const router = inject(Router);
  const location = inject(Location);
  void App.addListener('backButton', ({ canGoBack }) => {
    const rota = normalizarRota(router.url);
    if (canGoBack && !ROTAS_RAIZ.includes(rota)) {
      location.back();
    } else {
      void App.exitApp();
    }
  });
}
