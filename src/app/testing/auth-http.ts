import { vi } from 'vitest';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../features/auth/auth-service';

export const CREDENCIAIS = { email: 'a@example.test', senha: 'Senha123' };

/** Liga os timers falsos e monta o TestBed mínimo para exercitar o AuthService com HTTP simulado. */
export function configurarAuthComTimersFalsos(): {
  auth: AuthService;
  http: HttpTestingController;
} {
  vi.useFakeTimers();
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
  });
  return { auth: TestBed.inject(AuthService), http: TestBed.inject(HttpTestingController) };
}

export const requisicaoDe = (http: HttpTestingController, sufixo: string) =>
  http.expectOne((r) => r.url.endsWith(sufixo));

/** Avança até 1 ms antes do limite, confere que ainda não expirou e então cruza o limite. */
export function avancarAteLimite(limiteMs: number, antesDoLimite: () => void): void {
  vi.advanceTimersByTime(limiteMs - 1);
  antesDoLimite();
  vi.advanceTimersByTime(1);
}
