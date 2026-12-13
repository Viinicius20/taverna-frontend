import { resolverAtaqueJogador } from './motorCombate';

const mecanicaArdilosa = {
  opcoes: ['poison', 'trip', 'withdraw'],
  derrubar: { condicao: 'Caído', salvaguarda: 'dex', tamanho_maximo: 'Grande', custo_d6_furtivo: 1 },
  custo_dados_furtivo: 1,
};

function montar({ perfil = {}, ...extra } = {}) {
  const adversario = { name: 'Alvo', size: 'Medium', attributes: { dex: 10, con: 10 }, saving_throws: {} };

  return {
    edicao2024: true, faseIniciativa: 'jogador', rodada: 1, adversario,
    alvos: [{ id: 'a1', nome: 'Alvo', adversario, condicoes: [], pvAdversario: 100, distancia: 1.5 }],
    alvoSelecionadoId: 'a1', pvAdversario: 100, caAdversario: 12, pvJogador: 50,
    distancia: 1.5, limiteAtaquesAcao: 1, condicoesJogador: [],
    mecanicaGolpeArdiloso: mecanicaArdilosa,
    perfilTreino: {
      classes: [{ classeCompendio: 'rogue', nivel: 5 }],
      atributos: { dex: 18 }, proficiencia: 3, maestrias: [], ...perfil,
    },
    ...extra,
  };
}

// dados previsíveis: devolve a sequência e depois repete o último valor
const sequencia = (...valores) => {
  let i = 0;
  return () => valores[Math.min(i++, valores.length - 1)];
};

const adaga = { nome: 'Adaga', bonus: 6, dano: '1d4+4' };

test('acertar causa o dano rolado e não altera o encontro original', () => {
  const encontro = montar();
  const copia = JSON.stringify(encontro);
  const r = resolverAtaqueJogador({ encontro, ataque: adaga, rolarDado: sequencia(15, 3) });

  expect(r.tipo).toBe('golpe');
  expect(r.resultado).toMatchObject({ acertou: true, dano: 7 });
  expect(r.resultado.critico).toBeFalsy();
  expect(r.encontro.pvAdversario).toBe(93);
  expect(r.encontro.ataqueAbertura).toBe(r.resultado);
  expect(JSON.stringify(encontro)).toBe(copia);
});

test('errar não causa dano e 20 natural é crítico com dados dobrados', () => {
  const erro = resolverAtaqueJogador({ encontro: montar(), ataque: adaga, rolarDado: sequencia(2, 3) });
  expect(erro.resultado).toMatchObject({ acertou: false, dano: 0 });
  expect(erro.encontro.pvAdversario).toBe(100);

  const critico = resolverAtaqueJogador({ encontro: montar(), ataque: adaga, rolarDado: sequencia(20, 3, 4) });
  expect(critico.resultado).toMatchObject({ acertou: true, critico: true, dadosDano: [3, 4], dano: 11 });
});

test('o dado é injetável: com vantagem rola dois d20 e fica com o maior', () => {
  const r = resolverAtaqueJogador({
    encontro: montar({ escondido: true, perfil: { classes: [{ classeCompendio: 'fighter', nivel: 5 }] } }),
    ataque: adaga, rolarDado: sequencia(4, 17, 2),
  });

  expect(r.resultado.dadosAtaque).toEqual([4, 17]);
  expect(r.resultado.total).toBe(23);
});

test('ações inválidas são ignoradas sem alterar nada', () => {
  const base = { ataque: adaga, rolarDado: sequencia(15, 3) };

  expect(resolverAtaqueJogador({ ...base, encontro: undefined }).tipo).toBe('ignorar');
  expect(resolverAtaqueJogador({ ...base, encontro: montar({ faseIniciativa: 'depois' }) }).tipo).toBe('ignorar');
  expect(resolverAtaqueJogador({ ...base, encontro: montar({ pvAdversario: 0 }) }).tipo).toBe('ignorar');
  expect(resolverAtaqueJogador({ ...base, encontro: montar({ ataqueAbertura: { nome: 'x' } }) }).tipo).toBe('ignorar');
  expect(resolverAtaqueJogador({ ...base, encontro: montar(), escolhaArdilosa: 'derrubar' }).tipo).toBe('ignorar');
});

test('ataque cadastrado com dano inválido devolve erro com mensagem', () => {
  const r = resolverAtaqueJogador({
    encontro: montar(), ataque: { nome: 'Faca', bonus: 3, dano: 'muito' }, rolarDado: sequencia(15),
  });

  expect(r).toEqual({ tipo: 'erro', mensagem: 'Esse ataque precisa de um bônus numérico e dano como 1d8+4.' });
  expect(resolverAtaqueJogador({
    encontro: montar(), ataque: { nome: 'Faca', bonus: 3, dano: '500d6' }, rolarDado: sequencia(15),
  }).tipo).toBe('erro');
});

test('com furtivo e Ladino 5 pede a escolha do Golpe Ardiloso e depois resolve', () => {
  const encontro = montar({ escondido: true });
  const escolha = resolverAtaqueJogador({ encontro, ataque: adaga, rolarDado: sequencia(15, 3) });

  expect(escolha.tipo).toBe('escolha');
  expect(escolha.encontro.golpeArdilosoPendente.opcoes.map(o => o.id)).toEqual(['derrubar', 'envenenar', 'retirar']);
  expect(escolha.encontro.pvAdversario).toBe(100);

  const final = resolverAtaqueJogador({
    encontro: escolha.encontro, ataque: adaga, escolhaArdilosa: 'retirar', rolarDado: sequencia(3, 5),
  });
  expect(final.tipo).toBe('golpe');
  expect(final.resultado.dadosFurtivo).toHaveLength(2);
  expect(final.resultado.golpeArdiloso).toMatchObject({ efeito: 'retirar' });
  expect(final.encontro.golpeArdilosoPendente).toBeNull();
});

test('com a maestria Vex, acertar cria o efeito pro alvo', () => {
  const r = resolverAtaqueJogador({
    encontro: montar({ perfil: { classes: [{ classeCompendio: 'fighter', nivel: 5 }], maestrias: ['Rapieira [Vex]'] } }),
    ataque: { nome: 'Rapieira', bonus: 6, dano: '1d8+4' }, rolarDado: sequencia(15, 3),
  });

  expect(r.encontro.vexPorAlvo).toEqual({ a1: { ateRodada: 2 } });
});

test('Rajada gasta um golpe e não vira o ataque de abertura', () => {
  const r = resolverAtaqueJogador({
    encontro: montar({ golpesRajadaRestantes: 2 }),
    ataque: { nome: 'Soco', bonus: 6, dano: '1d6+4' }, rajada: true, rolarDado: sequencia(15, 3),
  });

  expect(r.encontro.golpesRajadaRestantes).toBe(1);
  expect(r.encontro.golpesRajada).toHaveLength(1);
  expect(r.encontro.ataqueAbertura ?? null).toBeNull();
});
