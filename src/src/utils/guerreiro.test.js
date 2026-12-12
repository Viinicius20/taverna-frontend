import {
  usosDoSurtoDeAcao, usosDoSegundoFolego, acoesDeAtaqueNoTurno, limiteAtaquesDoTurno,
  ataquesNormaisFeitos, encarnacoesNaRodada, podeLiberarEncarnacao, podeSurtoDeAcao,
  aplicarSurtoDeAcao, aplicarSegundoFolego, aplicarMovimentoTatico,
} from './guerreiro';

const surto = { progressao: { 2: '1 uso', 17: '2 usos' } };
const folego2024 = { progressao: { 1: '2 usos', 4: '3 usos', 10: '4 usos' } };

test('usos do Surto de Ação vêm da progressão do compêndio, com padrão se faltar', () => {
  expect(usosDoSurtoDeAcao({ nivelGuerreiro: 1, mecanica: surto })).toBe(0);
  expect(usosDoSurtoDeAcao({ nivelGuerreiro: 2, mecanica: surto })).toBe(1);
  expect(usosDoSurtoDeAcao({ nivelGuerreiro: 16, mecanica: surto })).toBe(1);
  expect(usosDoSurtoDeAcao({ nivelGuerreiro: 17, mecanica: surto })).toBe(2);
  expect(usosDoSurtoDeAcao({ nivelGuerreiro: 5, mecanica: null })).toBe(1);
  expect(usosDoSurtoDeAcao({ nivelGuerreiro: 17, mecanica: null })).toBe(2);
  expect(usosDoSurtoDeAcao({ nivelGuerreiro: 5, mecanica: { progressao: { 2: 'x' } } })).toBe(1);
});

test('usos do Segundo Fôlego: 2024 cresce com o nível, 2014 tem 1', () => {
  expect(usosDoSegundoFolego({ nivelGuerreiro: 1, edicao2024: true, mecanica: folego2024 })).toBe(2);
  expect(usosDoSegundoFolego({ nivelGuerreiro: 4, edicao2024: true, mecanica: folego2024 })).toBe(3);
  expect(usosDoSegundoFolego({ nivelGuerreiro: 10, edicao2024: true, mecanica: folego2024 })).toBe(4);
  expect(usosDoSegundoFolego({ nivelGuerreiro: 5, edicao2024: true, mecanica: null })).toBe(3);
  expect(usosDoSegundoFolego({ nivelGuerreiro: 10, edicao2024: false, mecanica: {} })).toBe(1);
  expect(usosDoSegundoFolego({ nivelGuerreiro: 0, edicao2024: true })).toBe(0);
});

test('o Surto de Ação dobra o limite de ataques do turno', () => {
  expect(acoesDeAtaqueNoTurno({})).toBe(1);
  expect(limiteAtaquesDoTurno({ limiteAtaquesAcao: 2 })).toBe(2);
  expect(limiteAtaquesDoTurno({ limiteAtaquesAcao: 2, surtoNoTurno: true })).toBe(4);
  expect(limiteAtaquesDoTurno({})).toBe(1);
});

test('conta só ataques normais (sem encarnação nem extras)', () => {
  expect(ataquesNormaisFeitos({
    ataqueAbertura: { nome: 'a' },
    ataquesAcaoExtras: [{ nome: 'b' }, { encarnacao: true }, { extra: 'leve' }],
  })).toBe(2);
  expect(ataquesNormaisFeitos({})).toBe(0);
});

test('Liberar Encarnação vale uma vez por ação Atacar', () => {
  const base = { usosEncarnacao: 3, limiteAtaquesAcao: 2, ataqueAbertura: { nome: 'a' } };

  expect(podeLiberarEncarnacao({ ...base, ataqueAbertura: null })).toBe(false);
  expect(podeLiberarEncarnacao(base)).toBe(true);
  expect(podeLiberarEncarnacao({ ...base, encarnacoesNaRodada: 1 })).toBe(false);
  expect(podeLiberarEncarnacao({ ...base, encarnacaoUsadaNaRodada: true })).toBe(false);
  expect(podeLiberarEncarnacao({ ...base, usosEncarnacao: 0 })).toBe(false);
});

test('com Surto, a segunda Encarnação só vem depois de atacar na segunda ação', () => {
  const base = {
    usosEncarnacao: 3, limiteAtaquesAcao: 2, surtoNoTurno: true, encarnacoesNaRodada: 1,
    ataqueAbertura: { nome: 'a' }, ataquesAcaoExtras: [{ nome: 'b' }, { encarnacao: true }],
  };

  expect(podeLiberarEncarnacao(base)).toBe(false);
  expect(podeLiberarEncarnacao({ ...base, ataquesAcaoExtras: [...base.ataquesAcaoExtras, { nome: 'c' }] })).toBe(true);
  expect(podeLiberarEncarnacao({ ...base, encarnacoesNaRodada: 2, ataquesAcaoExtras: [{ nome: 'b' }, { nome: 'c' }, { nome: 'd' }] })).toBe(false);
  expect(encarnacoesNaRodada({})).toBe(0);
  expect(encarnacoesNaRodada({ encarnacaoUsadaNaRodada: true })).toBe(1);
});

const turno = { faseIniciativa: 'jogador', pvJogador: 40, pvAdversario: 50, usosSurto: 1 };

test('Surto de Ação: só uma vez por turno, gastando um uso', () => {
  expect(podeSurtoDeAcao(turno)).toBe(true);

  const depois = aplicarSurtoDeAcao(turno);
  expect(depois).toMatchObject({ surtoNoTurno: true, usosSurto: 0 });
  expect(aplicarSurtoDeAcao(depois)).toBeNull();
  expect(aplicarSurtoDeAcao({ ...turno, usosSurto: 0 })).toBeNull();
  expect(aplicarSurtoDeAcao({ ...turno, faseIniciativa: 'depois' })).toBeNull();
  expect(aplicarSurtoDeAcao({ ...turno, golpeArdilosoPendente: {} })).toBeNull();
  expect(aplicarSurtoDeAcao({ ...turno, usosSurto: 2, surtoNoTurno: true })).toBeNull();
});

test('Surto de Ação devolve a ação gasta na teia e reabre a Encarnação', () => {
  const depois = aplicarSurtoDeAcao({ ...turno, acaoGastaNaTeia: true, encarnacoesNaRodada: 1, encarnacaoUsadaNaRodada: true });

  expect(depois.acaoGastaNaTeia).toBe(false);
  expect(depois.encarnacaoUsadaNaRodada).toBe(false);
});

const lutador = {
  faseIniciativa: 'jogador', pvJogador: 20, pvAdversario: 50, pvJogadorInicial: 60,
  usosSegundoFolego: 2, edicao2024: true, deslocamentoJogador: 9,
  perfilTreino: { classes: [{ classeCompendio: 'fighter', nivel: 5 }] },
};

test('Segundo Fôlego cura 1d10 + nível, gasta ação bônus e um uso', () => {
  const depois = aplicarSegundoFolego(lutador, () => 8);

  expect(depois).toMatchObject({
    pvJogador: 33, usosSegundoFolego: 1, acaoBonusUsada: 'segundo-folego',
    registroSegundoFolego: { dado: 8, nivel: 5, cura: 13, antes: 20, depois: 33 },
  });
  expect(aplicarSegundoFolego(depois, () => 8)).toBeNull();
});

test('Segundo Fôlego não passa dos PV do começo do treino', () => {
  const depois = aplicarSegundoFolego({ ...lutador, pvJogador: 55 }, () => 10);

  expect(depois.pvJogador).toBe(60);
  expect(depois.registroSegundoFolego.cura).toBe(15);
});

test('Segundo Fôlego recusa sem usos ou com a ação bônus gasta', () => {
  expect(aplicarSegundoFolego({ ...lutador, usosSegundoFolego: 0 }, () => 5)).toBeNull();
  expect(aplicarSegundoFolego({ ...lutador, acaoBonusUsada: 'rajada' }, () => 5)).toBeNull();
  expect(aplicarSegundoFolego({ ...lutador, faseIniciativa: 'depois' }, () => 5)).toBeNull();
});

test('Movimento Tático (2024, nível 5): metade do deslocamento depois do Segundo Fôlego', () => {
  expect(aplicarSegundoFolego(lutador, () => 5).movimentoTaticoPendente).toEqual({ metros: 4.5 });
  expect(aplicarSegundoFolego({ ...lutador, edicao2024: false }, () => 5).movimentoTaticoPendente).toBeNull();
  expect(aplicarSegundoFolego({
    ...lutador, perfilTreino: { classes: [{ classeCompendio: 'fighter', nivel: 4 }] },
  }, () => 5).movimentoTaticoPendente).toBeNull();
  expect(aplicarSegundoFolego({ ...lutador, teiaAtiva: true }, () => 5).movimentoTaticoPendente).toBeNull();
});

test('Movimento Tático anda sem gastar o movimento do turno e respeita os limites', () => {
  const pendente = { movimentoTaticoPendente: { metros: 4.5 }, distancia: 6, movimentoRestante: 9 };

  expect(aplicarMovimentoTatico(pendente, 'afastar', '3')).toMatchObject({
    distancia: 9, movimentoRestante: 9, movimentoTaticoPendente: null, moveuNesteTurno: true,
  });
  expect(aplicarMovimentoTatico(pendente, 'aproximar', '4,5')).toMatchObject({ distancia: 1.5 });
  expect(aplicarMovimentoTatico(pendente, 'aproximar', '5')).toBeNull();
  expect(aplicarMovimentoTatico({ ...pendente, distancia: 3 }, 'aproximar', '3')).toBeNull();
  expect(aplicarMovimentoTatico(pendente, 'afastar', '9')).toBeNull();
  expect(aplicarMovimentoTatico(pendente, 'afastar', 'abc')).toBeNull();
  expect(aplicarMovimentoTatico(pendente, 'pular', '2')).toBeNull();
  expect(aplicarMovimentoTatico(pendente, 'ficar')).toMatchObject({ distancia: 6, movimentoTaticoPendente: null });
  expect(aplicarMovimentoTatico({ distancia: 6 }, 'afastar', '2')).toBeNull();
});
