import { useEffect, useState } from 'react';
import api from '../services/api';
import { cinzel } from '../estilos';
import { normalizarClasseParaEN } from '../utils/classTranslation';
import MagiasDoCirculo, { circuloNovo } from './MagiasDoCirculo';
import SubclasseHomebrew from './SubclasseHomebrew';
import { carregarCartasHomebrew } from '../utils/subclassesHomebrew';

const ATRIBUTOS = [
  ['str', 'FOR'], ['dex', 'DES'], ['con', 'CON'],
  ['int', 'INT'], ['wis', 'SAB'], ['cha', 'CAR'],
];

const campo = 'rounded-sm border border-[#c8a84b30] bg-[#0f0e0c] px-2 py-1 text-sm';
const botao = 'rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#c8a84b] ' +
  'hover:bg-[#c8a84b15] disabled:opacity-40';

function normalizar(nome) {
  return String(nome || '').trim().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function nivelValido(valor) {
  const nivel = Number(valor);
  return Number.isInteger(nivel) && nivel >= 1 && nivel <= 20 ? nivel : null;
}

function mod(valor) {
  return Math.floor((valor - 10) / 2);
}

function sinal(valor) {
  return valor >= 0 ? `+${valor}` : String(valor);
}

function bonusProficiencia(nivel) {
  return 2 + Math.floor((nivel - 1) / 4);
}

function custoAumento(base, aumento) {
  let custo = 0;
  for (let i = 0; i < aumento; i++) custo += base + i >= 18 ? 2 : 1;
  return custo;
}

function nomesDosItens(itens) {
  if (!Array.isArray(itens)) return '';
  return itens.map(item =>
    typeof item === 'string' ? item : item?.nome || item?.name || ''
  ).filter(Boolean).join(' · ');
}

function montarClasses(ficha, nivelAtual) {
  const classes = Array.isArray(ficha.classes) ? ficha.classes : [];
  const validas = classes.flatMap(classe => {
    const nivel = nivelValido(classe?.level);
    return classe?.name && nivel ? [{ nome: classe.name, nivel }] : [];
  });

  if (validas.length) return validas;
  return ficha.class && nivelAtual ? [{ nome: ficha.class, nivel: nivelAtual }] : [];
}

function Atributos2024({
  marcos, atributos, botao,
  melhorias, setMelhorias, aumentos, setAumentos,
}) {

  const escolhas = marcos.filter(marco => marco.permiteMelhoria2024).length;
  if (escolhas === 0) return null;

  const pontos = melhorias * 2;
  const gastos = Object.values(aumentos).reduce((soma, valor) => soma + valor, 0);

  function ajustar(chave, delta) {
    const base = Number(atributos[chave]);

    setAumentos(atual => {
      const novo = (atual[chave] ?? 0) + delta;
      const gastosAtuais = Object.values(atual).reduce((soma, valor) => soma + valor, 0);

      if (novo < 0 || base + novo > 20 || gastosAtuais + delta > pontos) {
        return atual;
      }

      return { ...atual, [chave]: novo };
    });
  }

  return (
    <div className="space-y-3 border-t border-[#c8a84b20] pt-3">
      <label className="flex flex-wrap items-center gap-2 text-sm text-[#b5a78e]">
        Escolhas usadas em Melhoria de Atributo
        <select
          value={melhorias}
          onChange={e => {
            setMelhorias(Number(e.target.value));
          }}
          className="rounded-sm border border-[#c8a84b30] bg-[#161410] px-2 py-1"
        >
          {Array.from({ length: escolhas + 1 }, (_, n) => (
            <option key={n} value={n}>{n} de {escolhas}</option>
          ))}
        </select>
      </label>

      {melhorias > 0 && (
        <>
          <p className="text-sm text-[#b5a78e]">
            Pontos para simular: {pontos - gastos}/{pontos}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {ATRIBUTOS.map(([chave, rotulo]) => {
              if (atributos[chave] == null) return null;

              const base = Number(atributos[chave]);
              const aumento = aumentos[chave] ?? 0;

              return (
                <div key={chave} className="flex justify-between gap-2 text-sm">
                  <span>{rotulo} {base} → {base + aumento}</span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      className={botao}
                      aria-label={`Remover aumento de ${rotulo}`}
                      disabled={aumento === 0}
                      onClick={() => ajustar(chave, -1)}
                    >
                      −
                    </button>
                    <button
                      type="button"
                      className={botao}
                      aria-label={`Simular aumento de ${rotulo}`}
                      disabled={base + aumento >= 20 || gastos >= pontos}
                      onClick={() => ajustar(chave, 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export default function PlanejarNiveis({ personagemId, ficha, onFechar, onUsarNoTreino }) {
  const nivelAtual = nivelValido(ficha.level ?? ficha.total_level);
  const [aba, setAba] = useState('simular');
  const [regras, setRegras] = useState(null);
  const [retratos, setRetratos] = useState(null);
  const [nivelAntigo, setNivelAntigo] = useState(String(Math.max(1, (nivelAtual || 1) - 1)));
  const [trajetoria, setTrajetoria] = useState([]);
  const [novaClasse, setNovaClasse] = useState('');
  const [aumentos, setAumentos] = useState({});
  const [erro, setErro] = useState('');
  const edicaoFicha = String(ficha?.ruleset) === '2024' ? '2024' : '2014';
  const [edicaoSimulacao, setEdicaoSimulacao] = useState('');
  const edicaoCompendio = edicaoSimulacao || edicaoFicha;
  const [compendio, setCompendio] = useState(null);
  const [subclasses2024, setSubclasses2024] = useState({});
  const [subclasses2014, setSubclasses2014] = useState({});
  const [mensagemRascunho, setMensagemRascunho] = useState('');
  const [slotRascunho, setSlotRascunho] = useState('a');
  const [comparacaoRascunhos, setComparacaoRascunhos] = useState(null);
  const [planoAsi2024, setPlanoAsi2024] = useState(null);
  const [catalogoTalentos2014, setCatalogoTalentos2014] = useState([]);
  const [talentosEscolhidos2014, setTalentosEscolhidos2014] = useState([]);
  const [erroTalentos2014, setErroTalentos2014] = useState('');
  const [magiaToqueFeerico, setMagiaToqueFeerico] = useState('');
  const [elementoDraconico, setElementoDraconico] = useState('');
  const [versaoHomebrew, setVersaoHomebrew] = useState(0);

  useEffect(() => {
    let ativo = true;
    Promise.allSettled([
      api.get('/regras/progressao-2014'),
      api.get(`/characters/${personagemId}/niveis`),
    ]).then(([progressao, historico]) => {
      if (!ativo) return;
      if (progressao.status === 'fulfilled') setRegras(progressao.value.data.data || []);
      if (historico.status === 'fulfilled') setRetratos(historico.value.data.data || []);
      if (progressao.status === 'rejected' || historico.status === 'rejected') {
        setErro('Parte dos dados não carregou. Feche e abra o planejador para tentar de novo.');
      }
    });
    return () => { ativo = false; };
  }, [personagemId]);

  const classesAtuais = montarClasses(ficha, nivelAtual);
  const localizarRegra = nome => (regras || []).find(regra =>
    normalizar(regra.nome) === normalizar(nome) || regra.id === normalizar(nome)
  );
  const chaveClasse = nome => localizarRegra(nome)?.id || normalizar(nome);
  const niveisPorClasse = new Map(
    classesAtuais.map(classe => [chaveClasse(classe.nome), { ...classe }])
  );


  const consistentes = Boolean(nivelAtual) && classesAtuais.length > 0 &&
    classesAtuais.reduce((soma, classe) => soma + classe.nivel, 0) === nivelAtual;

  const compendioAtual = compendio?.edicao === edicaoCompendio ? compendio : null;

  const subclassesDaEdicao = edicaoCompendio === '2024' ? subclasses2024 : subclasses2014;
  const setSubclassesDaEdicao = edicaoCompendio === '2024'
    ? setSubclasses2024
    : setSubclasses2014;
  const habilidadesCompendio = compendioAtual?.habilidades ?? [];
  
  const marcos = [];

  const chaveAsi2024 = JSON.stringify([personagemId, nivelAtual, trajetoria]);
  const asi2024Atual = planoAsi2024?.chave === chaveAsi2024
    ? planoAsi2024
    : { chave: chaveAsi2024, melhorias: 0, aumentos: {} };

    const classesNoPlano = new Set(
      [...classesAtuais.map(classe => classe.nome), ...trajetoria]
        .map(nome => normalizarClasseParaEN(nome)?.trim().toLowerCase())
    );

    const opcoesSubclasse = habilidadesCompendio.filter(
      entrada => entrada.categoria === 'subclasse' && classesNoPlano.has(entrada.classe)
    );

  trajetoria.forEach((nome, indice) => {
    const id = chaveClasse(nome);
    const nomeClasseSemAcento = nome
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const classeCompendio = nomeClasseSemAcento === 'barbaro'
    ? 'barbarian'
    : (normalizarClasseParaEN(nome)?.trim().toLowerCase() || id);
    

    const anterior = niveisPorClasse.get(id);
    const nivel = (anterior?.nivel ?? 0) + 1;
    const nomeClasse = anterior?.nome || nome;
    const linhas = [];
    const regra = localizarRegra(nome);

    const asi = edicaoCompendio === '2014' &&
      Boolean(regra?.niveis_asi?.includes(nivel));
    let permiteMelhoria2024 = false;

    if (edicaoCompendio === '2014') {
      if (asi) linhas.push('Melhoria de atributo ou talento');
      if (regra?.nivel_arquetipo === nivel && regra.arquetipos?.length) {
        linhas.push(`Escolha de subclasse: ${regra.arquetipos.join(', ')}`);
      }
    }

    if (edicaoCompendio === '2024') {
      const progressao = habilidadesCompendio.find(
        entrada => entrada.categoria === 'classe' && entrada.slug === classeCompendio
      )?.mecanica;

      if (progressao?.nivel_subclasse === nivel) {
        linhas.push('Escolha de subclasse');
      }
      if (progressao?.niveis_talento?.includes(nivel)) {
        permiteMelhoria2024 = true;
        linhas.push('Melhoria de atributo ou outro talento elegível');
      }
      if (progressao?.nivel_dadiva_epica === nivel) {
        linhas.push('Dádiva Épica ou outro talento elegível');
      }
      if (progressao?.niveis_habilidade_subclasse?.includes(nivel)) {
        const subclasseSelecionada = subclassesDaEdicao[classeCompendio];

        const temCartaDaSubclasseNesseNivel = Boolean(subclasseSelecionada) &&
          habilidadesCompendio.some(habilidade =>
            habilidade.classe === classeCompendio &&
            habilidade.categoria === 'habilidade_subclasse' &&
            habilidade.nivel_classe === nivel &&
            habilidade.mecanica?.subclasse === subclasseSelecionada
          );

        if (!temCartaDaSubclasseNesseNivel) {
          linhas.push('Habilidade da subclasse');
        }
      }
    }

    for (const habilidade of habilidadesCompendio) {
      if (habilidade.classe !== classeCompendio) continue;

      const subclasseSelecionada = subclassesDaEdicao[classeCompendio];
      const valePraSubclasse =
        habilidade.categoria === 'habilidade_subclasse' &&
        Boolean(subclasseSelecionada) &&
        habilidade.mecanica?.subclasse === subclasseSelecionada;

      if (habilidade.categoria !== 'habilidade' && !valePraSubclasse) continue;

      if (habilidade.nivel_classe === nivel) {
        linhas.push(`Compêndio · ${habilidade.nome}`);
      }

      if (habilidade.mecanica?.mostrar_progressao_no_planejador !== true && ![
        'monk-martial-arts',
        'sneak-attack',
        'warlock-pact-magic',
        'warlock-eldritch-invocations',
        'barbarian-rage',
        'barbarian-weapon-mastery',
        'barbarian-rage-damage',
        'bard-bardic-inspiration',
        'bard-song-of-rest',
        'cleric-channel-divinity',
        'druid-wild-shape',
        'ranger-favored-enemy',
        'sorcerer-metamagic',
        'wizard-spellcasting',
        'bard-spellcasting',
        'cleric-spellcasting',
        'druid-spellcasting',
        'sorcerer-spellcasting',
        'warlock-cantrips',
        'bard-spell-circles',
        'cleric-spell-circles',
        'druid-spell-circles',
        'sorcerer-spell-circles',
        'wizard-spell-circles',
        'paladin-spell-circles',
        'ranger-spell-circles',
        'paladin-channel-divinity',
        'druid-wild-shape-uses',
        'druid-wild-shape-known-forms',
      ].includes(habilidade.slug)) {
        continue;
      }

      const progressao = habilidade.mecanica?.progressao;
      const dadoNovo = progressao?.[nivel];
      if (!dadoNovo || nivel <= habilidade.nivel_classe) continue;

      const marcoAnterior = Math.max(
        ...Object.keys(progressao).map(Number).filter(n => n < nivel)
      );
      const dadoAnterior = progressao[marcoAnterior];

      if (dadoAnterior) {
        linhas.push(`${habilidade.nome}: ${dadoAnterior} → ${dadoNovo}`);
      }
    }

    niveisPorClasse.set(id, { nome: nomeClasse, nivel });

    const subclasse = subclassesDaEdicao[classeCompendio];

    if (linhas.length || circuloNovo(classeCompendio, nivel, edicaoCompendio, subclasse)) {
      marcos.push({
        classeCompendio,
        subclasse,
        nivelTotal: nivelAtual + indice + 1,
        nome: nomeClasse,
        nivel,
        asi,
        permiteMelhoria2024,
        linhas,
      });
    }
  });

  function usarRascunhoNoTreino() {
    const classes = Array.from(niveisPorClasse, ([id, classe]) => {
      const nomeNormalizado = normalizar(classe.nome);
      const classeCompendio = nomeNormalizado === 'barbaro'
        ? 'barbarian'
        : (normalizarClasseParaEN(classe.nome)?.trim().toLowerCase() || id);
        

      return {
        ...classe,
        classeCompendio,
        subclasse: subclassesDaEdicao[classeCompendio] || null,
        talentos: [
          ...(ficha.feats ?? []),
          ...talentosAtivos2014.map(carta => ({
            slug: carta.slug,
            nome: carta.nome,
            descricao: carta.descricao,
            edicao_fonte: '2014',
          })),
        ],
      };
    });

    const habilidades = habilidadesCompendio.filter(carta =>
      classes.some(classe =>
        carta.classe === classe.classeCompendio &&
        carta.nivel_classe != null &&
        Number(carta.nivel_classe) <= classe.nivel &&
        (
          carta.categoria === 'habilidade' ||
          (
            carta.categoria === 'habilidade_subclasse' &&
            Boolean(classe.subclasse) &&
            carta.mecanica?.subclasse === classe.subclasse
          )
        )
      )
    );

    const atributosFinais = { ...atributos };

    for (const [chave] of ATRIBUTOS) {
      if (atributos[chave] == null) continue;

      const aumento = Number(aumentos[chave] ?? 0);
      atributosFinais[chave] = Number(atributos[chave]) + aumento;
    }

    onUsarNoTreino?.({
      edicao: edicaoCompendio,
      nivel: classes.reduce((soma, classe) => soma + classe.nivel, 0),
      classes,
      habilidades,
      atributos: atributosFinais,
      resistencias: edicaoCompendio === '2024' && elementoDraconico &&
      classes.some(classe =>
        classe.classeCompendio === 'sorcerer' &&
        Number(classe.nivel) >= 6 &&
        /draconic|drac[oô]nic/i.test(classe.subclasse ?? '')
      )
      ? [elementoDraconico]
      : [],
      magiasDoRascunho: talentosAtivos2014.some(carta => carta.slug === 'fey-touched')
      ? ['Passo Nebuloso', magiaToqueFeerico].filter(Boolean)
      : [],
    });
  }

useEffect(() => {
  let ativo = true;

  async function carregar() {
    const edicao = edicaoCompendio;
    const habilidades = await carregarCompendioDoPlanejador({ edicao });

    if (edicao === '2014') return habilidades;

    const [subclasses2014, habilidades2014] = await Promise.all([
      carregarCompendioDoPlanejador({ edicao: '2014', categoria: 'subclasse' }),
      carregarCompendioDoPlanejador({
        edicao: '2014',
        categoria: 'habilidade_subclasse',
      }),
    ]);

    const chaveSubclasse = (classe, slug) => `${classe}:${slug}`;
    const subclasses2024 = new Set(
      habilidades
        .filter(carta => carta.categoria === 'subclasse')
        .map(carta => chaveSubclasse(carta.classe, carta.slug))
    );

    const legadas = subclasses2014.filter(
      carta => !subclasses2024.has(chaveSubclasse(carta.classe, carta.slug))
    );

    const chavesLegadas = new Set(
      legadas.map(carta => chaveSubclasse(carta.classe, carta.slug))
    );

    const cartasLegadas = habilidades2014.filter(carta =>
      chavesLegadas.has(chaveSubclasse(carta.classe, carta.mecanica?.subclasse))
    );

    return [
      ...habilidades,
      ...[...legadas, ...cartasLegadas].map(carta => ({
        ...carta,
        edicaoLegada: '2014',
      })),
    ];
  }

  Promise.all([carregar(), carregarCartasHomebrew(edicaoCompendio).catch(() => [])])
    .then(([oficiais, homebrew]) => {
      if (ativo) setCompendio({ edicao: edicaoCompendio, habilidades: [...oficiais, ...homebrew] });
    })
    .catch(() => {
      if (ativo) setCompendio({ edicao: edicaoCompendio, erro: true });
    });

  return () => {
    ativo = false;
  };
}, [edicaoCompendio, versaoHomebrew]);

  const classesFuturas = [...niveisPorClasse.values()];
  const podeEscolherAfinidade = edicaoCompendio === '2024' &&
    classesFuturas.some(classe =>
      normalizarClasseParaEN(classe.nome)?.toLowerCase() === 'sorcerer' &&
      Number(classe.nivel) >= 6
    ) &&
    opcoesSubclasse.some(opcao =>
      opcao.classe === 'sorcerer' &&
      opcao.slug === subclassesDaEdicao.sorcerer &&
      /draconic|drac[oô]nic/i.test(`${opcao.slug} ${opcao.nome}`)
    );
  const nivelFuturo = (nivelAtual || 0) + trajetoria.length;
  const pontos = Math.max(0, Number(ficha.asi_points) || 0) +
    2 * marcos.filter(marco => marco.asi).length;
  const atributos = ficha.atributos || ficha.attributes || {};
  const temAtributo = chave => atributos[chave] != null &&
    String(atributos[chave]).trim() !== '' && Number.isInteger(Number(atributos[chave]));
  const gastosAtributos = Object.entries(aumentos).reduce((soma, [chave, valor]) =>
    soma + custoAumento(Number(atributos[chave]), valor), 0);

  const melhoriasNovas2014 = edicaoCompendio === '2014'
    ? marcos.filter(marco => marco.asi).length
    : 0;

  const vagasTalentos2014 = Math.min(
    melhoriasNovas2014,
    Math.max(0, Math.floor((pontos - gastosAtributos) / 2))
  );

  const talentosAtivos2014 = talentosEscolhidos2014.slice(0, vagasTalentos2014);
  const gastos = gastosAtributos + 2 * talentosAtivos2014.length;
  const retrato = retratos?.find(item => item.nivel === Number(nivelAntigo))?.retrato;

  function adicionarNivel(nome) {
    if (!nome || nivelFuturo >= 20 || !consistentes || !regras) return;
    setTrajetoria(prev => [...prev, nome]);
    setNovaClasse('');
  }

  function mudarAumento(chave, delta) {
    const base = Number(atributos[chave]);
    const atual = aumentos[chave] || 0;
    const novo = atual + delta;
    if (novo < 0 || base + novo > 20) return;

    const custo = gastos - custoAumento(base, atual) + custoAumento(base, novo);
    if (custo > pontos) return;
    setAumentos(prev => ({ ...prev, [chave]: novo }));
  }

const chaveBaseRascunho = `taverna:planejador:${personagemId}`;
const chaveRascunho = slotRascunho === 'b'
  ? `${chaveBaseRascunho}:b`
  : chaveBaseRascunho;

const baseRascunho = JSON.stringify([
  nivelAtual,
  classesAtuais
    .map(classe => `${chaveClasse(classe.nome)}:${classe.nivel}`)
    .sort(),
]);

const baseAtributosRascunho = JSON.stringify([
  Number(ficha?.asi_points ?? 0),
  ATRIBUTOS.map(([chave]) => atributos?.[chave] ?? null),
]);

function salvarRascunho() {
  try {
    localStorage.setItem(chaveRascunho, JSON.stringify({
      base: baseRascunho,
      trajetoria,
      baseAtributos: baseAtributosRascunho,
      edicaoSimulacao: edicaoCompendio,
      aumentos: edicaoCompendio === '2024' ? asi2024Atual.aumentos : aumentos,
      melhorias2024: edicaoCompendio === '2024' ? asi2024Atual.melhorias : 0,
      subclasses2024,
      subclasses2014,
    }));
    setComparacaoRascunhos(null);
    setMensagemRascunho('Rascunho salvo neste navegador.');
  } catch {
    setMensagemRascunho('Não foi possível salvar o rascunho neste navegador.');
  }
}

function lerAumentosRascunho(salvo) {
  if (salvo.baseAtributos !== baseAtributosRascunho) return {};
  return salvo.aumentos ?? {};
}

function retomarRascunho() {
  try {
    const salvo = JSON.parse(localStorage.getItem(chaveRascunho) ?? 'null');

    if (!salvo) {
      setMensagemRascunho('Ainda não tem rascunho salvo pra este personagem.');
      return;
    }

    if (salvo.base !== baseRascunho) {
      setMensagemRascunho('Os níveis da ficha mudaram desde que você salvou o rascunho.');
      return;
    }

    if (
      !Array.isArray(salvo.trajetoria) ||
      salvo.trajetoria.length > 20 - nivelAtual ||
      salvo.trajetoria.some(nome => typeof nome !== 'string' || !nome.trim())
    ) {
      setMensagemRascunho('O rascunho salvo está inválido.');
      return;
    }

    setTrajetoria(salvo.trajetoria);
    setEdicaoSimulacao(['2014', '2024'].includes(salvo.edicaoSimulacao)
      ? salvo.edicaoSimulacao
      : '');
    setSubclasses2024(salvo.subclasses2024 ?? { monk: salvo.subclasseMonge2024 ?? '' });
    setSubclasses2014(salvo.subclasses2014 ?? {});
    
    const edicaoSalva = salvo.edicaoSimulacao || edicaoFicha;
    const aumentosSalvos = lerAumentosRascunho(salvo);

    setAumentos(edicaoSalva === '2014' ? aumentosSalvos : {});
    setPlanoAsi2024(edicaoSalva === '2024' ? {
      chave: JSON.stringify([personagemId, nivelAtual, salvo.trajetoria]),
      melhorias: salvo.baseAtributos === baseAtributosRascunho
        ? salvo.melhorias2024 ?? 0
        : 0,
      aumentos: aumentosSalvos,
    } : null);

    setMensagemRascunho('Rascunho retomado.');
  } catch {
    setMensagemRascunho('Não foi possível ler o rascunho salvo.');
  }
}

function compararRascunhos() {
  setComparacaoRascunhos(null);

  try {
    const chaves = [chaveBaseRascunho, `${chaveBaseRascunho}:b`];
    const salvos = chaves.map(chave =>
      JSON.parse(localStorage.getItem(chave) ?? 'null')
    );

    if (salvos.some(salvo => !salvo)) {
      setMensagemRascunho('Salve um rascunho no A e outro no B pra comparar.');
      return;
    }

    if (salvos.some(salvo => salvo.base !== baseRascunho)) {
      setMensagemRascunho('Um dos rascunhos foi salvo com níveis diferentes dos atuais.');
      return;
    }

    const comparacao = salvos.map(salvo => {
      const classes = new Map(
        classesAtuais.map(classe => [chaveClasse(classe.nome), { ...classe }])
      );

      for (const nome of salvo.trajetoria) {
        const id = chaveClasse(nome);
        const anterior = classes.get(id);
        classes.set(id, {
          nome: anterior?.nome ?? nome,
          nivel: (anterior?.nivel ?? 0) + 1,
        });
      }

      const total = nivelAtual + salvo.trajetoria.length;
      const edicao = salvo.edicaoSimulacao || edicaoFicha;

      return {
        total,
        edicao,
        proficiencia: 2 + Math.floor((total - 1) / 4),
        classes: [...classes.values()],
        maoAberta: edicao === '2024' && (salvo.subclasses2024?.monk ?? salvo.subclasseMonge2024) === 'open-hand',
        atributosAlterados: ATRIBUTOS.flatMap(([chave, rotulo]) => {
          const aumento = lerAumentosRascunho(salvo)[chave] ?? 0;
          if (!aumento) return [];

          const antes = Number(atributos[chave]);
          return [{ chave, rotulo, antes, depois: antes + aumento }];
        }),
      };
    });

    setMensagemRascunho('');
    setComparacaoRascunhos(comparacao);
  } catch {
    setMensagemRascunho('Não foi possível ler os rascunhos salvos.');
  }
}

  async function carregarCompendioDoPlanejador(params) {
  const limite = 100;
  const cartas = [];

  for (let offset = 0; ; offset += limite) {
    const resposta = await api.get('/compendio', {
      params: { ...params, limite, offset },
    });

    const pagina = resposta.data.data;
    cartas.push(...pagina);

    if (pagina.length < limite) {
      return cartas;
    }
  }
}

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="planejar-niveis-titulo"
        onKeyDown={e => { if (e.key === 'Escape') onFechar(); }}
        className="max-h-[90dvh] w-full max-w-2xl space-y-4 overflow-y-auto
        rounded-sm border border-[#c8a84b40] bg-[#161410] p-4 sm:p-6"
      >
        <header className="flex items-center justify-between gap-3">
          <h2 id="planejar-niveis-titulo" style={cinzel} className="text-lg text-[#e8e0d0]">
            Planejar níveis
          </h2>
          <button autoFocus type="button" onClick={onFechar} className={botao}>Fechar</button>
        </header>

        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={aba === 'simular'}
            className={`${botao} ${aba === 'simular' ? 'bg-[#c8a84b20]' : ''}`}
            onClick={() => setAba('simular')}>Simular progressão</button>
          <button type="button" aria-pressed={aba === 'historico'}
            className={`${botao} ${aba === 'historico' ? 'bg-[#c8a84b20]' : ''}`}
            onClick={() => setAba('historico')}>Ver nível anterior</button>
        </div>

        {erro && <p role="alert" className="text-sm text-red-400">{erro}</p>}

        {aba === 'historico' ? (
          <div className="space-y-3">
            <p className="text-sm text-[#b5a78e]">Nível atual: {nivelAtual ?? '—'}</p>
            {nivelAtual > 1 && (
              <label className="flex items-center gap-2 text-sm">
                Nível pra consultar
                <select className={campo} value={nivelAntigo}
                  onChange={e => setNivelAntigo(e.target.value)}>
                  {Array.from({ length: nivelAtual - 1 }, (_, i) => i + 1).map(nivel => (
                    <option key={nivel} value={nivel}>Nível {nivel}</option>
                  ))}
                </select>
              </label>
            )}

            {nivelAtual <= 1 ? (
              <p className="text-sm text-[#b5a78e]">Ainda não há um nível anterior pra consultar.</p>
            ) : retrato ? (
              <>
                <div className="space-y-1 text-sm">
                  {(retrato.classes || []).map((classe, i) => (
                    <p key={`${classe.name}:${i}`}>
                      {classe.name} {classe.level}
                      {retrato.arquetipos?.[classe.name] && ` · ${retrato.arquetipos[classe.name]}`}
                    </p>
                  ))}
                  {!retrato.classes?.length && retrato.classe && <p>{retrato.classe}</p>}
                  {retrato.arquetipo && <p>{retrato.arquetipo}</p>}
                  <p className="text-[#b5a78e]">
                    HP máximo {retrato.combate?.hp_max ?? '—'} ·
                    {' '}Proficiência {retrato.combate?.proficiencia ?? '—'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 text-sm text-[#e1c77c]">
                  {ATRIBUTOS.map(([chave, rotulo]) => (
                    <span key={chave}>{rotulo} {retrato.atributos?.[chave] ?? '—'}</span>
                  ))}
                </div>
                {!!nomesDosItens(retrato.features) && (
                  <p className="text-sm">Habilidades · {nomesDosItens(retrato.features)}</p>
                )}
                {!!nomesDosItens(retrato.talentos) && (
                  <p className="text-sm">Talentos · {nomesDosItens(retrato.talentos)}</p>
                )}
              </>
            ) : (
              <p className="text-sm text-[#b5a78e]">
                {retratos ? 'Sem retrato salvo pra esse nível.'
                  : erro ? 'O histórico não carregou.' : 'Carregando níveis anteriores…'}
              </p>
            )}
          </div>
        ) : !consistentes ? (
          <p className="text-sm text-[#b5a78e]">
            Confira se a soma dos níveis de classe bate com o nível total da ficha.
          </p>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-[#e1c77c]">
              Nível {nivelAtual} → {nivelFuturo} · Proficiência
              {' '}{sinal(bonusProficiencia(nivelAtual))} → {sinal(bonusProficiencia(nivelFuturo))}
            </p>

            <div className="flex flex-wrap gap-2">
              {classesFuturas.map(classe => (
                <button key={chaveClasse(classe.nome)} type="button" className={botao}
                  disabled={!regras || nivelFuturo >= 20}
                  onClick={() => adicionarNivel(classe.nome)}>
                  {classe.nome} {classe.nivel} · +1 nível
                </button>
              ))}
              <button type="button" className={botao} disabled={!trajetoria.length}
                onClick={() => {
                  setTrajetoria(prev => prev.slice(0, -1));
                  setAumentos({});
                }}>
                Desfazer último nível
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <select aria-label="Nova classe na simulação" className={campo}
                value={novaClasse} onChange={e => setNovaClasse(e.target.value)}>
                <option value="">Adicionar outra classe…</option>
                {(regras || []).filter(regra => !niveisPorClasse.has(regra.id)).map(regra => (
                  <option key={regra.id} value={regra.nome}>{regra.nome}</option>
                ))}
              </select>
              <button type="button" className={botao} disabled={!novaClasse || nivelFuturo >= 20}
                onClick={() => adicionarNivel(novaClasse)}>
                Adicionar nível nessa classe
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className={botao}
                disabled={!consistentes || trajetoria.length === 0}
                onClick={salvarRascunho}
              >
                Salvar rascunho
              </button>
            
            {onUsarNoTreino && (
              <button
                type="button"
                onClick={usarRascunhoNoTreino}
                disabled={!consistentes || !compendioAtual || Boolean(compendioAtual.erro)}
                className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#e1c77c] disabled:opacity-50"
              >
                Usar no treino
              </button>
            )}

              <button
                type="button"
                className={botao}
                disabled={!consistentes}
                onClick={retomarRascunho}
              >
                Retomar rascunho
              </button>

              <button
                type="button"
                className={botao}
                disabled={!consistentes}
                aria-expanded={Boolean(comparacaoRascunhos)}
                onClick={() => {
                  if (comparacaoRascunhos) setComparacaoRascunhos(null);
                  else compararRascunhos();
                }}
              >
                {comparacaoRascunhos ? 'Fechar comparação' : 'Comparar A e B'}
              </button>

              <select
                aria-label="Rascunho selecionado"
                value={slotRascunho}
                onChange={e => {
                  setSlotRascunho(e.target.value);
                  setMensagemRascunho('');
                }}
                className="rounded-sm border border-[#c8a84b30] bg-[#161410] px-2 py-1 text-sm text-[#e8e0d8]"
              >
                <option value="a">Rascunho A</option>
                <option value="b">Rascunho B</option>
              </select>

              {mensagemRascunho && (
                <span role="status" className="text-xs text-[#b5a78e]">
                  {mensagemRascunho}
                </span>
              )}
            </div>

            {comparacaoRascunhos && (
              <div className="grid gap-3 sm:grid-cols-2">
                {comparacaoRascunhos.map((plano, indice) => (
                  <section
                    key={indice}
                    className="rounded-sm border border-[#c8a84b25] bg-[#0f0e0c] p-3 text-sm"
                  >
                    <h3 style={cinzel} className="mb-2 text-[#e1c77c]">
                      Rascunho {indice === 0 ? 'A' : 'B'} · {plano.edicao}
                    </h3>
                    <p>Nível total {plano.total} · Proficiência +{plano.proficiencia}</p>
                    <ul className="mt-2 space-y-1">
                      {plano.classes.map(classe => (
                        <li key={classe.nome}>{classe.nome} {classe.nivel}</li>
                      ))}
                    </ul>
                    {plano.atributosAlterados.length > 0 && (
                      <ul className="mt-2 space-y-1 border-t border-[#c8a84b20] pt-2 text-[#b5a78e]">
                        {plano.atributosAlterados.map(({ chave, rotulo, antes, depois }) => (
                          <li key={chave}>{rotulo} {antes} → {depois}</li>
                        ))}
                      </ul>
                    )}
                  </section>
                ))}
              </div>
            )}

            <p role="status" className="text-xs text-[#b5a78e]">
              {compendioAtual?.erro
                ? 'Não foi possível consultar o Compêndio.'
                : compendioAtual
                  ? `Habilidades cadastradas no Compêndio · ${edicaoCompendio}`
                  : 'Carregando habilidades do Compêndio…'}
            </p>

            <label className="flex flex-wrap items-center gap-2 text-sm text-[#b5a78e]">
              Edição da simulação
              <select
                value={edicaoSimulacao}
                onChange={e => setEdicaoSimulacao(e.target.value)}
                className="rounded-sm border border-[#c8a84b30] bg-[#161410] px-2 py-1 text-[#e8e0d8]"
              >
                <option value="">Usar edição da ficha ({edicaoFicha})</option>
                <option value="2014">5e · 2014</option>
                <option value="2024">5e · 2024</option>
              </select>
            </label>

            <SubclasseHomebrew edicao={edicaoCompendio} onMudou={() => setVersaoHomebrew(v => v + 1)} />

            {[...new Set(opcoesSubclasse.map(opcao => opcao.classe))].map(classe => (
              <label key={classe} className="flex flex-wrap items-center gap-2 text-sm text-[#b5a78e]">
                Subclasse no rascunho · {({ monk: 'Monge', fighter: 'Guerreiro', rogue: 'Ladino' })[classe] ?? classe}
                <select
                  value={subclassesDaEdicao[classe] ?? ''}
                  onChange={e => {
                    const slug = e.target.value;
                    setSubclassesDaEdicao(atual => ({ ...atual, [classe]: slug }));
                  }}
                  className="rounded-sm border border-[#c8a84b30] bg-[#161410] px-2 py-1 text-[#e8e0d8]"
                >
                  <option value="">Sem subclasse selecionada</option>
                  {opcoesSubclasse.filter(opcao => opcao.classe === classe).map(opcao => (
                    <option key={opcao.slug} value={opcao.slug}>
                      {opcao.nome}{opcao.edicaoLegada ? ' · Legado 2014' : ''}
                    </option>
                  ))}
                </select>
              </label>
            ))}

            {podeEscolherAfinidade && (
              <label className="flex flex-wrap items-center gap-2 text-sm text-[#b5a78e]">
                Afinidade Elemental
                <select
                  value={elementoDraconico}
                  onChange={e => setElementoDraconico(e.target.value)}
                  className={campo}
                >
                  <option value="">Escolher resistência</option>
                  <option value="acido">Ácido</option>
                  <option value="eletrico">Elétrico</option>
                  <option value="fogo">Fogo</option>
                  <option value="frio">Frio</option>
                  <option value="veneno">Veneno</option>
                </select>
              </label>
            )}

            {marcos.map(marco => (
              <div key={marco.nivelTotal} className="border-l-2 border-[#c8a84b60] pl-3 text-sm">
                <p className="text-[#e1c77c]">
                  Nível {marco.nivelTotal} · {marco.nome} {marco.nivel}
                </p>
                {marco.linhas.map(linha => {
                  const carta = habilidadesCompendio.find(h =>
                    h.classe === marco.classeCompendio &&
                    h.nivel_classe === marco.nivel &&
                    `Compêndio · ${h.nome}` === linha
                  );
                  return carta?.descricao ? (
                    <details key={linha} className="text-[#b5a78e]">
                      <summary className="cursor-pointer">{linha}</summary>
                      <p className="whitespace-pre-line pl-3">{carta.descricao}</p>
                    </details>
                  ) : (
                    <p key={linha} className="text-[#b5a78e]">{linha}</p>
                  );
                })}
                <MagiasDoCirculo
                  key={`${marco.classeCompendio}:${marco.subclasse}:${marco.nivel}:${edicaoCompendio}`}
                  subclasse={marco.subclasse}
                  classe={marco.classeCompendio}
                  nivel={marco.nivel}
                  edicao={edicaoCompendio}
                />
              </div>
            ))}

            {edicaoCompendio === '2014' && (
            <div className="space-y-2 border-t border-[#c8a84b20] pt-3">
              <p className="text-sm text-[#b5a78e]">Pontos para simular: {pontos - gastos}/{pontos}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {ATRIBUTOS.filter(([chave]) => temAtributo(chave)).map(([chave, rotulo]) => {
                  const base = Number(atributos[chave]);
                  const aumento = aumentos[chave] || 0;
                  const novo = base + aumento;
                  return (
                    <div key={chave} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span>
                        {rotulo} {base} → {novo} ({sinal(mod(base))} → {sinal(mod(novo))})
                      </span>
                      <div className="flex gap-1">
                        <button type="button" className={botao} disabled={aumento === 0}
                          aria-label={`Remover aumento de ${rotulo}`}
                          onClick={() => mudarAumento(chave, -1)}>−</button>
                        <button type="button" className={botao}
                          disabled={novo >= 20 || gastos + (novo >= 18 ? 2 : 1) > pontos}
                          aria-label={`Simular aumento de ${rotulo}`}
                          onClick={() => mudarAumento(chave, 1)}>+</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            )}

            {melhoriasNovas2014 > 0 && (
              <div className="mt-3 space-y-2 text-sm">
                {!catalogoTalentos2014.length && (
                  <button
                    type="button"
                    className={botao}
                    onClick={async () => {
                      setErroTalentos2014('');
                      try {
                        const { data } = await api.get('/compendio', {
                          params: { edicao: '2014', categoria: 'talento', limite: 100 },
                        });
                        const cartas = data.data ?? [];
                        setCatalogoTalentos2014(cartas);
                        if (!cartas.length) setErroTalentos2014('Nenhum talento de 2014 encontrado.');
                      } catch {
                        setErroTalentos2014('Não foi possível carregar os talentos de 2014.');
                      }
                    }}
                  >
                    Buscar talentos de 2014
                  </button>
                )}

                {erroTalentos2014 && <p role="alert">{erroTalentos2014}</p>}

                {catalogoTalentos2014.length > 0 && (
                  <label className="flex flex-wrap items-center gap-2">
                    Talento no rascunho
                    <select
                      value=""
                      disabled={talentosAtivos2014.length >= vagasTalentos2014}
                      onChange={e => {
                        const carta = catalogoTalentos2014.find(item => item.slug === e.target.value);
                        if (carta) setTalentosEscolhidos2014([...talentosAtivos2014, carta]);
                      }}
                      className="rounded-sm border border-[#c8a84b40] bg-[#161410] px-2 py-1"
                    >
                      <option value="">Escolha um talento</option>
                      {catalogoTalentos2014
                        .filter(carta => !talentosAtivos2014.some(item => item.slug === carta.slug))
                        .map(carta => (
                          <option key={carta.slug} value={carta.slug}>{carta.nome}</option>
                        ))}
                    </select>
                  </label>
                )}

                {talentosAtivos2014.some(carta => carta.slug === 'fey-touched') && (
                  <label className="flex flex-wrap items-center gap-2 text-sm">
                    Magia de 1º círculo do Toque Feérico
                    <select
                      value={magiaToqueFeerico}
                      onChange={e => setMagiaToqueFeerico(e.target.value)}
                      className="rounded-sm border border-[#c8a84b40] bg-[#161410] px-2 py-1"
                    >
                      <option value="">Escolher magia</option>
                      <option value="Bênção">Bênção</option>
                      <option value="Comando">Comando</option>
                      <option value="Detectar Magia">Detectar Magia</option>
                      <option value="Hex">Hex</option>
                    </select>
                  </label>
                )}

                {talentosAtivos2014.map(carta => (
                  <div key={carta.slug} className="flex items-center gap-2">
                    <span>{carta.nome} · 2 pontos</span>
                    <button
                      type="button"
                      className={botao}
                      onClick={() => setTalentosEscolhidos2014(
                        talentosAtivos2014.filter(item => item.slug !== carta.slug)
                      )}
                    >
                      Remover
                    </button>
                  </div>
                ))}
              </div>
            )}

            {edicaoCompendio === '2024' && (
              <Atributos2024
                key={JSON.stringify([personagemId, nivelAtual, trajetoria])}
                marcos={marcos}
                atributos={atributos}
                botao={botao}
                melhorias={asi2024Atual.melhorias}
                aumentos={asi2024Atual.aumentos}
                setMelhorias={melhorias => setPlanoAsi2024({
                  chave: chaveAsi2024,
                  melhorias,
                  aumentos: {},
                })}
                setAumentos={atualizar => setPlanoAsi2024(anterior => {
                  const atual = anterior?.chave === chaveAsi2024 ? anterior : asi2024Atual;
                  const novos = typeof atualizar === 'function'
                    ? atualizar(atual.aumentos)
                    : atualizar;
                  return { ...atual, aumentos: novos };
                })}
              />
            )}

            <p className="text-xs text-[#b5a78e]">
              Fechar descarta o rascunho. Requisitos de multiclasse, efeitos de talentos,
              HP futuro e CA dependem das escolhas reais da ficha.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}