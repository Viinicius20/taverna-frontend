import { act, renderHook } from '@testing-library/react';
import api from '../services/api';
import useSimulacaoCombate from './useSimulacaoCombate';

jest.mock('../services/api', () => ({ get: jest.fn() }));

test.each([
  ['atual', 'monge', 16],
  ['rascunho', 'manual', 16],
  ['rascunho', 'monge', 19],
])('inicia o treino da ficha %s com a regra de CA %s', async (origemFicha, regraCaTreino, ca) => {
  api.get.mockResolvedValue({ data: { data: { name: 'Aranha Gigante', hp: 26, ac: 14 } } });
  const ficha = {
    level: 5,
    attributes: { dex: 14, wis: 14, con: 14 },
    combat: { hp: 38, ac: 16, proficiency_bonus: 3 },
  };
  const rascunhoParaTreino = {
    personagemId: 'grypsi',
    nivel: 5,
    atributos: { dex: 18, wis: 16, con: 14 },
    classes: [{ classeCompendio: 'monk', nivel: 5 }],
  };
  const { result } = renderHook(() => useSimulacaoCombate({
    ficha, rascunhoParaTreino, id: 'grypsi',
  }));

  act(() => {
    result.current.setSimulacaoCombate({
      origemFicha, regraCaTreino, monstroId: 'aranha', distancia: '9',
    });
  });
  await act(async () => {
    await result.current.iniciarSimulacaoCombate();
  });

  expect(result.current.simulacaoCombate.encontro.caJogador).toBe(ca);
  expect(ficha.combat.ac).toBe(16);
});

const encontro2024 = {
  rodada: 1,
  edicao2024: true,
  faseIniciativa: 'jogador',
  alvoSelecionadoId: 0,
  pvJogador: 38,
  pvAdversario: 26,
  caAdversario: 14,
  distancia: 1.5,
  movimentoRestante: 9,
  alvos: [{ id: 0 }],
  adversario: { attributes: { con: 10 } },
  recursoRajada: { saldo: 3 },
  perfilTreino: {
    atributos: { wis: 16 },
    proficiencia: 3,
    classes: [
      { classeCompendio: 'monk', nivel: 5 },
      { classeCompendio: 'rogue', nivel: 3 },
    ],
  },
};

test('Mira Firme trava o movimento e dá vantagem só ao próximo ataque', () => {
  const { result } = renderHook(() => useSimulacaoCombate({}));
  act(() => result.current.setSimulacaoCombate({ encontro: encontro2024 }));
  act(() => result.current.usarMiraFirmeSimulacao());
  expect(result.current.simulacaoCombate.encontro.movimentoRestante).toBe(0);

  act(() => result.current.atacarNaSimulacao({ nome: 'rapieira', bonus: 5, dano: '1d8' }));
  const { encontro } = result.current.simulacaoCombate;
  expect(encontro.ataqueAbertura.dadosAtaque).toHaveLength(2);
  expect(encontro.miraFirmePendente).toBe(false);
});

test('Golpe Atordoante 2024 concede vantagem no sucesso e só gasta um ponto por turno', () => {
  const rolagem = jest.spyOn(Math, 'random').mockReturnValue(0.75);
  try {
    const { result } = renderHook(() => useSimulacaoCombate({}));
    act(() => result.current.setSimulacaoCombate({
      encontro: { ...encontro2024, limiteAtaquesAcao: 2 },
    }));
    const ataque = { nome: 'garras de gato', bonus: 5, dano: '1d4' };
    act(() => result.current.atacarNaSimulacao(ataque));
    act(() => result.current.usarGolpeAtordoanteSimulacao());
    expect(result.current.simulacaoCombate.encontro.efeitosAtordoante[0]).toEqual({
      rodada: 1, atordoou: false, vantagemPendente: true,
    });
    act(() => result.current.atacarNaSimulacao(ataque));
    act(() => result.current.usarGolpeAtordoanteSimulacao());
    const { encontro } = result.current.simulacaoCombate;
    expect(encontro.ataquesAcaoExtras[0].dadosAtaque).toHaveLength(2);
    expect(encontro.efeitosAtordoante[0].vantagemPendente).toBe(false);
    expect(encontro.recursoRajada.saldo).toBe(2);
  } finally {
    rolagem.mockRestore();
  }
});
