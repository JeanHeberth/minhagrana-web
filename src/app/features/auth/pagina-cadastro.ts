import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { ErrorStateMatcher } from '@angular/material/core';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { CadastroApi, DadosCadastro } from './cadastro-api';

interface ProblemaCadastro {
  detail?: string;
  erros?: { campo: string; mensagem: string }[];
}

const textos = {
  nome: {
    required: 'Informe o nome.',
    tamanho: 'O nome deve ter de 2 a 100 caracteres.',
  },
  email: {
    required: 'Informe o e-mail.',
    maxlength: 'O e-mail deve ter até 254 caracteres.',
    email: 'Informe um e-mail válido.',
  },
  senha: {
    required: 'Informe a senha.',
    minlength: 'A senha deve ter de 8 a 64 caracteres.',
    maxlength: 'A senha deve ter de 8 a 64 caracteres.',
    pattern: 'Inclua ao menos uma letra e um dígito.',
  },
  confirmarSenha: { required: 'Confirme a senha.' },
};

type Campo = keyof typeof textos;

const camposApi: readonly (keyof DadosCadastro)[] = ['nome', 'email', 'senha'];

@Component({
  selector: 'app-pagina-cadastro',
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatCardModule, MatInputModule],
  templateUrl: './pagina-cadastro.html',
  styleUrl: './pagina-cadastro.scss',
})
export class PaginaCadastro {
  private readonly api = inject(CadastroApi);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly form = this.fb.group(
    {
      nome: [
        '',
        (control: AbstractControl<string>) => {
          if (!control.value.trim()) return { required: true };
          return control.value.length < 2 || control.value.length > 100 ? { tamanho: true } : null;
        },
      ],
      email: ['', [Validators.required, Validators.maxLength(254), Validators.email]],
      senha: [
        '',
        [
          Validators.required,
          Validators.minLength(8),
          Validators.maxLength(64),
          Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).+$/),
        ],
      ],
      confirmarSenha: ['', Validators.required],
    },
    {
      validators: (grupo) => {
        const { senha, confirmarSenha } = grupo.value;
        return confirmarSenha && senha !== confirmarSenha ? { senhasDiferentes: true } : null;
      },
    },
  );
  protected readonly enviando = signal(false);
  protected readonly erroGeral = signal('');
  protected readonly senhaVisivel = signal(false);
  protected readonly confirmacaoVisivel = signal(false);
  protected readonly estadoConfirmacao: ErrorStateMatcher = {
    isErrorState: (control) =>
      !!control?.touched && (control.invalid || this.form.hasError('senhasDiferentes')),
  };

  protected mensagem(campo: Campo): string {
    const controle = this.form.controls[campo];
    const servidor = controle.getError('servidor');
    if (typeof servidor === 'string') return servidor;
    for (const [erro, mensagem] of Object.entries(textos[campo])) {
      if (controle.hasError(erro)) return mensagem;
    }
    return campo === 'confirmarSenha' && this.form.hasError('senhasDiferentes')
      ? 'As senhas não coincidem'
      : '';
  }

  protected enviar(): void {
    if (this.form.invalid || this.enviando()) return;
    this.erroGeral.set('');
    this.enviando.set(true);
    const { nome, email, senha } = this.form.getRawValue();

    this.api
      .cadastrar({ nome, email, senha })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.enviando.set(false)),
      )
      .subscribe({
        next: (resposta) => {
          if (resposta.status === 201) {
            void this.router.navigate(['/login'], { info: { cadastroConcluido: true } });
          } else {
            this.erroGeral.set('Não foi possível criar a conta. Tente novamente.');
          }
        },
        error: (erro: HttpErrorResponse) => this.exibirErro(erro),
      });
  }

  private exibirErro(erro: HttpErrorResponse): void {
    if (erro.status === 409) {
      this.marcarErro('email', 'E-mail já cadastrado');
      this.focarCampo('email');
      return;
    }

    if (erro.status === 400) {
      const problema = erro.error as ProblemaCadastro | null;
      const camposComErro = camposApi.filter((campo) => {
        const mensagens = Array.isArray(problema?.erros)
          ? problema.erros.filter((item) => item?.campo === campo).map((item) => item.mensagem)
          : [];
        const mensagem = mensagens
          .filter((texto) => typeof texto === 'string' && texto.trim())
          .join(' ');
        if (mensagem) this.marcarErro(campo, mensagem);
        return !!mensagem;
      });

      if (camposComErro.length) {
        this.focarCampo(camposComErro[0]);
      } else {
        const detalhe = problema?.detail;
        this.erroGeral.set(
          (typeof detalhe === 'string' && detalhe.trim()) || 'Revise os dados do cadastro.',
        );
      }
      return;
    }
    this.erroGeral.set('Não foi possível criar a conta. Tente novamente.');
  }

  private marcarErro(campo: keyof DadosCadastro, mensagem: string): void {
    const controle = this.form.controls[campo];
    controle.markAsTouched();
    controle.setErrors({ servidor: mensagem });
  }

  private focarCampo(campo: keyof DadosCadastro): void {
    this.host.nativeElement
      .querySelector<HTMLInputElement>(`[formControlName="${campo}"]`)
      ?.focus();
  }
}
