import { expect } from 'vitest';
import { HttpTestingController } from '@angular/common/http/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../environments/environment';

export const API = `${environment.apiUrl}/v1`;

export const elementoDe = <T extends HTMLElement>(harness: RouterTestingHarness, id: string): T =>
  harness.routeNativeElement!.querySelector<T>(`[data-testid="${id}"]`)!;

/** Preenche e-mail e senha, clica em Entrar e valida o POST de /auth/login; devolve a requisição. */
export function preencherEEntrar(harness: RouterTestingHarness, http: HttpTestingController) {
  const email = 'teste@example.invalid';
  const senha = 'SenhaSintetica1';
  for (const [id, valor] of [
    ['input-email', email],
    ['input-senha', senha],
  ]) {
    const input = elementoDe<HTMLInputElement>(harness, id);
    input.value = valor;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  harness.detectChanges();
  elementoDe<HTMLButtonElement>(harness, 'btn-entrar').click();
  harness.detectChanges();
  const requisicao = http.expectOne({ method: 'POST', url: `${API}/auth/login` });
  expect(requisicao.request.withCredentials).toBe(true);
  expect(requisicao.request.body).toEqual({ email, senha });
  return requisicao;
}
