import { act, renderHook } from '@testing-library/react';
import useSimulacaoCombate from './useSimulacaoCombate';

jest.mock('../services/api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));

function montar({ perfil = {}, ...extra } = {}) {
  const adversario = {
    id: 'm1', name: 'Alvo', size: 'Medium', speed: '9 m',
    attributes: { dex: 10, con: 10 }, saving_throws: {},
    actions: [{ name: 'Mordida', description: '+5 para acertar, alcance 1,5 m, 1d8+3 de dano perfurante' }],
  };

  return {
    edicao2024: true, faseIniciativa: 'jogador', rodada: 1, adversario,
    iniciativa: [{ id: 'jogador', nome: 'Você' }, { id: 'a1', nome: 'Alvo' }],
    alvos: [{ id: 'a1', nome: 'Alvo', adversario, condicoes: [], pvAdversario: 300, distancia: 1.5 }],
    alvoSelecionadoId: 'a1', pvAdversario: 300, caAdversario: 10,
    pvJogador: 60, pvJogadorInicial: 60, caJogador: 14,
    distancia: 1.5, deslocamentoJogador: 9, movimentoRestante: 9,
    limiteAtaquesAcao: 2, condicoesJogador: [],
    recursoRajada: { nome: 'Foco', saldo: 5 },
    perfilTreino: {
      classes: [{ classeCompendio: 'monk', nivel: 5 }, { classeCompendio: 'rogue', nivel: 3 }],
      atributos: { str: 10, dex: 18, wis: 16, con: 14 }, proficiencia: 3, maestrias: [],
      ...perfil,
    },
    ...extra,
  };
}

const garras = { nome: 'Garras de gato', bonus: 20, dano: '1d6+4', alcanceTipo: 'corpo a corpo' };

function preparar(opcoes) {
  jest.spyOn(Math, 'random').mockReturnValue(0.7);
  const hook = renderHook(() => useSimulacaoCombate({ ficha: { level: 8, combat: {} }, rascunhoParaTreino: null, id: 'x' }));
  act(() => hook.result.current.setSimulacaoCombate({ encontro: montar(opcoes) }));
  return hook;
}

const enc = hook => hook.result.current.simulacaoCombate.encontro;
const f = hook => hook.result.current;

afterEach(() => jest.restoreAllMocks());

test('Rajada: gasta 1 de Foco, abre 2 golpes e bloqueia a ação bônus', () => {
  const hook = preparar();
  act(() => f(hook).ativarRajadaSimulacao());

  expect(enc(hook)).toMatchObject({
    recursoRajada: { nome: 'Foco', saldo: 4 }, rajadaUsada: true,
    golpesRajadaRestantes: 2, acaoBonusUsada: 'rajada',
  });

  act(() => f(hook).ativarRajadaSimulacao());
  expect(enc(hook).recursoRajada.saldo).toBe(4);
});

test('Rajada em 2014 exige ter atacado antes', () => {
  const hook = preparar({ edicao2024: false });
  act(() => f(hook).ativarRajadaSimulacao());
  expect(enc(hook).rajadaUsada ?? false).toBe(false);

  act(() => f(hook).atacarNaSimulacao(garras));
  act(() => f(hook).ativarRajadaSimulacao());
  expect(enc(hook).rajadaUsada).toBe(true);
});

test('Mira Firme: ação bônus, trava o movimento e dá vantagem pendente', () => {
  const hook = preparar();
  act(() => f(hook).usarMiraFirmeSimulacao());

  expect(enc(hook)).toMatchObject({ acaoBonusUsada: 'mira-firme', miraFirmePendente: true, movimentoRestante: 0 });

  const outro = preparar({ moveuNesteTurno: true });
  act(() => f(outro).usarMiraFirmeSimulacao());
  expect(enc(outro).miraFirmePendente ?? false).toBe(false);
});

test('Golpe Atordoante 2024: gasta Foco, marca o golpe e registra o efeito no alvo', () => {
  const hook = preparar();
  act(() => f(hook).atacarNaSimulacao(garras));
  act(() => f(hook).usarGolpeAtordoanteSimulacao());

  const e = enc(hook);
  expect(e.recursoRajada.saldo).toBe(4);
  expect(e.golpeAtordoanteUsado).toBe(true);
  expect(e.ataqueAbertura.golpeAtordoante).toMatchObject({ cd: 14 });
  expect(e.ultimoAtordoamento).toMatchObject({ cd: 14 });
  expect(e.efeitosAtordoante.a1).toMatchObject({ rodada: 1 });

  act(() => f(hook).usarGolpeAtordoanteSimulacao());
  expect(enc(hook).recursoRajada.saldo).toBe(4);
});

test('Golpe Atordoante 2014: atordoa até a rodada seguinte quando o alvo falha na CON', () => {
  jest.spyOn(Math, 'random').mockReturnValueOnce(0.99).mockReturnValue(0.0);
  const hook = renderHook(() => useSimulacaoCombate({ ficha: { level: 8, combat: {} }, rascunhoParaTreino: null, id: 'x' }));
  act(() => hook.result.current.setSimulacaoCombate({ encontro: montar({ edicao2024: false }) }));
  act(() => hook.result.current.atacarNaSimulacao(garras));
  act(() => hook.result.current.usarGolpeAtordoanteSimulacao());

  expect(enc(hook).ultimoAtordoamento.atordoou).toBe(true);
  expect(enc(hook).atordoadoAteRodada).toBe(2);
  expect(enc(hook).efeitosAtordoante ?? {}).toEqual({});
});

test('Golpe Atordoante recusa dados inválidos da ficha', () => {
  const hook = preparar({ perfil: { atributos: { dex: 18 } } });
  act(() => f(hook).atacarNaSimulacao(garras));
  act(() => f(hook).usarGolpeAtordoanteSimulacao());

  expect(hook.result.current.simulacaoCombate.erroInicio).toMatch(/Sabedoria/);
  expect(enc(hook).recursoRajada.saldo).toBe(5);
});

test('turno do monstro: ataca, registra e aplica o dano', async () => {
  const hook = preparar({ faseIniciativa: 'depois' });
  await act(async () => { await f(hook).resolverTurnoMonstro(); });

  const turno = enc(hook).turnoMonstro;
  expect(turno).toMatchObject({ nome: 'Mordida', alvoId: 'a1', origemEscolha: 'unica-opcao' });
  expect(typeof turno.acertou).toBe('boolean');
  expect(enc(hook).pvJogador).toBeLessThanOrEqual(60);
});

test('turno do monstro: perde o turno surpreso na rodada 1 (2014)', async () => {
  const hook = preparar({ faseIniciativa: 'depois', edicao2024: false, adversarioSurpreso: true });
  await act(async () => { await f(hook).resolverTurnoMonstro(); });

  expect(enc(hook).turnoMonstro.mensagem).toMatch(/surpresa/);
  expect(enc(hook).pvJogador).toBe(60);
});

test('turno do monstro: atordoado não age; sem ataque ao alcance só se move', async () => {
  const atordoado = preparar({ faseIniciativa: 'depois' });
  act(() => f(atordoado).setSimulacaoCombate(atual => ({
    ...atual,
    encontro: { ...atual.encontro, efeitosAtordoante: { a1: { rodada: 1, atordoou: true } } },
  })));
  await act(async () => { await f(atordoado).resolverTurnoMonstro(); });
  expect(enc(atordoado).turnoMonstro.mensagem).toMatch(/atordoado/);

  const longe = preparar({ faseIniciativa: 'depois', distancia: 30 });
  act(() => f(longe).setSimulacaoCombate(atual => ({
    ...atual,
    encontro: {
      ...atual.encontro,
      alvos: atual.encontro.alvos.map(a => ({ ...a, distancia: 30 })),
    },
  })));
  await act(async () => { await f(longe).resolverTurnoMonstro(); });
  expect(enc(longe).turnoMonstro.mensagem).toMatch(/fora do alcance/);
  expect(enc(longe).distancia).toBe(21);
});

test('iniciativa, começo de turno e avanço de rodada', async () => {
  const hook = preparar({ iniciativa: undefined, faseIniciativa: undefined });
  act(() => f(hook).rolarIniciativaTreino(4));

  expect(enc(hook).iniciativa).toHaveLength(2);
  expect(['jogador', 'antes']).toContain(enc(hook).faseIniciativa);
  expect(enc(hook).iniciativa[0].total).toBeGreaterThanOrEqual(enc(hook).iniciativa[1].total);

  act(() => f(hook).rolarIniciativaTreino(4));
  expect(enc(hook).iniciativa).toHaveLength(2);
});

test('selecionar alvo e mover o jogador', () => {
  const hook = preparar({ distancia: 6 });
  act(() => f(hook).moverJogadorNoTreino('aproximar', '3'));
  expect(enc(hook)).toMatchObject({ distancia: 3, movimentoRestante: 6, moveuNesteTurno: true });

  act(() => f(hook).moverJogadorNoTreino('aproximar', '4'));
  expect(enc(hook).distancia).toBe(3);
  act(() => f(hook).moverJogadorNoTreino('voar', '1'));
  expect(enc(hook).distancia).toBe(3);

  act(() => f(hook).selecionarAlvoTreino('inexistente'));
  expect(enc(hook).alvoSelecionadoId).toBe('a1');
});

test('veneno do monstro: salvaguarda de CON do jogador', () => {
  const hook = preparar({
    salvaguardasTreino: { con: 4 },
    faseIniciativa: 'depois',
    turnoMonstro: { alvoId: 'a1', critico: false, venenoPendente: { quantidade: 2, faces: 8, cd: 11 } },
  });
  act(() => f(hook).rolarVenenoSimulacao());

  const turno = enc(hook).turnoMonstro;
  expect(turno.venenoPendente).toBeNull();
  expect(turno.resultadoVeneno).toMatchObject({ bonus: 4, cd: 11, passou: true });
  expect(enc(hook).pvJogador).toBeLessThan(60);
});

test('veneno sem bônus de CON na ficha pede o preenchimento', () => {
  const hook = preparar({
    faseIniciativa: 'depois', salvaguardasTreino: {},
    turnoMonstro: { alvoId: 'a1', venenoPendente: { quantidade: 1, faces: 6, cd: 10 } },
  });
  act(() => f(hook).rolarVenenoSimulacao());

  expect(hook.result.current.simulacaoCombate.erroInicio).toMatch(/CON/);
  expect(enc(hook).turnoMonstro.venenoPendente).toBeTruthy();
});
