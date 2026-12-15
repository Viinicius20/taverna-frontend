import {
  simularLuta, simularLutas, resumirLutas, rotuloDoBuild, criarDadoComSemente,
  habilidadesForaDoLote,
} from './simuladorLote';

function adversarioDe({ nome = 'Goblin', acao = '+4 para acertar, alcance 1,5 m, 1d6+2 de dano cortante', ...extra } = {}) {
  return {
    id: nome, name: nome, size: 'Small', speed: '9 m',
    attributes: { dex: 14, con: 10 }, saving_throws: {},
    actions: [{ name: 'Ataque', description: acao }],
    ...extra,
  };
}

function montar({ perfil = {}, pv = 40, ca = 13, adversario = adversarioDe(), ...extra } = {}) {
  return {
    edicao2024: true,
    adversario,
    alvos: [{ id: 'a1', nome: adversario.name, adversario, condicoes: [], pvAdversario: pv, caAdversario: ca, distancia: 3 }],
    alvoSelecionadoId: 'a1', pvAdversario: pv, caAdversario: ca,
    pvJogador: 50, pvJogadorInicial: 50, caJogador: 16,
    distancia: 3, deslocamentoJogador: 9, movimentoRestante: 9,
    limiteAtaquesAcao: 2, condicoesJogador: [], salvaguardasTreino: { con: 3 },
    usosSurto: 0, usosSegundoFolego: 0,
    perfilTreino: {
      classes: [{ classeCompendio: 'fighter', nivel: 5 }],
      atributos: { str: 16, dex: 12, con: 14, wis: 10 }, proficiencia: 3, maestrias: [], magias: [],
      ...perfil,
    },
    ...extra,
  };
}

const espada = { nome: 'Espada Longa', bonus: 7, dano: '1d8+4', alcanceTipo: 'corpo a corpo' };
const garras = { nome: 'Ataque Desarmado', bonus: 7, dano: '1d6+4', alcanceTipo: 'corpo a corpo' };

const lutar = (opcoes, ataques = [espada], quantidade = 150, semente = 7) => simularLutas({
  encontroBase: montar(opcoes), ataques, quantidade, rolarDado: criarDadoComSemente(semente),
});

test('o dado com semente é repetível e fica dentro da faixa', () => {
  const a = criarDadoComSemente(1);
  const b = criarDadoComSemente(1);
  const sequenciaA = Array.from({ length: 50 }, () => a(20));

  expect(sequenciaA).toEqual(Array.from({ length: 50 }, () => b(20)));
  expect(Math.min(...sequenciaA)).toBeGreaterThanOrEqual(1);
  expect(Math.max(...sequenciaA)).toBeLessThanOrEqual(20);
  expect(new Set(sequenciaA).size).toBeGreaterThan(8);
});

test('uma luta termina com um resultado válido e números coerentes', () => {
  const luta = simularLuta({
    encontroBase: montar(), ataques: [espada], rolarDado: criarDadoComSemente(3),
  });

  expect(['vitoria', 'derrota', 'empate']).toContain(luta.resultado);
  expect(luta.rodadas).toBeGreaterThanOrEqual(1);
  expect(luta.danoCausado).toBeGreaterThan(0);
  expect(luta.danoCausado).toBeLessThanOrEqual(40);
  expect(luta.pvFinalJogador).toBeLessThanOrEqual(50);
});

test('não altera o encontro base e repete com a mesma semente', () => {
  const base = montar();
  const copia = JSON.stringify(base);
  const primeira = simularLutas({ encontroBase: base, ataques: [espada], quantidade: 20, rolarDado: criarDadoComSemente(9) });
  const segunda = simularLutas({ encontroBase: base, ataques: [espada], quantidade: 20, rolarDado: criarDadoComSemente(9) });

  expect(JSON.stringify(base)).toBe(copia);
  expect(primeira.resumo).toEqual(segunda.resumo);
});

test('Guerreiro 5 contra um goblin vence quase sempre e leva poucas rodadas', () => {
  const { resumo } = lutar();

  expect(resumo.lutas).toBe(150);
  expect(resumo.vitorias + resumo.derrotas + resumo.empates).toBe(150);
  expect(resumo.taxaDeVitoria).toBeGreaterThan(0.9);
  expect(resumo.rodadasMedias).toBeLessThan(6);
  expect(resumo.dprMedio).toBeGreaterThan(5);
  expect(Number.isFinite(resumo.pvFinalMedioNasVitorias)).toBe(true);
});

test('o Surto de Ação reduz as rodadas e aumenta o dano por rodada', () => {
  const sem = lutar({ pv: 60, adversario: adversarioDe({ acao: '+3 para acertar, alcance 1,5 m, 1d6 de dano cortante' }) }).resumo;
  const com = lutar({ pv: 60, usosSurto: 1, adversario: adversarioDe({ acao: '+3 para acertar, alcance 1,5 m, 1d6 de dano cortante' }) }).resumo;

  expect(com.rodadasMedias).toBeLessThan(sem.rodadasMedias);
  expect(com.dprMedio).toBeGreaterThan(sem.dprMedio);
});

test('um adversário fraco demais de acertar dá empate no limite de rodadas', () => {
  const { resumo } = simularLutas({
    encontroBase: montar({ pv: 5000, ca: 40 }), ataques: [espada], quantidade: 5,
    rolarDado: criarDadoComSemente(5), maxRodadas: 4,
  });

  expect(resumo.empates).toBe(5);
  expect(resumo.taxaDeVitoria).toBe(0);
  expect(resumo.rodadasMedias).toBe(4);
});

test('um adversário muito mais forte derrota o jogador', () => {
  const forte = adversarioDe({ nome: 'Ogro', acao: '+9 para acertar, alcance 3 m, 4d12+8 de dano contundente' });
  const { resumo } = lutar({ pv: 400, ca: 17, adversario: forte }, [espada], 60);

  expect(resumo.derrotas).toBeGreaterThan(50);
  expect(resumo.taxaDeVitoria).toBeLessThan(0.1);
});

test('Ladino com Mira Firme (2024) causa Ataque Furtivo sem precisar se esconder', () => {
  const adaga = { nome: 'Adaga', bonus: 7, dano: '1d4+4', alcanceTipo: 'corpo a corpo' };
  const base = montar({ perfil: { classes: [{ classeCompendio: 'rogue', nivel: 5 }], atributos: { dex: 18, str: 8, con: 12, wis: 10 } }, limiteAtaquesAcao: 1 });
  const ladino = simularLutas({ encontroBase: { ...base, mecanicaGolpeArdiloso: undefined }, ataques: [adaga], quantidade: 100, rolarDado: criarDadoComSemente(11) });
  const guerreiro = simularLutas({ encontroBase: montar({ perfil: { classes: [{ classeCompendio: 'rogue', nivel: 1 }], atributos: { dex: 18, str: 8, con: 12, wis: 10 } }, limiteAtaquesAcao: 1 }), ataques: [adaga], quantidade: 100, rolarDado: criarDadoComSemente(11) });

  expect(ladino.resumo.dprMedio).toBeGreaterThan(guerreiro.resumo.dprMedio + 3);
});

test('Monge usa Rajada e Atordoante sem travar e termina todas as lutas', () => {
  const monge = montar({
    perfil: { classes: [{ classeCompendio: 'monk', nivel: 5 }], atributos: { dex: 18, wis: 16, con: 14, str: 10 } },
    recursoRajada: { nome: 'Foco', saldo: 5 },
  });
  const { resumo } = simularLutas({ encontroBase: monge, ataques: [garras], quantidade: 60, rolarDado: criarDadoComSemente(4) });

  expect(resumo.lutas).toBe(60);
  expect(resumo.taxaDeVitoria).toBeGreaterThan(0.8);
  expect(Number.isFinite(resumo.dprMedio)).toBe(true);
});

test('o Segundo Fôlego ajuda o Guerreiro quando a vida está baixa', () => {
  const dura = adversarioDe({ nome: 'Brutamontes', acao: '+6 para acertar, alcance 1,5 m, 2d8+4 de dano contundente' });
  const sem = lutar({ pv: 90, ca: 15, adversario: dura }, [espada], 150, 21).resumo;
  const com = lutar({ pv: 90, ca: 15, adversario: dura, usosSegundoFolego: 3 }, [espada], 150, 21).resumo;

  expect(com.taxaDeVitoria).toBeGreaterThanOrEqual(sem.taxaDeVitoria);
});

test('dois adversários: o jogador muda de alvo e vence', () => {
  const goblin = adversarioDe({ nome: 'Goblin' });
  const base = montar({ pv: 12, adversario: goblin });
  const outro = { id: 'a2', nome: 'Goblin B', adversario: adversarioDe({ nome: 'Goblin B' }), condicoes: [], pvAdversario: 12, caAdversario: 13, distancia: 3 };
  const encontroBase = { ...base, alvos: [...base.alvos, outro] };
  const { resumo } = simularLutas({ encontroBase, ataques: [espada], quantidade: 60, rolarDado: criarDadoComSemente(13) });

  expect(resumo.taxaDeVitoria).toBeGreaterThan(0.9);
});

test('adversário com veneno não prende o lote', () => {
  const aranha = adversarioDe({
    nome: 'Aranha', acao: '+5 para acertar, alcance 1,5 m, 1d8+3 de dano perfurante mais 2d8 de veneno (Sal CON CD 11 para metade)',
  });
  const { resumo } = lutar({ pv: 50, adversario: aranha }, [espada], 60, 17);

  expect(resumo.lutas).toBe(60);
  expect(resumo.vitorias + resumo.derrotas + resumo.empates).toBe(60);
});

test('resumo de uma lista vazia não gera NaN', () => {
  const vazio = resumirLutas([]);

  expect(vazio).toMatchObject({ lutas: 0, taxaDeVitoria: 0, rodadasMedias: 0, dprMedio: 0 });
});

test('rótulo do build e avisos do que o lote não simula', () => {
  const base = montar({ perfil: {
    classes: [{ classeCompendio: 'fighter', nivel: 5 }, { classeCompendio: 'rogue', nivel: 3 }],
    magias: ['Hex', 'Passo Nebuloso'],
  } });

  expect(rotuloDoBuild(base)).toBe('Guerreiro 5 / Ladino 3');
  expect(habilidadesForaDoLote({ ...base, usosEncarnacao: 2, furtividadePendente: true })).toEqual([
    'Hex', 'Passo Nebuloso', 'Eco do Cavaleiro do Eco', 'Furtividade inicial (a luta começa sem se esconder)',
  ]);
  expect(habilidadesForaDoLote(montar())).toEqual([]);
  expect(simularLutas({ encontroBase: base, ataques: [espada], quantidade: 3, rolarDado: criarDadoComSemente(1) }).avisos)
    .toEqual(['Hex', 'Passo Nebuloso']);
});
