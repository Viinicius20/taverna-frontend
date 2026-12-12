import { nivelNaClasse, limiteRetirada } from './habilidadesTreino';
import { acaoBonusDisponivel } from './acoesTreino';
import { efeitosCondicoesTreino } from './condicoes';

// Guerreiro no treino: Surto de Ação, Segundo Fôlego, Movimento Tático (2024)
// e o controle de quantas ações Atacar o turno tem (usado pelo Ataque Extra e
// pelo Liberar Encarnação do Cavaleiro do Eco).

// Lê "progressao" do compêndio ({"2":"1 uso","17":"2 usos"}) e devolve o valor
// do maior nível que o personagem já alcançou.
function usosDaProgressao(progressao, nivel, padrao) {
  const niveis = Object.keys(progressao ?? {})
    .map(Number)
    .filter(valor => Number.isFinite(valor) && valor <= nivel)
    .sort((a, b) => a - b);

  if (niveis.length === 0) return padrao;

  const usos = Number.parseInt(progressao[String(niveis.at(-1))], 10);
  return Number.isInteger(usos) && usos > 0 ? usos : padrao;
}

export function usosDoSurtoDeAcao({ nivelGuerreiro, mecanica }) {
  if (!(nivelGuerreiro >= 2)) return 0;
  return usosDaProgressao(mecanica?.progressao, nivelGuerreiro, nivelGuerreiro >= 17 ? 2 : 1);
}

export function usosDoSegundoFolego({ nivelGuerreiro, edicao2024, mecanica }) {
  if (!(nivelGuerreiro >= 1)) return 0;
  if (!edicao2024) return 1;

  return usosDaProgressao(
    mecanica?.progressao,
    nivelGuerreiro,
    nivelGuerreiro >= 10 ? 4 : nivelGuerreiro >= 4 ? 3 : 2
  );
}

// ---- ações Atacar do turno ----

export function acoesDeAtaqueNoTurno(encontro) {
  return 1 + (encontro?.surtoNoTurno ? 1 : 0);
}

// Ataques normais que o turno permite: o limite do Ataque Extra por ação Atacar.
export function limiteAtaquesDoTurno(encontro) {
  return (encontro?.limiteAtaquesAcao ?? 1) * acoesDeAtaqueNoTurno(encontro);
}

export function ataquesNormaisFeitos(encontro) {
  return Number(Boolean(encontro?.ataqueAbertura)) +
    (encontro?.ataquesAcaoExtras ?? []).filter(golpe => !golpe.encarnacao && !golpe.extra).length;
}

export function encarnacoesNaRodada(encontro) {
  return encontro?.encarnacoesNaRodada ?? (encontro?.encarnacaoUsadaNaRodada ? 1 : 0);
}

// Liberar Encarnação vale uma vez por ação Atacar: a n-ésima só começa depois
// que a n-ésima ação já tiver gasto ao menos um ataque normal.
export function podeLiberarEncarnacao(encontro) {
  const usadas = encarnacoesNaRodada(encontro);

  return Boolean(
    encontro?.usosEncarnacao > 0 &&
    usadas < acoesDeAtaqueNoTurno(encontro) &&
    ataquesNormaisFeitos(encontro) > usadas * (encontro.limiteAtaquesAcao ?? 1)
  );
}

// ---- Surto de Ação ----

export function podeSurtoDeAcao(encontro) {
  return Boolean(
    encontro?.faseIniciativa === 'jogador' && !encontro.turnoMonstro &&
    !encontro.furtividadePendente && !encontro.golpeArdilosoPendente &&
    encontro.pvJogador > 0 && encontro.pvAdversario > 0 &&
    !encontro.surtoNoTurno && encontro.usosSurto > 0
  );
}

// Uma segunda ação no turno: vale outro conjunto de ataques. O Ataque Furtivo
// continua sendo de uma vez por turno, então não é renovado.
export function aplicarSurtoDeAcao(encontro) {
  if (!podeSurtoDeAcao(encontro)) return null;

  const proximo = {
    ...encontro,
    surtoNoTurno: true,
    usosSurto: encontro.usosSurto - 1,
    acaoGastaNaTeia: false,
  };

  return {
    ...proximo,
    encarnacaoUsadaNaRodada:
      encarnacoesNaRodada(proximo) >= acoesDeAtaqueNoTurno(proximo),
  };
}

// ---- Segundo Fôlego e Movimento Tático ----

export function podeSegundoFolego(encontro) {
  return Boolean(acaoBonusDisponivel(encontro) && encontro.usosSegundoFolego > 0);
}

// Ação bônus: cura 1d10 + nível de Guerreiro (sem passar dos PV do começo do
// treino). No 2024, a partir do nível 5, ainda deixa mover até metade do
// deslocamento sem provocar ataques de oportunidade (Movimento Tático).
export function aplicarSegundoFolego(encontro, rolarDado) {
  if (!podeSegundoFolego(encontro)) return null;

  const nivel = nivelNaClasse(encontro.perfilTreino?.classes, 'fighter');
  const dado = rolarDado(10);
  const cura = dado + nivel;
  const teto = Number.isFinite(encontro.pvJogadorInicial)
    ? encontro.pvJogadorInicial
    : Infinity;
  const pvDepois = Math.min(teto, encontro.pvJogador + cura);

  const metros = encontro.edicao2024 && nivel >= 5
    ? limiteRetirada({
        deslocamentoJogador: encontro.deslocamentoJogador,
        impedido: encontro.teiaAtiva ||
          efeitosCondicoesTreino(encontro.condicoesJogador).impedeMovimento,
      })
    : 0;

  return {
    ...encontro,
    pvJogador: pvDepois,
    usosSegundoFolego: encontro.usosSegundoFolego - 1,
    acaoBonusUsada: 'segundo-folego',
    movimentoTaticoPendente: metros > 0 ? { metros } : null,
    registroSegundoFolego: { dado, nivel, cura, antes: encontro.pvJogador, depois: pvDepois },
  };
}

// direcao: 'aproximar' | 'afastar' | 'ficar'. Não gasta o movimento do turno.
export function aplicarMovimentoTatico(encontro, direcao, valor) {
  const pendente = encontro?.movimentoTaticoPendente;
  if (!pendente) return null;

  if (direcao === 'ficar') return { ...encontro, movimentoTaticoPendente: null };
  if (!['aproximar', 'afastar'].includes(direcao)) return null;

  const metros = Number(String(valor ?? '').replace(',', '.'));
  if (!Number.isFinite(metros) || metros <= 0 || metros > pendente.metros + 0.001) return null;

  const aproximar = direcao === 'aproximar';
  if (aproximar && metros > Math.max(0, encontro.distancia - 1.5) + 0.001) return null;

  return {
    ...encontro,
    movimentoTaticoPendente: null,
    moveuNesteTurno: true,
    distancia: Number((encontro.distancia + (aproximar ? -metros : metros)).toFixed(3)),
  };
}
