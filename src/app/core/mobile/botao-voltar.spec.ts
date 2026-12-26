import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import type { BackButtonListener } from '@capacitor/app';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { registrarBotaoVoltar } from './botao-voltar';

// Outros specs importam app.config e podem carregar botao-voltar com o App real
// no mesmo worker. Reavalie o módulo após registrar o mock do Capacitor.
const { addListener, sair } = vi.hoisted(() => {
  vi.resetModules();
  return {
    addListener:
      vi.fn<(evento: 'backButton', ouvinte: BackButtonListener) => Promise<PluginListenerHandle>>(),
    sair: vi.fn<() => Promise<void>>(),
  };
});

vi.mock('@capacitor/app', () => ({ App: { addListener, exitApp: sair } }));

describe('registrarBotaoVoltar', () => {
  let voltar: ReturnType<typeof vi.fn>;
  let url: string;

  beforeEach(() => {
    url = '/contas';
    voltar = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: Router,
          useValue: {
            get url() {
              return url;
            },
          },
        },
        { provide: Location, useValue: { back: voltar } },
      ],
    });
    addListener.mockClear().mockResolvedValue({ remove: () => Promise.resolve() });
    sair.mockClear().mockResolvedValue();
  });

  afterEach(() => vi.restoreAllMocks());

  function registrar(nativo: boolean): void {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(nativo);
    TestBed.runInInjectionContext(registrarBotaoVoltar);
  }

  function pressionarVoltar(canGoBack: boolean): void {
    registrar(true);
    expect(addListener).toHaveBeenCalledExactlyOnceWith('backButton', expect.any(Function));
    const [, ouvinte] = addListener.mock.calls[0];
    ouvinte({ canGoBack });
  }

  it('não registra nada no navegador', () => {
    registrar(false);
    expect(addListener).not.toHaveBeenCalled();
  });

  it('volta no histórico fora das telas raiz', () => {
    pressionarVoltar(true);
    expect(voltar).toHaveBeenCalled();
    expect(sair).not.toHaveBeenCalled();
  });

  it.each(['/', '/login', '/?x=1', '/login#secao', '/login?x=1#y', '/login/', '?x=1', ''])(
    'fecha o app na tela raiz %s',
    (rota) => {
      url = rota;
      pressionarVoltar(true);
      expect(sair).toHaveBeenCalled();
      expect(voltar).not.toHaveBeenCalled();
    },
  );

  it.each(['/loginx', '/login/x', '/contas/'])('volta no histórico na rota %s', (rota) => {
    url = rota;
    pressionarVoltar(true);
    expect(voltar).toHaveBeenCalled();
    expect(sair).not.toHaveBeenCalled();
  });

  it('não chama nada antes de pressionar voltar', () => {
    registrar(true);
    expect(voltar).not.toHaveBeenCalled();
    expect(sair).not.toHaveBeenCalled();
  });

  it('fecha o app quando não há histórico', () => {
    pressionarVoltar(false);
    expect(sair).toHaveBeenCalled();
  });
});
