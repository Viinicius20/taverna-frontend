import { ehGolpeDesarmado, nivelNaClasse } from './habilidadesTreino';
import { armaDoAtaque, ataqueEhLeve, maestriaDoAtaque } from './maestriaArmas';

// Ataques extras do turno do jogador (2024):
//  'leve'  - ataque extra com outra arma leve, gastando a ação bônus
//  'nick'  - o mesmo ataque extra, dentro da ação Atacar (maestria Nick)
//  'bonus' - golpe desarmado bônus do Monge (Artes Marciais), sem gastar Foco

export function temEstiloDuasArmas(ficha) {
  return (Array.isArray(ficha?.features) ? ficha.features : []).some(feature => {
    const nome = typeof feature === 'string' ? feature : feature?.nome ?? feature?.name;
    return /duas armas|two[- ]weapon/i.test(String(nome ?? ''));
  });
}

// "Ao realizar a ação Atacar e atacar com uma arma leve": vale o golpe normal
// do turno, não os extras, o eco nem a encarnação.
export function fezAtaqueLeveNoTurno(encontro) {
  return [encontro?.ataqueAbertura, ...(encontro?.ataquesAcaoExtras ?? [])]
    .some(golpe => golpe?.leve && !golpe.extra && !golpe.peloEco && !golpe.encarnacao);
}

export function podeAtaqueExtra({ encontro, ataque, extra, acaoBonusLivre }) {
  if (!encontro || !ataque) return false;

  if (extra === 'leve') {
    return Boolean(
      acaoBonusLivre && !encontro.ataqueLeveExtraUsado &&
      fezAtaqueLeveNoTurno(encontro) && ataqueEhLeve(ataque)
    );
  }

  if (extra === 'nick') {
    return Boolean(
      !encontro.ataqueLeveExtraUsado && fezAtaqueLeveNoTurno(encontro) &&
      ataqueEhLeve(ataque) &&
      maestriaDoAtaque(ataque, encontro.perfilTreino?.maestrias) === 'nick'
    );
  }

  if (extra === 'bonus') {
    return Boolean(
      acaoBonusLivre && ehGolpeDesarmado(ataque.nome) &&
      nivelNaClasse(encontro.perfilTreino?.classes, 'monk') >= 1 &&
      (encontro.edicao2024 || encontro.ataqueAbertura)
    );
  }

  return false;
}

function modificadorDoAtributo(atributos, chaves) {
  const valor = Number(chaves.map(chave => atributos?.[chave]).find(v => v != null));
  return Number.isFinite(valor) ? Math.floor((valor - 10) / 2) : 0;
}

// O ataque extra de arma leve não soma o modificador de atributo no dano, a não
// ser que ele seja negativo ou o personagem tenha o estilo Combate com Duas
// Armas. O dano vem digitado com o modificador, então ele é descontado aqui.
export function modificadorDanoDoExtra({ modificadorDigitado, ataque, atributos, estiloDuasArmas }) {
  if (estiloDuasArmas) return modificadorDigitado;

  const forca = modificadorDoAtributo(atributos, ['str', 'strength', 'for']);
  const destreza = modificadorDoAtributo(atributos, ['dex', 'dexterity', 'des']);
  const arma = armaDoAtaque(ataque);

  let modificadorDaArma = Math.max(forca, destreza);
  if (arma?.distancia) modificadorDaArma = destreza;
  else if (arma && !arma.acuidade) modificadorDaArma = forca;

  return modificadorDaArma > 0 && modificadorDigitado >= modificadorDaArma
    ? modificadorDigitado - modificadorDaArma
    : modificadorDigitado;
}
