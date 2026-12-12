import { act, renderHook } from '@testing-library/react';
import useSimulacaoCombate from './useSimulacaoCombate';
import {
  aplicarSurtoDeAcao, aplicarSegundoFolego, aplicarMovimentoTatico,
} from '../utils/guerreiro';

jest.mock('../services/api', () => ({ __esModule: true, default: { get: jest.fn() } }));

function montar({ perfil = {}, encontro = {} } = {}) {
  const adversario = { name: 'Alvo', size: 'Medium', attributes: { dex: 10, con: 10 }, saving_throws: {} };

  return {
    edicao2024: true, faseIniciativa: 'jogador', rodada: 1,
    adversario,
    alvos: [{ id: 'a1', nome: 'Alvo', adversario, condicoes: [], pvAdversario: 900, distancia: 1.5 }],
    alvoSelecionadoId: 'a1',
    pvAdversario: 900, caAdversario: 10, pvJogador: 20, pvJogadorInicial: 60, caJogador: 15,
    distancia: 1.5, deslocamentoJogador: 9, movimentoRestante: 9,
    limiteAtaquesAcao: 2, condicoesJogador: [],
    usosSurto: 1, usosSegundoFolego: 2,
    perfilTreino: {
      classes: [{ classeCompendio: 'fighter', nivel: 5 }],
      atributos: { str: 16, dex: 12 }, proficiencia: 3, maestrias: [], estiloDuasArmas: false,
      ...perfil,
    },
    ...encontro,
  };
}

const espada = { nome: 'Espada Longa', bonus: 20, dano: '1d8+3', alcanceTipo: 'corpo a corpo' };

function preparar(opcoes) {
  jest.spyOn(Math, 'random').mockReturnValue(0.7); // d20=15, d10=8, d8=6
  const hook = renderHook(() => useSimulacaoCombate({ ficha: { level: 10, combat: {} }, rascunhoParaTreino: null, id: 'x' }));
  act(() => hook.result.current.setSimulacaoCombate({ encontro: montar(opcoes) }));
  return hook;
}

const enc = hook => hook.result.current.simulacaoCombate.encontro;
const atacar = hook => act(() => hook.result.current.atacarNaSimulacao(espada));
const encarnar = hook => act(() => hook.result.current.atacarNaSimulacao(espada, false, null, true, true));
const aplicar = (hook, transformar) => act(() => hook.result.current.setSimulacaoCombate(atual => {
  const proximo = transformar(atual.encontro);
  return proximo ? { ...atual, encontro: proximo } : atual;
}));
const totalDeAtaques = hook => Number(Boolean(enc(hook).ataqueAbertura)) +
  (enc(hook).ataquesAcaoExtras ?? []).filter(golpe => !golpe.encarnacao && !golpe.extra).length;

afterEach(() => jest.restoreAllMocks());

test('sem Surto o Guerreiro 5 faz só 2 ataques; com Surto faz 4', () => {
  const hook = preparar();
  atacar(hook); atacar(hook); atacar(hook);
  expect(totalDeAtaques(hook)).toBe(2);

  aplicar(hook, aplicarSurtoDeAcao);
  expect(enc(hook)).toMatchObject({ surtoNoTurno: true, usosSurto: 0 });

  atacar(hook); atacar(hook); atacar(hook);
  expect(totalDeAtaques(hook)).toBe(4);
});

test('o Surto pode ser usado antes dos ataques', () => {
  const hook = preparar();
  aplicar(hook, aplicarSurtoDeAcao);
  atacar(hook); atacar(hook); atacar(hook); atacar(hook); atacar(hook);

  expect(totalDeAtaques(hook)).toBe(4);
});

test('Liberar Encarnação: uma por ação Atacar, e a segunda só depois do Surto e de atacar de novo', () => {
  const hook = preparar({ encontro: {
    usosEncarnacao: 3,
    ecoCavaleiro: { alvoReferenciaId: 'a1', rodadaManifestacao: 1, distanciaJogadorAoAlvo: 1.5, distanciaInicialDoAlvo: 1.5 },
  } });
  const encarnacoes = () => (enc(hook).ataquesAcaoExtras ?? []).filter(golpe => golpe.encarnacao).length;

  encarnar(hook); // sem ataque antes: recusa
  expect(encarnacoes()).toBe(0);

  atacar(hook);
  encarnar(hook);
  expect(encarnacoes()).toBe(1);
  expect(enc(hook)).toMatchObject({ usosEncarnacao: 2, encarnacaoUsadaNaRodada: true });
  expect(totalDeAtaques(hook)).toBe(1); // a Encarnação não ocupa vaga

  encarnar(hook); // ainda é a mesma ação Atacar
  expect(encarnacoes()).toBe(1);

  atacar(hook); // 2º ataque normal da ação
  aplicar(hook, aplicarSurtoDeAcao);
  expect(enc(hook).encarnacaoUsadaNaRodada).toBe(false);

  encarnar(hook); // a 2ª ação ainda não atacou
  expect(encarnacoes()).toBe(1);

  atacar(hook); // 1º ataque da 2ª ação
  encarnar(hook);
  expect(encarnacoes()).toBe(2);
  expect(enc(hook)).toMatchObject({ usosEncarnacao: 1, encarnacaoUsadaNaRodada: true });

  encarnar(hook); // só duas ações Atacar
  expect(encarnacoes()).toBe(2);
});

test('Liberar Encarnação sem Surto continua valendo uma vez por turno', () => {
  const hook = preparar({ encontro: {
    usosEncarnacao: 3,
    ecoCavaleiro: { alvoReferenciaId: 'a1', rodadaManifestacao: 1, distanciaJogadorAoAlvo: 1.5, distanciaInicialDoAlvo: 1.5 },
  } });

  atacar(hook); atacar(hook);
  encarnar(hook); encarnar(hook);

  expect((enc(hook).ataquesAcaoExtras ?? []).filter(golpe => golpe.encarnacao)).toHaveLength(1);
  expect(enc(hook).usosEncarnacao).toBe(2);
});

test('Segundo Fôlego cura, gasta a ação bônus e oferece o Movimento Tático', () => {
  const hook = preparar();
  aplicar(hook, e => aplicarSegundoFolego(e, faces => 1 + Math.floor(Math.random() * faces)));

  expect(enc(hook)).toMatchObject({
    pvJogador: 33, usosSegundoFolego: 1, acaoBonusUsada: 'segundo-folego',
    movimentoTaticoPendente: { metros: 4.5 },
  });

  aplicar(hook, e => aplicarMovimentoTatico(e, 'afastar', '4.5'));
  expect(enc(hook)).toMatchObject({ distancia: 6, movimentoRestante: 9, movimentoTaticoPendente: null });

  atacar(hook); // e ainda dá pra atacar de 6 m? a espada é corpo a corpo: não alcança
  expect(enc(hook).ataqueAbertura ?? null).toBeNull();
});

test('o Surto, a Encarnação e o Movimento Tático zeram na rodada seguinte, mas os usos ficam', () => {
  const hook = preparar({ encontro: {
    faseIniciativa: 'depois', iniciativa: [{ id: 'jogador', nome: 'Você' }, { id: 'a1', nome: 'Alvo' }],
    turnosMonstros: [{ alvoId: 'a1' }],
    usosSurto: 0, surtoNoTurno: true, encarnacoesNaRodada: 2, encarnacaoUsadaNaRodada: true,
    movimentoTaticoPendente: { metros: 4.5 },
  } });

  act(() => hook.result.current.avancarRodadaSimulacao());

  expect(enc(hook)).toMatchObject({
    rodada: 2, surtoNoTurno: false, encarnacoesNaRodada: 0, encarnacaoUsadaNaRodada: false,
    movimentoTaticoPendente: null, usosSurto: 0, usosSegundoFolego: 2,
  });
});

test('encerrar o turno descarta o Movimento Tático não usado', () => {
  const hook = preparar({ encontro: { movimentoTaticoPendente: { metros: 4.5 } } });
  act(() => hook.result.current.encerrarTurnoJogadorTreino());

  expect(enc(hook).movimentoTaticoPendente).toBeNull();
});

test('o Ataque Furtivo continua sendo de uma vez por turno mesmo com Surto', () => {
  const hook = preparar({
    perfil: { classes: [{ classeCompendio: 'fighter', nivel: 2 }, { classeCompendio: 'rogue', nivel: 3 }] },
    encontro: { escondido: true, limiteAtaquesAcao: 1 },
  });
  const furtivo = { ...espada, nome: 'Adaga', dano: '1d4+3' };

  act(() => hook.result.current.atacarNaSimulacao(furtivo));
  expect(enc(hook).ataqueAbertura.danoFurtivo).toBeGreaterThan(0);

  aplicar(hook, aplicarSurtoDeAcao);
  act(() => hook.result.current.atacarNaSimulacao(furtivo));
  expect(enc(hook).ataquesAcaoExtras[0].danoFurtivo).toBe(0);
});
