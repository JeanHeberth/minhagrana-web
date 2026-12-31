import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  LOCALE_ID,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { registrarBotaoVoltar } from './core/mobile/botao-voltar';
import { authInterceptor } from './features/auth/auth-interceptor';
import { registrarExportacaoRestaurada } from './features/relatorios/exportacao-restaurada';

registerLocaleData(localePt, 'pt-BR');

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideAppInitializer(registrarBotaoVoltar),
    provideAppInitializer(registrarExportacaoRestaurada),
    { provide: LOCALE_ID, useValue: 'pt-BR' },
  ],
};
