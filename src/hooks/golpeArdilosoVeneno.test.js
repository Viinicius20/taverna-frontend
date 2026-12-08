import { act, renderHook } from '@testing-library/react';
import useSimulacaoCombate from './useSimulacaoCombate';

jest.mock('../services/api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));

function montarEncontro({ rodada = 1, condicoes = ['Envenenado'], venenos = { a1: { cd: 15, ateRodada: 11 } } } = {}) {
  const adversario = {
    id: 'aranha', name: 'Aranha Gigante', size: 'Large', speed: '9 m',
    attributes: { dex: 16, con: 12 }, saving_throws: {},
    actions: [{ name: 'Mordida', description: '+5 para acertar, alcance 1,5 m, 1d8+3 de dano perfurante' }],
  };

  return {
    edicao2024: true,
    faseIniciativa: 'depois',
    rodada,
    iniciativa: [{ id: 'jogador', nome: 'Você' }, { id: 'a1', nome: 'Aranha' }],
    adversario,
    alvos: [{ id: 'a1', nome: 'Aranha', adversario, condicoes, pvAdversario: 100, distancia: 1.5 }],
    alvoSelecionadoId: 'a1',
    pvAdversario: 100, caAdversario: 14, pvJogador: 80, caJogador: 15,
    distancia: 1.5, deslocamentoJogador: 9, movimentoRestante: 9,
    condicoesJogador: [], turnosMonstros: [], turnoMonstro: null,
    perfilTreino: { classes: [{ classeCompendio: 'monk', nivel: 5 }], atributos: { dex: 18 }, proficiencia: 3 },
    venenosArdilosos: venenos,
  };
}

async function jogarTurnoDoMonstro(opcoes) {
  const hook = renderHook(() => useSimulacaoCombate({
    ficha: { level: 10, combat: {} }, rascunhoParaTreino: null, id: 'x',
  }));
  act(() => hook.result.current.setSimulacaoCombate({ encontro: montarEncontro(opcoes) }));
  await act(async () => { await hook.result.current.resolverTurnoMonstro(); });
  return hook.result.current.simulacaoCombate.encontro;
}

afterEach(() => jest.restoreAllMocks());

test('monstro envenenado ataca com desvantagem e, passando na CON no fim do turno, se cura', async () => {
  // 1ª rolagem: salvaguarda (19 + 1 = 20 contra CD 15). Depois, 2 d20 do ataque: 19 e 1.
  jest.spyOn(Math, 'random')
    .mockReturnValueOnce(0.9).mockReturnValueOnce(0.9).mockReturnValueOnce(0.0)
    .mockReturnValue(0.5);

  const enc = await jogarTurnoDoMonstro();

  expect(enc.turnoMonstro.d20).toBe(1);
  expect(enc.turnoMonstro.acertou).toBe(false);
  expect(enc.turnoMonstro.venenoArdiloso).toMatchObject({ cd: 15, total: 20, terminou: true, expirou: false });
  expect(enc.alvos[0].condicoes).not.toContain('Envenenado');
  expect(enc.venenosArdilosos).toEqual({});
});

test('falhando na CON no fim do turno, o monstro continua Envenenado', async () => {
  // salvaguarda: 1 + 1 = 2 contra CD 15.
  jest.spyOn(Math, 'random').mockReturnValueOnce(0.0).mockReturnValue(0.5);

  const enc = await jogarTurnoDoMonstro();

  expect(enc.turnoMonstro.venenoArdiloso).toMatchObject({ total: 2, terminou: false });
  expect(enc.alvos[0].condicoes).toContain('Envenenado');
  expect(enc.venenosArdilosos.a1).toEqual({ cd: 15, ateRodada: 11 });
});

test('o veneno acaba sozinho depois de 1 minuto, sem rolar salvaguarda', async () => {
  jest.spyOn(Math, 'random').mockReturnValue(0.0);

  const enc = await jogarTurnoDoMonstro({ rodada: 11 });

  expect(enc.turnoMonstro.venenoArdiloso).toMatchObject({ expirou: true, terminou: true, total: null });
  expect(enc.alvos[0].condicoes).not.toContain('Envenenado');
});

test('Envenenado aplicado à mão (sem Golpe Ardiloso) não rola salvaguarda de fim de turno', async () => {
  jest.spyOn(Math, 'random').mockReturnValue(0.5);

  const enc = await jogarTurnoDoMonstro({ venenos: {} });

  expect(enc.turnoMonstro.venenoArdiloso).toBeUndefined();
  expect(enc.alvos[0].condicoes).toContain('Envenenado');
});
