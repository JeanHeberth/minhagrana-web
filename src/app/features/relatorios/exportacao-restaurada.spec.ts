import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import type { RestoredListenerEvent } from '@capacitor/app';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import {
  ExportacaoRestaurada,
  guardarPeriodo,
  registrarExportacaoRestaurada,
} from './exportacao-restaurada';

// Outros specs importam app.config e podem carregar o módulo com o App real no mesmo worker.
// Reavalie-o após registrar o mock do Capacitor.
const { addListener } = vi.hoisted(() => {
  vi.resetModules();
  return {
    addListener:
      vi.fn<
        (
          evento: 'appRestoredResult',
          ouvinte: (e: RestoredListenerEvent) => void,
        ) => Promise<PluginListenerHandle>
      >(),
  };
});

vi.mock('@capacitor/app', () => ({ App: { addListener } }));

const periodo = { inicio: '2026-01-01', fim: '2026-03-31' };
const evento: RestoredListenerEvent = {
  pluginId: 'ExportadorCsv',
  methodName: 'exportar',
  success: true,
  data: { resultado: 'salvo' },
};

describe('registrarExportacaoRestaurada', () => {
  const navigate = vi.fn();

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: Router, useValue: { navigate } }],
    });
    addListener.mockClear().mockResolvedValue({ remove: () => Promise.resolve() });
    navigate.mockClear().mockResolvedValue(true);
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  function registrar(nativo = true) {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(nativo);
    TestBed.runInInjectionContext(registrarExportacaoRestaurada);
    return TestBed.inject(ExportacaoRestaurada);
  }

  function restaurar(recebido: RestoredListenerEvent) {
    const restaurada = registrar();
    expect(addListener).toHaveBeenCalledExactlyOnceWith('appRestoredResult', expect.any(Function));
    addListener.mock.calls[0][1](recebido);
    return restaurada;
  }

  it('não registra nada no navegador', () => {
    registrar(false);
    expect(addListener).not.toHaveBeenCalled();
  });

  it.each(['salvo', 'cancelado'])('volta a Relatórios com o desfecho %s e o período', (r) => {
    guardarPeriodo(periodo);
    const restaurada = restaurar({ ...evento, data: { resultado: r } });
    expect(restaurada.pendente()).toEqual({ resultado: r, periodo });
    expect(navigate).toHaveBeenCalledExactlyOnceWith(['/relatorios']);
  });

  it('volta a Relatórios sem resultado quando a gravação falha', () => {
    const restaurada = restaurar({
      ...evento,
      success: false,
      data: undefined,
      error: { message: 'Não foi possível salvar o arquivo CSV.' },
    });
    expect(restaurada.pendente()).toEqual({ resultado: undefined, periodo: undefined });
    expect(navigate).toHaveBeenCalledWith(['/relatorios']);
  });

  it.each(['{', '{"inicio":1}', 'null'])('ignora período guardado inválido (%s)', (valor) => {
    localStorage.setItem('minhagrana.periodoExportacao', valor);
    expect(restaurar(evento).pendente()?.periodo).toBeUndefined();
  });

  it.each([{ pluginId: 'Outro' }, { methodName: 'outro' }])(
    'ignora resultado de outra origem (%o)',
    (origem) => {
      const restaurada = restaurar({ ...evento, ...origem });
      expect(restaurada.pendente()).toBeNull();
      expect(navigate).not.toHaveBeenCalled();
    },
  );
});
