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
