import {
  ehGolpeDesarmado, nivelNaClasse, quantidadeDadosFurtivo, furtivoDisponivel,
  rolarAtaqueFurtivo, temTipoFisico, escolherReacaoDefensiva,
  bonusSalvaguardaAdversario, adversarioImuneA, resolverSalvaguarda,
  opcoesGolpeArdiloso, condicaoDoGolpeArdiloso, limiteRetirada, duracaoVenenoRodadas,
} from './habilidadesTreino';

const classes = [
  { classeCompendio: 'monk', nivel: 5 },
  { classeCompendio: 'rogue', nivel: 5 },
];

test('soma o nível por classe', () => {
  expect(nivelNaClasse(classes, 'rogue')).toBe(5);
  expect(nivelNaClasse(classes, 'monk')).toBe(5);
  expect(nivelNaClasse(undefined, 'rogue')).toBe(0);
});

test('dados de furtivo seguem a tabela do Ladino', () => {
  [[0, 0], [1, 1], [3, 2], [5, 3], [7, 4], [19, 10]]
    .forEach(([nivel, dados]) => expect(quantidadeDadosFurtivo(nivel)).toBe(dados));
});

test('furtivo exige vantagem efetiva, arma elegível e uma vez por turno', () => {
  const base = { nivelLadino: 5, ataque: { nome: 'Espada Curta' }, vantagem: true, desvantagem: false, jaUsou: false };
  expect(furtivoDisponivel(base)).toBe(true);
  expect(furtivoDisponivel({ ...base, vantagem: false })).toBe(false);
  expect(furtivoDisponivel({ ...base, desvantagem: true })).toBe(false);
  expect(furtivoDisponivel({ ...base, jaUsou: true })).toBe(false);
  expect(furtivoDisponivel({ ...base, nivelLadino: 0 })).toBe(false);
  expect(furtivoDisponivel({ ...base, ataque: { nome: 'Garras de Gato' } })).toBe(true);
  expect(furtivoDisponivel({ ...base, ataque: { nome: 'Ataque Desarmado' } })).toBe(false);
  expect(furtivoDisponivel({ ...base, ataque: { nome: 'Soco', furtivo: true } })).toBe(true);
});

test('crítico dobra os dados do furtivo', () => {
  expect(rolarAtaqueFurtivo(5, false, () => 4)).toEqual({ dados: [4, 4, 4], total: 12 });
  expect(rolarAtaqueFurtivo(5, true, () => 4).dados).toHaveLength(6);
});

test('reconhece golpe desarmado e dano físico', () => {
  expect(ehGolpeDesarmado(' Garras de Gato ')).toBe(true);
  expect(ehGolpeDesarmado('Espada Curta')).toBe(false);
  expect(temTipoFisico('1d8+3 de dano cortante')).toBe(true);
  expect(temTipoFisico('2d6 de dano de fogo')).toBe(false);
});

test('Esquiva Sobrenatural corta o dano pela metade, arredondando pra baixo', () => {
  const r = escolherReacaoDefensiva({ dano: 31, nivelLadino: 5, nivelMonge: 0, edicao2024: true, fisico: true, rolarDado: () => 1 });
  expect(r.tipo).toBe('esquiva-sobrenatural');
  expect(r.danoFinal).toBe(15);
});

test('Defletir Ataques só vale em 2024, com Monge 3+ e dano físico', () => {
  const base = { dano: 10, nivelLadino: 0, nivelMonge: 5, modDes: 4, edicao2024: true, fisico: true, rolarDado: () => 6 };
  expect(escolherReacaoDefensiva(base).danoFinal).toBe(0);
  expect(escolherReacaoDefensiva({ ...base, edicao2024: false })).toBeNull();
  expect(escolherReacaoDefensiva({ ...base, fisico: false })).toBeNull();
  expect(escolherReacaoDefensiva({ ...base, nivelMonge: 2 })).toBeNull();
});

test('com as duas reações, escolhe a de maior redução esperada', () => {
  const base = { nivelLadino: 5, nivelMonge: 5, modDes: 4, edicao2024: true, fisico: true, rolarDado: () => 5 };
  expect(escolherReacaoDefensiva({ ...base, dano: 12 }).tipo).toBe('defletir-ataques');
  expect(escolherReacaoDefensiva({ ...base, dano: 40 }).tipo).toBe('esquiva-sobrenatural');
  expect(escolherReacaoDefensiva({ ...base, dano: 12, fisico: false }).tipo).toBe('esquiva-sobrenatural');
});
const mecanicaArdilosa = {
  opcoes: ['poison', 'trip', 'withdraw'],
  derrubar: { condicao: 'Caído', salvaguarda: 'dex', tamanho_maximo: 'Grande', custo_d6_furtivo: 1 },
  custo_dados_furtivo: 1,
};

test('Golpe Ardiloso oferece Derrubar, Envenenar e Retirar-se com custo de 1d6', () => {
  const opcoes = opcoesGolpeArdiloso({
    mecanica: mecanicaArdilosa, nivelLadino: 5, podeDerrubar: true, podeEnvenenar: true,
  });
  expect(opcoes).toEqual([
    { id: 'derrubar', rotulo: 'Derrubar', custo: 1 },
    { id: 'envenenar', rotulo: 'Envenenar', custo: 1 },
    { id: 'retirar', rotulo: 'Retirar-se', custo: 1 },
  ]);
});

test('Golpe Ardiloso esconde o que o alvo não permite ou o compêndio não habilita', () => {
  const ids = argumentos => opcoesGolpeArdiloso({ mecanica: mecanicaArdilosa, nivelLadino: 5, podeDerrubar: true, podeEnvenenar: true, ...argumentos })
    .map(opcao => opcao.id);

  expect(ids({ podeDerrubar: false })).toEqual(['envenenar', 'retirar']);
  expect(ids({ podeEnvenenar: false })).toEqual(['derrubar', 'retirar']);
  expect(ids({ mecanica: { ...mecanicaArdilosa, opcoes: ['trip'] } })).toEqual(['derrubar']);
  expect(ids({ mecanica: undefined })).toEqual([]);
  expect(ids({ nivelLadino: 0 })).toEqual([]);
  expect(ids({ mecanica: { ...mecanicaArdilosa, custo_dados_furtivo: 4, derrubar: { custo_d6_furtivo: 4 } } })).toEqual([]);
});

test('bônus de salvaguarda usa a ficha do adversário ou o modificador do atributo', () => {
  expect(bonusSalvaguardaAdversario({ saving_throws: { con: '+5' }, attributes: { con: 10 } }, 'con')).toBe(5);
  expect(bonusSalvaguardaAdversario({ attributes: { dex: 16 } }, 'dex')).toBe(3);
  expect(bonusSalvaguardaAdversario({ attributes: { constitution: 12 } }, 'con')).toBe(1);
  expect(bonusSalvaguardaAdversario({}, 'dex')).toBeNull();
  expect(bonusSalvaguardaAdversario({ attributes: { dex: 10 } }, 'wis')).toBeNull();
});

test('imunidade a condição lê o texto em português ou inglês', () => {
  expect(adversarioImuneA({ condition_immunities: 'Envenenado, Enfeitiçado' }, /envenenad|poison/i)).toBe(true);
  expect(adversarioImuneA({ condition_immunities: 'poisoned' }, /envenenad|poison/i)).toBe(true);
  expect(adversarioImuneA({ condition_immunities: '' }, /envenenad|poison/i)).toBe(false);
  expect(adversarioImuneA({}, /envenenad|poison/i)).toBe(false);
});

test('salvaguarda falha quando o total fica abaixo da CD', () => {
  expect(resolverSalvaguarda({ cd: 15, bonus: 2, rolarDado: () => 12 }).falhou).toBe(true);
  expect(resolverSalvaguarda({ cd: 15, bonus: 2, rolarDado: () => 13 }).falhou).toBe(false);
});

test('condição aplicada pelo Golpe Ardiloso depende do efeito e do resultado', () => {
  expect(condicaoDoGolpeArdiloso({ efeito: 'derrubar', afetou: true }, mecanicaArdilosa)).toBe('Caído');
  expect(condicaoDoGolpeArdiloso({ efeito: 'envenenar', afetou: true }, mecanicaArdilosa)).toBe('Envenenado');
  expect(condicaoDoGolpeArdiloso({ efeito: 'envenenar', afetou: false }, mecanicaArdilosa)).toBeNull();
  expect(condicaoDoGolpeArdiloso({ efeito: 'retirar', afetou: true }, mecanicaArdilosa)).toBeNull();
});

test('Retirar-se anda até metade do deslocamento, ou nada se estiver impedido', () => {
  expect(limiteRetirada({ deslocamentoJogador: 9 })).toBe(4.5);
  expect(limiteRetirada({ deslocamentoJogador: 12, fracao: 0.5 })).toBe(6);
  expect(limiteRetirada({ deslocamentoJogador: 9, impedido: true })).toBe(0);
  expect(limiteRetirada({ deslocamentoJogador: 0 })).toBe(0);
});

test('duração do veneno vem do compêndio ou assume 10 rodadas (1 minuto)', () => {
  expect(duracaoVenenoRodadas(undefined)).toBe(10);
  expect(duracaoVenenoRodadas({ envenenar: { duracao_rodadas: 3 } })).toBe(3);
  expect(duracaoVenenoRodadas({ envenenar: { duracao_rodadas: 'x' } })).toBe(10);
});
