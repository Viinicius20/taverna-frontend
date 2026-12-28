const CURAS = /healing word|cure wounds|palavra curativa|curar ferimentos/i;

const modificador = valor => Math.floor((Number(valor ?? 10) - 10) / 2);

export function calcularMagia({ spell, ficha, atributo, pactoCirculo = 0, circuloEscolhido }) {
  const texto = `${spell?.mechanics ?? ''} ${spell?.description ?? ''}`.trim();
  const nome = spell?.name ?? '';
  const atributos = ficha?.atributos || ficha?.attributes || {};

  const usaAtaque = !texto ||
    /(ranged|melee) spell attack|ataque (mágico|de magia)|ataque (à distância|corpo a corpo) (com|de) magia/i.test(texto);
  const usaCd = !texto ||
    /(strength|dexterity|constitution|intelligence|wisdom|charisma) saving throw|salvaguarda de (força|destreza|constituição|inteligência|sabedoria|carisma)/i.test(texto);
  const dado = texto.match(/(\d+)d(\d+)(?:\s*\+\s*(\d+))?/);

  const nivelPersonagem = Number(ficha?.level ?? ficha?.total_level) || 1;
  const escala = 1 + [5, 11, 17].filter(n => nivelPersonagem >= n).length;
  const porRaio = /eldritch blast|rajada mística/i.test(nome);
  const escalaDado = Number(spell?.level) === 0 && !porRaio &&
    /5th level|level 5|nível 5|5º nível/i.test(texto);

  const agonizante = porRaio &&
    (ficha?.spellcasting?.bruxo?.invocacoes ?? []).some(n => /agonizing|agonizante/i.test(n));
  const somaConjuracao = CURAS.test(nome) ||
    /spellcasting (ability )?modifier|modificador (de |da )?(sua )?((habilidade|atributo) de )?conjuração/i.test(texto);
  const bonusDado = Number(dado?.[3] || 0) +
    (agonizante ? Math.max(0, modificador(atributos.cha)) : 0) +
    (somaConjuracao ? modificador(atributos[atributo]) : 0);

  const aumento = texto.match(
    /(?:increases? by|aumentam? (?:em )?)\s*(\d+)d(\d+)[^.]{0,80}(?:above|acima)/i
  ) ?? (CURAS.test(nome) ? dado : null);
  const circuloBase = Number(spell?.level) || 0;
  const podeSubir = Boolean(circuloBase > 0 && aumento && dado && aumento[2] === dado[2]);
  const circulo = podeSubir
    ? Number(circuloEscolhido ?? Math.max(circuloBase, pactoCirculo))
    : circuloBase;
  const qtdDados = dado
    ? Number(dado[1]) * (escalaDado ? escala : 1) +
      (podeSubir ? (circulo - circuloBase) * Number(aumento[1]) : 0)
    : 0;

  return {
    usaAtaque, usaCd, dado, nivelPersonagem, escala, porRaio,
    bonusDado, circuloBase, podeSubir, circulo, qtdDados,
  };
}