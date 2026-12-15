import { normalizarClasseParaEN } from '../utils/classTranslation';
import { useEffect, useRef, useState } from 'react';
import api from '../services/api';
import { acaoBonusDisponivel } from '../utils/acoesTreino';
import { efeitosCondicoesTreino } from '../utils/condicoes';
import {
  nivelNaClasse,
  limiteAtaquesPorAcao,
  temTecnicaMaoAberta,
  calcularPvRascunhoTreino
} from '../utils/habilidadesTreino';
import { maestriasDaFicha } from '../utils/maestriaArmas';
import { temEstiloDuasArmas } from '../utils/ataquesExtras';
import { calcularCaTreino } from '../utils/caTreino';
import {
  resolverAtaqueJogador, resolverTurnoDoMonstro, resolverVeneno,
  proximoAdversarioDaRodada, rolarIniciativa, selecionarAlvo, moverJogador,
  encerrarTurnoJogador, comecarTurnoJogador, avancarRodada,
  ativarRajada, usarMiraFirme, usarGolpeAtordoante,
} from '../utils/motorCombate';
import { usosDoSurtoDeAcao, usosDoSegundoFolego } from '../utils/guerreiro';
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

      const encontroInicial = {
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
        resistenciasFicha: ficha?.damage_resistances ?? ficha?.resistencias,
      };

      setSimulacaoCombate(atual => ({
        ...atual,
        iniciando: false,
        encontro: encontroInicial,
        encontroBase: encontroInicial,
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
    const resultado = resolverAtaqueJogador({
      encontro, ataque, rajada, escolhaArdilosa, peloEco, encarnacao, extra,
    });

    if (resultado.tipo === 'ignorar') return;

    setSimulacaoCombate(atual => {
      if (resultado.tipo === 'erro') return { ...atual, erroInicio: resultado.mensagem };
      if (atual?.encontro !== encontro) return atual;

      return {
        ...atual,
        ...(resultado.tipo === 'golpe' && { erroInicio: null }),
        encontro: resultado.encontro,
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
      const proximo = selecionarAlvo(atual?.encontro, alvoId);
      return proximo ? { ...atual, erroInicio: null, encontro: proximo } : atual;
    });
  }


  function moverJogadorNoTreino(direcao, valor) {
    setSimulacaoCombate(atual => {
      const proximo = moverJogador(atual?.encontro, direcao, valor);
      return proximo ? { ...atual, erroInicio: null, encontro: proximo } : atual;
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
      const proximo = ativarRajada(atual?.encontro);
      return proximo ? { ...atual, encontro: proximo } : atual;
    });
  }


  function usarMiraFirmeSimulacao() {
    setSimulacaoCombate(atual => {
      const proximo = usarMiraFirme(atual?.encontro);
      return proximo ? { ...atual, encontro: proximo } : atual;
    });
  }


  function usarGolpeAtordoanteSimulacao() {
    const encontro = simulacaoCombate?.encontro;
    const resultado = usarGolpeAtordoante({ encontro });

    if (resultado.tipo === 'ignorar') return;

    setSimulacaoCombate(atual => {
      if (resultado.tipo === 'erro') return { ...atual, erroInicio: resultado.mensagem };
      if (atual?.encontro !== encontro) return atual;

      return { ...atual, erroInicio: null, encontro: resultado.encontro };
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



  function encerrarTurnoJogadorTreino() {
    setSimulacaoCombate(atual => {
      const proximo = encerrarTurnoJogador(atual?.encontro);
      return proximo ? { ...atual, encontro: proximo } : atual;
    });
  }


  function comecarTurnoJogadorTreino() {
    setSimulacaoCombate(atual => {
      const proximo = comecarTurnoJogador(atual?.encontro);
      return proximo ? { ...atual, encontro: proximo } : atual;
    });
  }




  function rolarIniciativaTreino(bonusJogador) {
    const encontro = simulacaoCombate?.encontro;
    const proximo = rolarIniciativa({ encontro, bonusJogador });
    if (!proximo) return;

    setSimulacaoCombate(atual => {
      if (atual?.encontro !== encontro) return atual;

      return { ...atual, encontro: proximo };
    });
  }


  async function resolverTurnoMonstro() {
    const encontro = simulacaoCombate?.encontro;
    if (escolhendoAtaqueMonstroRef.current) return;

    const resistenciasFicha = ficha?.damage_resistances ?? ficha?.resistencias;
    const plano = resolverTurnoDoMonstro({ encontro, planejar: true, resistenciasFicha });
    if (plano.tipo === 'ignorar') return;

    let resultado = plano;

    if (plano.tipo === 'planejamento') {
      let escolha = null;

      if (plano.opcoes.length > 1) {
        escolhendoAtaqueMonstroRef.current = true;

        try {
          const { data } = await api.post(
            '/simulacao-combate/escolher-ataque',
            {
              monstro_id: String(plano.alvoDaVez.adversario.id),
              indices: plano.opcoes.map(item => item.indiceAcao),
            },
            { timeout: 6000 }
          );

          escolha = { indiceAcao: data.indice, origem: data.origem };
        } catch {
          // O primeiro ataque válido já está selecionado.
        } finally {
          escolhendoAtaqueMonstroRef.current = false;
        }
      }

      resultado = resolverTurnoDoMonstro({ encontro, escolha, resistenciasFicha });
    }

    setSimulacaoCombate(atual => {
      if (atual?.encontro !== encontro) return atual;

      return { ...atual, encontro: resultado.encontro };
    });
  }


  function rolarVenenoSimulacao() {
    const encontro = simulacaoCombate?.encontro;
    const resultado = resolverVeneno({
      encontro, salvaguardasFallback: combat.saving_throws,
    });

    if (resultado.tipo === 'ignorar') return;

    setSimulacaoCombate(atual => {
      if (resultado.tipo === 'erro') return { ...atual, erroInicio: resultado.mensagem };
      if (atual?.encontro !== encontro) return atual;

      return { ...atual, erroInicio: null, encontro: resultado.encontro };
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
      const proximo = avancarRodada(atual?.encontro);
      return proximo ? { ...atual, erroInicio: null, encontro: proximo } : atual;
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
