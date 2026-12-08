import { act, renderHook } from '@testing-library/react';
import useSimulacaoCombate from './useSimulacaoCombate';

jest.mock('../services/api', () => ({ __esModule: true, default: { get: jest.fn() } }));

const mecanica = {
  opcoes: ['poison', 'trip', 'withdraw'],
  derrubar: { condicao: 'Caído', salvaguarda: 'dex', tamanho_maximo: 'Grande', custo_d6_furtivo: 1 },
  custo_dados_furtivo: 1,
};

function montarEncontro(extra = {}) {
  const adversario = {
    name: 'Aranha Gigante', size: 'Large',
    attributes: { dex: 16, con: 12 }, saving_throws: {}, condition_immunities: '',
    ...(extra.adversario ?? {}),
  };
  return {
    edicao2024: true,
    faseIniciativa: 'jogador',
    rodada: 1,
    adversario,
    alvos: [{ id: 'a1', nome: 'Aranha', adversario, condicoes: [], pvAdversario: 100, distancia: 1.5 }],
    alvoSelecionadoId: 'a1',
    pvAdversario: 100, caAdversario: 14, pvJogador: 50, caJogador: 15,
    distancia: 1.5, deslocamentoJogador: 9, movimentoRestante: 9,
    escondido: true, limiteAtaquesAcao: 2,
    furtivoUsadoNaRodada: false,
    condicoesJogador: [],
    perfilTreino: {
      classes: [{ classeCompendio: 'monk', nivel: 5 }, { classeCompendio: 'rogue', nivel: 5 }],
      atributos: { dex: 18, wis: 16, con: 14 }, proficiencia: 3,
    },
    mecanicaGolpeArdiloso: mecanica,
    ...extra.encontro,
  };
}

const adaga = { nome: 'Adaga', bonus: 20, dano: '1d4+4' };

function preparar(extra) {
  const hook = renderHook(() => useSimulacaoCombate({
    ficha: { level: 10, combat: {} }, rascunhoParaTreino: null, id: 'x',
  }));
  act(() => hook.result.current.setSimulacaoCombate({ encontro: montarEncontro(extra) }));
  return hook;
}

const encontroAtual = hook => hook.result.current.simulacaoCombate.encontro;

afterEach(() => jest.restoreAllMocks());

test('acertar com furtivo abre a escolha do Golpe Ardiloso sem rolar o dano ainda', () => {
  jest.spyOn(Math, 'random').mockReturnValue(0.7);
  const hook = preparar();

  act(() => hook.result.current.atacarNaSimulacao(adaga));

  const enc = encontroAtual(hook);
  expect(enc.golpeArdilosoPendente.opcoes.map(o => o.id)).toEqual(['derrubar', 'envenenar', 'retirar']);
  expect(enc.pvAdversario).toBe(100);
});

test('Envenenar falhando na CON deixa o alvo Envenenado e custa 1d6 do furtivo', () => {
  const sorteio = jest.spyOn(Math, 'random').mockReturnValue(0.7);
  const hook = preparar();
  act(() => hook.result.current.atacarNaSimulacao(adaga));

  sorteio.mockReturnValue(0.1);
  act(() => hook.result.current.atacarNaSimulacao(adaga, false, 'envenenar'));

  const enc = encontroAtual(hook);
  expect(enc.alvos[0].condicoes).toContain('Envenenado');
  expect(enc.venenosArdilosos.a1).toEqual({ cd: 15, ateRodada: 11 });
  expect(enc.ataqueAbertura.dadosFurtivo).toHaveLength(2);
  expect(enc.ataqueAbertura.golpeArdiloso).toMatchObject({ efeito: 'envenenar', afetou: true, cd: 15 });
  expect(enc.golpeArdilosoPendente).toBeNull();
});

test('Envenenar com sucesso do alvo não aplica a condição, mas o dado já foi gasto', () => {
  jest.spyOn(Math, 'random').mockReturnValue(0.7);
  const hook = preparar();
  act(() => hook.result.current.atacarNaSimulacao(adaga));
  act(() => hook.result.current.atacarNaSimulacao(adaga, false, 'envenenar'));

  const enc = encontroAtual(hook);
  expect(enc.alvos[0].condicoes).not.toContain('Envenenado');
  expect(enc.venenosArdilosos).toBeUndefined();
  expect(enc.ataqueAbertura.dadosFurtivo).toHaveLength(2);
});

test('alvo imune a Envenenado não recebe a opção Envenenar', () => {
  jest.spyOn(Math, 'random').mockReturnValue(0.7);
  const hook = preparar({ adversario: { condition_immunities: 'Envenenado, Enfeitiçado' } });
  act(() => hook.result.current.atacarNaSimulacao(adaga));

  expect(encontroAtual(hook).golpeArdilosoPendente.opcoes.map(o => o.id)).toEqual(['derrubar', 'retirar']);
});

test('alvo Enorme não pode ser derrubado', () => {
  jest.spyOn(Math, 'random').mockReturnValue(0.7);
  const hook = preparar({ adversario: { size: 'Huge' } });
  act(() => hook.result.current.atacarNaSimulacao(adaga));

  expect(encontroAtual(hook).golpeArdilosoPendente.opcoes.map(o => o.id)).toEqual(['envenenar', 'retirar']);
});

test('Retirar-se anda até metade do deslocamento sem gastar o movimento do turno', () => {
  jest.spyOn(Math, 'random').mockReturnValue(0.7);
  const hook = preparar();
  act(() => hook.result.current.atacarNaSimulacao(adaga));
  act(() => hook.result.current.atacarNaSimulacao(adaga, false, 'retirar'));

  expect(encontroAtual(hook).retiradaArdilosaPendente).toEqual({ metros: 4.5 });
  expect(encontroAtual(hook).ataqueAbertura.dadosFurtivo).toHaveLength(2);

  act(() => hook.result.current.retirarArdilosoSimulacao('9'));
  expect(encontroAtual(hook).distancia).toBe(1.5);
  expect(encontroAtual(hook).retiradaArdilosaPendente).toEqual({ metros: 4.5 });

  act(() => hook.result.current.retirarArdilosoSimulacao('4,5'));
  expect(encontroAtual(hook).distancia).toBe(6);
  expect(encontroAtual(hook).movimentoRestante).toBe(9);
  expect(encontroAtual(hook).retiradaArdilosaPendente).toBeNull();
});

test('Retirar-se pode ser dispensado e encerrar o turno limpa a pendência', () => {
  jest.spyOn(Math, 'random').mockReturnValue(0.7);
  const hook = preparar();
  act(() => hook.result.current.atacarNaSimulacao(adaga));
  act(() => hook.result.current.atacarNaSimulacao(adaga, false, 'retirar'));
  act(() => hook.result.current.retirarArdilosoSimulacao(null));

  expect(encontroAtual(hook).distancia).toBe(1.5);
  expect(encontroAtual(hook).retiradaArdilosaPendente).toBeNull();
});

test('rolar o dano completo preserva os 3d6 do furtivo', () => {
  jest.spyOn(Math, 'random').mockReturnValue(0.7);
  const hook = preparar();
  act(() => hook.result.current.atacarNaSimulacao(adaga));
  act(() => hook.result.current.atacarNaSimulacao(adaga, false, 'dano'));

  const golpe = encontroAtual(hook).ataqueAbertura;
  expect(golpe.dadosFurtivo).toHaveLength(3);
  expect(golpe.golpeArdiloso).toBeNull();
});
