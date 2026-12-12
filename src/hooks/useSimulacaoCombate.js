import { normalizarClasseParaEN } from '../utils/classTranslation';
import { useEffect, useRef, useState } from 'react';
import api from '../services/api';
import { acaoBonusDisponivel, ataqueAlcancaNoTreino, miraFirmeDisponivel, distanciaDoEcoAoAlvo, ataqueCorpoACorpoNoTreino } from '../utils/acoesTreino';
import { efeitosCondicoesTreino } from '../utils/condicoes';
import {
  nivelNaClasse, limiteAtaquesPorAcao, furtivoDisponivel, rolarAtaqueFurtivo,
  escolherReacaoDefensiva, podeUsarGolpeAtordoante, temTecnicaMaoAberta,
  opcoesGolpeArdiloso, condicaoDoGolpeArdiloso, bonusSalvaguardaAdversario,
  adversarioImuneA, resolverSalvaguarda, limiteRetirada, duracaoVenenoRodadas,
  calcularPvRascunhoTreino, 
} from '../utils/habilidadesTreino';
import {
  maestriasDaFicha, maestriaDoAtaque, vexAtivoContra, proximoEstadoVex, ataqueEhLeve,
} from '../utils/maestriaArmas';
import { podeAtaqueExtra, modificadorDanoDoExtra, temEstiloDuasArmas } from '../utils/ataquesExtras';
import { calcularCaTreino } from '../utils/caTreino';
import {
  usosDoSurtoDeAcao, usosDoSegundoFolego, limiteAtaquesDoTurno,
  podeLiberarEncarnacao, acoesDeAtaqueNoTurno, encarnacoesNaRodada,
} from '../utils/guerreiro';
import { interpretarAcoesMonstro } from '../utils/acoesMonstroTreino';
import { aplicarResistenciaTreino } from '../utils/danoTreino';
import { salvaguardasDaFicha } from '../utils/salvaguardasFicha';

export default function useSimulacaoCombate({
  ficha, id, rascunhoParaTreino, calcularPericias, campanhaId, 
}) {
  const combat = ficha?.combat ?? {};
  const [simulacaoCombate, setSimulacaoCombate] = useState(null);

  const escolhendoAtaqueMonstroRef = useRef(false);
  const painelSimulacaoRef = useRef(null);
  const painelSimulacaoAberto = Boolean(simulacaoCombate);

  useEffect(() => {
    const painel = painelSimulacaoRef.current;

    if (painelSimulacaoAberto && painel && !painel.open) {
      painel.showModal();
    }
  }, [painelSimulacaoAberto]);

  async function abrirSimulacaoCombate() {
    setSimulacaoCombate({
      carregando: true,
      monstros: [],
      monstroId: '',
      distancia: '9',
      temOndeSeEsconder: false,
      tentarFurtividade: false,
    });

    try {
      const { data } = await api.get(`/enciclopedia/${campanhaId}`);
      setSimulacaoCombate(atual => ({
      ...atual,
      carregando: false,
      monstros: data.data?.monstros ?? [],
    }));
    } catch {
      setSimulacaoCombate({
        carregando: false,
        monstros: [],
        monstroId: '',
        erro: 'Não foi possível carregar os monstros revelados.',
      });
    }
  }

  async function iniciarSimulacaoCombate() {
    if (!simulacaoCombate || simulacaoCombate.iniciando || simulacaoCombate.encontro) {
      return;
    }

    const { monstroId, distancia, temOndeSeEsconder, tentarFurtividade, origemFicha } =
      simulacaoCombate;

    const distanciaTexto = String(distancia ?? '').trim();
    const metros = Number(distanciaTexto.replace(',', '.'));

    const textoDeslocamento = String(simulacaoCombate.deslocamentoJogador ?? '9').trim();
    const deslocamentoJogador = Number(textoDeslocamento.replace(',', '.'));

    if (!textoDeslocamento || !Number.isFinite(deslocamentoJogador) || deslocamentoJogador < 0) {
      setSimulacaoCombate(atual => ({
        ...atual,
        erroInicio: 'Informe um deslocamento válido em metros.',
      }));
      return;
    }

    if (!monstroId || !distanciaTexto || !Number.isFinite(metros) || metros < 0) {
      setSimulacaoCombate(atual => ({
        ...atual,
        erroInicio: 'Escolha um adversário e informe uma distância válida.',
      }));
      return;
    }

    const rascunho =
      origemFicha === 'rascunho' && rascunhoParaTreino?.personagemId === id
        ? rascunhoParaTreino
        : null;

    const nivelRascunho = Number(rascunho?.nivel);
    const atributosFicha = ficha.attributes ?? ficha.atributos ?? {};

    const perfilTreino = {
      atributos: { ...(rascunho?.atributos ?? atributosFicha) },
      proficiencia: rascunho
        ? 2 + Math.floor((nivelRascunho - 1) / 4)
        : Number(combat.proficiency_bonus),
      maestrias: maestriasDaFicha(ficha),
      estiloDuasArmas: temEstiloDuasArmas(ficha),
      classes: rascunho?.classes ?? (
        ficha.classes?.length
          ? ficha.classes
          : [{ name: ficha.class, level: ficha.level ?? ficha.total_level }]
      ).map(classe => ({
        classeCompendio: normalizarClasseParaEN(classe.name)?.toLowerCase(),
        nivel: Number(classe.level),
        subclasse: ficha.arquetipos?.[classe.name] ?? classe.subclass ??
          classe.arquetipo ?? ficha.arquetipo ?? ficha.subclass,
      })),
      habilidades: rascunho?.habilidades ?? [],
      talentos: rascunho?.talentos ?? ficha.feats ?? [],
      resistencias: rascunho?.resistencias ?? [],
      magias: rascunho?.magiasDoRascunho ?? [],
    };

    const temCavaleiroDoEco = perfilTreino.classes.some(classe => {
      const subclasse = String(classe.subclasse ?? '').trim().toLowerCase();

      return classe.classeCompendio === 'fighter' &&
        Number(classe.nivel) >= 3 &&
        ['echo-knight', 'echo knight', 'cavaleiro do eco'].includes(subclasse);
    });

    const conEco = Number(
      perfilTreino.atributos.con ?? perfilTreino.atributos.constitution ?? 10
    );
    const usosEncarnação = temCavaleiroDoEco
      ? Math.max(1, Number.isFinite(conEco) ? Math.floor((conEco - 10) / 2) : 0)
      : null;

    const salvaguardasTreino = salvaguardasDaFicha(rascunho
    ? {
        ...ficha,
        attributes: perfilTreino.atributos,
        total_level: nivelRascunho,
        combat: {
          ...combat,
          proficiency_bonus: perfilTreino.proficiencia,
        },
      }
    : ficha);

    const caJogador = calcularCaTreino(
      combat.ac,
      atributosFicha,
      perfilTreino.atributos,
      rascunho ? simulacaoCombate.regraCaTreino : 'manual'
    );
    let pvJogador = Number(combat.hp);

    if (rascunho) {
      const nivelAtual = Number(ficha.level ?? ficha.total_level);
      const classesFicha = ficha.classes?.length
        ? ficha.classes
        : [{ name: ficha.class, level: nivelAtual }];

      pvJogador = calcularPvRascunhoTreino({
        pvAtual: pvJogador,
        nivelAtual,
        nivelFuturo: nivelRascunho,
        classesAtuais: classesFicha.map(classe => ({
          classeCompendio: normalizarClasseParaEN(classe.name)?.toLowerCase(),
          nivel: Number(classe.level),
        })),
        classesFuturas: perfilTreino.classes,
        conAtual: Number(atributosFicha.con ?? atributosFicha.constitution),
        conFutura: Number(perfilTreino.atributos.con ?? perfilTreino.atributos.constitution),
      });
    }

    if (!Number.isFinite(pvJogador) || pvJogador <= 0 ||
        !Number.isFinite(caJogador) || caJogador <= 0) {
      setSimulacaoCombate(atual => ({
        ...atual,
        erroInicio: 'Pra iniciar o treino, confira a CA e os PV do personagem.',
      }));
      return;
    }

    const edicao2024 = String(rascunho?.edicao ?? ficha.ruleset) === '2024';
    const recursoMonge = (ficha.recursos ?? []).find(recurso =>
      ['ki', 'foco', 'focus'].includes(
        String(recurso?.nome ?? recurso?.name ?? '').trim().toLowerCase()
      )
    );
    const saldoMonge = Number(recursoMonge?.atual);
    const recursoRajada = recursoMonge && Number.isInteger(saldoMonge) && saldoMonge >= 0
      ? { nome: recursoMonge.nome ?? recursoMonge.name, saldo: saldoMonge }
      : null;

    setSimulacaoCombate(atual => ({
      ...atual,
      iniciando: true,
      erroInicio: null,
    }));

    try {

      const mecanicaMaoAberta = temTecnicaMaoAberta(perfilTreino.classes)
      ? await api.get('/compendio', {
          params: {
            edicao: edicao2024 ? '2024' : '2014',
            slug: 'open-hand-technique',
          },
        })
          .then(({ data }) => data.data?.[0]?.mecanica ?? null)
          .catch(() => null)
      : null;

      const mecanicaDefletirAtaques =
        edicao2024 && nivelNaClasse(perfilTreino.classes, 'monk') >= 3
          ? await api.get('/compendio', {
              params: { edicao: '2024', slug: 'monk-deflect-attacks' },
            })
              .then(({ data }) => data.data?.[0]?.mecanica ?? null)
              .catch(() => null)
          : null;

      const mecanicaGolpeArdiloso =
        edicao2024 && nivelNaClasse(perfilTreino.classes, 'rogue') >= 5
          ? await api.get('/compendio', {
              params: { edicao: '2024', slug: 'cunning-strike' },
            })
              .then(({ data }) => data.data?.[0]?.mecanica ?? null)
              .catch(() => null)
          : null;

      const nivelGuerreiro = nivelNaClasse(perfilTreino.classes, 'fighter');
      const buscarMecanicaDoCompendio = slug =>
        Promise.resolve(api.get('/compendio', {
          params: { edicao: edicao2024 ? '2024' : '2014', slug },
        }))
          .then(resposta => resposta?.data?.data?.[0]?.mecanica ?? null)
          .catch(() => null);

      const mecanicaSurtoDeAcao = nivelGuerreiro >= 2
        ? await buscarMecanicaDoCompendio('action-surge')
        : null;
      const mecanicaSegundoFolego = nivelGuerreiro >= 1
        ? await buscarMecanicaDoCompendio('fighter-second-wind')
        : null;

      const temFantasma = perfilTreino.classes.some(classe => {
      const subclasse = String(classe.subclasse ?? '').trim().toLowerCase();

      return classe.classeCompendio === 'rogue' &&
        Number(classe.nivel) >= 3 &&
        ['phantom', 'rogue-phantom', 'fantasma'].includes(subclasse);
    });

    const mecanicaLamentos = temFantasma
      ? await api.get('/compendio', {
          params: {
            edicao: '2014',
            slug: 'phantom-wails-from-the-grave',
          },
        })
          .then(({ data }) => data.data?.[0]?.mecanica ?? null)
          .catch(() => null)
      : null;

      const escolhidos = simulacaoCombate.adversariosEscolhidos ?? [];
      const ids = escolhidos.length ? escolhidos : [monstroId];

      const fichasPorId = new Map(await Promise.all(
        [...new Set(ids)].map(async idMonstro => {
          const { data } = await api.get(
            `/simulacao-combate/adversarios/${encodeURIComponent(idMonstro)}`
          );
          return [idMonstro, data.data];
        })
      ));

      const alvos = ids.map((idMonstro, indice) => {
        const adversario = fichasPorId.get(idMonstro);

        return {
          id: indice,
          nome: `${adversario.name} #${indice + 1}`,
          adversario,
          pvAdversario: Number(adversario.hp),
          caAdversario: Number(adversario.ac),
          distancia: metros,
          atordoadoAteRodada: 0,
        };
      });

      if (alvos.some(alvo =>
        !Number.isFinite(alvo.pvAdversario) || alvo.pvAdversario <= 0 ||
        !Number.isFinite(alvo.caAdversario) || alvo.caAdversario <= 0
      )) {
        setSimulacaoCombate(atual => ({
          ...atual,
          iniciando: false,
          erroInicio: 'Todos os adversários precisam ter CA e PV cadastrados.',
        }));
        return;
      }

      const { adversario, pvAdversario, caAdversario } = alvos[0];

      if (!Number.isFinite(pvAdversario) || pvAdversario <= 0 ||
          !Number.isFinite(caAdversario) || caAdversario <= 0) {
        setSimulacaoCombate(atual => ({
          ...atual,
          iniciando: false,
          erroInicio: 'Esse adversário precisa ter CA e PV cadastrados.',
        }));
        return;
      }

      setSimulacaoCombate(atual => ({
        ...atual,
        iniciando: false,
        encontro: {
          adversario,
          alvos,
          pvIniciaisAdversarios: alvos.reduce((total, alvo) => total + alvo.pvAdversario, 0),
          alvoSelecionadoId: alvos[0].id,
          pvAdversario,
          caAdversario,
          pvJogador,
          caJogador,
          perfilTreino,
          usosEncarnacao: usosEncarnação,
          ecoCavaleiro: null,
          usosSurto: usosDoSurtoDeAcao({ nivelGuerreiro, mecanica: mecanicaSurtoDeAcao }),
          usosSegundoFolego: usosDoSegundoFolego({
            nivelGuerreiro, edicao2024, mecanica: mecanicaSegundoFolego,
          }),
          pvJogadorInicial: pvJogador,
          salvaguardasTreino,
          mecanicaLamentos,
          usosLamentos: mecanicaLamentos?.usos_por_descanso_longo === 'proficiencia'
            ? Math.max(0, Number(perfilTreino.proficiencia) || 0)
            : 0,
          mecanicaDefletirAtaques,
          mecanicaMaoAberta,
          mecanicaGolpeArdiloso,
          limiteAtaquesAcao: limiteAtaquesPorAcao(perfilTreino.classes),
          ataquesAcaoExtras: [],
          recursoRajada,
          edicao2024,
          adversarioSurpreso: !edicao2024 && Boolean(simulacaoCombate.adversarioSurpreso),
          assassino2014: !edicao2024 && perfilTreino.classes.some(classe =>
            classe.classeCompendio === 'rogue' &&
            classe.nivel >= 3 &&
            classe.subclasse === 'assassin'
          ),
          distancia: metros,
          deslocamentoJogador,
          movimentoRestante: deslocamentoJogador,
          furtividadePendente: temOndeSeEsconder && tentarFurtividade,
        },
      }));
    } catch {
      setSimulacaoCombate(atual => ({
        ...atual,
        iniciando: false,
        erroInicio: 'Não foi possível carregar a ficha do adversário.',
      }));
    }
  }

  function conjurarPassoNebulosoSimulacao(direcao, distanciaPedida) {
    const metros = Number(String(distanciaPedida ?? '').trim().replace(',', '.'));
    if (!Number.isFinite(metros) || metros <= 0 || metros > 9) return;
    if (direcao !== 'aproximar' && direcao !== 'afastar') return;

    setSimulacaoCombate(atual => {
      const encontro = atual?.encontro;

      if (
        !acaoBonusDisponivel(encontro) ||
        !encontro.perfilTreino?.magias?.includes('Passo Nebuloso') ||
        encontro.passoNebulosoGasto
      ) return atual;

      const distanciaAntes = encontro.distancia;
      const distanciaDepois = direcao === 'aproximar'
        ? Math.max(1.5, distanciaAntes - metros)
        : distanciaAntes + metros;

      if (direcao === 'aproximar' && distanciaDepois >= distanciaAntes) return atual;

      return {
        ...atual,
        encontro: {
          ...encontro,
          distancia: Number(distanciaDepois.toFixed(2)),
          passoNebulosoGasto: true,
          passoNebulosoNestaRodada: true,
          acaoBonusUsada: 'passo-nebuloso',
          registroPassoNebuloso: `Passo Nebuloso · ${distanciaAntes} m → ${distanciaDepois.toFixed(2)} m`,
        },
      };
    });
  }

  function conjurarHexSimulacao() {
    setSimulacaoCombate(atual => {
      const encontro = atual?.encontro;

      if (
        !acaoBonusDisponivel(encontro) ||
        !encontro.perfilTreino?.magias?.includes('Hex') ||
        encontro.hexGasto ||
        encontro.distancia > 27
      ) return atual;

      return {
        ...atual,
        encontro: {
          ...encontro,
          hexGasto: true,
          hexAtivo: true,
          alvoHexId: encontro.alvoSelecionadoId,
          hexNestaRodada: true,
          acaoBonusUsada: 'hex',
          escondido: false,
          cdParaEncontrar: null,
        },
      };
    });
  }

  function rolarFurtividadeSimulacao() {
    const encontro = simulacaoCombate?.encontro;
    if (!encontro?.furtividadePendente) return;

    const normalizar = texto => String(texto ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();

    const lerNumero = valor => {
      if (typeof valor !== 'number' && typeof valor !== 'string') return null;
      if (String(valor).trim() === '') return null;
      const numero = Number(valor);
      return Number.isFinite(numero) ? numero : null;
    };

    const entrada = Object.entries(calcularPericias()).find(([nome]) =>
      ['furtividade', 'stealth'].includes(normalizar(nome))
    );
    const bonus = lerNumero(entrada?.[1]);

    const edicao2024 = encontro.edicao2024;
    const { adversario } = encontro;

    const passivaInformada = normalizar(adversario.senses).match(
      /(?:passive perception|percepcao passiva)\s*:?\s*(\d+)/
    );
    const periciaPercepcao = Object.entries(adversario.skills ?? {}).find(([nome]) =>
      ['percepcao', 'perception'].includes(normalizar(nome))
    );
    const sabedoria = Object.entries(adversario.attributes ?? {}).find(([nome]) =>
      ['wisdom', 'wis', 'sabedoria', 'sab'].includes(normalizar(nome))
    );

    const bonusPercepcao = lerNumero(periciaPercepcao?.[1]);
    const valorSabedoria = lerNumero(sabedoria?.[1]);

    const percepcaoPassiva = passivaInformada
      ? Number(passivaInformada[1])
      : bonusPercepcao !== null
        ? 10 + bonusPercepcao
        : valorSabedoria !== null
          ? 10 + Math.floor((valorSabedoria - 10) / 2)
          : null;

    const cd = edicao2024 ? 15 : percepcaoPassiva;

    if (bonus === null || cd === null) {
      setSimulacaoCombate(atual => ({
        ...atual,
        erroInicio: bonus === null
          ? 'Não encontrei o bônus de Furtividade na ficha.'
          : 'O adversário precisa ter Percepção passiva, bônus de Percepção ou Sabedoria cadastrados.',
      }));
      return;
    }

    const dado = 1 + Math.floor(Math.random() * 20);
    const total = dado + bonus;
    const escondido = edicao2024 ? total >= cd : total > cd;

    setSimulacaoCombate(atual => {
      if (atual?.encontro !== encontro) return atual;

      return {
        ...atual,
        erroInicio: null,
        encontro: {
          ...encontro,
          furtividadePendente: false,
          escondido,
          cdParaEncontrar: escondido ? total : null,
          testeFurtividade: {
            dado,
            bonus,
            total,
            cd,
            edicao2024,
            sucesso: escondido,
          },
        },
      };
    });
  }

    function atacarNaSimulacao(
      ataque, rajada = false, escolhaArdilosa = null, peloEco = false, encarnacao = false,
      extra = null
    ) {
    const encontro = simulacaoCombate?.encontro;
    const pendente = encontro?.golpeArdilosoPendente;
    const viaEncarnacao = pendente?.encarnacao ?? encarnacao;
    const viaExtra = pendente ? (pendente.extra ?? null) : extra;

    if (pendente && escolhaArdilosa === null) return;
    if (!pendente && escolhaArdilosa !== null) return;

    if (!encontro || encontro.furtividadePendente || encontro.turnoMonstro ||
        encontro.pvAdversario <= 0 || encontro.pvJogador <= 0) return;

    if (encontro?.faseIniciativa !== 'jogador') return;
    if (!rajada && encontro.acaoGastaNaTeia) return;

    const efeitosJogador = efeitosCondicoesTreino(encontro.condicoesJogador);
    if (efeitosJogador.impedeAcoes) return;

    const alvoSelecionado = encontro.alvos.find(
      alvo => alvo.id === encontro.alvoSelecionadoId
    );
    const efeitosAlvo = efeitosCondicoesTreino(alvoSelecionado?.condicoes);
    const alvoCaido = alvoSelecionado?.condicoes?.includes('Caído');

    const ataquesAcaoExtras = encontro.ataquesAcaoExtras ?? [];
    const ataquesFeitos = Number(Boolean(encontro.ataqueAbertura)) +
      ataquesAcaoExtras.filter(golpe => !golpe.encarnacao && !golpe.extra).length;
    const limite = limiteAtaquesDoTurno(encontro);

    if (viaExtra) {
      if (
        rajada || viaEncarnacao || (pendente?.peloEco ?? peloEco) ||
        !podeAtaqueExtra({
          encontro, ataque, extra: viaExtra,
          acaoBonusLivre: acaoBonusDisponivel(encontro),
        })
      ) return;
    } else if (viaEncarnacao) {
      if (
        rajada || !podeLiberarEncarnacao(encontro) ||
        !ataqueCorpoACorpoNoTreino(ataque)
      ) return;
    } else if (
      rajada
        ? !(encontro.golpesRajadaRestantes > 0)
        : (encontro.rajadaUsada && !encontro.surtoNoTurno) || ataquesFeitos >= limite
    ) return;

    const bonus = Number(ataque.bonus || 0);
    const expressao = String(ataque.dano ?? '').replace(/\s+/g, '').toLowerCase();
    const partes = expressao.match(/^(\d+)d(\d+)([+-]\d+)?$/);

    if (!Number.isInteger(bonus) || !partes) {
      setSimulacaoCombate(atual => ({
        ...atual,
        erroInicio: 'Esse ataque precisa de um bônus numérico e dano como 1d8+4.',
      }));
      return;
    }

    const quantidade = Number(partes[1]);
    const faces = Number(partes[2]);
    const modificador = Number(partes[3] ?? 0);
    const modificadorUsado = viaExtra === 'leve' || viaExtra === 'nick'
      ? modificadorDanoDoExtra({
          modificadorDigitado: modificador,
          ataque,
          atributos: encontro.perfilTreino?.atributos,
          estiloDuasArmas: encontro.perfilTreino?.estiloDuasArmas,
        })
      : modificador;

    if (quantidade < 1 || quantidade > 100 || faces < 2 || faces > 1000) {
      setSimulacaoCombate(atual => ({
        ...atual,
        erroInicio: 'A quantidade de dados ou o número de faces está fora do limite do treino.',
      }));
      return;
    }

    const viaEco = viaEncarnacao || (pendente?.peloEco ?? peloEco);
    const distanciaDoAtaque = viaEco
      ? distanciaDoEcoAoAlvo(encontro)
      : encontro.distancia;

    if (
      distanciaDoAtaque == null ||
      (viaEco && rajada) ||
      !ataqueAlcancaNoTreino(ataque, distanciaDoAtaque)
    ) return;

    const rolarDado = lados => 1 + Math.floor(Math.random() * lados);

    const rodada = encontro.rodada ?? 1;
    const efeitoAtordoante = encontro.efeitosAtordoante?.[encontro.alvoSelecionadoId];
    const efeitoAtivo = efeitoAtordoante?.rodada === rodada;
    const adversarioAtordoado = encontro.edicao2024
      ? efeitoAtivo && efeitoAtordoante.atordoou
      : (encontro.atordoadoAteRodada ?? 0) >= rodada;

    const antesDoPrimeiroTurnoDoMonstro =
      (encontro.rodada ?? 1) === 1 && !encontro.turnoMonstro;

    const vantagemAssassinar =
      encontro.assassino2014 && antesDoPrimeiroTurnoDoMonstro;

    const temVantagem = Boolean(
      encontro.escondido || adversarioAtordoado || (alvoCaido && encontro.distancia <= 1.5) ||
      vantagemAssassinar || efeitosAlvo.vantagemContra || encontro.miraFirmePendente ||
      (efeitoAtivo && efeitoAtordoante.vantagemPendente) ||
      vexAtivoContra(encontro.vexPorAlvo, encontro.alvoSelecionadoId, rodada)
    );
    const temDesvantagem = Boolean(
      encontro.teiaAtiva || efeitosJogador.desvantagemAoAtacar ||
      (alvoCaido && encontro.distancia > 1.5)
    );

    const dadosAtaque = pendente?.dadosAtaque ?? [rolarDado(20)];

    if (!pendente && temVantagem !== temDesvantagem) {
      dadosAtaque.push(rolarDado(20));
    }

    const d20 = temDesvantagem
      ? Math.min(...dadosAtaque)
      : Math.max(...dadosAtaque);

    const total = d20 + bonus;
    const acertou = d20 === 20 || (d20 !== 1 && total >= encontro.caAdversario);
    const critico = acertou && (
      d20 === 20 || (vantagemAssassinar && encontro.adversarioSurpreso)
    );

    const nivelLadino = nivelNaClasse(encontro.perfilTreino?.classes, 'rogue');
    const usaFurtivo = acertou && furtivoDisponivel({
      nivelLadino,
      ataque,
      vantagem: temVantagem,
      desvantagem: temDesvantagem,
      jaUsou: encontro.furtivoUsadoNaRodada,
    });

    const dadosDano = acertou
      ? Array.from({ length: critico ? quantidade * 2 : quantidade }, () => rolarDado(faces))
      : [];

    const danoBase = acertou
      ? Math.max(0, dadosDano.reduce((soma, dado) => soma + dado, modificadorUsado))
      : 0;

    const dadosHex = acertou && encontro.hexAtivo &&
      encontro.alvoHexId === encontro.alvoSelecionadoId
      ? Array.from({ length: critico ? 2 : 1 }, () => rolarDado(6))
      : [];

    const danoHex = dadosHex.reduce((soma, dado) => soma + dado, 0);

    const mecanicaArdilosa = encontro.mecanicaGolpeArdiloso;
    const tamanhoAlvo = String(
      encontro.adversario.size ?? encontro.adversario.tamanho ?? ''
    ).trim().toLowerCase();

    const alvoPodeCair = [
      'tiny', 'small', 'medium', 'large',
      'miúdo', 'minúsculo', 'pequeno', 'médio', 'grande',
    ].includes(tamanhoAlvo);
    const alvoImuneAVeneno = adversarioImuneA(encontro.adversario, /envenenad|poison/i);

    const opcoesArdilosas = !pendente && encontro.edicao2024 && nivelLadino >= 5 && usaFurtivo
      ? opcoesGolpeArdiloso({
          mecanica: mecanicaArdilosa,
          nivelLadino,
          podeDerrubar: alvoPodeCair,
          podeEnvenenar: !alvoImuneAVeneno,
        })
      : [];

    if (opcoesArdilosas.length > 0) {
      setSimulacaoCombate(atual => {
        if (atual?.encontro !== encontro) return atual;

        return {
          ...atual,
          encontro: {
            ...encontro,
            golpeArdilosoPendente: {
              ataque, rajada, peloEco: viaEco, dadosAtaque, total, opcoes: opcoesArdilosas, encarnacao: viaEncarnacao,
              extra: viaExtra,
            },
          },
        };
      });
      return;
    }

    const opcaoEscolhida = pendente?.opcoes?.find(opcao => opcao.id === escolhaArdilosa) ?? null;
    const custoFurtivo = opcaoEscolhida?.custo ?? 0;
    let resultadoArdiloso = null;
    let retiradaArdilosa = null;

    if (opcaoEscolhida && opcaoEscolhida.id !== 'retirar') {
      const atributos = encontro.perfilTreino.atributos;
      const des = Number(atributos.dex ?? atributos.dexterity ?? atributos.des);
      const cd = 8 + Number(encontro.perfilTreino.proficiencia) +
        Math.floor((des - 10) / 2);
      const bonus = bonusSalvaguardaAdversario(
        encontro.adversario, opcaoEscolhida.id === 'envenenar' ? 'con' : 'dex'
      );

      if (!Number.isFinite(cd) || bonus === null) {
        setSimulacaoCombate(atual => atual?.encontro === encontro
          ? { ...atual, erroInicio: 'Confira a Destreza do ladino e a salvaguarda do alvo ou escolha o dano completo.' }
          : atual);
        return;
      }

      const salvaguarda = resolverSalvaguarda({ cd, bonus, rolarDado });
      resultadoArdiloso = {
        efeito: opcaoEscolhida.id,
        cd,
        total: salvaguarda.total,
        afetou: salvaguarda.falhou,
        caiu: opcaoEscolhida.id === 'derrubar' && salvaguarda.falhou,
      };
    }

    if (opcaoEscolhida?.id === 'retirar') {
      const metros = limiteRetirada({
        deslocamentoJogador: encontro.deslocamentoJogador,
        impedido: encontro.teiaAtiva || efeitosJogador.impedeMovimento,
        fracao: mecanicaArdilosa?.retirar?.deslocamento_fracao,
      });

      retiradaArdilosa = metros > 0 ? { metros } : null;
      resultadoArdiloso = { efeito: 'retirar', afetou: metros > 0, metros };
    }

    const condicaoArdilosa = condicaoDoGolpeArdiloso(resultadoArdiloso, mecanicaArdilosa);

    const furtivo = usaFurtivo
      ? rolarAtaqueFurtivo(nivelLadino, critico, rolarDado, custoFurtivo)
      : null;
    const danoFurtivo = furtivo?.total ?? 0;

    const dano = danoBase + danoHex + danoFurtivo;

    const resultado = {
      nome: ataque.nome,
      peloEco: viaEco,
      encarnacao: viaEncarnacao,
      extra: viaExtra,
      leve: ataqueEhLeve(ataque),
      alvoId: encontro.alvoSelecionadoId,
      corpoACorpo: /^(?:corpo a corpo|melee)$/i.test(ataque.alcanceTipo ?? ataque.tipo ?? ''),
      dadosAtaque,
      dadosDano,
      modificadorDano: modificadorUsado,
      dadosHex,
      total,
      acertou,
      critico,
      dano,
      danoHex,
      danoFurtivo,
      dadosFurtivo: furtivo?.dados ?? [],
      golpeArdiloso: resultadoArdiloso,
    };

    setSimulacaoCombate(atual => {
      if (atual?.encontro !== encontro) return atual;

      return {
        ...atual,
        erroInicio: null,
        encontro: {
          ...encontro,
          ...(viaEncarnacao && {
            usosEncarnacao: encontro.usosEncarnacao - 1,
            encarnacoesNaRodada: encarnacoesNaRodada(encontro) + 1,
            encarnacaoUsadaNaRodada:
              encarnacoesNaRodada(encontro) + 1 >= acoesDeAtaqueNoTurno(encontro),
          }),
          ...(viaExtra === 'leve' && { acaoBonusUsada: 'ataque-leve', ataqueLeveExtraUsado: true }),
          ...(viaExtra === 'nick' && { ataqueLeveExtraUsado: true }),
          ...(viaExtra === 'bonus' && { acaoBonusUsada: 'golpe-bonus' }),
          lamentosPendentes: danoFurtivo > 0 &&
          encontro.usosLamentos > 0 &&
          encontro.alvos.some(alvo =>
            alvo.id !== encontro.alvoSelecionadoId && alvo.pvAdversario > 0
          )
          ? {
              alvoOriginalId: encontro.alvoSelecionadoId,
              dados: Math.ceil(nivelLadino / 2 / 2),
            }
          : null,
          golpeArdilosoPendente: null,
          alvos: condicaoArdilosa
            ? encontro.alvos.map(alvo => alvo.id === encontro.alvoSelecionadoId
                ? { ...alvo, condicoes: [...new Set([...(alvo.condicoes ?? []), condicaoArdilosa])] }
                : alvo)
            : encontro.alvos,
          venenosArdilosos: resultadoArdiloso?.efeito === 'envenenar' && resultadoArdiloso.afetou
            ? {
                ...encontro.venenosArdilosos,
                [encontro.alvoSelecionadoId]: {
                  cd: resultadoArdiloso.cd,
                  ateRodada: rodada + duracaoVenenoRodadas(mecanicaArdilosa),
                },
              }
            : encontro.venenosArdilosos,
          retiradaArdilosaPendente: retiradaArdilosa,
          escondido: false,
          cdParaEncontrar: null,
          miraFirmePendente: false,
          efeitosAtordoante: efeitoAtivo && efeitoAtordoante.vantagemPendente
            ? {
                ...encontro.efeitosAtordoante,
                [encontro.alvoSelecionadoId]: { ...efeitoAtordoante, vantagemPendente: false },
              }
            : encontro.efeitosAtordoante,
          pvAdversario: Math.max(0, encontro.pvAdversario - dano),
          furtivoUsadoNaRodada: Boolean(encontro.furtivoUsadoNaRodada || usaFurtivo),
          vexPorAlvo: proximoEstadoVex({
            vexPorAlvo: encontro.vexPorAlvo,
            alvoId: encontro.alvoSelecionadoId,
            rodada,
            acertou,
            dano,
            maestria: maestriaDoAtaque(ataque, encontro.perfilTreino?.maestrias),
          }),
          ataqueAbertura: rajada || encontro.ataqueAbertura || viaExtra
            ? encontro.ataqueAbertura
            : resultado,
          ataquesAcaoExtras: !rajada && (encontro.ataqueAbertura || viaExtra)
            ? [...ataquesAcaoExtras, resultado]
            : ataquesAcaoExtras,
          golpesRajada: rajada
            ? [...(encontro.golpesRajada ?? []), resultado]
            : encontro.golpesRajada,
          golpesRajadaRestantes: rajada
            ? encontro.golpesRajadaRestantes - 1
            : encontro.golpesRajadaRestantes,
        },
      };
    });
  }

  function alternarCondicaoTreino(alvoId, condicao) {
    const alternar = (condicoes = []) => condicoes.includes(condicao)
      ? condicoes.filter(item => item !== condicao)
      : [...condicoes, condicao];

    setSimulacaoCombate(atual => {
      const encontro = atual?.encontro;
      if (!encontro) return atual;

      return {
        ...atual,
        encontro: alvoId === 'jogador'
          ? {
              ...encontro,
              condicoesJogador: alternar(encontro.condicoesJogador),
            }
          : {
              ...encontro,
              alvos: encontro.alvos.map(alvo => alvo.id === alvoId
                ? { ...alvo, condicoes: alternar(alvo.condicoes) }
                : alvo
              ),
            },
      };
    });
  }

  function selecionarAlvoTreino(alvoId) {
    setSimulacaoCombate(atual => {
      const encontro = atual?.encontro;
      if (!encontro || encontro.turnoMonstro || encontro.furtividadePendente ||
          encontro.pvJogador <= 0 || encontro.alvoSelecionadoId === alvoId) return atual;

      const alvo = encontro.alvos.find(item => item.id === alvoId);
      if (!alvo || alvo.pvAdversario <= 0) return atual;

      const alvos = encontro.alvos.map(item =>
        item.id === encontro.alvoSelecionadoId
          ? {
              ...item,
              pvAdversario: encontro.pvAdversario,
              distancia: encontro.distancia,
              atordoadoAteRodada: encontro.atordoadoAteRodada ?? 0,
            }
          : item
      );

      return {
        ...atual,
        erroInicio: null,
        encontro: {
          ...encontro,
          alvos,
          alvoSelecionadoId: alvo.id,
          adversario: alvo.adversario,
          pvAdversario: alvo.pvAdversario,
          caAdversario: alvo.caAdversario,
          distancia: alvo.distancia,
          atordoadoAteRodada: alvo.atordoadoAteRodada,
        },
      };
    });
  }

  function moverJogadorNoTreino(direcao, valor) {
    const texto = String(valor ?? '').trim();
    const metros = Number(texto.replace(',', '.'));

    if (!texto || !Number.isFinite(metros) || metros <= 0 ||
        !['aproximar', 'afastar'].includes(direcao)) return;

    setSimulacaoCombate(atual => {
      const encontro = atual?.encontro;
      if (!encontro || encontro.turnoMonstro || encontro.furtividadePendente ||
          encontro.pvJogador <= 0 || encontro.pvAdversario <= 0 ||
          metros > encontro.movimentoRestante || encontro.acaoBonusUsada === 'mira-firme') return atual;

      if (
        encontro?.faseIniciativa !== 'jogador' ||
        encontro.teiaAtiva ||
        efeitosCondicoesTreino(encontro.condicoesJogador).impedeMovimento
      ) return atual;

      const avancar = direcao === 'aproximar';
      const espacoAteAlvo = Math.max(0, encontro.distancia - 1.5);
      if (avancar && metros > espacoAteAlvo) return atual;

      return {
        ...atual,
        erroInicio: null,
        encontro: {
          ...encontro,
          distancia: Number((encontro.distancia + (avancar ? -metros : metros)).toFixed(3)),
          movimentoRestante: Number((encontro.movimentoRestante - metros).toFixed(3)),
          moveuNesteTurno: true,
        },
      };
    });
  }

  // Retirar-se (Golpe Ardiloso): anda sem gastar o movimento do turno.
  // `valor` null = ficar onde está.
  function retirarArdilosoSimulacao(valor) {
    setSimulacaoCombate(atual => {
      const encontro = atual?.encontro;
      const pendente = encontro?.retiradaArdilosaPendente;
      if (!pendente) return atual;

      const metros = valor === null ? 0 : Number(String(valor).replace(',', '.'));
      if (valor !== null &&
          (!Number.isFinite(metros) || metros <= 0 || metros > pendente.metros + 0.001)) return atual;

      return {
        ...atual,
        distanciaRetirada: undefined,
        erroInicio: null,
        encontro: {
          ...encontro,
          retiradaArdilosaPendente: null,
          distancia: Number((encontro.distancia + metros).toFixed(3)),
        },
      };
    });
  }

  function ativarRajadaSimulacao() {
    setSimulacaoCombate(atual => {
      const encontro = atual?.encontro;
      if (
        !acaoBonusDisponivel(encontro) ||
        !encontro.recursoRajada?.saldo ||
        (!encontro.edicao2024 && !encontro.ataqueAbertura)
      ) return atual;

      return {
        ...atual,
        encontro: {
          ...encontro,
          recursoRajada: {
            ...encontro.recursoRajada,
            saldo: encontro.recursoRajada.saldo - 1,
          },
          rajadaUsada: true,
          golpesRajadaRestantes: 2,
          acaoBonusUsada: 'rajada',
        },
      };
    });
  }

  function usarMiraFirmeSimulacao() {
    setSimulacaoCombate(atual => {
      const encontro = atual?.encontro;
      if (!miraFirmeDisponivel(encontro)) return atual;

      return {
        ...atual,
        encontro: {
          ...encontro,
          acaoBonusUsada: 'mira-firme',
          miraFirmePendente: true,
          movimentoRestante: 0,
        },
      };
    });
  }

  function usarGolpeAtordoanteSimulacao() {
    const encontro = simulacaoCombate?.encontro;
    if (!encontro) return;

    if (efeitosCondicoesTreino(encontro.condicoesJogador).impedeAcoes) return;

    const veioDaRajada = Boolean(encontro.golpesRajada?.length);
    const veioDoAtaqueExtra = !veioDaRajada && Boolean(encontro.ataquesAcaoExtras?.length);

    const ultimoGolpe = encontro.golpesRajada?.at(-1) ??
      encontro.ataquesAcaoExtras?.at(-1) ??
      encontro.ataqueAbertura;

    if (!podeUsarGolpeAtordoante(encontro, ultimoGolpe)) return;

    const atributosTreino = encontro.perfilTreino.atributos;
    const sabedoria = Number(
      atributosTreino.wis ?? atributosTreino.wisdom ?? atributosTreino.sab
    );
    const proficiencia = encontro.perfilTreino.proficiencia;
    const salvaguardas = encontro.adversario.saving_throws ?? {};
    const atributos = encontro.adversario.attributes ?? {};
    const conMonstro = Number(atributos.con ?? atributos.constitution);
    const bonusCon = Number(
      salvaguardas.con ?? salvaguardas.constitution ??
      Math.floor((conMonstro - 10) / 2)
    );

    if (!Number.isFinite(sabedoria) || !Number.isInteger(proficiencia) ||
        proficiencia < 2 || !Number.isInteger(bonusCon)) {
      setSimulacaoCombate(atual => ({
        ...atual,
        erroInicio: 'Confira a Sabedoria e a proficiência da ficha e a Constituição do adversário.',
      }));
      return;
    }

    const cd = 8 + proficiencia + Math.floor((sabedoria - 10) / 2);
    const d20 = 1 + Math.floor(Math.random() * 20);
    const total = d20 + bonusCon;
    const atordoou = total < cd;
    const rodada = encontro.rodada ?? 1;
    const resultado = { d20, total, cd, atordoou };
    const golpeMarcado = { ...ultimoGolpe, golpeAtordoante: resultado };

    setSimulacaoCombate(atual => {
      if (atual?.encontro !== encontro) return atual;

      const veioDaRajada = Boolean(encontro.golpesRajada?.length);

      return {
        ...atual,
        erroInicio: null,
        encontro: {
          ...encontro,
          recursoRajada: {
            ...encontro.recursoRajada,
            saldo: encontro.recursoRajada.saldo - 1,
          },
          ataqueAbertura: veioDaRajada || veioDoAtaqueExtra
            ? encontro.ataqueAbertura
            : golpeMarcado,
          ataquesAcaoExtras: veioDoAtaqueExtra
            ? [...encontro.ataquesAcaoExtras.slice(0, -1), golpeMarcado]
            : encontro.ataquesAcaoExtras,
          golpesRajada: veioDaRajada
            ? [...encontro.golpesRajada.slice(0, -1), golpeMarcado]
            : encontro.golpesRajada,
          atordoadoAteRodada: atordoou && !encontro.edicao2024
            ? rodada + 1
            : encontro.atordoadoAteRodada,
          golpeAtordoanteUsado: true,
          efeitosAtordoante: encontro.edicao2024
            ? {
                ...encontro.efeitosAtordoante,
                [encontro.alvoSelecionadoId]: {
                  rodada, atordoou, vantagemPendente: !atordoou,
                },
              }
            : encontro.efeitosAtordoante,
          ultimoAtordoamento: resultado,
        },
      };
    });
  }

  function usarTecnicaMaoAberta(efeito, empurrao = 4.5) {
    const encontro = simulacaoCombate?.encontro;
    const golpe = encontro?.golpesRajada?.at(-1);
    if (encontro?.faseIniciativa !== 'jogador' || !golpe?.acertou ||
        golpe.maoAberta || golpe.alvoId !== encontro.alvoSelecionadoId ||
        encontro.pvAdversario <= 0 || encontro.pvJogador <= 0 ||
        !temTecnicaMaoAberta(encontro.perfilTreino?.classes) ||
        !['reacoes', 'empurrar', 'derrubar'].includes(efeito)) return;

    const mecanica = encontro.mecanicaMaoAberta;
    const maxEmpurrao = (mecanica?.empurrao_max_pes ?? 15) * 0.3;
    const condicaoDerrubar = mecanica?.derrubar?.condicao ?? 'Caído';

    const metros = Number(empurrao);
    if (efeito === 'empurrar' && !(metros > 0 && metros <= maxEmpurrao)) return;

    const bloqueiaReacoes = mecanica?.bloqueia_reacoes ?? !encontro.edicao2024;
    let descricao = bloqueiaReacoes
      ? 'Sem reações'
      : 'Sem ataques de oportunidade';
    let falhou = true;
    if (efeito !== 'reacoes') {
      const atributo = efeito === 'empurrar'
      ? 'str'
      : (mecanica?.derrubar?.salvaguarda ?? 'dex');
      const nome = atributo === 'str' ? 'strength' : 'dexterity';
      const { saving_throws: saves, attributes } = encontro.adversario;
      const bonus = Number(saves?.[atributo] ?? saves?.[nome] ??
        Math.floor((Number(attributes?.[atributo] ?? attributes?.[nome]) - 10) / 2));
      const sabedoria = Number(encontro.perfilTreino.atributos.wis ??
        encontro.perfilTreino.atributos.wisdom ?? encontro.perfilTreino.atributos.sab);
      const cd = 8 + encontro.perfilTreino.proficiencia + Math.floor((sabedoria - 10) / 2);
      if (!Number.isFinite(bonus) || !Number.isFinite(cd)) {
        setSimulacaoCombate(atual => atual?.encontro === encontro
          ? { ...atual, erroInicio: 'Confira a Sabedoria do monge e a salvaguarda do adversário.' }
          : atual);
        return;
      }
      const total = 1 + Math.floor(Math.random() * 20) + bonus;
      falhou = total < cd;
      const resultado = efeito === 'empurrar' ? `Empurrado ${metros} m` : 'Caiu';
      descricao = `${atributo === 'str' ? 'FOR' : 'DES'} ${total} contra CD ${cd} · ${falhou ? resultado : 'Resistiu'}`;
    }

    const distancia = falhou && efeito === 'empurrar'
      ? Number((encontro.distancia + metros).toFixed(3))
      : encontro.distancia;
    setSimulacaoCombate(atual => {
      if (atual?.encontro !== encontro) return atual;
      return {
        ...atual,
        erroInicio: null,
        encontro: {
          ...encontro,
          distancia,
          golpesRajada: [...encontro.golpesRajada.slice(0, -1), { ...golpe, maoAberta: descricao }],
          alvos: encontro.alvos.map(alvo => {
            if (alvo.id !== golpe.alvoId) return alvo;
            if (efeito === 'derrubar' && falhou) {
              return { ...alvo, condicoes: [...new Set([...(alvo.condicoes ?? []), condicaoDerrubar])] };
            }
            return efeito === 'empurrar' && falhou ? { ...alvo, distancia } : alvo;
          }),
        },
      };
    });
  }

  function usarLamentosDoTumulo(alvoId, distanciaEntreAlvos) {
    const encontro = simulacaoCombate?.encontro;
    const pendente = encontro?.lamentosPendentes;
    const texto = String(distanciaEntreAlvos ?? '').trim();
    const metros = Number(texto.replace(',', '.'));
    const alcance = Number(encontro?.mecanicaLamentos?.alcance_pes ?? 30) * 0.3;

    if (
      encontro?.faseIniciativa !== 'jogador' || !pendente ||
      encontro.golpeArdilosoPendente || encontro.pvJogador <= 0 ||
      !(encontro.usosLamentos > 0) || !texto ||
      !Number.isFinite(metros) || metros < 0 || metros > alcance ||
      alvoId === pendente.alvoOriginalId
    ) return;

    const alvo = encontro.alvos.find(item => item.id === alvoId);
    const pv = alvoId === encontro.alvoSelecionadoId
      ? encontro.pvAdversario
      : alvo?.pvAdversario;

    if (!alvo || !(pv > 0)) return;

    const dados = Array.from(
      { length: pendente.dados },
      () => 1 + Math.floor(Math.random() * 6)
    );
    const dano = dados.reduce((total, dado) => total + dado, 0);
    const pvDepois = Math.max(0, pv - dano);

    setSimulacaoCombate(atual => {
      if (atual?.encontro !== encontro) return atual;

      return {
        ...atual,
        encontro: {
          ...encontro,
          lamentosPendentes: null,
          usosLamentos: encontro.usosLamentos - 1,
          resultadoLamentos: `Lamentos do Túmulo · ${alvo.nome} · ${dados.join(' + ')} = ${dano} necrótico`,
          pvAdversario: alvoId === encontro.alvoSelecionadoId
            ? pvDepois
            : encontro.pvAdversario,
          alvos: encontro.alvos.map(item =>
            item.id === alvoId ? { ...item, pvAdversario: pvDepois } : item
          ),
        },
      };
    });
  }

  function manifestarEcoTreino(distancia) {
    const texto = String(distancia ?? '').trim();
    const metros = Number(texto.replace(',', '.'));

    if (!texto || !Number.isFinite(metros) || metros < 0 || metros > 4.5) return;

    setSimulacaoCombate(atual => {
      const encontro = atual?.encontro;
      if (
        !acaoBonusDisponivel(encontro) ||
        encontro.usosEncarnacao == null ||
        encontro.golpeArdilosoPendente
      ) return atual;

      return {
        ...atual,
        encontro: {
          ...encontro,
          acaoBonusUsada: 'manifestar-eco',
          ecoCavaleiro: {
            alvoReferenciaId: encontro.alvoSelecionadoId,
            rodadaManifestacao: encontro.rodada,
            distanciaJogadorAoAlvo: encontro.distancia,
            distanciaInicialDoJogador: metros,
            distanciaInicialDoAlvo: Math.abs(encontro.distancia - metros),
          },
        },
      };
    });
  }

  function aplicarDanoComHex(encontro, dano, origem) {
    const pvJogador = Math.max(0, encontro.pvJogador - dano);

    return {
      pvJogador,
      hexAtivo: Boolean(encontro.hexAtivo && pvJogador > 0),
      testesHexPendentes: !encontro.hexAtivo || pvJogador === 0
        ? []
        : [
            ...(encontro.testesHexPendentes ?? []),
            ...(dano > 0 ? [{ origem, cd: Math.max(10, Math.floor(dano / 2)) }] : []),
          ],
    };
  }

  function encerrarTurnoJogadorTreino() {
    setSimulacaoCombate(atual => {
      const encontro = atual?.encontro;
      if (
        encontro?.faseIniciativa !== 'jogador' ||
        encontro.pvJogador <= 0 ||
        encontro.furtividadePendente ||
        encontro.golpeArdilosoPendente
      ) return atual;

      return {
        ...atual,
        encontro: {
          ...encontro,
          faseIniciativa: 'depois',
          retiradaArdilosaPendente: null,
          lamentosPendentes: null,
          movimentoTaticoPendente: null,
        },
      };
    });
  }

  function comecarTurnoJogadorTreino() {
    setSimulacaoCombate(atual => {
      const encontro = atual?.encontro;

      if (encontro?.faseIniciativa !== 'antes' || encontro.pvJogador <= 0 ||
          proximoAdversarioDaRodada(encontro) ||
          encontro.turnoMonstro?.venenoPendente ||
          encontro.turnoMonstro?.teiaPendente ||
          (encontro.hexAtivo && encontro.testesHexPendentes?.length)) return atual;

      return {
        ...atual,
        encontro: {
          ...encontro,
          faseIniciativa: 'jogador',
          reacaoUsada: false,
          turnosMonstros: [
            ...(encontro.turnosMonstros ?? []),
            ...(encontro.turnoMonstro ? [encontro.turnoMonstro] : []),
          ],
          turnoMonstro: null,
        },
      };
    });
  }

  function proximoAdversarioDaRodada(encontro) {
    if (!encontro?.iniciativa ||
      !['antes', 'depois'].includes(encontro.faseIniciativa)) return null;

    const turnos = [
      ...(encontro.turnosMonstros ?? []),
      ...(encontro.turnoMonstro ? [encontro.turnoMonstro] : []),
    ];

    const posicaoJogador = encontro.iniciativa.findIndex(item => item.id === 'jogador');
    const ordemDaFase = encontro.faseIniciativa === 'antes'
      ? encontro.iniciativa.slice(0, posicaoJogador)
      : encontro.iniciativa.slice(posicaoJogador + 1);

    const alvo = ordemDaFase
      .map(item => encontro.alvos.find(a => a.id === item.id))
      .find(item => {
        if (!item) return false;

        const pv = item.id === encontro.alvoSelecionadoId
          ? encontro.pvAdversario
          : item.pvAdversario;

        return pv > 0 && !turnos.some(turno => turno.alvoId === item.id);
      });

    if (!alvo) return null;

    return alvo.id === encontro.alvoSelecionadoId
      ? {
          ...alvo,
          distancia: encontro.distancia,
          atordoadoAteRodada: encontro.atordoadoAteRodada ?? 0,
        }
      : alvo;
  }

  function rolarIniciativaTreino(bonusJogador) {
    const encontro = simulacaoCombate?.encontro;
    if (!encontro || encontro.iniciativa || encontro.furtividadePendente) return;

    const rolarD20 = () => 1 + Math.floor(Math.random() * 20);
    const d20Jogador = rolarD20();

    const iniciativa = [
      {
        id: 'jogador',
        nome: 'Você',
        total: d20Jogador + (Number(bonusJogador) || 0),
      },
      ...encontro.alvos.map(alvo => {
        const atributos = alvo.adversario.attributes ?? {};
        const destreza = Number(
          atributos.dex ?? atributos.dexterity ?? atributos.des ?? atributos.destreza ?? 10
        );
        const bonus = Number.isFinite(destreza) ? Math.floor((destreza - 10) / 2) : 0;

        return { id: alvo.id, nome: alvo.nome, total: rolarD20() + bonus };
      }),
    ].sort((a, b) => b.total - a.total);

    setSimulacaoCombate(atual => {
      if (atual?.encontro !== encontro) return atual;

      return {
        ...atual,
        encontro: {
          ...encontro,
          iniciativa,
          faseIniciativa: iniciativa[0].id === 'jogador' ? 'jogador' : 'antes',
        },
      };
    });
  }

  async function resolverTurnoMonstro() {
    const encontro = simulacaoCombate?.encontro;
    if (escolhendoAtaqueMonstroRef.current) return;

    if (
      !encontro ||
      encontro.furtividadePendente ||
      encontro.pvJogador <= 0 ||
      encontro.turnoMonstro?.venenoPendente ||
      encontro.turnoMonstro?.teiaPendente ||
      (encontro.hexAtivo && encontro.testesHexPendentes?.length > 0)
    ) return;

    const alvoDaVez = proximoAdversarioDaRodada(encontro);
    if (!alvoDaVez) return;

    const efeitosMonstro = efeitosCondicoesTreino(alvoDaVez.condicoes);
    const efeitosJogador = efeitosCondicoesTreino(encontro.condicoesJogador);

    const turnosMonstros = [
      ...(encontro.turnosMonstros ?? []),
      ...(encontro.turnoMonstro ? [encontro.turnoMonstro] : []),
    ];

    let registroFimVeneno = null;

    const registrarTurno = resultado => ({
      alvoId: alvoDaVez.id,
      nomeAdversario: alvoDaVez.nome,
      ...(registroFimVeneno ? { venenoArdiloso: registroFimVeneno } : {}),
      ...resultado,
    });

    if ((encontro.rodada ?? 1) === 1 && encontro.adversarioSurpreso) {
      setSimulacaoCombate(atual => {
        if (atual?.encontro !== encontro) return atual;

        return {
          ...atual,
          encontro: {
            ...encontro,
            turnosMonstros,
            turnoMonstro: registrarTurno({
              mensagem: 'O adversário perdeu o primeiro turno por surpresa.',
            }),
          },
        };
      });
      return;
    }


    const efeitoAtordoante = encontro.efeitosAtordoante?.[alvoDaVez.id];
    const rodadaDoEfeito = (encontro.rodada ?? 1) -
      (encontro.faseIniciativa === 'antes' ? 1 : 0);
    const efeitoAtivo = efeitoAtordoante?.rodada === rodadaDoEfeito;

    if (
      efeitosMonstro.impedeAcoes || (efeitoAtivo && efeitoAtordoante.atordoou) ||
      (alvoDaVez.atordoadoAteRodada ?? 0) > (encontro.rodada ?? 1)
    ) {
      setSimulacaoCombate(atual => {
        if (atual?.encontro !== encontro) return atual;

        return {
          ...atual,
          encontro: {
            ...encontro,
            turnosMonstros,
            turnoMonstro: registrarTurno({
              mensagem: 'O adversário perdeu o turno por estar atordoado.',
            }),
          },
        };
      });
      return;
    }

    const acoes = Array.isArray(alvoDaVez.adversario.actions)
      ? alvoDaVez.adversario.actions
      : [];

    const ataquesValidos = interpretarAcoesMonstro(acoes).filter(
      ataque => ataque.tipo !== 'teia' || !encontro.teiaAtiva
    );

    const velocidade = String(alvoDaVez.adversario.speed ?? '').match(
      /^\s*(?:(?:caminhada|walk(?:ing)?)\s*:?\s*)?(\d+(?:[.,]\d+)?)\s*(metros?|m\b|p[eé]s|ft\b)/i
    );

    const velocidadeEmMetros = velocidade && !efeitosMonstro.impedeMovimento
      ? Number(velocidade[1].replace(',', '.')) *
        (/^(?:p[eé]s|ft)$/i.test(velocidade[2]) ? 0.3 : 1) * (efeitoAtivo ? 0.5 : 1)
      : 0;

    const levantou = velocidadeEmMetros > 0 && alvoDaVez.condicoes?.includes('Caído');
    const deslocamento = levantou ? velocidadeEmMetros / 2 : velocidadeEmMetros;
    const distanciaInicial = alvoDaVez.distancia;

    const ataquesAoAlcance = ataquesValidos.filter(item =>
      distanciaInicial <= (item.alcanceLongo ?? item.alcance) + 0.001
    );

    const ataquesAposMover = ataquesValidos.filter(item =>
      distanciaInicial <= (item.alcanceLongo ?? item.alcance) + deslocamento + 0.001
    );
    const opcoes = (ataquesAoAlcance.length ? ataquesAoAlcance : ataquesAposMover).slice(0, 20);

    let ataque = opcoes[0];
    let origemEscolha = opcoes.length === 1 ? 'unica-opcao' : 'padrao';

    if (opcoes.length > 1) {
      escolhendoAtaqueMonstroRef.current = true;

      try {
        const { data } = await api.post(
          '/simulacao-combate/escolher-ataque',
          {
            monstro_id: String(alvoDaVez.adversario.id),
            indices: opcoes.map(item => item.indiceAcao),
          },
          { timeout: 6000 }
        );

        const escolhida = opcoes.find(item => item.indiceAcao === data.indice);
        if (escolhida) {
          ataque = escolhida;
          origemEscolha = data.origem;
        }
      } catch {
        // O primeiro ataque válido já está selecionado.
      } finally {
        escolhendoAtaqueMonstroRef.current = false;
      }
    }

    const ataqueDeReferencia = ataque ?? ataquesValidos[0];
    const movimento = ataqueDeReferencia
      ? Number(Math.min(
          deslocamento,
          Math.max(0, distanciaInicial - ataqueDeReferencia.alcance)
        ).toFixed(3))
      : 0;

    const distanciaFinal = Number((distanciaInicial - movimento).toFixed(3));

    const venenoArdiloso = encontro.venenosArdilosos?.[alvoDaVez.id];

    if (venenoArdiloso && alvoDaVez.condicoes?.includes('Envenenado')) {
      const bonusCon = bonusSalvaguardaAdversario(alvoDaVez.adversario, 'con');
      const expirou = (encontro.rodada ?? 1) >= venenoArdiloso.ateRodada;
      const teste = !expirou && bonusCon !== null
        ? resolverSalvaguarda({
            cd: venenoArdiloso.cd,
            bonus: bonusCon,
            rolarDado: faces => 1 + Math.floor(Math.random() * faces),
          })
        : null;

      registroFimVeneno = {
        cd: venenoArdiloso.cd,
        total: teste?.total ?? null,
        expirou,
        terminou: expirou || Boolean(teste && !teste.falhou),
      };
    }

    const posicaoDepoisDoTurno = {
      venenosArdilosos: registroFimVeneno?.terminou
        ? Object.fromEntries(
            Object.entries(encontro.venenosArdilosos ?? {}).filter(([id]) => id !== alvoDaVez.id)
          )
        : encontro.venenosArdilosos,
      distancia: alvoDaVez.id === encontro.alvoSelecionadoId
        ? distanciaFinal
        : encontro.distancia,
      alvos: encontro.alvos.map(alvo =>
        alvo.id === alvoDaVez.id ? {
          ...alvo,
          distancia: distanciaFinal,
          condicoes: (levantou
            ? alvo.condicoes.filter(condicao => condicao !== 'Caído')
            : (alvo.condicoes ?? []))
            .filter(condicao => !(registroFimVeneno?.terminou && condicao === 'Envenenado')),
        } : alvo
      ),
    };

    if (!ataque) {
      setSimulacaoCombate(atual => {
        if (atual?.encontro !== encontro) return atual;

        return {
          ...atual,
          encontro: {
            ...encontro,
            ...posicaoDepoisDoTurno,
            turnosMonstros,
            turnoMonstro: registrarTurno({
              movimento,
              mensagem: movimento > 0
                ? 'Ainda ficou fora do alcance.'
                : 'Nenhum ataque simples disponível ao alcance.',
            }),
          },
        };
      });
      return;
    }

    if (ataque.tipo === 'teia') {
      setSimulacaoCombate(atual => {
        if (atual?.encontro !== encontro) return atual;

        return {
          ...atual,
          encontro: {
            ...encontro,
            ...posicaoDepoisDoTurno,
            turnosMonstros,
            turnoMonstro: registrarTurno({
              nome: ataque.nome,
              origemEscolha,
              movimento,
              mensagem: `${ataque.nome} · Salvaguarda de DES CD ${ataque.cd}`,
              teiaPendente: { cd: ataque.cd, cdEscapar: ataque.cdEscapar },
            }),
          },
        };
      });
      return;
    }

    const rolarDado = faces => 1 + Math.floor(Math.random() * faces);
    const vantagemMonstro = Boolean(encontro.teiaAtiva || efeitosJogador.vantagemContra);
    const desvantagemMonstro = efeitosMonstro.desvantagemAoAtacar ||
      alvoDaVez.condicoes?.includes('Envenenado') ||
      (!levantou && alvoDaVez.condicoes?.includes('Caído')) ||
      (ataque.alcanceLongo != null && distanciaFinal > ataque.alcance + 0.001);
    const dadosAtaqueMonstro = [rolarDado(20)];

    if (Boolean(vantagemMonstro) !== Boolean(desvantagemMonstro)) {
      dadosAtaqueMonstro.push(rolarDado(20));
    }

    const d20 = desvantagemMonstro
      ? Math.min(...dadosAtaqueMonstro)
      : Math.max(...dadosAtaqueMonstro);
    console.log('[Ataque do monstro]', {
      ataque: ataque.nome,
      distanciaInicial,
      distanciaFinal,
      alcanceNormal: ataque.alcance,
      alcanceLongo: ataque.alcanceLongo,
      vantagemMonstro,
      desvantagemMonstro,
      dadosAtaqueMonstro,
      d20,
    });
    const total = d20 + ataque.bonus;
    const critico = d20 === 20;
    const acertou = critico || (d20 !== 1 && total >= encontro.caJogador);
    const dadosDano = acertou
      ? Array.from(
          { length: ataque.quantidade * (critico ? 2 : 1) },
          () => rolarDado(ataque.faces)
        )
      : [];

    const resistenciasFicha = ficha?.damage_resistances ?? ficha?.resistencias;
    const resistenciasJogador = [
      ...(Array.isArray(resistenciasFicha)
        ? resistenciasFicha
        : typeof resistenciasFicha === 'string'
          ? resistenciasFicha.split(/[,;]+/)
          : []),
      ...(encontro.perfilTreino?.resistencias ?? []),
    ];

    const parcelasAdicionais = acertou
      ? (ataque.danosAdicionais ?? []).map(parcela => {
          const dados = Array.from(
            { length: parcela.quantidade * (critico ? 2 : 1) },
            () => rolarDado(parcela.faces)
          );

          const danoRolado = dados.reduce((soma, dado) => soma + dado, 0);

          return {
            tipo: parcela.tipo,
            dados,
            danoRolado,
            dano: aplicarResistenciaTreino(danoRolado, parcela.tipo, resistenciasJogador),
          };
        })
      : [];

    const danoBase = acertou
      ? Math.max(0, dadosDano.reduce((soma, dado) => soma + dado, ataque.modificador))
      : 0;

    const dano = aplicarResistenciaTreino(
      danoBase,
      ataque.tipoDanoBase,
      resistenciasJogador
    ) + parcelasAdicionais.reduce((soma, parcela) => soma + parcela.dano, 0);

    const atributosJogador = encontro.perfilTreino?.atributos ?? {};
    const destrezaJogador = Number(
      atributosJogador.dex ?? atributosJogador.dexterity ?? atributosJogador.des
    );
    const reacao = acertou && !encontro.reacaoUsada
      ? escolherReacaoDefensiva({
          dano,
          nivelLadino: nivelNaClasse(encontro.perfilTreino?.classes, 'rogue'),
          nivelMonge: nivelNaClasse(encontro.perfilTreino?.classes, 'monk'),
          modDes: Number.isFinite(destrezaJogador)
            ? Math.floor((destrezaJogador - 10) / 2)
            : 0,
          edicao2024: encontro.edicao2024,
          fisico: ataque.fisico,
          rolarDado,
        })
      : null;
    const danoRecebido = reacao ? reacao.danoFinal : dano;

    setSimulacaoCombate(atual => {
      if (atual?.encontro !== encontro) return atual;

      return {
        ...atual,
        encontro: {
        ...encontro,
        ...posicaoDepoisDoTurno,
        ...aplicarDanoComHex(encontro, danoRecebido, ataque.nome),
        reacaoUsada: Boolean(encontro.reacaoUsada || reacao),
        turnosMonstros,
        turnoMonstro: registrarTurno({
          nome: ataque.nome,
          origemEscolha,
          d20,
          dadosAtaqueMonstro,
          total,
          acertou,
          critico,
          dano: danoRecebido,
          dadosDano,
          parcelasAdicionais,
          modificadorDano: ataque.modificador,
          reacao,
          movimento,
          venenoPendente: acertou ? ataque.veneno : null,
        }),
      },
      };
    });
  }

  function rolarVenenoSimulacao() {
    const encontro = simulacaoCombate?.encontro;
    const veneno = encontro?.turnoMonstro?.venenoPendente;
    if (!veneno || encontro.pvJogador <= 0) return;

    const salvaguardas = encontro.salvaguardasTreino ?? combat.saving_throws ?? {};
    const con = salvaguardas.con ?? salvaguardas.constitution;

    if (con == null || String(con).trim() === '' || !Number.isInteger(Number(con))) {
      setSimulacaoCombate(atual => ({
        ...atual,
        erroInicio: 'Preencha o bônus da salvaguarda de CON na ficha.',
      }));
      return;
    }

    const bonus = Number(con);
    const d20 = 1 + Math.floor(Math.random() * 20);
    const total = d20 + bonus;
    const passou = total >= veneno.cd;

    const dadosVeneno = Array.from(
      { length: veneno.quantidade * (encontro.turnoMonstro.critico ? 2 : 1) },
      () => 1 + Math.floor(Math.random() * veneno.faces)
    );
    const danoRolado = dadosVeneno.reduce((soma, dado) => soma + dado, 0);

    const dano = passou ? Math.floor(danoRolado / 2) : danoRolado;

    setSimulacaoCombate(atual => {
      if (atual?.encontro !== encontro) return atual;

      return {
        ...atual,
        erroInicio: null,
        encontro: {
          ...encontro,
          ...aplicarDanoComHex(encontro, dano, 'Veneno'),
          turnoMonstro: {
            ...encontro.turnoMonstro,
            venenoPendente: null,
            resultadoVeneno: { d20, bonus, total, cd: veneno.cd, passou, danoRolado, dano, dadosVeneno, },
          },
        },
      };
    });
  }

  function rolarSalvaguardaTeiaTreino() {
    const encontro = simulacaoCombate?.encontro;
    const teia = encontro?.turnoMonstro?.teiaPendente;
    if (!teia || encontro.pvJogador <= 0) return;

    const salvaguardas = combat.saving_throws ?? {};
    const atributos = encontro.perfilTreino?.atributos ?? ficha.attributes ?? {};
    const destreza = Number(atributos.dex ?? atributos.dexterity ?? atributos.des);
    const bonus = Number(
      salvaguardas.dex ?? salvaguardas.dexterity ?? salvaguardas.des ??
      Math.floor((destreza - 10) / 2)
    );

    if (!Number.isFinite(bonus)) {
      setSimulacaoCombate(atual => ({
        ...atual,
        erroInicio: 'Confira a Destreza ou o bônus de salvaguarda de DES.',
      }));
      return;
    }

    const d20 = 1 + Math.floor(Math.random() * 20);
    const total = d20 + bonus;
    const passou = total >= teia.cd;

    setSimulacaoCombate(atual => {
      if (atual?.encontro !== encontro) return atual;

      return {
        ...atual,
        erroInicio: null,
        encontro: {
          ...encontro,
          teiaAtiva: passou ? null : { cd: teia.cdEscapar },
          movimentoRestante: passou ? encontro.movimentoRestante : 0,
          turnoMonstro: {
            ...encontro.turnoMonstro,
            teiaPendente: null,
            mensagem: `Teia · DES ${total} contra CD ${teia.cd} · ${
              passou ? 'Escapou da teia' : 'Ficou Contido'
            }`,
          },
        },
      };
    });
  }

  function tentarSairDaTeiaTreino(atributo) {
    const encontro = simulacaoCombate?.encontro;
    if (encontro?.faseIniciativa !== 'jogador' || !encontro.teiaAtiva ||
        encontro.acaoGastaNaTeia || encontro.ataqueAbertura || encontro.pvJogador <= 0) {
      return;
    }

    if (efeitosCondicoesTreino(encontro.condicoesJogador).impedeAcoes) return;

    const atributos = encontro.perfilTreino?.atributos ?? ficha.attributes ?? {};
    const valor = atributo === 'for'
      ? Number(atributos.str ?? atributos.strength ?? atributos.for)
      : Number(atributos.dex ?? atributos.dexterity ?? atributos.des);

    if (!Number.isFinite(valor)) {
      setSimulacaoCombate(atual => ({
        ...atual,
        erroInicio: 'Confira o atributo escolhido pra escapar da teia.',
      }));
      return;
    }

    const cd = encontro.teiaAtiva.cd;
    const total = 1 + Math.floor(Math.random() * 20) + Math.floor((valor - 10) / 2);
    const passou = total >= cd;

    setSimulacaoCombate(atual => {
      if (atual?.encontro !== encontro) return atual;

      return {
        ...atual,
        erroInicio: null,
        encontro: {
          ...encontro,
          acaoGastaNaTeia: true,
          teiaAtiva: passou ? null : encontro.teiaAtiva,
          movimentoRestante: passou && encontro.acaoBonusUsada !== 'mira-firme'
            ? encontro.deslocamentoJogador
            : 0,
          resultadoEscapeTeia: `${atributo.toUpperCase()} ${total} contra CD ${cd} · ${
            passou ? 'Livre da teia' : 'Continua Contido'
          }`,
        },
      };
    });
  }

  function rolarConcentracaoHexSimulacao() {
    const encontro = simulacaoCombate?.encontro;
    const teste = encontro?.testesHexPendentes?.[0];

    if (!encontro?.hexAtivo || !teste || encontro.pvJogador <= 0 ||
        encontro.turnoMonstro?.venenoPendente) return;

    const salvaguardas = combat.saving_throws ?? {};
    const valor = salvaguardas.con ?? salvaguardas.constitution;
    const bonus = Number(valor);

    if (valor == null || String(valor).trim() === '' || !Number.isInteger(bonus)) {
      setSimulacaoCombate(atual => ({
        ...atual,
        erroInicio: 'Preencha o bônus da salvaguarda de CON na ficha.',
      }));
      return;
    }

    const d20 = 1 + Math.floor(Math.random() * 20);
    const total = d20 + bonus;
    const passou = total >= teste.cd;

    setSimulacaoCombate(atual => {
      if (atual?.encontro !== encontro) return atual;

      return {
        ...atual,
        erroInicio: null,
        encontro: {
          ...encontro,
          hexAtivo: passou,
          testesHexPendentes: passou ? encontro.testesHexPendentes.slice(1) : [],
          turnoMonstro: {
            ...encontro.turnoMonstro,
            testesConcentracaoHex: [
              ...(encontro.turnoMonstro?.testesConcentracaoHex ?? []),
              { ...teste, d20, bonus, total, passou },
            ],
          },
        },
      };
    });
  }

  function avancarRodadaSimulacao() {
    setSimulacaoCombate(atual => {
      const encontro = atual?.encontro;
      if (
        encontro?.faseIniciativa !== 'depois' ||
        encontro.turnoMonstro?.venenoPendente ||
        (encontro.hexAtivo && encontro.testesHexPendentes?.length > 0) ||
        proximoAdversarioDaRodada(encontro) ||
        encontro.pvJogador <= 0 ||
        encontro.turnoMonstro?.teiaPendente ||
        !encontro.alvos.some(alvo =>
          (alvo.id === encontro.alvoSelecionadoId
            ? encontro.pvAdversario
            : alvo.pvAdversario) > 0
        )
      ) return atual;

      const rodada = encontro.rodada ?? 1;

      return {
        ...atual,
        erroInicio: null,
        encontro: {
          ...encontro,
          rodada: rodada + 1,
          faseIniciativa: encontro.iniciativa[0].id === 'jogador' ? 'jogador' : 'antes',
          historicoRodadas: [
            ...(encontro.historicoRodadas ?? []),
            {
              rodada,
              ataque: encontro.ataqueAbertura,
              golpesRajada: encontro.golpesRajada ?? [],
              turnoMonstro: encontro.turnoMonstro,
              pvJogador: encontro.pvJogador,
              pvAdversario: encontro.pvAdversario,
              ataquesAcaoExtras: encontro.ataquesAcaoExtras ?? [],
              turnosMonstros: [
                ...(encontro.turnosMonstros ?? []),
                ...(encontro.turnoMonstro ? [encontro.turnoMonstro] : []),
              ],
            },
          ],
          ataqueAbertura: null,
          movimentoRestante: encontro.teiaAtiva ? 0 : encontro.deslocamentoJogador,
          acaoGastaNaTeia: false,
          resultadoEscapeTeia: null,
          ataquesAcaoExtras: [],
          turnoMonstro: null,
          turnosMonstros: [],
          rajadaUsada: false,
          acaoBonusUsada: null,
          furtivoUsadoNaRodada: false,
          encarnacaoUsadaNaRodada: false,
          encarnacoesNaRodada: 0,
          surtoNoTurno: false,
          movimentoTaticoPendente: null,
          ataqueLeveExtraUsado: false,
          golpeAtordoanteUsado: false,
          moveuNesteTurno: false,
          miraFirmePendente: false,
          reacaoUsada: encontro.iniciativa[0].id === 'jogador' ? false : encontro.reacaoUsada,
          passoNebulosoNestaRodada: false,
          registroPassoNebuloso: null,
          golpesRajada: [],
          golpesRajadaRestantes: 0,
          ultimoAtordoamento: null,
          hexNestaRodada: false,
        },
      };
    });
  }

  return {
    simulacaoCombate,
    setSimulacaoCombate,
    painelSimulacaoRef,
    abrirSimulacaoCombate,
    iniciarSimulacaoCombate,
    conjurarPassoNebulosoSimulacao,
    conjurarHexSimulacao,
    rolarFurtividadeSimulacao,
    atacarNaSimulacao,
    alternarCondicaoTreino,
    selecionarAlvoTreino,
    moverJogadorNoTreino,
    retirarArdilosoSimulacao,
    ativarRajadaSimulacao,
    usarGolpeAtordoanteSimulacao,
    usarTecnicaMaoAberta,
    manifestarEcoTreino,
    usarLamentosDoTumulo,
    usarMiraFirmeSimulacao,
    encerrarTurnoJogadorTreino,
    comecarTurnoJogadorTreino,
    proximoAdversarioDaRodada,
    rolarIniciativaTreino,
    resolverTurnoMonstro,
    rolarVenenoSimulacao,
    rolarSalvaguardaTeiaTreino,
    tentarSairDaTeiaTreino,
    rolarConcentracaoHexSimulacao,
    avancarRodadaSimulacao,
  };
}
