import { Component } from '@angular/core';

/** Painel verde da marca exibido à esquerda das telas de autenticação (T01 a T04, desktop). */
@Component({
  selector: 'app-painel-marca',
  template: `
    <p class="logo"><span aria-hidden="true">M</span> MinhaGrana</p>
    <p class="chamada">Suas finanças,<br />sob controle.</p>
    <p class="apoio">
      Contas, lançamentos e orçamentos num só lugar. Saiba quanto sobra no fim do mês antes do fim
      do mês.
    </p>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 1.5rem;
      padding-inline: calc(4rem + var(--safe-left)) 4rem;
      background: #0b3d2e;
      color: #fff;
    }

    p {
      margin: 0;
    }

    .logo {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      font-size: 1.125rem;
      font-weight: 700;
    }

    .logo span {
      display: grid;
      place-items: center;
      padding: 0.3125rem 0.5625rem;
      border-radius: 0.5rem;
      background: #fff;
      color: #0b3d2e;
    }

    .chamada {
      font-size: 2.5rem;
      font-weight: 700;
      line-height: 1.2;
    }

    .apoio {
      font-size: 1rem;
      line-height: 1.5;
    }

    @media (max-width: 839.98px) {
      :host {
        display: none;
      }
    }
  `,
})
export class PainelMarca {}
