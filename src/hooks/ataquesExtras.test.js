import { act, renderHook } from '@testing-library/react';
import useSimulacaoCombate from './useSimulacaoCombate';

jest.mock('../services/api', () => ({ __esModule: true, default: { get: jest.fn() } }));

const mecanica = {
  opcoes: ['poison', 'trip', 'withdraw'],
  derrubar: { condicao: 'Caído', salvaguarda: 'dex', tamanho_maximo: 'Grande', custo_d6_furtivo: 1 },
  custo_dados_furtivo: 1,
};

function montar({ perfil = {}, encontro = {} } = {}) {
  const adversario = { name: 'Alvo', size: 'Medium', attributes: { dex: 10, con: 10 }, saving_throws: {} };

  return {
    edicao2024: true, faseIniciativa: 'jogador', rodada: 1,
    adversario,
    alvos: [{ id: 'a1', nome: 'Alvo', adversario, condicoes: [], pvAdversario: 500, distancia: 1.5 }],
    alvoSelecionadoId: 'a1',
    pvAdversario: 500, caAdversario: 10, pvJogador: 80, caJogador: 15,
    distancia: 1.5, deslocamentoJogador: 9, movimentoRestante: 9,
    limiteAtaquesAcao: 1, condicoesJogador: [],
    mecanicaGolpeArdiloso: mecanica,
    perfilTreino: {
      classes: [{ classeCompendio: 'rogue', nivel: 5 }],
      atributos: { str: 8, dex: 18 }, proficiencia: 3,
      maestrias: ['Adaga'], estiloDuasArmas: false,
      ...perfil,
    },
    ...encontro,
  };
}

const adaga = { nome: 'Adaga', bonus: 20, dano: '1d4+4' };
const desarmado = { nome: 'Ataque Desarmado', bonus: 20, dano: '1d6+4' };

function preparar(opcoes) {
  jest.spyOn(Math, 'random').mockReturnValue(0.7); // d20=15, d6=5, d4=3
  const hook = renderHook(() => useSimulacaoCombate({ ficha: { level: 10, combat: {} }, rascunhoParaTreino: null, id: 'x' }));
  act(() => hook.result.current.setSimulacaoCombate({ encontro: montar(opcoes) }));
  return hook;
}

const enc = hook => hook.result.current.simulacaoCombate.encontro;
const atacar = (hook, ataque, extra = null) =>
  act(() => hook.result.current.atacarNaSimulacao(ataque, false, null, false, false, extra));

afterEach(() => jest.restoreAllMocks());

test('ataque extra com arma leve gasta a ação bônus e não soma o modificador no dano', () => {
  const hook = preparar();
  atacar(hook, adaga);
  expect(enc(hook).ataqueAbertura.leve).toBe(true);

  atacar(hook, adaga, 'leve');

  const e = enc(hook);
  expect(e.ataquesAcaoExtras).toHaveLength(1);
  expect(e.ataquesAcaoExtras[0]).toMatchObject({ extra: 'leve', modificadorDano: 0, dano: 3, acertou: true });
  expect(e.acaoBonusUsada).toBe('ataque-leve');
  expect(e.ataqueLeveExtraUsado).toBe(true);

  atacar(hook, adaga, 'leve');
  expect(enc(hook).ataquesAcaoExtras).toHaveLength(1);
});

test('com Combate com Duas Armas o extra soma o modificador', () => {
  const hook = preparar({ perfil: { estiloDuasArmas: true } });
  atacar(hook, adaga);
  atacar(hook, adaga, 'leve');

  expect(enc(hook).ataquesAcaoExtras[0]).toMatchObject({ modificadorDano: 4, dano: 7 });
});

test('o extra leve exige ter atacado antes com arma leve', () => {
  const hook = preparar();
  atacar(hook, adaga, 'leve');
  expect(enc(hook).ataquesAcaoExtras ?? []).toHaveLength(0);
  expect(enc(hook).pvAdversario).toBe(500);

  const hook2 = preparar();
  atacar(hook2, { nome: 'Espada Longa', bonus: 20, dano: '1d8+4' });
  atacar(hook2, adaga, 'leve');
  expect(enc(hook2).ataquesAcaoExtras ?? []).toHaveLength(0);
});

test('Nick faz o extra dentro da ação Atacar, sem gastar ação bônus nem vaga de ataque', () => {
  const hook = preparar({ encontro: { limiteAtaquesAcao: 2 } });
  atacar(hook, adaga);
  atacar(hook, adaga, 'nick');

  let e = enc(hook);
  expect(e.acaoBonusUsada ?? null).toBeNull();
  expect(e.ataqueLeveExtraUsado).toBe(true);
  expect(e.ataquesAcaoExtras[0].extra).toBe('nick');

  atacar(hook, adaga); // segundo ataque normal do Ataque Extra
  e = enc(hook);
  expect(e.ataquesAcaoExtras).toHaveLength(2);

  atacar(hook, adaga); // já usou os 2 ataques normais
  expect(enc(hook).ataquesAcaoExtras).toHaveLength(2);

  atacar(hook, adaga, 'leve'); // o extra leve já foi gasto no Nick
  expect(enc(hook).ataquesAcaoExtras).toHaveLength(2);
});

test('Nick não funciona sem a maestria da arma', () => {
  const hook = preparar({ perfil: { maestrias: [] } });
  atacar(hook, adaga);
  atacar(hook, adaga, 'nick');

  expect(enc(hook).ataquesAcaoExtras ?? []).toHaveLength(0);
});

test('golpe desarmado bônus do Monge não usa vaga de ataque nem o Foco, e abre o turno', () => {
  const hook = preparar({ perfil: { classes: [{ classeCompendio: 'monk', nivel: 3 }] } });
  atacar(hook, desarmado, 'bonus');

  let e = enc(hook);
  expect(e.ataqueAbertura ?? null).toBeNull();
  expect(e.ataquesAcaoExtras).toHaveLength(1);
  expect(e.ataquesAcaoExtras[0]).toMatchObject({ extra: 'bonus', modificadorDano: 4, dano: 9 });
  expect(e.acaoBonusUsada).toBe('golpe-bonus');

  atacar(hook, desarmado); // o ataque normal do turno continua disponível
  e = enc(hook);
  expect(e.ataqueAbertura).toBeTruthy();

  atacar(hook, desarmado, 'bonus'); // a ação bônus já foi gasta
  expect(enc(hook).ataquesAcaoExtras).toHaveLength(1);
});

test('golpe desarmado bônus exige Monge', () => {
  const hook = preparar();
  atacar(hook, desarmado, 'bonus');

  expect(enc(hook).ataquesAcaoExtras ?? []).toHaveLength(0);
});

test('o extra leve com furtivo passa pela escolha do Golpe Ardiloso sem perder o tipo de extra', () => {
  const hook = preparar({ encontro: { escondido: true, ataqueAbertura: { nome: 'Adaga', leve: true, acertou: false } } });
  atacar(hook, adaga, 'leve');

  expect(enc(hook).golpeArdilosoPendente.extra).toBe('leve');
  expect(enc(hook).ataquesAcaoExtras ?? []).toHaveLength(0);

  act(() => hook.result.current.atacarNaSimulacao(adaga, false, 'retirar'));

  const e = enc(hook);
  expect(e.golpeArdilosoPendente).toBeNull();
  expect(e.ataquesAcaoExtras[0]).toMatchObject({ extra: 'leve', golpeArdiloso: { efeito: 'retirar' } });
  expect(e.acaoBonusUsada).toBe('ataque-leve');
  expect(e.ataqueLeveExtraUsado).toBe(true);
  expect(e.ataquesAcaoExtras[0].dadosFurtivo).toHaveLength(2);
});

test('o extra leve fica disponível de novo na rodada seguinte', () => {
  const hook = preparar({ encontro: {
    faseIniciativa: 'depois',
    iniciativa: [{ id: 'jogador', nome: 'Você' }, { id: 'a1', nome: 'Alvo' }],
    turnosMonstros: [{ alvoId: 'a1' }],
    ataqueLeveExtraUsado: true,
  } });

  act(() => hook.result.current.avancarRodadaSimulacao());

  expect(enc(hook).rodada).toBe(2);
  expect(enc(hook).ataqueLeveExtraUsado).toBe(false);
});

test('Vex: acertar com a espada curta dá vantagem no ataque seguinte (maestria no formato da ficha)', () => {
  const hook = preparar({
    perfil: { classes: [{ classeCompendio: 'fighter', nivel: 5 }], maestrias: ['Adaga [Nick]', 'Espada Curta [Vex]'] },
    encontro: { limiteAtaquesAcao: 2 },
  });
  const espada = { nome: 'Espada curta', arma: 'shortsword', bonus: 20, dano: '1d6+4' };

  atacar(hook, espada);
  expect(enc(hook).ataqueAbertura.dadosAtaque).toHaveLength(1);
  expect(enc(hook).vexPorAlvo.a1).toEqual({ ateRodada: 2 });

  atacar(hook, espada);
  expect(enc(hook).ataquesAcaoExtras[0].dadosAtaque).toHaveLength(2);
});

test('Vex: errar o primeiro golpe não dá vantagem', () => {
  const hook = preparar({
    perfil: { classes: [{ classeCompendio: 'fighter', nivel: 5 }], maestrias: ['Espada Curta [Vex]'] },
    encontro: { limiteAtaquesAcao: 2, caAdversario: 40 },
  });
  const espada = { nome: 'Espada curta', arma: 'shortsword', bonus: 2, dano: '1d6+4' };

  atacar(hook, espada);
  expect(enc(hook).ataqueAbertura.acertou).toBe(false);
  expect(enc(hook).vexPorAlvo).toEqual({});

  atacar(hook, espada);
  expect(enc(hook).ataquesAcaoExtras[0].dadosAtaque).toHaveLength(1);
});

test('Nick lê a maestria no formato da ficha', () => {
  const hook = preparar({ perfil: { maestrias: ['Adaga [Nick]'] } });
  atacar(hook, adaga);
  atacar(hook, adaga, 'nick');

  expect(enc(hook).ataquesAcaoExtras[0]).toMatchObject({ extra: 'nick' });
});
