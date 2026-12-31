import { cinzel, crimson } from '../estilos';
import { ARMAS_PARA_SELECAO } from '../utils/maestriaArmas';
import { getCampanhaId } from '../utils/campanha';
import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import html2pdf from 'html2pdf.js';
import { createPortal } from 'react-dom';
import { normalizarClasseParaEN, traduzirClasseParaExibicao } from '../utils/classTranslation';
import TextoWiki from '../components/TextoWiki';
import usePolling from '../utils/usePolling';
import { notificar, confirmar } from '../utils/notificar';
import DataMundo from '../components/DataMundo';
import SessaoZeroFicha from "../components/SessaoZeroFicha";
import HistoricoFicha from '../components/HistoricoFicha';
import { rolarNoServidor, montarExpressao } from '../services/rolagens';
import MesaFeed from '../components/MesaFeed';
import Retrato from '../components/Retrato';
import PopupMensagem from '../components/PopupMensagem';
import OuvirBoatos from '../components/OuvirBoatos';
import EstadoVazio from '../components/EstadoVazio';
import { PedidosRolagemFicha } from '../components/PedidosRolagem';
import { useUser } from '../context/UserContext';
import PlanejarNiveis from '../components/PlanejarNiveis';
import AcoesDoTreino from '../components/AcoesDoTreino';
import { acaoBonusDisponivel, ataqueAlcancaNoTreino, distanciaDoEcoAoAlvo, ataqueCorpoACorpoNoTreino } from '../utils/acoesTreino';
import { CONDICOES } from '../utils/condicoes';
import useSimulacaoCombate from '../hooks/useSimulacaoCombate';
import { REGRAS_CA_TREINO } from '../utils/caTreino';
import CondicoesDoTreino from '../components/CondicoesDoTreino';
import SalvaguardasDoTreino from '../components/SalvaguardasDoTreino';
import { salvaguardasDaFicha } from '../utils/salvaguardasFicha';
import PactoBruxo from '../components/PactoBruxo';
import { nivelDeBruxo } from '../utils/bruxo';
import CreditoSRD from '../components/CreditoSRD';
import { calcularMagia } from '../utils/magias';
import { validarFicha } from '../utils/validarFicha';

const CAMPANHA_ID = getCampanhaId();
const attrLabel = { str: 'FOR', dex: 'DES', con: 'CON', int: 'INT', wis: 'SAB', cha: 'CAR' };
const tipoColor = {
  'magia': '#7ab8d4',
  'feature racial': '#a8c87a',
  'feature de classe': '#c8a84b',
  'perícia': '#c87ab8',
};
const ATIVIDADES_DOWNTIME = ['treinar', 'trabalhar', 'pesquisar', 'viajar', 'fabricar item', 'investigar', 'socializar', 'descansar'];
 const TIPOS_MOMENTO = ['😂', '💀', '🩸', '❤️', '🍺', '⚠️'];

const combatFields = [
  { label: 'HP ATUAL', campo: 'hp', tipo: 'number' },
  { label: 'HP MÁXIMO', campo: 'hp_max', tipo: 'number' },
  { label: 'CA', campo: 'ac', tipo: 'number' },
  { label: 'INICIATIVA', campo: 'initiative', tipo: 'number' },
  { label: 'VELOCIDADE', campo: 'speed', tipo: 'number' },
  { label: 'BÔNUS PROF.', campo: 'proficiency_bonus', tipo: 'number' },
  { label: 'PERC. PASSIVA', campo: 'passive_perception', tipo: 'number' },
  { label: 'DADO DE VIDA', campo: 'hit_dice', tipo: 'text' },
];

const saveLabel = { str: 'FOR', dex: 'DES', con: 'CON', int: 'INT', wis: 'SAB', cha: 'CAR' };

const limparTexto = t => (t || '').replace(/\\n/g, '\n').replace(/^"|"$/g, '').trim();

function getTemaClasse(classe) {
  if (!classe) return '';
  const c = classe.toLowerCase();
  if (c.includes('fighter') || c.includes('guerreiro')) return 'tema-guerreiro';
  if (c.includes('wizard') || c.includes('mago')) return 'tema-mago';
  if (c.includes('druid') || c.includes('druida')) return 'tema-druida';
  if (c.includes('rogue') || c.includes('ladino')) return 'tema-ladino';
  if (c.includes('paladin') || c.includes('paladino')) return 'tema-paladino';
  if (c.includes('barbarian') || c.includes('bárbaro')) return 'tema-barbaro';
  if (c.includes('bard') || c.includes('bardo')) return 'tema-bardo';
  if (c.includes('cleric') || c.includes('clérigo')) return 'tema-clerigo';
  if (c.includes('monk') || c.includes('monge')) return 'tema-monge';
  if (c.includes('ranger') || c.includes('caçador')) return 'tema-cacador';
  if (c.includes('sorcerer') || c.includes('feiticeiro')) return 'tema-feiticeiro';
  if (c.includes('warlock') || c.includes('bruxo')) return 'tema-bruxo';
  return '';
}

function getIconeClasse(classe) {
  if (!classe) return '⚔';
  const c = classe.toLowerCase();
  if (c.includes('fighter') || c.includes('guerreiro')) return '⚔';
  if (c.includes('wizard') || c.includes('mago')) return '📖';
  if (c.includes('druid') || c.includes('druida')) return '🌿';
  if (c.includes('rogue') || c.includes('ladino')) return '🗡';
  if (c.includes('paladin') || c.includes('paladino')) return '🛡';
  if (c.includes('barbarian') || c.includes('bárbaro')) return '🪓';
  if (c.includes('bard') || c.includes('bardo')) return '🎵';
  if (c.includes('cleric') || c.includes('clérigo')) return '✟';
  if (c.includes('monk') || c.includes('monge')) return '☯';
  if (c.includes('ranger') || c.includes('caçador')) return '🏹';
  if (c.includes('sorcerer') || c.includes('feiticeiro')) return '✦';
  if (c.includes('warlock') || c.includes('bruxo')) return '👁';
  return '⚔';
}


function ModalAsi({ aberto, onFechar, onConfirmar, atributos, pontosGuardados = 0 }) {
  const [modo, setModo] = useState("atributos");
  const [alocacao, setAlocacao] = useState({});
  const [featNome, setFeatNome] = useState("");
  const [featDescricao, setFeatDescricao] = useState("");

const pontosDisponiveis = 2 + pontosGuardados;

function calcularCusto(distribuicao) {
  return Object.entries(distribuicao).reduce((total, [attr, aumento]) => {
    const base = atributos[attr];
    const aumentosComCustoExtra = Math.max(0, aumento - Math.max(0, 18 - base));
    return total + aumento + aumentosComCustoExtra;
  }, 0);
}

const totalAlocado = calcularCusto(alocacao);

function ajustar(attr, delta) {
  setAlocacao(prev => {
    const aumento = (prev[attr] || 0) + delta;
    if (aumento < 0 || atributos[attr] + aumento > 20) return prev;

    const novaAlocacao = { ...prev, [attr]: aumento };
    return calcularCusto(novaAlocacao) <= pontosDisponiveis ? novaAlocacao : prev;
  });
}

  if (!aberto) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 px-4">
      <div className="bg-[#161410] border border-[#c8a84b30] max-w-md w-full" style={{ borderRadius: '2px' }}>
        <div className="px-6 py-4 border-b border-[#c8a84b15]">
          <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">MELHORIA DE ATRIBUTO (ASI)</p>
        </div>

        <div className="px-6 py-4 flex gap-2 border-b border-[#c8a84b15]">
          <button onClick={() => setModo("atributos")}
            className="flex-1 text-xs tracking-widest py-2 border transition-colors"
            style={{
              ...cinzel, borderRadius: '2px',
              borderColor: modo === "atributos" ? '#c8a84b' : '#c8a84b20',
              color: modo === "atributos" ? '#c8a84b' : '#6a6050',
            }}>
            Atributos
          </button>
          <button onClick={() => setModo("feat")}
            className="flex-1 text-xs tracking-widest py-2 border transition-colors"
            style={{
              ...cinzel, borderRadius: '2px',
              borderColor: modo === "feat" ? '#c8a84b' : '#c8a84b20',
              color: modo === "feat" ? '#c8a84b' : '#6a6050',
            }}>
            Feat
          </button>
        </div>

        {modo === "atributos" ? (
          <>
            <div className="px-6 py-4 flex flex-col gap-3">
              <p className="text-[#9a8e78] text-xs mb-1">
                Você tem {pontosDisponiveis} pontos. A partir de 18, cada +1 custa 2 pontos.
              </p>
              {Object.entries(atributos).map(([attr, valor]) => (
                <div key={attr} className="flex items-center justify-between">
                  <span className="text-[#e8e0d0] text-sm">
                    {attr.toUpperCase()}: {valor} → {valor + (alocacao[attr] || 0)}
                  </span>
                  <div className="flex items-center gap-2">
                    <button onClick={() => ajustar(attr, -1)}
                      className="w-7 h-7 border border-[#c8a84b30] text-[#c8a84b] hover:bg-[#c8a84b10]"
                      style={{ borderRadius: '2px' }}>−</button>
                    <span className="text-[#c8a84b] text-sm w-4 text-center">{alocacao[attr] || 0}</span>
                    <button onClick={() => ajustar(attr, 1)}
                      disabled={
                        valor + (alocacao[attr] || 0) >= 20 ||
                        totalAlocado + (valor + (alocacao[attr] || 0) >= 18 ? 2 : 1) > pontosDisponiveis
                      }
                      className="w-7 h-7 border border-[#c8a84b30] text-[#c8a84b] hover:bg-[#c8a84b10] disabled:opacity-30"
                      style={{ borderRadius: '2px' }}>+</button>
                  </div>
                </div>
              ))}
            </div>
            <div className="px-6 py-4 border-t border-[#c8a84b15] flex gap-3">
              <button onClick={onFechar}
                className="flex-1 border border-[#c8a84b20] text-[#8a7e68] text-xs tracking-widest py-2 hover:border-[#c8a84b40] transition-colors"
                style={{ ...cinzel, borderRadius: '2px' }}>
                Cancelar
              </button>
              <button
                disabled={totalAlocado === 0 || totalAlocado > pontosDisponiveis}
                onClick={() => onConfirmar("atributos", alocacao)}
                className="flex-1 bg-[#c8a84b] text-[#0f0e0c] text-xs tracking-widest py-2 font-bold hover:bg-[#e0c060] transition-colors disabled:opacity-30"
                style={{ ...cinzel, borderRadius: '2px' }}>
                Confirmar → ({totalAlocado}/{pontosDisponiveis})
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="px-6 py-4 flex flex-col gap-3">
              <input placeholder="Nome do Feat" aria-label="Nome do Feat" value={featNome} onChange={e => setFeatNome(e.target.value)}
                className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 text-sm focus:outline-none focus:border-[#c8a84b50]"
                style={{ borderRadius: '2px' }} />
              <textarea placeholder="Descrição" aria-label="Descrição" value={featDescricao} onChange={e => setFeatDescricao(e.target.value)}
                className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 text-sm focus:outline-none focus:border-[#c8a84b50] min-h-20"
                style={{ borderRadius: '2px' }} />
            </div>
            <div className="px-6 py-4 border-t border-[#c8a84b15] flex gap-3">
              <button onClick={onFechar}
                className="flex-1 border border-[#c8a84b20] text-[#8a7e68] text-xs tracking-widest py-2 hover:border-[#c8a84b40] transition-colors"
                style={{ ...cinzel, borderRadius: '2px' }}>
                Cancelar
              </button>
              <button disabled={!featNome}
                onClick={() => onConfirmar("feat", null, featNome, featDescricao)}
                className="flex-1 bg-[#c8a84b] text-[#0f0e0c] text-xs tracking-widest py-2 font-bold hover:bg-[#e0c060] transition-colors disabled:opacity-30"
                style={{ ...cinzel, borderRadius: '2px' }}>
                Confirmar →
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function CartaoMomento({ m, onRemover }) {
  return (
    <div className={`flex items-start gap-3 bg-[#161410] px-4 py-3 border-l-2 ${m.permanente ? 'border-[#b07050]' : 'border-[#c8a84b50]'}`}>
      <span className="text-xl">{m.emoji}</span>
      <div className="flex-1">
        <p className="text-[#e8e0d0] text-sm italic leading-relaxed">{m.texto}</p>
        <p style={cinzel} className="text-[#8a7e68] text-xs mt-1">
          {m.permanente ? '📌 MARCA PERMANENTE · ' : ''}{m.data}
        </p>
      </div>
      <button onClick={() => onRemover(m.id)} className="text-red-600 hover:text-red-600 text-lg" title="Apagar">×</button>
    </div>
  );
}

function Momentos({ momentos = [], onChange }) {
  const [texto, setTexto] = useState('');
  const [emoji, setEmoji] = useState('😂');
  const [permanente, setPermanente] = useState(false);

  function adicionar() {
    const t = texto.trim();
    if (!t) return;
    onChange([{ id: Date.now(), emoji, texto: t, permanente, data: new Date().toLocaleDateString('pt-BR') }, ...momentos]);
    setTexto('');
    setPermanente(false);
  }
  const remover = id => onChange(momentos.filter(m => m.id !== id));

  const fixos = momentos.filter(m => m.permanente);
  const historia = momentos.filter(m => !m.permanente);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-1">CRÔNICAS</p>
        <p className="text-[#9a8e78] text-sm italic">O que aconteceu, ficou. A mesa nunca esquece.</p>
      </div>

      <div className="border border-[#c8a84b20] bg-[#0f0e0c] p-4 flex flex-col gap-3">
        <textarea value={texto} onChange={e => setTexto(e.target.value)} rows={2}
          placeholder="Ex: Perdeu 20 kg em três dias e descobriu que está diabético..." aria-label="Ex: Perdeu 20 kg em três dias e descobriu que está diabético..."
          className="bg-[#161410] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 text-sm w-full focus:outline-none focus:border-[#c8a84b50] resize-none"
          style={{ borderRadius: '2px' }} />
        <div className="flex flex-wrap items-center gap-2">
          {TIPOS_MOMENTO.map(e => (
            <button key={e} onClick={() => setEmoji(e)}
              className={`text-lg px-2 py-1 border ${emoji === e ? 'border-[#c8a84b]' : 'border-transparent opacity-50 hover:opacity-100'}`}
              style={{ borderRadius: '2px' }}>{e}</button>
          ))}
          <label className="flex items-center gap-2 text-xs text-[#9a8e78] ml-2 cursor-pointer" style={cinzel}>
            <input type="checkbox" checked={permanente} onChange={e => setPermanente(e.target.checked)} />
            📌 Marca permanente
          </label>
          <button onClick={adicionar} disabled={!texto.trim()}
            className="ml-auto bg-[#c8a84b] text-[#0f0e0c] px-4 py-2 text-xs font-bold hover:bg-[#e0c060] disabled:opacity-30"
            style={{ ...cinzel, borderRadius: '2px' }}>
            ✒ Escrever na crônica
          </button>
        </div>
      </div>

      {fixos.length > 0 && (
        <div className="flex flex-col gap-2">
          <p style={cinzel} className="text-[#b07050] text-xs tracking-[3px]">MARCAS PERMANENTES</p>
          {fixos.map(m => <CartaoMomento key={m.id} m={m} onRemover={remover} />)}
        </div>
      )}

      {historia.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p style={cinzel} className="text-[#8a7e68] text-xs tracking-[3px]">HISTÓRICO</p>
          {historia.map(m => <CartaoMomento key={m.id} m={m} onRemover={remover} />)}
        </div>
      ) : fixos.length === 0 && (
        <EstadoVazio
          titulo="Nenhuma façanha (ou desgraça) registrada ainda"
          texto="Os momentos marcantes da campanha aparecem aqui."
        />
      )}
    </div>
  );
}

const SLUGS_COMPENDIO = new Map([
  ['rajada de golpes', 'flurry-of-blows'],
  ['flurry of blows', 'flurry-of-blows'],
  ['golpe atordoante', 'stunning-strike'],
  ['stunning strike', 'stunning-strike'],
]);

function chaveDoTalento(talento) {
  const nome = typeof talento === 'string' ? talento : talento?.nome ?? talento?.name;
  const chave = String(nome ?? '').trim().toLowerCase();

  return talento?.lista_magias ? `${chave}:${talento.lista_magias}` : chave;
}

function TalentosFicha({
  talentos,
  edicao,
  edicaoDefinida,
  onAdicionar,
  onRemover,
  onAbrirMagiasDoTalento,
  escolhasPendentes = [],
  historicoEscolhas = [],
  escolhaInicial = '',
}) {
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [catalogo, setCatalogo] = useState(null);
  const [buscando, setBuscando] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [escolhaId, setEscolhaId] = useState(() =>
    escolhasPendentes.some(item => item.id === escolhaInicial) ? escolhaInicial : ''
  );

  const [edicaoBusca, setEdicaoBusca] = useState(edicao);
  const [talentoConsultado, setTalentoConsultado] = useState(null);
  const [edicaoDoTalento, setEdicaoDoTalento] = useState(null);
  const [listaIniciado, setListaIniciado] = useState('');
  const [atributoIniciado, setAtributoIniciado] = useState('');
  const [atributoResiliente, setAtributoResiliente] = useState('');
  const [atributoFeerico, setAtributoFeerico] = useState('');
  const [magiaFeerica, setMagiaFeerica] = useState('');
  const toqueFeerico = talentoConsultado?.slug === 'fey-touched';

  const iniciado2024 =
    talentoConsultado?.slug === 'magic-initiate' && edicaoDoTalento === '2024';

  function registrar(e) {
    e.preventDefault();
    const titulo = nome.trim();
    if (!titulo) return;

    if (iniciado2024 && (!listaIniciado || !atributoIniciado)) {
      setMensagem('Escolha a lista de magias e o atributo de conjuração.');
      return;
    }

    const resiliente = talentoConsultado?.slug === 'resilient';

    if (resiliente && !atributoResiliente) {
      setMensagem('Escolha a salvaguarda de Resiliente.');
      return;
    }

    if (toqueFeerico && (!atributoFeerico || !magiaFeerica)) {
      setMensagem('Escolha a magia e o atributo do Toque Feérico.');
      return;
    }

    const talentoNovo = {
      nome: titulo,
      descricao: descricao.trim(),
      ...(resiliente && { salvaguardaResiliente: atributoResiliente }),
      ...(talentoConsultado?.slug === 'tough' && { pvPorNivel: 2 }),
      ...(edicaoDoTalento && { edicao_fonte: edicaoDoTalento }),
      ...(iniciado2024 && {
        lista_magias: listaIniciado,
        atributo_conjuracao: atributoIniciado,
      }),
      ...(toqueFeerico && {
        atributo_conjuracao: atributoFeerico,
        magia_feerica: magiaFeerica,
      }),
    };

    const chave = chaveDoTalento(talentoNovo);
    const duplicado = talentos.some(talento => chaveDoTalento(talento) === chave);

    const escolhaJaVinculada = historicoEscolhas.some(item =>
      item.resolvida && item.tipo === 'talento' &&
      (item.chave_talento ?? chaveDoTalento(item.talento)) === chave
    );

    if (duplicado && (!escolhaId || escolhaJaVinculada)) {
      setMensagem('Esse talento já está na ficha.');
      return;
    }

    if (escolhaId && edicaoDoTalento && edicaoDoTalento !== edicao) {
      setMensagem(`Esse talento é de ${edicaoDoTalento}. Para usar esta escolha, selecione um talento de ${edicao}.`);
      return;
    }

    const escolhaSelecionada = escolhasPendentes.find(item => item.id === escolhaId);
    const rotulo = escolhaSelecionada?.rotulo ?? '';
    const origemSoldado = /^origem\s*·\s*(soldado|soldier)\b/i.test(rotulo);

    if (escolhaSelecionada?.categoria === 'origem' || origemSoldado) {
      const veioDoCatalogo2024 =
        edicaoDoTalento === '2024' &&
        talentoConsultado?.mecanica?.tipo_talento === 'origem' &&
        talentoConsultado.nome.trim().toLowerCase() === titulo.toLowerCase();

      if (!veioDoCatalogo2024) {
        setMensagem('Selecione um Talento de Origem de 2024 no Compêndio.');
        return;
      }

      const talentoEsperado = escolhaSelecionada.talento_slug
        ?? (origemSoldado ? 'savage-attacker' : null);

      if (talentoEsperado && talentoConsultado.slug !== talentoEsperado) {
        setMensagem('Esse talento não corresponde ao antecedente desta escolha.');
        return;
      }
    }

    onAdicionar(talentoNovo, escolhaId);
    setAtributoIniciado('');
    setListaIniciado('');
    
    setEdicaoDoTalento(null);
    setTalentoConsultado(null);
    setEscolhaId('');
  }

  async function buscarCatalogo() {
    setBuscando(true);
    setMensagem('');

    try {
      const { data } = await api.get('/compendio', {
        params: { edicao: edicaoBusca, categoria: 'talento', limite: 100 },
      });
      setCatalogo(data.data ?? []);
    } catch {
      setMensagem('Não foi possível carregar os talentos do Compêndio.');
    } finally {
      setBuscando(false);
    }
  }

  const campo =
    'w-full rounded-sm border border-[#c8a84b30] bg-[#0f0e0c] px-3 py-2 text-sm text-[#e8e0d8]';
  const botao =
    'rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#e1c77c] hover:bg-[#c8a84b15] disabled:opacity-50';

  return (
    <section className="mb-6 space-y-4 rounded-sm border border-[#c8a84b25] bg-[#161410] p-4">
      <h2 style={cinzel} className="text-[#e1c77c]">Talentos da ficha</h2>

      {talentos.length === 0 && (
        <p className="text-sm text-[#b5a78e]">Nenhum talento registrado.</p>
      )}

      {talentos.map((talento, i) => {
        const titulo = typeof talento === 'string' ? talento : talento?.nome || talento?.name;
        const texto = typeof talento === 'object' ? talento?.descricao || talento?.description : '';

        return (
          <details key={i} className="rounded-sm border border-[#c8a84b20] p-3">
            <summary className="cursor-pointer text-sm text-[#e1c77c]">{titulo}
              {talento?.lista_magias && (
                <span className="ml-2 text-xs text-[#b5a78e]">
                  · {({ wizard: 'Mago', cleric: 'Clérigo', druid: 'Druida' })[talento.lista_magias]}
                </span>
              )}
            </summary>
            {texto && <p className="mt-2 whitespace-pre-wrap text-sm">{texto}</p>}

            {talento?.lista_magias && (
              <button
                type="button"
                onClick={() => onAbrirMagiasDoTalento(talento.lista_magias)}
                className="mr-3 mt-3 text-xs text-[#e1c77c] hover:underline"
              >
                Escolher magias deste talento ↗
              </button>
            )}

            <button
              type="button"
              onClick={() => onRemover(i, talento)}
              className="mt-3 text-xs text-[#c18078] hover:underline"
            >
              Remover talento
            </button>
          </details>
        );
      })}

      {historicoEscolhas.length > 0 && (
        <section className="space-y-2 border-t border-[#c8a84b20] pt-3">
          <h3 style={cinzel} className="text-sm text-[#e1c77c]">
            Escolhas da ficha
          </h3>

          <ul className="space-y-2 text-sm">
            {historicoEscolhas.map(escolha => {
              const rotulo = escolha.rotulo || `${escolha.classe} ${escolha.nivel}`;
              const resultado = escolha.tipo === 'atributos'
                ? 'Melhoria de Atributo'
                : escolha.talento || 'Resolvida';

              return (
                <li key={escolha.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>{rotulo}</span>

                  {escolha.resolvida ? (
                    <span className="text-[#b5a78e]">→ {resultado}</span>
                  ) : (
                    <button
                      type="button"
                      className={botao}
                      aria-pressed={escolhaId === escolha.id}
                      onClick={() => {
                        setEscolhaId(escolha.id);
                        setMensagem('');
                      }}
                    >
                      {escolhaId === escolha.id ? 'Escolha selecionada' : 'Usar esta escolha'}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <form onSubmit={registrar} className="space-y-2 border-t border-[#c8a84b20] pt-3">
        <p className="text-xs text-[#b5a78e]">
          {edicaoDefinida
            ? `Edição da ficha: ${edicao}`
            : 'Ficha sem edição definida · usando 2014'}
        </p>

        <div className="grid gap-2 sm:grid-cols-[auto_1fr]">
          <select
            aria-label="Edição do catálogo de talentos"
            className={campo}
            value={edicaoBusca}
            disabled={buscando}
            onChange={e => {
              setEdicaoBusca(e.target.value);
              setCatalogo(null);
              setTalentoConsultado(null);
              setMensagem('');
            }}
          >
            <option value="2014">5e · 2014</option>
            <option value="2024">5e · 2024</option>
          </select>

          <button type="button" className={botao} disabled={buscando} onClick={buscarCatalogo}>
            {buscando ? 'Buscando…' : `Buscar talentos de ${edicaoBusca}`}
          </button>
        </div>

        {catalogo?.length === 0 && (
          <p className="text-xs text-[#b5a78e]">Ainda não há cartões de talento nesta edição.</p>
        )}

        {!!catalogo?.length && (
          <select
            className={campo}
            aria-label="Talento do Compêndio"
            value={talentoConsultado?.slug ?? ''}
            onChange={e => {
              const talento = catalogo.find(item => item.slug === e.target.value);
              if (!talento) return;

              setTalentoConsultado(talento);
              setListaIniciado('');
              setEdicaoDoTalento(edicaoBusca);
              setNome(talento.nome);
              setDescricao(talento.descricao);
              setMensagem('');
            }}
          >
            <option value="">Escolher talento do Compêndio…</option>

            {talentoConsultado && edicaoBusca !== edicao && (
              <div className="rounded-sm border border-[#c8a84b25] p-3 text-sm">
                <p className="text-[#e1c77c]">
                  {talentoConsultado.nome} · {edicaoBusca}
                </p>
                <p className="mt-1 text-[#b5a78e]">{talentoConsultado.descricao}</p>
                <p className="mt-2 text-xs text-[#b5a78e]">
                  Consulta de outra edição. A ficha continua usando {edicao}.
                </p>
              </div>
            )}

            {catalogo.map(item => {
              const tipo = {
                origem: 'Origem',
                estilo_de_luta: 'Estilo de Luta',
              }[item.mecanica?.tipo_talento];

              return (
                <option key={item.slug} value={item.slug}>
                  {tipo ? `${item.nome} · ${tipo}` : item.nome}
                </option>
              );
            })}
          </select>
        )}

        {toqueFeerico && (
          <div className="flex flex-wrap gap-2 text-sm">
            <select aria-label="Magia do Toque Feérico" value={magiaFeerica}
              onChange={e => setMagiaFeerica(e.target.value)}
              className="rounded-sm border border-[#c8a84b40] bg-[#161410] px-2 py-1">
              <option value="">Magia de 1º círculo</option>
              {['Bênção', 'Comando', 'Detectar Magia', 'Hex'].map(m => <option key={m}>{m}</option>)}
            </select>
            <select aria-label="Atributo do Toque Feérico" value={atributoFeerico}
              onChange={e => setAtributoFeerico(e.target.value)}
              className="rounded-sm border border-[#c8a84b40] bg-[#161410] px-2 py-1">
              <option value="">Atributo</option>
              <option value="int">Inteligência</option>
              <option value="wis">Sabedoria</option>
              <option value="cha">Carisma</option>
            </select>
          </div>
        )}

        {iniciado2024 && (
          <label className="block space-y-1 text-sm text-[#b5a78e]">
            <span>Lista de Iniciado em Magia</span>
            <select
              className={campo}
              value={listaIniciado}
              onChange={e => setListaIniciado(e.target.value)}
            >
              <option value="">Escolher lista…</option>
              <option value="wizard">Mago</option>
              <option value="cleric">Clérigo</option>
              <option value="druid">Druida</option>
            </select>
          </label>
        )}

        {iniciado2024 && (
          <label className="block space-y-1 text-sm text-[#b5a78e]">
            <span>Atributo de conjuração</span>
            <select
              className={campo}
              value={atributoIniciado}
              onChange={e => setAtributoIniciado(e.target.value)}
            >
              <option value="">Escolher atributo…</option>
              <option value="int">Inteligência</option>
              <option value="wis">Sabedoria</option>
              <option value="cha">Carisma</option>
            </select>
          </label>
        )}

        {escolhasPendentes.length > 0 && (
          <label className="block space-y-1 text-sm text-[#b5a78e]">
            <span>Origem deste talento</span>
            <select
              className={campo}
              value={escolhaId}
              onChange={e => setEscolhaId(e.target.value)}
            >
              <option value="">Já concedido pelo mestre</option>
              {escolhasPendentes.map(escolha => (
                <option key={escolha.id} value={escolha.id}>
                  {escolha.rotulo
                    ? `Usar ${escolha.rotulo}`
                    : `Usar escolha de ${escolha.classe} ${escolha.nivel}`}
                </option>
              ))}
            </select>
          </label>
        )}

        <input className={campo} aria-label="Nome do talento" placeholder="Nome do talento"
          value={nome} onChange={e => setNome(e.target.value)} maxLength={100} required />
        <textarea className={campo} aria-label="Descrição do talento" placeholder="Descrição ou regra da mesa"
          value={descricao} onChange={e => setDescricao(e.target.value)} rows={3} />

        {talentoConsultado?.slug === 'resilient' && (
          <label className="flex flex-wrap items-center gap-2 text-xs">
            Salvaguarda de Resiliente
            <select
              value={atributoResiliente}
              onChange={e => setAtributoResiliente(e.target.value)}
              className="border border-[#c8a84b30] bg-[#161410] px-2 py-1"
            >
              <option value="">Escolher atributo</option>
              {Object.entries(saveLabel).map(([chave, rotulo]) => (
                <option key={chave} value={chave}>{rotulo}</option>
              ))}
            </select>
          </label>
        )}

        <button type="submit" className={botao} disabled={!nome.trim()}>
          Registrar talento
        </button>
      </form>

      {mensagem && <p role="status" className="text-xs text-[#b5a78e]">{mensagem}</p>}
    </section>
  );
}

function EstiloDeLutaFicha({ ficha, setFicha, onAbrir }) {
  const [opcoes, setOpcoes] = useState([]);
  const [slug, setSlug] = useState('');
  const [status, setStatus] = useState('');

  const classes = ficha.classes?.length
    ? ficha.classes
    : [{ name: ficha.class, level: ficha.level ?? ficha.total_level }];

  const elegivel = String(ficha.ruleset) === '2024' && classes.some(classe => {
    const nome = normalizarClasseParaEN(classe.name)?.toLowerCase();
    const nivel = Number(classe.level);

    return (nome === 'fighter' && nivel >= 1) ||
      (['paladin', 'ranger'].includes(nome) && nivel >= 2);
  });

  const estiloAtual = (ficha.features ?? []).map(feature => {
    if (feature?.tipo === 'estilo_de_luta') return feature.nome;

    const nome = typeof feature === 'string'
      ? feature
      : feature?.nome ?? feature?.name;

    return /^(?:fighting style|estilo de luta)\s*\((.+)\)/i
      .exec(String(nome ?? '').trim())?.[1];
  }).find(Boolean);

  if (!elegivel) return null;

  async function buscarEstilos() {
    setStatus('Carregando…');

    try {
      const { data } = await api.get('/compendio', {
        params: { edicao: '2024', categoria: 'talento', limite: 100 },
      });
      const estilos = (data.data ?? []).filter(
        carta => carta.mecanica?.tipo_talento === 'estilo_de_luta'
      );

      setOpcoes(estilos);
      setStatus(estilos.length ? '' : 'Nenhum estilo encontrado.');
    } catch {
      setStatus('Não foi possível carregar os estilos.');
    }
  }

  function escolherEstilo() {
    const carta = opcoes.find(item => item.slug === slug);
    if (!carta) return;

    setFicha(prev => ({
      ...prev,
      features: [
        ...(prev.features ?? []),
        { nome: carta.nome, slug: carta.slug, origem: 'classe', tipo: 'estilo_de_luta' },
      ],
    }));
  }

  return (
    <section className="space-y-2">
      <h3 className="text-[#e1c77c]">Estilo de Luta</h3>
      {estiloAtual ? 
      <BotaoTreinamento onClick={() => onAbrir(estiloAtual)}>
        {estiloAtual}
      </BotaoTreinamento>
       : (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={buscarEstilos} disabled={status === 'Carregando…'}>
            Buscar estilos
          </button>
          {opcoes.length > 0 && (
            <>
              <select
                aria-label="Estilo de Luta"
                value={slug}
                onChange={e => setSlug(e.target.value)}
                className="bg-[#161410] px-2 py-1"
              >
                <option value="">Escolher estilo</option>
                {opcoes.map(carta => (
                  <option key={carta.slug} value={carta.slug}>{carta.nome}</option>
                ))}
              </select>
              <button type="button" disabled={!slug} onClick={escolherEstilo}>
                Confirmar estilo
              </button>
            </>
          )}
          {status && <p role="status">{status}</p>}
        </div>
      )}
    </section>
  );
}

function aplicarPvDeTalaento(ficha, completarPv = false) {
  const nivel = Number(ficha.total_level ?? ficha.level);
  const maxAtual = Number(ficha.combat?.hp_max);
  const pvAtual = Number(ficha.combat?.hp);

  if (
    !Number.isInteger(nivel) || nivel < 1 ||
    !Number.isFinite(maxAtual) || maxAtual < 1 || !Number.isFinite(pvAtual)
  ) return ficha;

  const temDurao = (ficha.feats ?? []).some(talento => talento?.pvPorNivel === 2);
  const bonusNovo = temDurao ? 2 * nivel : 0;
  const bonusAnterior = Number(ficha.pvDuraoAplicados ?? 0);
  const diferenca = bonusNovo - bonusAnterior;

  if (!diferenca) return ficha;

  const maxNovo = Math.max(1, maxAtual + diferenca);

  return {
    ...ficha,
    pvDuraoAplicados: bonusNovo,
    combat: {
      ...ficha.combat,
      hp_max: maxNovo,
      hp: completarPv ? maxNovo : Math.min(pvAtual, maxNovo),
    },
  };
}

function combateAposMudancaDeCon(ficha, conNova) {
  const combat = ficha.combat;
  const nivel = Number(ficha.total_level ?? ficha.level);
  const conAtual = Number(ficha.attributes?.con);
  const maxAtual = Number(combat?.hp_max);

  if (
    !Number.isInteger(nivel) || nivel < 1 ||
    !Number.isInteger(conAtual) || !Number.isInteger(conNova) ||
    !Number.isFinite(maxAtual) || maxAtual < 1
  ) return combat;

  const modAtual = Math.floor((conAtual - 10) / 2);
  const modNovo = Math.floor((conNova - 10) / 2);
  if (modAtual === modNovo) return combat;

  const hpMax = Math.max(1, maxAtual + nivel * (modNovo - modAtual));

  return {
    ...combat,
    hp_max: hpMax,
    ...(combat.hp != null && { hp: Math.min(Number(combat.hp), hpMax) }),
  };
}

function itensMaestriaFicha(ficha) {
  return (ficha.features ?? []).flatMap(feature => {
    const nome = typeof feature === 'string'
      ? feature
      : feature?.nome ?? feature?.name;

    const lista = /^(?:weapon mastery|maestria em armas)\s*\((.+)\)$/i
      .exec(String(nome ?? '').trim())?.[1];

    if (!lista) return [];

    return lista.split(',').map(item => item.trim()).filter(Boolean);
  });
}

function MaestriaEmArmasFicha({ ficha, onAbrir }) {
  const itens = itensMaestriaFicha(ficha);
  if (String(ficha.ruleset) !== '2024' || !itens.length) return null;

  return (
    <div className="space-y-2">
      <h4 className="text-[#e1c77c]">Maestria em Armas</h4>
      <div className="flex flex-wrap gap-2">
        {[...new Set(itens)].map(item => {
          const propriedade = /\[([^\]]+)\]$/.exec(item)?.[1]?.trim();

          return (
            <BotaoTreinamento
              key={item}
              onClick={() => onAbrir(propriedade || 'Weapon Mastery')}
            >
              {item.replace(/\s*\[([^\]]+)\]$/, ' · $1')}
            </BotaoTreinamento>
          );
        })}
      </div>
    </div>
  );
}

function BotaoTreinamento({ children, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="border border-[#c8a84b25] bg-[#c8a84b08] px-3 py-1 text-xs transition-all hover:border-[#c8a84b50] hover:bg-[#c8a84b18]"
      style={{
        ...cinzel,
        color: 'var(--cor-classe, #c8a84b)',
        borderRadius: '2px',
        letterSpacing: '0.5px',
      }}
    >
      {children} ↗
    </button>
  );
}

function MelhoriaAtributo2024({
    escolha,
    atributos,
    rotulos,
    onAplicar,
    onEscolherTalento,
  }) {
  const [primeiro, setPrimeiro] = useState('');
  const [segundo, setSegundo] = useState('');

  const disponiveis = Object.entries(rotulos).filter(([chave]) =>
    atributos[chave] != null &&
    Number.isFinite(Number(atributos[chave])) &&
    Number(atributos[chave]) < 20
  );

  const podeAplicar = Boolean(primeiro && segundo) &&
    (primeiro !== segundo || Number(atributos[primeiro]) <= 18);

  const campo =
    'rounded-sm border border-[#c8a84b30] bg-[#0f0e0c] px-3 py-2 text-sm';

  return (
    <section className="mb-4 space-y-3 rounded-sm border border-[#c8a84b25] bg-[#161410] p-4">
      <h3 style={cinzel} className="text-[#e1c77c]">
        Melhoria de Atributo · {escolha.classe} {escolha.nivel}
      </h3>

      <p className="text-sm text-[#b5a78e]">
        Distribua dois aumentos de +1, até o máximo de 20 por atributo.
        Isso usa a escolha de nível que também aparece em Talentos.
      </p>

      <div className="grid gap-2 sm:grid-cols-2">
        {[
          ['Primeiro +1', primeiro, setPrimeiro],
          ['Segundo +1', segundo, setSegundo],
        ].map(([rotulo, valor, alterar]) => (
          <label key={rotulo} className="grid gap-1 text-sm">
            {rotulo}
            <select className={campo} value={valor} onChange={e => alterar(e.target.value)}>
              <option value="">Escolher atributo…</option>
              {disponiveis.map(([chave, nome]) => (
                <option key={chave} value={chave}>
                  {nome} ({atributos[chave]})
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>

      {primeiro && segundo && !podeAplicar && (
        <p className="text-xs text-[#e5a078]">Essa distribuição passa de 20.</p>
      )}

      <button
        type="button"
        disabled={!podeAplicar}
        onClick={() => onAplicar(escolha.id, primeiro, segundo)}
        className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#e1c77c] disabled:opacity-40"
      >
        Usar escolha em Atributos
      </button>
      <button type="button" className={campo} onClick={onEscolherTalento}>
        Escolher um talento
      </button>
    </section>
  );
}

function SinergiasFicha({ ficha }) {
  const edicao = String(ficha?.ruleset) === '2024' ? '2024' : '2014';
  const nomes = new Set(
    (ficha?.features ?? []).map(entrada =>
      String(typeof entrada === 'string' ? entrada : entrada?.nome || entrada?.name || '')
        .trim()
        .toLowerCase()
    )
  );

  const tem = (...opcoes) => opcoes.some(nome => nomes.has(nome));

  const rajada = tem('rajada de golpes', 'flurry of blows');
  const atordoante = tem('golpe atordoante', 'stunning strike');
  const folego = tem('retomar o fôlego', 'retomar o folego', 'second wind');
  const magias = ficha?.spellcasting?.spells ?? [];
  const hex = magias.some(magia => {
    const nome = String(magia?.name ?? '').trim().toLowerCase();
    return nome === 'hex' || nome.startsWith('hex (');
  });
  const dicas = [];

  if (rajada && atordoante) {
    dicas.push({
      id: 'rajada-atordoante',
      titulo: 'Golpe Atordoante + Rajada de Golpes',
      texto: edicao === '2024'
        ? 'Tente atordoar no primeiro acerto elegível. Se o alvo falhar, os ataques seguintes contra ele têm vantagem enquanto estiver atordoado. Se passar, só a próxima jogada de ataque contra ele tem vantagem até o início do seu próximo turno. Reserve 1 Foco para cada habilidade.'
        : 'Faça a ação Atacar e tente atordoar no primeiro acerto elegível. Se o alvo falhar na salvaguarda, aproveite a vantagem nos ataques seguintes, incluindo os da Rajada. Reserve 1 Ki para cada habilidade.',
      assunto: 'Rajada de Golpes + Golpe Atordoante',
    });
  }

  if (rajada && folego) {
    dicas.push({
      id: 'rajada-folego',
      titulo: 'Rajada e Retomar o Fôlego disputam a ação bônus',
      texto: 'No mesmo turno, escolha entre fazer os golpes extras da Rajada e recuperar PV com Retomar o Fôlego.',
      assunto: 'Rajada de Golpes + Retomar o Fôlego',
    });
  }

  if (rajada && hex) {
    dicas.push({
      id: 'hex-rajada',
      titulo: 'Hex + Rajada de Golpes',
      texto: edicao === '2024'
        ? 'Se Hex já estiver ativo no alvo e você mantiver a concentração, cada golpe da Rajada que acertar causa 1d6 necrótico extra. Conjurar ou transferir Hex consome a ação bônus daquele turno.'
        : 'Se Hex já estiver ativo no alvo, mantenha a concentração, faça a ação Atacar e use a ação bônus pra Rajada. Cada golpe que acertar causa 1d6 necrótico extra. Se precisar conjurar ou transferir Hex nesse turno, a ação bônus já foi usada.',
      assunto: edicao === '2024' ? 'Hex + Rajada de Golpes' : null,
    });
  }

  if (!dicas.length) return null;

  return (
    <section className="mb-6 rounded-sm border border-[#c8a84b25] bg-[#161410] p-4">
      <h2 style={cinzel} className="mb-3 text-xs tracking-widest text-[#e1c77c]">
        Sinergias da ficha
      </h2>

      <ul className="space-y-3">
        {dicas.map(dica => (
          <li key={dica.id} className="space-y-1 text-sm">
            <p className="font-semibold text-[#e8e0d8]">{dica.titulo}</p>
            <p className="leading-relaxed text-[#b5a78e]">{dica.texto}</p>
            {dica.assunto && (
              <Link
                to={{
                  pathname: '/compendio',
                  search: `?${new URLSearchParams({ edicao, oraculo: dica.assunto })}`,
                }}
                className="inline-block text-xs text-[#c8a84b] hover:underline"
              >
                Perguntar sobre essa combinação ↗
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function recuperarMagiasNoDescanso(conjuracao, tipo) {
  if (!Array.isArray(conjuracao?.spells)) return conjuracao;

  return {
    ...conjuracao,
    spells: conjuracao.spells.map(magia => {
      const usos = magia.usos_gratuitos;
      const recuperaUso = usos?.recarga === 'Descanso curto' ||
        (tipo === 'longo' && usos?.recarga === 'Descanso longo');

      return {
        ...magia,
        ...(tipo === 'longo' ? { slots_used: 0 } : {}),
        ...(recuperaUso ? { usos_gratuitos: { ...usos, usados: 0 } } : {}),
      };
    }),
  };
}

function nivelTotal(f) {
  if (Array.isArray(f?.classes) && f.classes.length) {
    return f.classes.reduce((soma, c) => soma + (Number(c?.level) || 0), 0);
  }
  return Number(f?.level) || 0;
}

export default function Ficha() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [personagem, setPersonagem] = useState(null);

  const [ficha, setFicha] = useState(null);
  const fichaAnteriorRef = useRef(ficha);
  const idAnteriorRef = useRef(id);

  useEffect(() => {
    const anterior = fichaAnteriorRef.current;
    const mesmoPersonagem = idAnteriorRef.current === id;
    console.log('[snapshot] nível', nivelTotal(anterior), '→', nivelTotal(ficha), { mesmoPersonagem });
    if (mesmoPersonagem && ficha && anterior && nivelTotal(ficha) > nivelTotal(anterior)) {
      setFicha(atual => comSnapshot(anterior, atual));
    }
    fichaAnteriorRef.current = ficha;
    idAnteriorRef.current = id;
  }, [ficha, id]);

  const [carregando, setCarregando] = useState(true);
  const [abaAtiva, setAbaAtiva] = useState('principal');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const { user } = useUser();
  const [modalLevelUp, setModalLevelUp] = useState(false);
  const [nivelAlvo, setNivelAlvo] = useState(2);
  const [upando, setUpando] = useState(false);
  const [showClassLevelUpModal, setShowClassLevelUpModal] = useState(false);
  const [planejandoNiveis, setPlanejandoNiveis] = useState(false);
  const [modal, setModal] = useState(null);
  const [descricaoSkill, setDescricaoSkill] = useState(null);
  const [carregandoSkill, setCarregandoSkill] = useState(false);
  const [modalAddSpell, setModalAddSpell] = useState(false);
  const [availableSpells, setAvailableSpells] = useState([]);
  const [loadingSpells, setLoadingSpells] = useState(false);
  const [listaMagiasAtiva, setListaMagiasAtiva] = useState('');
  const [trocaIniciado, setTrocaIniciado] = useState(null);
  const [somenteMagiasFixadas, setSomenteMagiasFixadas] = useState(false);
  const [buscaFeitico, setBuscaFeitico] = useState('');
  const [circuloFeitico, setCirculoFeitico] = useState('');
  const [tab, setTab] = useState('procurar'); 
  const [homebrewInput, setHomebrewInput] = useState('');
  const [criandoHomebrew, setCriandoHomebrew] = useState(false);
  const [spellDetalhes, setSpellDetalhes] = useState(null);
  const [indiceMagiaAberta, setIndiceMagiaAberta] = useState(null);
  const [espacoSelecionado, setEspacoSelecionado] = useState('');
  const [abaInventario, setAbaInventario] = useState('todos');
  const [itemInventarioDetalhes, setItemInventarioDetalhes] = useState(null);
  const [mensagensSecretas, setMensagensSecretas] = useState([]);
  const [erroRevisao, setErroRevisao] = useState('');
  const [fichaPreview, setFichaPreview] = useState(null);
  const [hpLevelUp, setHpLevelUp] = useState(null);
  const [marcosLevelUp, setMarcosLevelUp] = useState([]);
  const [escolhaTalentoLevelUp, setEscolhaTalentoLevelUp] = useState(null);
  const [rolagemHp, setRolagemHp] = useState(null);
  const [modoHp, setModoHp] = useState('fixo');
  const [levelUpDiff, setLevelUpDiff] = useState([]);
  const [modalRevisao, setModalRevisao] = useState(false);
  const [modalArquetipo, setModalArquetipo] = useState(false);
  const [arquetiposDisponiveis, setArquetiposDisponiveis] = useState([]);
  const [arquetipoSelecionado, setArquetipoSelecionado] = useState('');
  const [pendingLevelUp, setPendingLevelUp] = useState(null);
  const [ataques, setAtaques] = useState(ficha?.ataques || []);
  const [novoAtaque, setNovoAtaque] = useState({ nome: '', bonus: '', dano: '', tipo: '', alcanceTipo: '', arma: '' });
  const [adicionandoAtaque, setAdicionandoAtaque] = useState(false);
  const [resultadoRolagem, setResultadoRolagem] = useState(null);
  const [notas, setNotas] = useState(ficha?.notas_privadas || '');
  const [modalEnviarItem, setModalEnviarItem] = useState(null); 
  const [personagens, setPersonagens] = useState([]); 
  const [enviarCopia, setEnviarCopia] = useState(false); 
  const [enviandoItem, setEnviandoItem] = useState(false);
  const [visualizacaoHabilidades, setVisualizacaoHabilidades] = useState(null);
  const [uploadandoAvatar, setUploadandoAvatar] = useState(false);
  const MAX_SNAPSHOTS = 3;

  const ASI_LEVELS = [4, 8, 12, 16, 19];
  const ASI_LEVELS_POR_CLASSE = {
    guerreiro: [4, 6, 8, 12, 14, 16, 19],
    fighter: [4, 6, 8, 12, 14, 16, 19],
    ladino: [4, 8, 10, 12, 16, 19],
    rogue: [4, 8, 10, 12, 16, 19],
  };

  const [filaPendencias, setFilaPendencias] = useState([]);
  const [modalAsi, setModalAsi] = useState(false);
  const [asiPendente, setAsiPendente] = useState(null);

  const [manualSpell, setManualSpell] = useState({
  name: '', level: 0, school: '', description: '', mechanics: '', range: '', duration: '', components: ''
  });
  const [criandoManual, setCriandoManual] = useState(false);

  const [exportandoPDF, setExportandoPDF] = useState(false);
  const [changelogNaoLido, setChangelogNaoLido] = useState([]);
  const [caixaMundoMudou, setCaixaMundoMudou] = useState(false);
  const changelogsJaMostrados = useRef(new Set());
  const [gazetaAtual, setGazetaAtual] = useState(null);
  const [modalGazeta, setModalGazeta] = useState(false);
  const [atividadeDowntime, setAtividadeDowntime] = useState('');
  const [focoDowntime, setFocoDowntime] = useState('');
  const [enviandoDowntime, setEnviandoDowntime] = useState(false);
  const [downtimeResolvidos, setDowntimeResolvidos] = useState([]);
  const [modalDowntimeResultado, setModalDowntimeResultado] = useState(false);
  const [handoutsRecebidos, setHandoutsRecebidos] = useState([]);
  const [documentoDoDiario, setDocumentoDoDiario] = useState(null);
  const [diario, setDiario] = useState(null);
  const [erroDiario, setErroDiario] = useState(false);
  const [notasDiario, setNotasDiario] = useState({}); 
  const [notaAberta, setNotaAberta] = useState(null);
  const [salvandoNota, setSalvandoNota] = useState(false);
  const [wikiPaginas, setWikiPaginas] = useState([]);
  const [wikiAberta, setWikiAberta] = useState(null);
  const downtimeJaMostrados = useRef(new Set());
  const [respostasCofre, setRespostasCofre] = useState({});
  const [abrindoCofre, setAbrindoCofre] = useState(null);
  const [secaoHabilidades, setSecaoHabilidades] = useState('classe');
  const [escolhaTalentoInicial, setEscolhaTalentoInicial] = useState('');
  const [danoConcentracao, setDanoConcentracao] = useState('');
  const [danoRecebido, setDanoRecebido] = useState('');
  const [circulos, setCirculos] = useState({});
  const [curaRecebida, setCuraRecebida] = useState('');
  const [ultimoAjustePv, setUltimoAjustePv] = useState(null);
  const [rolandoConcentracao, setRolandoConcentracao] = useState(false);
  const [resultadoConcentracao, setResultadoConcentracao] = useState(null);
  const [rolandoMorte, setRolandoMorte] = useState(false);
  const [resultadoMorte, setResultadoMorte] = useState(null);
  const [rascunhoParaTreino, setRascunhoParaTreino] = useState(null);
  const [avisos, setAvisos] = useState([]);

  const ACOES_COMBATE = {
  'Attack': 'Faça um ataque corpo a corpo ou à distância.',
  'Dash': 'Ganhe movimento extra igual à sua velocidade neste turno.',
  'Disengage': 'Seu movimento não provoca ataques de oportunidade neste turno.',
  'Dodge': 'Até seu próximo turno, ataques contra você têm desvantagem, e você tem vantagem em testes de Destreza.',
  'Grapple': 'Tente agarrar uma criatura, restringindo seu movimento.',
  'Help': 'Ajude outra criatura, dando vantagem no próximo teste ou ataque dela.',
  'Hide': 'Tente se esconder, fazendo um teste de Furtividade.',
  'Improvise': 'Tente fazer algo não coberto por outra ação, como um teste de habilidade.',
  'Influence': 'Tente persuadir, enganar ou intimidar uma criatura.',
  'Magic': 'Lance um feitiço ou use uma habilidade mágica.',
  'Ready': 'Prepare uma ação para ser usada em resposta a um gatilho específico.',
  'Search': 'Procure por algo, fazendo um teste de Percepção ou Investigação.',
  'Shove': 'Tente empurrar uma criatura, derrubando-a ou afastando-a.',
  'Study': 'Examine uma criatura ou objeto para aprender mais sobre ele.',
  'Utilize': 'Use um objeto que exija uma ação para ativar.',
};

  const [moedas, setMoedas] = useState({
  po: ficha?.moedas?.po || 0,
  pp: ficha?.moedas?.pp || 0,
  pe: ficha?.moedas?.pe || 0,
  pc: ficha?.moedas?.pc || 0,
});

  const PERICIAS_ATTRS = {
  acrobatics: 'dex', animal_handling: 'wis', arcana: 'int',
  athletics: 'str', deception: 'cha', history: 'int',
  insight: 'wis', intimidation: 'cha', investigation: 'int',
  medicine: 'wis', nature: 'int', perception: 'wis',
  performance: 'cha', persuasion: 'cha', religion: 'int',
  sleight_of_hand: 'dex', stealth: 'dex', survival: 'wis'
};

function temArquetipoValido(valor) {
  if (!valor) return false;
  const normalizado = valor.trim().toLowerCase();
  if (normalizado.startsWith('nenhum')) return false;
  return true;
}

useEffect(() => {
  if (abaAtiva !== 'wiki') return;
  api.get(`/wiki/${CAMPANHA_ID}/jogador`)
    .then(res => setWikiPaginas(res.data.data || []))
    .catch(() => setWikiPaginas([]));
}, [abaAtiva]);

useEffect(() => {
  if (abaAtiva !== 'diario' || !id) return;
  setErroDiario(false);
  api.get(`/diario/${id}`).then(res => {
    const d = res.data.data;
    setDiario(d);
    const mapa = {};
    (d.notas || []).forEach(n => {
      mapa[n.session_number] = n.texto;
    });
    setNotasDiario(mapa);
  }).catch(() => {
    setDiario(null);
    setErroDiario(true);
  });
}, [abaAtiva, id]);

useEffect(() => {
  if (!id) return;
  api.get(`/gallery/handouts-para/${id}`)
    .then(res => setHandoutsRecebidos(res.data.data || []))
    .catch(e => {
  setHandoutsRecebidos([]);
  notificar(e.response?.data?.detail || 'Erro ao carregar documentos.', 'erro');
});
}, [id, abaAtiva]);

useEffect(() => {
  if (abaAtiva !== 'documentos' || !documentoDoDiario) return;
  document.getElementById(`documento-${documentoDoDiario}`)
    ?.scrollIntoView({ block: 'center' });
}, [abaAtiva, documentoDoDiario, handoutsRecebidos]);

useEffect(() => {
  async function init() {
    buscarPersonagem();
    localStorage.setItem('taverna_ficha_atual', id);
    const resPersonagens = await api.get('/characters');
    setPersonagens(resPersonagens.data.data || []);
  }
  init();
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [id]);

usePolling(async () => {
  if (!id) return;
  try {
    const res = await api.get(`/world-changelog/${CAMPANHA_ID}/nao-lido/${id}`);
    const naoLidos = res.data.data || [];
    setChangelogNaoLido(naoLidos);
    const temNovo = naoLidos.some(c => !changelogsJaMostrados.current.has(c.id));
    if (temNovo) {
      naoLidos.forEach(c => changelogsJaMostrados.current.add(c.id));
      setCaixaMundoMudou(true);
    }
  } catch {}
}, 15000);

usePolling(async () => {
  if (!id) return;
  try {
    const res = await api.get(`/downtime/resolvidos-nao-vistos/${id}`);
    const novos = res.data.data || [];
    setDowntimeResolvidos(novos);
    const temNovo = novos.some(d => !downtimeJaMostrados.current.has(d.id));
    if (temNovo) {
      novos.forEach(d => downtimeJaMostrados.current.add(d.id));
      setModalDowntimeResultado(true);
    }
  } catch {}
}, 15000);

  async function buscarPersonagem() {
  setCarregando(true);
  try {
    const res = await api.get(`/characters/${id}`);
    const fichaData = res.data.data.data;

    setPersonagem(res.data.data);
    setFicha(fichaData);
    setNivelAlvo((fichaData?.level || 1) + 1);

    const classes = fichaData?.classes || [];
    const arquetiposExistentes = fichaData?.arquetipos || {};
    const asiHistorico = fichaData?.asi_historico || {};
    const multiclasse = classes.length > 1;
    const pendencias = [];

    for (const classeObj of classes) {
      const className = classeObj.name;
      const classLevel = classeObj.level;
      let niveisDaClasse = ASI_LEVELS;
      if (!className || !classLevel) continue;

      try {
        const { data: arquInfo } = await api.get(`/arquetipos/${encodeURIComponent(className)}`);
        niveisDaClasse = arquInfo.niveis_asi || ASI_LEVELS;
        const jaTemArquetipo = arquetiposExistentes[className] ??
        (!multiclasse ? (
          (temArquetipoValido(fichaData?.arquetipo) && fichaData.arquetipo) ||
          (temArquetipoValido(fichaData?.subclass) && fichaData.subclass)
        ) : undefined);

  if (classLevel >= arquInfo.nivel && !jaTemArquetipo && arquInfo.arquetipos?.length) {
    pendencias.push({
      tipo: "arquetipo",
      classNameAlvo: className,
      arquetiposDisponiveis: arquInfo.arquetipos
    });
  }
} catch {}
      const niveisResolvidos = asiHistorico[className] || [];
      const asiPendente = niveisDaClasse.find(
        lvl => lvl <= classLevel && !niveisResolvidos.includes(lvl)
      );
      if (asiPendente) {
        pendencias.push({
          tipo: "asi",
          classNameAlvo: className,
          nivelAlvo: asiPendente
        });
      }
    }

    setFilaPendencias(pendencias);
    if (pendencias.length > 0) {
      abrirProximaPendencia(pendencias);
    }
  } catch {
    setErro('Personagem não encontrado.');
  }
  setCarregando(false);
}

function comSnapshot(fichaAntes, fichaDepois) {
  const { snapshots_nivel: _, ...copia } = fichaAntes;
  const anteriores = fichaAntes.snapshots_nivel ?? [];
  return {
    ...fichaDepois,
    snapshots_nivel: [
      ...anteriores,
      { nivel: fichaAntes.level, salvo_em: new Date().toISOString(), ficha: copia },
    ].slice(-MAX_SNAPSHOTS),
  };
}

function fichaSemOUltimoLevelUp(ficha) {
  const lista = ficha.snapshots_nivel ?? [];
  const ultimo = lista[lista.length - 1];
  if (!ultimo) return ficha;
  return { ...ultimo.ficha, snapshots_nivel: lista.slice(0, -1) };
}

function abrirProximaPendencia(fila) {
  const [proxima, ...resto] = fila;
  setFilaPendencias(resto);
  if (!proxima) return;

  if (proxima.tipo === "arquetipo") {
    setArquetiposDisponiveis(proxima.arquetiposDisponiveis);
    setPendingLevelUp({ classNameAlvo: proxima.classNameAlvo, retroativo: true });
    setModalArquetipo(true);
  } else if (proxima.tipo === "asi") {
    setAsiPendente({ classNameAlvo: proxima.classNameAlvo, nivelAlvo: proxima.nivelAlvo });
    setModalAsi(true);
  }
}

async function salvarNotaDiario(sessionNumber) {
  setSalvandoNota(true);
  try {
    await api.put(`/diario/${id}/nota`, {
      session_number: sessionNumber,
      texto: notasDiario[sessionNumber] || '',
    });
  } catch {
    alert('Erro ao salvar a anotação.');
  }
  setSalvandoNota(false);
}

  async function confirmarAsi(tipo, alocacao, featNome, featDescricao) {
  try {
    await api.post("/aplicar-asi", {
      character_id: id,
      ficha_atual: ficha,
      class_name: asiPendente.classNameAlvo,
      nivel_alvo: asiPendente.nivelAlvo,
      tipo,
      alocacao,
      feat_nome: featNome,
      feat_descricao: featDescricao
    });
    setModalAsi(false);

    if (filaPendencias.length > 0) {
      abrirProximaPendencia(filaPendencias);
    } else {
      buscarPersonagem();
    }
    } catch (e) {
    const status = e.response?.status;
    const detail = e.response?.data?.detail;

    setErro(
      typeof detail === 'string'
        ? detail
        : `Erro ao aplicar ASI${status ? ` (HTTP ${status})` : ''}.`
    );
  }
}

  function editarCampo(campo, valor) {
    setFicha(prev => ({ ...prev, [campo]: valor }));
  }

  function editarAtributo(attr, valor) {
    setFicha(prev => ({
      ...prev,
      attributes: { ...prev.attributes, [attr]: Number(valor) }
    }));
  }

  function editarCombat(campo, valor) {
    setFicha(prev => {
      const combatAtual = prev.combat || {};
      return {
        ...prev,
        combat: {
          ...combatAtual,
          [campo]: campo === 'hit_dice' ? valor : Number(valor) || 0
        }
      };
    });
  }

  function salvarBruxo(fn) {
    setFicha(prev => ({
      ...prev,
      spellcasting: { ...prev.spellcasting, bruxo: fn(prev.spellcasting?.bruxo || {}) },
    }));
  }

  function aplicarDanoNaFicha() {
  const dano = Number(danoRecebido);
  if (!Number.isInteger(dano) || dano <= 0 || rolandoConcentracao) return;

  const hpAntes = Number(ficha?.combat?.hp);
  const temporarioAntes = Math.max(0, Number(ficha?.combat?.hp_temp) || 0);
  if (ficha?.combat?.hp == null || !Number.isFinite(hpAntes)) return;

  const absorvido = Math.min(temporarioAntes, dano);
  guardarAjustePv(
    Math.max(0, hpAntes - (dano - absorvido)),
    temporarioAntes - absorvido
  );

  setFicha(atual => {
    if (!atual || atual.combat?.hp == null) return atual;

    const hp = Number(atual.combat.hp);
    if (!Number.isFinite(hp)) return atual;

    const hpTemporario = Math.max(0, Number(atual.combat.hp_temp) || 0);
    const absorvido = Math.min(hpTemporario, dano);

    return {
      ...atual,
      combat: {
        ...atual.combat,
        hp_temp: hpTemporario - absorvido,
        hp: Math.max(0, hp - (dano - absorvido)),
      },
    };
  });

  if (ficha?.escudo_concentracao) {
    if (hpAntes - (dano - absorvido) <= 0) {
      encerrarConcentracao();
      notificar('Caiu a 0 PV: concentração encerrada.', 'erro');
    } else {
      setDanoConcentracao(String(dano));
      setResultadoConcentracao(null);
    }
  }

  setDanoRecebido('');
}

function guardarAjustePv(hpDepois, temporarioDepois) {
  const combate = ficha?.combat;
  if (combate?.hp == null) return;

  setUltimoAjustePv({
    personagemId: id,
    hpAntes: combate.hp,
    temporarioAntes: combate.hp_temp ?? 0,
    hpDepois,
    temporarioDepois,
  });
}

function marcarSalvaguardaMorte(campo, quantidade) {
  setResultadoMorte(null);
  setFicha(atual => {
    const combate = atual?.combat;
    if (combate?.hp == null || Number(combate.hp) !== 0) return atual;

    const marcas = combate.salvaguardas_morte ?? {};
    const sucessos = Number(marcas.sucessos) || 0;
    const falhas = Number(marcas.falhas) || 0;
    if (sucessos >= 3 || falhas >= 3) return atual;

    return {
      ...atual,
      combat: {
        ...combate,
        salvaguardas_morte: {
          sucessos,
          falhas,
          [campo]: Math.min(3, (campo === 'sucessos' ? sucessos : falhas) + quantidade),
        },
      },
    };
  });
}

async function rolarSalvaguardaMorte() {
  if (rolandoMorte || !podeMarcarMorte) return;

  setRolandoMorte(true);
  setResultadoMorte(null);

  try {
    const linha = await rolarNoServidor({
      expressao: montarExpressao(1, 20, 0),
      rotulo: 'Salvaguarda contra a morte',
      characterId: id,
    });

    const d20 = linha.dados.rolls[0];
    let orientacao = 'Marque 1 falha.';

    if (d20 === 20) orientacao = 'Recupere 1 PV e zere as marcas.';
    else if (d20 === 1) orientacao = 'Marque 2 falhas.';
    else if (d20 >= 10) orientacao = 'Marque 1 sucesso.';

    setResultadoMorte({ personagemId: id, d20, orientacao });
  } catch {
    notificar('Não foi possível rolar a salvaguarda. Tente de novo.', 'erro');
  } finally {
    setRolandoMorte(false);
  }
}

function zerarSalvaguardasMorte() {
  setResultadoMorte(null);
  setFicha(atual => ({
    ...atual,
    combat: {
      ...atual.combat,
      salvaguardas_morte: { sucessos: 0, falhas: 0 },
    },
  }));
}

function aplicarCuraNaFicha() {
  const cura = Number(curaRecebida);
  if (!Number.isInteger(cura) || cura <= 0) return;

  const hpAntes = Number(ficha?.combat?.hp);
  const maximo = Number(ficha?.combat?.hp_max);
  if (!Number.isFinite(hpAntes) || !Number.isFinite(maximo) || hpAntes >= maximo) return;

  guardarAjustePv(Math.min(maximo, hpAntes + cura), ficha.combat.hp_temp ?? 0);

  setFicha(atual => {
    const combate = atual?.combat;
    if (combate?.hp == null || combate.hp_max == null) return atual;

    const hp = Number(combate.hp);
    const maximo = Number(combate.hp_max);
    if (!Number.isFinite(hp) || !Number.isFinite(maximo) || hp >= maximo) {
      return atual;
    }

    return {
      ...atual,
      combat: { ...combate, hp: Math.min(maximo, hp + cura) },
    };
  });

  setCuraRecebida('');
}

  function editarSavingThrow(attr, valor) {
    setFicha(prev => {
      const combatAtual = prev.combat || {};
      const savingAtual = combatAtual.saving_throws || {};
      return {
        ...prev,
        combat: {
          ...combatAtual,
          saving_throws: {
            ...savingAtual,
            [attr]: Number(valor) || 0
          }
        }
      };
    });
  }

  async function salvarFicha() {
    setSalvando(true);
    setErro('');
    setSucesso('');
    setAvisos(validarFicha(ficha));
    try {
      await api.put(`/characters/${id}`, {
      data: {
        ...ficha,
        total_level: ficha.level,
        ataques,
        notas_privadas: notas,
      },
      });
      setSucesso('Ficha salva com sucesso!');
      setTimeout(() => setSucesso(''), 3000);
    } catch (e) {
      setErro(
        e.response?.status === 409
          ? 'A ficha recebeu moedas ou itens. Suas edições continuam abertas. Confira a ficha atualizada em outra aba antes de fechar esta.'
          : 'Erro ao salvar. Tente novamente.'
      );
    }
    setSalvando(false);
  }

  async function removerTalentoDaFicha(indice, talento) {
    const lerNome = item =>
      String(typeof item === 'string' ? item : item?.nome ?? item?.name ?? '').trim();

    const nome = lerNome(talento);
      const origemDoTalento = talento?.lista_magias
    ? `iniciado:${talento.lista_magias}`
    : null;

  const magiasVinculadas = origemDoTalento
    ? (ficha?.spellcasting?.spells ?? []).filter(
        magia => magia.lista_origem === origemDoTalento
      )
    : [];

  const avisoMagias = magiasVinculadas.length
    ? ` As magias desta origem também serão removidas: ${magiasVinculadas
        .map(magia => magia.name)
        .join(', ')}.`
    : '';

  if (!(await confirmar(`Remover ${nome || 'este talento'} da ficha?${avisoMagias}`))) {
    return;
  }

    setFicha(atual => {
      const talentos = atual?.feats ?? [];
      if (talentos[indice] !== talento) return atual;

      const restantes = talentos.filter((_, i) => i !== indice);
      const chave = chaveDoTalento(talento);
      const escolhas = atual.escolhas_level_up ?? [];

      const vinculadas = escolhas.filter(item =>
        item.resolvida &&
        item.tipo === 'talento' &&
        (item.chave_talento ?? chaveDoTalento(item.talento)) === chave
      );

      const reabrir =
        chave && vinculadas.length === 1 &&
        !restantes.some(item => chaveDoTalento(item) === chave)
          ? vinculadas[0].id
          : null;

      const atributoResiliente = talento?.salvaguardaResiliente;
      const valorAtual = Number(atual.attributes?.[atributoResiliente]);
      const removerAumento = talento?.aumentoResiliente === 1 &&
        Object.hasOwn(saveLabel, atributoResiliente) &&
        Number.isInteger(valorAtual) && valorAtual > 1;

      return aplicarPvDeTalaento({
        ...atual,
        feats: restantes,
        ...(removerAumento && {
          attributes: {
            ...atual.attributes,
            [atributoResiliente]: valorAtual - 1,
          },
          ...(atributoResiliente === 'con' && {
            combat: combateAposMudancaDeCon(atual, valorAtual - 1),
          }),
        }),
        ...(origemDoTalento && atual.spellcasting && {
          spellcasting: {
            ...atual.spellcasting,
            spells: (atual.spellcasting.spells ?? []).filter(
              magia => magia.lista_origem !== origemDoTalento
            ),
          },
        }),
        ...(reabrir && {
          escolhas_level_up: escolhas.map(item =>
            item.id === reabrir
              ? { ...item, resolvida: false, tipo: null, talento: null }
              : item
          ),
        }),
      });
    });
  }

  function aplicarMelhoria2024(escolhaId, primeiro, segundo) {
    setFicha(atual => {
      if (String(atual.ruleset) !== '2024') return atual;

      const escolhas = atual.escolhas_level_up ?? [];
      const escolha = escolhas.find(item =>
        item.id === escolhaId && !item.resolvida && item.classe && Number.isInteger(item.nivel)
      );
      if (!escolha) return atual;

      const base = atual.atributos ?? atual.attributes ?? {};
      const mudancas = {};

      for (const chave of [primeiro, segundo]) {
        if (!Object.hasOwn(attrLabel, chave) || base[chave] == null) return atual;
        const novo = (mudancas[chave] ?? Number(base[chave])) + 1;
        if (!Number.isFinite(novo) || novo > 20) return atual;
        mudancas[chave] = novo;
      }

      const conAntes = Number(base.con);
      const conDepois = mudancas.con ?? conAntes;
      const hpMax = Number(atual.combat?.hp_max);
      const nivel = Number(atual.level ?? atual.total_level);
      const ganhoHp =
        (Math.floor((conDepois - 10) / 2) - Math.floor((conAntes - 10) / 2)) * nivel;

      return {
        ...atual,
        ...(atual.atributos && { atributos: { ...atual.atributos, ...mudancas } }),
        ...(atual.attributes && { attributes: { ...atual.attributes, ...mudancas } }),
        ...(ganhoHp > 0 && hpMax > 0 && {
          combat: { ...atual.combat, hp_max: hpMax + ganhoHp },
        }),
        escolhas_level_up: escolhas.map(item =>
          item.id === escolhaId
            ? { ...item, resolvida: true, tipo: 'atributos', atributos: mudancas }
            : item
        ),
      };
    });
  }

const edicaoPadraoHabilidades =
  String(ficha?.ruleset) === '2024' ? '2024' : '2014';

const edicaoDasDescricoes =
  (visualizacaoHabilidades?.fichaId === id
    ? visualizacaoHabilidades?.edicao
    : null) ?? edicaoPadraoHabilidades;

async function abrirSkill(skillName, edicao = edicaoPadraoHabilidades) {
  setModal({ skill: skillName });
  setDescricaoSkill(null);
  setCarregandoSkill(true);

  const slug = SLUGS_COMPENDIO.get(skillName.trim().toLowerCase());
  const textoProvisorio =
    'Consulte o livro indicado na fonte desta carta para os detalhes da regra.';
  let consultandoCompendio = true;

  try {
    const normalizarNome = (nome = '') =>
      String(nome ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();

    const nomeBuscado = normalizarNome(skillName);
    let regra;
    let fonte;

    if (slug || nomeBuscado) {
      const { data } = await api.get('/compendio', {
        params: slug
          ? { edicao, slug }
          : { edicao, q: nomeBuscado.slice(0, 80), limite: 100 },
      });

      fonte = data.fonte;
      const cartas = data.data ?? [];

      if (slug) {
        regra = cartas.find(carta => carta.slug === slug);
      } else {
        const candidatas = cartas.filter(carta =>
          ['habilidade', 'habilidade_subclasse'].includes(carta.categoria) &&
          [carta.nome, carta.nome_original].some(
            nome => normalizarNome(nome) === nomeBuscado
          )
        );

        if (candidatas.length === 1) {
          regra = candidatas[0];
        }
      }
    }

    const descricao = regra?.descricao?.trim();

    if (descricao && descricao !== textoProvisorio) {
      const livro = regra.fonte_livro?.trim();

      setDescricaoSkill({
        name: regra.nome,
        description: descricao,
        source: [livro || fonte?.nome, edicao, regra.secao_fonte]
          .filter(Boolean)
          .join(' · '),
        sourceUrl: livro ? undefined : fonte?.url,
      });
      return;
    }

    if (edicao !== edicaoPadraoHabilidades) {
      setDescricaoSkill({
        error: `Esta habilidade ainda não tem uma descrição cadastrada em ${edicao}.`,
      });
      return;
    }

    consultandoCompendio = false;

    const context = [
      `Edição da ficha ${edicao}`,
      ficha?.race,
      ficha?.class,
      `nível ${ficha?.level || 1}`,
    ].filter(Boolean).join(' · ');

    const { data } = await api.get(
      `/skill-description/${encodeURIComponent(skillName)}`,
      {
        params: {
          system: personagem?.system || 'D&D 5e',
          character_context: context,
        },
      }
    );

    setDescricaoSkill(data.data);
  } catch {
    setDescricaoSkill({
      error: consultandoCompendio
        ? 'Não foi possível consultar o Compêndio.'
        : 'Não foi possível carregar a descrição.',
    });
  } finally {
    setCarregandoSkill(false);
  }
}

  function abrirAcaoFixa(nome, descricao) {
  setModal({ skill: nome });
  setDescricaoSkill({ description: descricao, type: 'ação' });
  setCarregandoSkill(false);
}

  async function buscarFeiticosDaLista(className) {
    setListaMagiasAtiva(className);
    setLoadingSpells(true);
    setAvailableSpells([]);

    try {
      const fonte = fontesIniciado[className];
      const { data } = await api.get('/spells', {
        params: { class_name: fonte?.classe ?? className }
      });
      const magias = data.data ?? [];
      setAvailableSpells(fonte
        ? magias.filter(magia => magia.level != null && [0, 1].includes(Number(magia.level)))
        : magias);
    } catch {
      setAvailableSpells([]);
    } finally {
      setLoadingSpells(false);
    }
  }

  function abrirModalAddSpell(listaPreferida = '') {
    const classeOriginal = ficha.classes?.[0]?.name || ficha.class || 'Wizard';
    const listaInicial = listasDeMagia.includes(listaPreferida)
      ? listaPreferida
      : listasDeMagia[0] || normalizarClasseParaEN(classeOriginal);

    setBuscaFeitico('');
    setCirculoFeitico('');
    setTrocaIniciado(null);
    setModalAddSpell(true);
    buscarFeiticosDaLista(listaInicial);
  }

  async function criarMagiaManual() {
  if (!manualSpell.name.trim()) {
    alert("Digite o nome da magia");
    return;
  }

  setCriandoManual(true);
  try {
    const className = ficha.classes?.[0]?.name || ficha.class || 'Wizard';
    const res = await api.post('/spells/manual', {
      ...manualSpell,
      class_name: className
    });

    adicionarFeiticoDoDropdown(res.data.data);
    setManualSpell({ name: '', level: 0, school: '', description: '', mechanics: '', range: '', duration: '', components: '' });

    setSucesso(`Magia "${res.data.data.name}" criada!`);
    setTimeout(() => setSucesso(''), 3000);
  } catch (error) {
    setErro('Erro ao criar magia: ' + error.message);
  }
  setCriandoManual(false);
}

function temVagaNaListaIniciado(spell, listaOrigem, magias) {
  if (!fontesIniciado[listaOrigem]) return true;

  const circulo = Number(spell.level);
  if (spell.level == null || ![0, 1].includes(circulo)) return false;

  const limite = circulo === 0 ? 2 : 1;
  const escolhidas = magias.filter(magia =>
    magia.lista_origem === listaOrigem && Number(magia.level) === circulo
  ).length;

  return escolhidas < limite;
}

  function adicionarFeiticoDoDropdown(spell, listaOrigem = '') {
    const magiasAtuais = ficha.spellcasting?.spells ?? [];
    if (!temVagaNaListaIniciado(spell, listaOrigem, magiasAtuais)) return;

    const ganhaUsoGratuito =
      Boolean(fontesIniciado[listaOrigem]) && Number(spell.level) === 1;
    setFicha(prev => ({
      ...prev,
      spellcasting: {
        ...prev.spellcasting,
        spells: [...(prev.spellcasting?.spells || []), 
          { 
            name: spell.name, 
            ...(listaOrigem && { lista_origem: listaOrigem }),
            ...(fontesIniciado[listaOrigem]?.atributo && {
              atributo_conjuracao: fontesIniciado[listaOrigem].atributo,
            }),
            level: spell.level, 
            ...(ganhaUsoGratuito && {
              usos_gratuitos: {
                total: 1,
                usados: 0,
                fonte: 'Iniciado em Magia',
                recarga: 'Descanso longo',
              },
            }),
            slots: 0, 
            slots_used: 0,
            description: spell.description || '',
            mechanics: spell.mechanics || '',
            range: spell.range || '',
            duration: spell.duration || '',
            components: spell.components || '',
            school: spell.school || ''
          }]
      }
    }));
    setModalAddSpell(false);
  }

  function selecionarFeiticoDoCatalogo(spell) {
    if (!trocaIniciado) {
      adicionarFeiticoDoDropdown(spell, listaMagiasAtiva);
      return;
    }

    const { indice, origem, circulo, nome } = trocaIniciado;
    if (listaMagiasAtiva !== origem || Number(spell.level) !== circulo) return;

    setFicha(atual => {
      const conjuracao = atual?.spellcasting;
      const magias = conjuracao?.spells ?? [];
      const anterior = magias[indice];

      if (anterior?.lista_origem !== origem || anterior.name !== nome) return atual;

      const nova = {
        ...anterior,
        name: spell.name,
        description: spell.description ?? '',
        mechanics: spell.mechanics ?? '',
        range: spell.range ?? '',
        duration: spell.duration ?? '',
        components: spell.components ?? '',
        school: spell.school ?? '',
        concentration: spell.concentration ?? false,
        cd_propria: null,
      };

      return {
        ...atual,
        spellcasting: {
          ...conjuracao,
          spells: magias.map((magia, i) => i === indice ? nova : magia),
        },
      };
    });

    setTrocaIniciado(null);
    setModalAddSpell(false);
  }

  function alterarUsosGratuitos(indice, atualizar) {
    setFicha(atual => {
      const conjuracao = atual?.spellcasting;
      const magias = conjuracao?.spells ?? [];
      const magia = magias[indice];

      if (!magia) return atual;

      const usos = magia.usos_gratuitos ?? { total: 0, usados: 0 };

      return {
        ...atual,
        spellcasting: {
          ...conjuracao,
          spells: magias.map((entrada, i) =>
            i === indice
              ? { ...entrada, usos_gratuitos: atualizar(usos) }
              : entrada
          ),
        },
      };
    });
  }

  function alternarMagiaFixada(indice) {
    setFicha(atual => {
      const conjuracao = atual?.spellcasting;
      if (!conjuracao?.spells?.[indice]) return atual;

      return {
        ...atual,
        spellcasting: {
          ...conjuracao,
          spells: conjuracao.spells.map((magia, i) =>
            i === indice ? { ...magia, fixada: !magia.fixada } : magia
          ),
        },
      };
    });
  }

  function alterarCdDaMagiaAberta(valor) {
    const cd = valor === '' ? null : Number(valor);
    if (cd !== null && (!Number.isInteger(cd) || cd < 1)) return;

    setFicha(atual => {
      const conjuracao = atual?.spellcasting;
      if (!conjuracao?.spells?.[indiceMagiaAberta]) return atual;

      return {
        ...atual,
        spellcasting: {
          ...conjuracao,
          spells: conjuracao.spells.map((magia, i) =>
            i === indiceMagiaAberta ? { ...magia, cd_propria: cd } : magia
          ),
        },
      };
    });
  }

  function recuperarUsosGratuitosPorRecarga(recarga) {
  setFicha(atual => {
    const conjuracao = atual?.spellcasting;
    if (!conjuracao?.spells) return atual;

    return {
      ...atual,
      spellcasting: {
        ...conjuracao,
        spells: conjuracao.spells.map(magia => {
          const usos = magia.usos_gratuitos;
          if (usos?.recarga !== recarga || !(usos.usados > 0)) return magia;

          return {
            ...magia,
            usos_gratuitos: { ...usos, usados: 0 },
          };
        }),
      },
    };
  });
}

  function exigeConcentracao(spell) {
    return spell.concentration === true ||
      /\b(?:concentration|concentração)\b/i.test(spell.duration ?? '');
  }

  function iniciarConcentracao(spell) {
    setResultadoConcentracao(null);
    setDanoConcentracao('');
    setFicha(atual => ({
      ...atual,
      escudo_concentracao: {
        nome: spell.name,
        lista: spell.lista_origem ?? null,
      },
    }));
  }

  async function rolarConcentracao() {
    if (rolandoConcentracao || cdConcentracao === null || !temBonusCon) return;

    setRolandoConcentracao(true);
    setResultadoConcentracao(null);

    try {
      const linha = await rolarNoServidor({
        expressao: montarExpressao(1, 20, bonusCon),
        rotulo: 'Salvaguarda de concentração',
        characterId: id,
      });

      setResultadoConcentracao({
        d20: linha.dados.rolls[0],
        bonus: bonusCon,
        total: Number(linha.total),
        cd: cdConcentracao,
      });
      if (Number(linha.total) < cdConcentracao) {
        const nome = ficha.escudo_concentracao?.nome;
        encerrarConcentracao();
        notificar(
          `Falhou (${linha.total} contra CD ${cdConcentracao}): concentração em ${nome} encerrada.`,
          'erro'
        );
      }
    } catch {
      notificar('Não foi possível rolar a salvaguarda. Tente de novo.', 'erro');
    } finally {
      setRolandoConcentracao(false);
    }
  }

  function estaConcentrando(spell) {
    const ativa = ficha?.escudo_concentracao;
    return Boolean(ativa) &&
      ativa.nome === spell.name &&
      ativa.lista === (spell.lista_origem ?? null);
  }

  function encerrarConcentracao() {
    setResultadoConcentracao(null);
    setDanoConcentracao('');
    setFicha(atual => ({ ...atual, escudo_concentracao: null }));
  }

  async function criarMagiaHomebrew() {
  if (!homebrewInput.trim()) {
    alert("Digite o nome da magia");
    return;
  }

  setCriandoHomebrew(true);
  try {
    const className = ficha.class 
      ? (Array.isArray(ficha.class) 
          ? JSON.parse(ficha.class)[0]?.name 
          : ficha.class)
      : 'Wizard';

    const res = await api.post('/spells/homebrew', {
      name: homebrewInput,
      class_name: className
    });

    adicionarFeiticoDoDropdown(res.data.data);
    setHomebrewInput('');
    
    setSucesso(`Magia "${res.data.data.name}" criada com IA!`);
    setTimeout(() => setSucesso(''), 3000);
  } catch (error) {
    setErro('Erro ao criar magia: ' + error.message);
  }
  setCriandoHomebrew(false);
}

function exportarPDF() {
  const abaAnterior = abaAtiva;
  setExportandoPDF(true);
  setTimeout(() => {
    console.log('Elementos no ficha-conteudo:', document.getElementById('ficha-conteudo').innerText.length);
    const inputs = document.querySelectorAll('#ficha-conteudo input, #ficha-conteudo textarea, #ficha-conteudo select');
    const valoresOriginais = [];

    inputs.forEach(input => {
      valoresOriginais.push({ el: input, display: input.style.display, parent: input.parentNode });
      const span = document.createElement('span');
      span.textContent = input.value;
      span.style.cssText = input.style.cssText;
      span.style.display = 'block';
      span.style.color = window.getComputedStyle(input).color;
      span.style.fontFamily = window.getComputedStyle(input).fontFamily;
      span.style.fontSize = window.getComputedStyle(input).fontSize;
      span.dataset.pdfTemp = 'true';
      input.parentNode.insertBefore(span, input);
      input.style.display = 'none';
    });

    const esconder = [
      document.querySelector('.flex.gap-3.flex-wrap'),
      document.querySelector('nav'),
      document.querySelector('[data-pdf-hide]'),
    ].filter(Boolean);
    esconder.forEach(el => el.style.display = 'none');

    const element = document.getElementById('ficha-conteudo');
    const opt = {
      margin: [5, 5, 5, 5],
      filename: `${ficha.name || 'ficha'}.pdf`,
      image: { type: 'jpeg', quality: 1 },
      html2canvas: {
        scale: 3,
        backgroundColor: '#0f0e0c',
        useCORS: true,
        scrollX: 0,
        scrollY: -window.scrollY,
      },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
    };

    html2pdf().set(opt).from(element).save().then(() => {
      document.querySelectorAll('[data-pdf-temp]').forEach(el => el.remove());
      valoresOriginais.forEach(({ el }) => el.style.display = '');
      esconder.forEach(el => el.style.display = '');
      setExportandoPDF(false);
      setAbaAtiva(abaAnterior);
    });
  }, 300); 
}

async function enviarDowntime() {
  if (!atividadeDowntime) return;
  setEnviandoDowntime(true);
  try {
    await api.post('/downtime/solicitar', {
      campaign_id: CAMPANHA_ID,
      character_id: id,
      character_name: ficha?.name || personagem?.name || 'Personagem',
      atividade: atividadeDowntime,
      foco: focoDowntime.trim() || null,
    });
    setAtividadeDowntime('');
    setFocoDowntime('');
    alert('Enviado! O mestre vai revisar o resultado.');
  } catch {
    alert('Erro ao enviar downtime.');
  }
  setEnviandoDowntime(false);
}

async function marcarDowntimeVisto(reqId) {
  try {
    await api.post(`/downtime/${reqId}/marcar-visto`);
    setDowntimeResolvidos(prev => prev.filter(d => d.id !== reqId));
  } catch {}
}

  // ===== FUNÇÕES DE LEVEL UP COM MULTICLASSING =====
  async function handleLevelUp() {
    if (!ficha) return;
    setAvisos(validarFicha(ficha));

    const totalLevelAtual = ficha.level || ficha.total_level || 1;
    
    if (totalLevelAtual >= 20) {
      alert("Nível máximo atingido (20)");
      return;
    }

    const temMultiplasClasses = 
      Array.isArray(ficha.classes) && ficha.classes.length > 1;

    if (temMultiplasClasses) {
      setShowClassLevelUpModal(true);
      return;
    }

    const proximoNivel = totalLevelAtual + 1;
    const className = ficha.classes?.[0]?.name || ficha.class;
    console.log("className no handleLevelUp:", className);
  console.log("proximoNivel:", proximoNivel);

    try {
  console.log("1 - antes do fetch arquetipos");
  const { data: arquInfo } = await api.get(`/arquetipos/${encodeURIComponent(className)}`);
  console.log("2 - depois do fetch, arquInfo:", arquInfo);
  
  const jaTemArquetipo = ficha.arquetipo || ficha.subclass;
  console.log("3 - jaTemArquetipo:", jaTemArquetipo);

  if (proximoNivel === arquInfo.nivel && !jaTemArquetipo && arquInfo.arquetipos?.length) {
    console.log("4 - vai abrir modal de arquetipo");
    setArquetiposDisponiveis(arquInfo.arquetipos);
    setPendingLevelUp({ novoNivel: proximoNivel, classNameAlvo: className });
    setModalArquetipo(true);
    return;
  }
  console.log("5 - não entrou no if do modal");
} catch (e) {
  console.log("6 - caiu no catch:", e);
}

console.log("7 - vai chamar fazerLevelUpComClasse");
await fazerLevelUpComClasse(proximoNivel, null);
}

  async function fazerLevelUpComClasse(novoNivel, classNameAlvo) {
  console.log("fazerLevelUpComClasse CHAMADA:", novoNivel, classNameAlvo);
  setUpando(true);
  setErro('');
  setErroRevisao('');
  try {
    const payload = {
      character_id: id,
      ficha_atual: ficha,
      system: personagem.system || 'D&D 5e',
      nivel_alvo: novoNivel,
      arquetipo: arquetipoSelecionado || ficha.arquetipo || null,
      ...(classNameAlvo && { class_name: classNameAlvo }),
    };

    const res = await api.post('/level-up', payload);

    const novaFicha = res.data.data;
    let diff = calcularDiff(ficha, novaFicha);

    const nomeClasse = classNameAlvo || ficha.classes?.[0]?.name || ficha.class;
    const classe = normalizarClasseParaEN(nomeClasse)?.trim().toLowerCase();

    const acharClasse = (dados) => dados.classes?.find(
      c => normalizarClasseParaEN(c.name)?.trim().toLowerCase() === classe
    );

    const nivelDe = Number(acharClasse(ficha)?.level ?? ficha.level);
    const nivelAte = Number(acharClasse(novaFicha)?.level ?? novaFicha.level);
    const edicao = String(ficha.ruleset) === '2024' ? '2024' : '2014';

    if (classe && nivelAte === nivelDe + 1) {
      try {
        const { data } = await api.get('/compendio', {
          params: {
            edicao,
            classe,
            categoria: 'habilidade',
            nivel_de: nivelDe,
            nivel_ate: nivelAte,
          },
        });

        const regrasNovas = data.data ?? [];
        const chaveNome = nome => String(nome ?? '').trim().toLowerCase();
        const nomesOficiais = new Set(
          regrasNovas.flatMap(regra => [
            chaveNome(regra.nome),
            chaveNome(regra.nome_original),
          ])
        );

        diff = [
          ...diff.filter(m => m.tipo !== 'feature' || !nomesOficiais.has(chaveNome(m.label))),
          ...regrasNovas.map(regra => ({
            tipo: 'feature',
            label: regra.nome,
            descricao: `${regra.descricao} · ${data.fonte.nome} · ${regra.secao_fonte}`,
          })),
        ];
      } catch {
      }
    }

    setHpLevelUp(res.data.hp_level_up ?? null);
    setMarcosLevelUp(res.data.marcos_2024 ?? []);
    setEscolhaTalentoLevelUp(res.data.escolha_talento_2024 ?? null);
    setRolagemHp(null);
    setModoHp('fixo');

    setFichaPreview(novaFicha);
    setLevelUpDiff(diff);

    setModalLevelUp(false);
    setShowClassLevelUpModal(false);
    setModalRevisao(true); 
  } catch (error) {
  console.error("ERRO NO LEVEL UP:", error);
  console.log("erro completo:", error.response?.data);
  setErro('Erro ao fazer level up: ' + error.message);
}
  setUpando(false);
}

  function calcularDiff(antiga, nova) {
  const mudancas = [];

  // Nível
  if (nova.level !== antiga.level)
    mudancas.push({ tipo: 'numero', campo: 'level', label: 'Nível', de: antiga.level, para: nova.level });

  // HP máximo
  if (nova.combat?.hp_max !== antiga.combat?.hp_max)
    mudancas.push({ tipo: 'numero', campo: 'combat.hp_max', label: 'HP Máximo', de: antiga.combat?.hp_max, para: nova.combat?.hp_max });

  // CA
  if (nova.combat?.ca !== antiga.combat?.ca)
    mudancas.push({ tipo: 'numero', campo: 'combat.ca', label: 'Classe de Armadura', de: antiga.combat?.ca, para: nova.combat?.ca });

  // Bônus de Proficiência
  if (nova.combat?.proficiency !== antiga.combat?.proficiency)
    mudancas.push({ tipo: 'numero', campo: 'combat.proficiency', label: 'Bônus de Proficiência', de: antiga.combat?.proficiency, para: nova.combat?.proficiency });

  // Atributos
  const attrLabels = { for: 'Força', des: 'Destreza', con: 'Constituição', int: 'Inteligência', sab: 'Sabedoria', car: 'Carisma' };
  Object.entries(attrLabels).forEach(([key, label]) => {
    const de = antiga.atributos?.[key];
    const para = nova.atributos?.[key];
    if (de !== para)
      mudancas.push({ tipo: 'numero', campo: `atributos.${key}`, label, de, para });
  });

  // Salvaguardas
  const saveLabels = { str: 'Salva FOR', dex: 'Salva DES', con: 'Salva CON', int: 'Salva INT', wis: 'Salva SAB', cha: 'Salva CAR' };
  Object.entries(saveLabels).forEach(([key, label]) => {
    const de = antiga.combat?.saving_throws?.[key];
    const para = nova.combat?.saving_throws?.[key];
    if (de !== para)
      mudancas.push({ tipo: 'numero', campo: `saving_throws.${key}`, label, de, para });
  });

  // Features novas
  const featuresAntigas = (antiga.features || []).map(f => f.nome || f.name);
  const featuresNovas = (nova.features || []).filter(f => !featuresAntigas.includes(f.nome || f.name));
  featuresNovas.forEach(f =>
    mudancas.push({ tipo: 'feature', label: f.nome || f.name, descricao: f.descricao || f.description })
  );

  // Espaços de magia
  const slotsAntigos = antiga.magias?.espacos || antiga.spell_slots || {};
  const slotsNovos = nova.magias?.espacos || nova.spell_slots || {};
  Object.entries(slotsNovos).forEach(([nivel, qtd]) => {
    if (qtd !== slotsAntigos[nivel])
      mudancas.push({ tipo: 'numero', campo: `spell_slots.${nivel}`, label: `Espaços de Magia Nv${nivel}`, de: slotsAntigos[nivel] ?? 0, para: qtd });
  });

  // Recursos novos
  const recursosAntigos = (antiga.recursos || []).map(r => r.nome || r.name);
  const recursosNovos = (nova.recursos || []).filter(r => !recursosAntigos.includes(r.nome || r.name));
  recursosNovos.forEach(r =>
    mudancas.push({ tipo: 'recurso', label: r.nome || r.name, max: r.max, recarga: r.recarga })
  );

  return mudancas;
}

const atributoPorLista = {
  Artificer: 'int',
  Bard: 'cha',
  Cleric: 'wis',
  Druid: 'wis',
  Paladin: 'cha',
  Ranger: 'wis',
  Sorcerer: 'cha',
  Warlock: 'cha',
  Wizard: 'int',
};

function calcularConjuracao(atributo) {
  if (!atributo) return null;

  const valor = ficha?.attributes?.[atributo] ?? ficha?.atributos?.[atributo];
  const nivel = Number(ficha?.total_level ?? ficha?.level);

  if (
    valor == null || valor === '' || !Number.isFinite(Number(valor)) ||
    !Number.isInteger(nivel) || nivel < 1 || nivel > 20
  ) return null;

  const mod = Math.floor((Number(valor) - 10) / 2);
  const profPorNivel = 2 + Math.floor((nivel - 1) / 4);
  const profSalva = Number(ficha?.combat?.proficiency_bonus);
  const prof = Number.isInteger(profSalva) && profSalva > 0
    ? profSalva
    : profPorNivel;

  return { cd: 8 + mod + prof, ataque: mod + prof };
}

function mostrarCalculoMagia(spell) {
  if (spell?.cd_propria != null) {
    return (
      <p className="mt-1 text-xs text-[#b5a78e]">
        CD própria · {spell.cd_propria}
      </p>
    );
  }
  const atributo = spell?.atributo_conjuracao ??
    atributoPorLista[spell?.lista_origem] ??
    ficha.spellcasting?.ability;

  if (personagem?.system !== 'D&D 5e') return null;

  const calculo = calcularConjuracao(atributo);
  if (!calculo) return null;

  const { cd, ataque } = calculo;

  const nivelBruxo = nivelDeBruxo(ficha);
  const pactoCirculo = Math.min(5, Math.ceil(nivelBruxo / 2));
  const {
    usaAtaque, usaCd, dado, nivelPersonagem, escala, porRaio,
    bonusDado, circuloBase, podeSubir, circulo, qtdDados,
  } = calcularMagia({
    spell, ficha, atributo, pactoCirculo,
    circuloEscolhido: circulos[spell?.name],
  });

  async function rolarMagia() {
    const faces = dado[2];
    const expressao = `${qtdDados}d${faces}${bonusDado ? `+${bonusDado}` : ''}`;
    try {
      const linha = await rolarNoServidor({
        expressao: montarExpressao(qtdDados, Number(faces), bonusDado),
        rotulo: spell.name,
        characterId: id,
      });
      notificar(`${spell.name}: ${linha.total} (${expressao})`);
    } catch {
      notificar('Não foi possível rolar o dado da magia.', 'erro');
    }
  }

  const reservas = ficha.spellcasting?.espacos_compartilhados ?? {};
  const pactoTotal = nivelBruxo >= 17 ? 4 : nivelBruxo >= 11 ? 3 : Math.min(nivelBruxo, 2);
  const usaPacto = circulo <= pactoCirculo && (reservas.pacto?.usados ?? 0) < pactoTotal;
  const chave = usaPacto ? 'pacto' : String(circulo);
  const total = usaPacto ? pactoTotal : reservas[chave]?.total ?? 0;
  const livres = total - (reservas[chave]?.usados ?? 0);

  function conjurar() {
    if (exigeConcentracao(spell)) iniciarConcentracao(spell);
    setFicha(atual => {
      const espacos = atual.spellcasting?.espacos_compartilhados ?? {};
      return {
        ...atual,
        spellcasting: {
          ...atual.spellcasting,
          espacos_compartilhados: {
            ...espacos,
            [chave]: { ...espacos[chave], usados: (espacos[chave]?.usados ?? 0) + 1 },
          },
        },
      };
    });
    notificar(`${spell.name}: gastou 1 espaço ${usaPacto ? 'de pacto' : `de ${circulo}º`}.`);
  }

  return (
    <p className="mt-1 text-xs text-[#b5a78e]">
      {attrLabel[atributo] ?? atributo.toUpperCase()}
      {usaCd && ` · CD base ${cd}`}
      {usaAtaque && ` · Ataque base ${ataque >= 0 ? '+' : ''}${ataque}`}
      {podeSubir && (
        <select aria-label={`Círculo de ${spell.name}`} value={circulo}
          onChange={e => setCirculos(atual => ({ ...atual, [spell.name]: Number(e.target.value) }))}
          className="ml-2 rounded-sm border border-[#c8a84b40] bg-[#161410] px-1">
          {Array.from(
            { length: Math.max(circuloBase, Math.min(9, Math.ceil(nivelPersonagem / 2))) - circuloBase + 1 },
            (_, i) => circuloBase + i
          ).map(n => (
            <option key={n} value={n}>{n}º</option>
          ))}
        </select>
      )}
      {dado && (
        <button type="button" onClick={rolarMagia}
          className="ml-2 rounded-sm border border-[#c8a84b40] px-2 py-0.5 text-[#e1c77c]">
          Rolar {qtdDados}d{dado[2]}{bonusDado ? `+${bonusDado}` : ''}
          {porRaio && escala > 1 && ` por raio (${escala} raios)`}
        </button>
      )}
      {circuloBase > 0 && (
        <button type="button" onClick={conjurar} disabled={livres <= 0}
          className="ml-2 rounded-sm border border-[#c8a84b40] px-2 py-0.5 text-[#e1c77c] disabled:opacity-40">
          Conjurar ({Math.max(0, livres)} livres)
        </button>
      )}
    </p>
  );
}

function escolherHpLevelUp(modo) {
  if (!hpLevelUp || salvando) return;

  let resultado = rolagemHp;
  if (modo === 'rolado' && resultado === null) {
    resultado = Math.floor(Math.random() * hpLevelUp.dado) + 1;
    setRolagemHp(resultado);
  }

  const base = modo === 'rolado' ? resultado : hpLevelUp.valor_fixo;
  const ganho = Math.max(1, base + hpLevelUp.mod_con);
  const hpMax = hpLevelUp.hp_max_anterior + ganho;

  setModoHp(modo);
  setFichaPreview(prev => ({
    ...prev,
    combat: { ...prev.combat, hp_max: hpMax, hp: hpMax },
  }));
  setLevelUpDiff(prev => prev.map(m =>
    m.campo === 'combat.hp_max' ? { ...m, para: hpMax } : m
  ));
}

async function confirmarLevelUp() {
  if (!fichaPreview || salvando) return;

  setSalvando(true);
  setErroRevisao('');

  try {
    const novaFicha = aplicarPvDeTalaento({
      ...fichaPreview,
      ataques,
      notas_privadas: notas,
      pvDuraoAplicados: ficha.pvDuraoAplicados,
    }, true);

    const niveisAnteriores = new Map(
      (ficha.classes ?? []).map(({ name, level }) => [name, Number(level)])
    );

    const pendenciasAsi = (novaFicha.classes ?? []).flatMap(({ name, level }) => {
      const anterior = niveisAnteriores.get(name) ?? 0;
      const atual = Number(level);
      const niveisAsi =
      ASI_LEVELS_POR_CLASSE[name.trim().toLowerCase()] ?? ASI_LEVELS;
      const resolvidos = novaFicha.asi_historico?.[name] ?? [];

      return niveisAsi
        .filter(nivel => anterior < nivel && nivel <= atual && !resolvidos.includes(nivel))
        .map(nivel => ({
          tipo: 'asi',
          classNameAlvo: name,
          nivelAlvo: nivel,
        }));
    });

    if (String(novaFicha.ruleset) === '2024' && escolhaTalentoLevelUp) {
      const escolhas = novaFicha.escolhas_level_up ?? [];

      if (!escolhas.some(item => item.id === escolhaTalentoLevelUp.id)) {
        novaFicha.escolhas_level_up = [
          ...escolhas,
          { ...escolhaTalentoLevelUp, resolvida: false },
        ];
      }
    }

    await api.put(`/characters/${id}`, {
      data: novaFicha,
      name: novaFicha.name,
      system: personagem.system,
    });

    setFicha(novaFicha);
    setModalRevisao(false);
    setFichaPreview(null);
    setLevelUpDiff([]);
    if (
      String(novaFicha.ruleset ?? '2014') === '2014' &&
      pendenciasAsi.length > 0
    ) {
      abrirProximaPendencia(pendenciasAsi);
    }
    setSucesso(`${novaFicha.name} subiu para nível ${novaFicha.level}!`);
    setTimeout(() => setSucesso(''), 4000);
  } catch (e) {
    setErroRevisao(
      e.response?.status === 409
        ? 'A ficha recebeu moedas ou itens depois que a prévia foi montada. Reabra a ficha atualizada antes de gerar outra prévia.'
        : 'Não foi possível salvar o level-up. A prévia continua aberta.'
    );
  } finally {
    setSalvando(false);
  }
}

  async function confirmarLevelUpComClasse(classeName) {
  if (!classeName) {
    alert("Escolha uma classe");
    return;
  }

  setShowClassLevelUpModal(false);

  const classeObj = ficha.classes.find(c => c.name === classeName);
  const proximoNivelClasse = (classeObj?.level || 1) + 1;
  const proximoNivelTotal = (ficha.level || ficha.total_level || 1) + 1;

  try {
    const { data: arquInfo } = await api.get(`/arquetipos/${encodeURIComponent(classeName)}`);
    const jaTemArquetipo = temArquetipoValido(ficha.arquetipos?.[classeName]);

    if (proximoNivelClasse === arquInfo.nivel && !jaTemArquetipo && arquInfo.arquetipos?.length) {
      setArquetiposDisponiveis(arquInfo.arquetipos);
      setPendingLevelUp({ novoNivel: proximoNivelTotal, classNameAlvo: classeName });
      setModalArquetipo(true);
      return;
    }
  } catch (e) {
    console.warn("Arquétipos não encontrados para:", classeName);
  }
  await fazerLevelUpComClasse(proximoNivelTotal, classeName);
}

  useEffect(() => {
  if (Notification.permission === 'default') {
    Notification.requestPermission();
  }
  }, []);

  useEffect(() => {
  if (ficha?.ataques) setAtaques(ficha.ataques);
  if (ficha?.notas_privadas) setNotas(ficha.notas_privadas);
}, [ficha]);

useEffect(() => {
  setMoedas({
    pc: ficha?.moedas?.pc ?? 0,
    pp: ficha?.moedas?.pp ?? 0,
    pe: ficha?.moedas?.pe ?? 0,
    po: ficha?.moedas?.po ?? 0,
  });
}, [ficha?.moedas]);

useEffect(() => {
  const handleVisibility = () => {
    if (document.visibilityState === 'visible') {
      buscarMensagensSecretas();
    }
  };
  const handleFocus = () => {
    buscarMensagensSecretas();
  };
  
  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('focus', handleFocus);
  
  return () => {
    document.removeEventListener('visibilitychange', handleVisibility);
    window.removeEventListener('focus', handleFocus);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, []);

useEffect(() => {
  const handleMessage = (event) => {
  if (event.data?.type === 'BUSCAR_MENSAGENS') {
    buscarMensagensSecretas();
  }
};
  navigator.serviceWorker.addEventListener('message', handleMessage);
  return () => navigator.serviceWorker.removeEventListener('message', handleMessage);
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, []);

async function buscarMensagensSecretas() {
  try {
    const res = await api.get(`/secret-messages/${id}`, {
      params: { _t: Date.now() }
    });
    const novas = res.data.data || [];
    setMensagensSecretas(novas);
  } catch {}
}

async function marcarComoLida(msgId) {
  try {
    await api.patch(`/secret-messages/${msgId}/lida`);
    setMensagensSecretas(prev => prev.filter(m => m.id !== msgId));
  } catch {}
}

async function uploadAvatar(e) {
  const file = e.target.files[0];
  if (!file) return;
  setUploadandoAvatar(true);
  try {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post(`/characters/${id}/avatar`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    setPersonagem(prev => ({ ...prev, avatar_url: res.data.url }));
  } catch {
    alert('Erro ao fazer upload do avatar.');
  }
  setUploadandoAvatar(false);
}

async function enviarItemParaPersonagem(destinatario) {
  setEnviandoItem(true);
  try {
    const item = modalEnviarItem.item;
    const inventarioDestinatario = [...(destinatario.data?.inventory || []), item];

    await api.put(`/characters/${destinatario.id}`, {
      data: { ...destinatario.data, inventory: inventarioDestinatario }
    });
    await api.post('/notify/item', {
  character_id: destinatario.id,
  item_nome: typeof item === 'object' ? item.name : item
});

    if (!enviarCopia && modalEnviarItem.index !== null) {
      const novosItens = ficha.inventory.filter((_, idx) => idx !== modalEnviarItem.index);
      setFicha(prev => ({ ...prev, inventory: novosItens }));
      await api.put(`/characters/${id}`, {
        data: { ...ficha, inventory: novosItens }
      });
    }

    setModalEnviarItem(null);
    alert(`Item enviado para ${destinatario.data?.name || destinatario.name}!`);
  } catch {
    alert('Erro ao enviar item.');
  }
  setEnviandoItem(false);
}

function adicionarAtaque() {
  if (!novoAtaque.nome) return;
  const novos = [...ataques, novoAtaque];
  setAtaques(novos);
  setFicha(prev => ({ ...prev, ataques: novos }));
  setNovoAtaque({ nome: '', bonus: '', dano: '', tipo: '', alcanceTipo: '', arma: '' });
  setAdicionandoAtaque(false);
}

function removerAtaque(idx) {
  const novos = ataques.filter((_, i) => i !== idx);
  setAtaques(novos);
  setFicha(prev => ({ ...prev, ataques: novos }));
}

function basePericia(fichaAtual, skill, grau) {
  const atributo = PERICIAS_ATTRS[skill];
  const valor = Number(fichaAtual.attributes?.[atributo] ?? 10);
  const mod = Math.floor((valor - 10) / 2);

  const nivel = Number(fichaAtual.total_level ?? fichaAtual.level ?? 1);
  const profPorNivel = 2 + Math.floor((Math.max(1, nivel) - 1) / 4);
  const prof = Number(fichaAtual.combat?.proficiency_bonus ?? profPorNivel);

  return mod + grau * prof;
}

function calcularPericias() {
  return Object.fromEntries(
    Object.keys(PERICIAS_ATTRS).map(skill => {
      const treino = ficha.treinamentoPericias?.[skill];
      const bonus = treino
        ? basePericia(ficha, skill, treino.grau) + (treino.ajuste ?? 0)
        : ficha.skills?.[skill] ?? basePericia(ficha, skill, 0);

      return [skill, bonus];
    })
  );
}

async function rolarAtaque(ataque) {
  const bonus = parseInt(ataque.bonus, 10) || 0;
  try {
    const linhaAtaque = await rolarNoServidor({
      expressao: montarExpressao(1, 20, bonus),
      rotulo: ataque.nome,
      characterId: id,
    });
    const d20 = linhaAtaque.dados.rolls[0];

    let dano = null;
    const danoMatch = (ataque.dano || '').match(/(\d+)d(\d+)([+-]\d+)?/);
    if (danoMatch) {
      const linhaDano = await rolarNoServidor({
        expressao: danoMatch[0],
        rotulo: `${ataque.nome} (dano)`,
        characterId: id,
      });
      dano = linhaDano.total;
    }

    const resultado = {
      id: linhaAtaque.id,
      nome: ataque.nome,
      d20,
      bonus,
      total: linhaAtaque.total,
      dano,
      tipoDano: ataque.tipo,
      critico: d20 === 20,
      falha: d20 === 1,
    };
    setResultadoRolagem(resultado);
    setTimeout(() => setResultadoRolagem(null), 5000);
  } catch {
    notificar('Não foi possível rolar. Tente de novo.', 'erro');
  }
}

async function rolarPericia(nomeSkill, bonus) {
  const mod = Number(bonus) || 0;
  const nome = nomeSkill.charAt(0).toUpperCase() + nomeSkill.slice(1);
  try {
    const linha = await rolarNoServidor({
      expressao: montarExpressao(1, 20, mod),
      rotulo: nome,
      characterId: id,
    });
    const d20 = linha.dados.rolls[0];
    const resultado = {
      id: linha.id,
      nome,
      d20,
      bonus: mod,
      total: linha.total,
      dano: null,
      tipoDano: null,
      critico: d20 === 20,
      falha: d20 === 1,
    };
    setResultadoRolagem(resultado);
    setTimeout(() => setResultadoRolagem(null), 5000);
  } catch {
    notificar('Não foi possível rolar. Tente de novo.', 'erro');
  }
}

async function marcarChangelogLido(changelogId) {
  try {
    await api.post(`/world-changelog/${changelogId}/marcar-lido`, { personagem_id: id });
    setChangelogNaoLido(prev => prev.filter(c => c.id !== changelogId));
  } catch {}
}

async function abrirGazeta() {
  try {
    const res = await api.get(`/gazeta/${CAMPANHA_ID}/publicada`);
    setGazetaAtual(res.data.data);
  } catch {
    setGazetaAtual(null);
  }
  setModalGazeta(true);
}

async function abrirCofre(h) {
  setAbrindoCofre(h.id);
  try {
    const res = await api.post(`/gallery/${h.id}/abrir`, { character_id: id, resposta: respostasCofre[h.id] || '' });
    setHandoutsRecebidos(prev => prev.map(x => x.id === h.id ? res.data.data : x));
    api.get(`/gallery/handouts-para/${id}`)
    .then(r => setHandoutsRecebidos(r.data.data || []))
    .catch(() => {});
    notificar('Documento aberto!', 'sucesso');
  } catch (e) {
    notificar(e.response?.data?.detail || 'Erro ao abrir o documento.', 'erro');
  }
  setAbrindoCofre(null);
}

  console.log("RENDER — modalArquetipo:", modalArquetipo);

  // ===== FIM FUNÇÕES LEVEL UP =====

  const temSubclasseConjuradora = [
  ...Object.values(ficha?.arquetipos ?? {}),
  ficha?.arquetipo,
  ficha?.subclass,
].some(valor => {
  if (typeof valor !== 'string') return false;

  const nome = valor.normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

  return [
    'cavaleiro arcano',
    'cavaleiro eldritch',
    'eldritch knight',
    'trapaceiro arcano',
    'arcane trickster',
  ].includes(nome);
});

const temMagiasNaFicha = Boolean(ficha?.spellcasting);

const classesIniciado = { wizard: 'Wizard', cleric: 'Cleric', druid: 'Druid' };

const fontesIniciado = Object.fromEntries(
  (ficha?.feats ?? [])
    .filter(talento => classesIniciado[talento?.lista_magias])
    .map(talento => [
      `iniciado:${talento.lista_magias}`,
      {
        classe: classesIniciado[talento.lista_magias],
        atributo: talento.atributo_conjuracao,
      },
    ])
);

const magiasDoIniciadoAtivo = fontesIniciado[listaMagiasAtiva]
  ? (ficha?.spellcasting?.spells ?? []).filter(
      magia => magia.lista_origem === listaMagiasAtiva
    )
  : null;

const temIniciadoEmMagia = Object.keys(fontesIniciado).length > 0;

useEffect(() => {
  if ((!temSubclasseConjuradora && !temIniciadoEmMagia) || temMagiasNaFicha) return;

  setFicha(atual => {
    if (!atual || atual.spellcasting) return atual;

    return {
      ...atual,
      spellcasting: { ability: 'int', dc: 0, spells: [] },
    };
  });
}, [temSubclasseConjuradora, temIniciadoEmMagia, temMagiasNaFicha]);

useEffect(() => {
  setFicha(atual => {
    const talento = atual?.feats?.find(t => t?.magia_feerica);
    if (!talento) return atual;

    const origem = 'talento:toque-feerico';
    const magias = [...(atual.spellcasting?.spells ?? [])];
    let mudou = false;

    [
      { nomes: ['Passo Nebuloso', 'Misty Step'], level: 2,
        description: 'Ação bônus: teleporte até 9 m para um espaço desocupado que você veja.' },
      { nomes: [talento.magia_feerica], level: 1,
        description: {
          'Bênção': 'Até 3 criaturas somam 1d4 em ataques e salvaguardas. Concentração.',
          'Comando': 'Salvaguarda de Sabedoria ou o alvo obedece uma palavra no próximo turno.',
          'Detectar Magia': 'Você sente magia a até 9 m. Concentração.',
          'Hex': '+1d6 necrótico nos seus ataques contra o alvo e desvantagem em testes de um atributo. Concentração.',
        }[talento.magia_feerica] },
    ].forEach(({ nomes, level, description }) => {
      if (magias.some(m => m.lista_origem === origem && nomes.includes(m.name))) return;

      const i = magias.findIndex(m => !m.lista_origem && nomes.includes(m.name));
      const magia = {
        ...(i >= 0 ? magias[i] : { name: nomes[0], level, description, slots: 0, slots_used: 0 }),
        lista_origem: origem,
        atributo_conjuracao: talento.atributo_conjuracao,
        usos_gratuitos: { total: 1, usados: 0, fonte: 'Toque Feérico', recarga: 'Descanso longo' },
      };
      if (i >= 0) magias[i] = magia;
      else magias.push(magia);
      mudou = true;
    });

    if (!mudou) return atual;
    return {
      ...atual,
      spellcasting: { ability: talento.atributo_conjuracao, dc: 0, ...atual.spellcasting, spells: magias },
    };
  });
}, [ficha?.feats, ficha?.spellcasting]);

    const classesComLista = new Set([
    'Artificer', 'Bard', 'Cleric', 'Druid', 'Paladin',
    'Ranger', 'Sorcerer', 'Warlock', 'Wizard',
  ]);

  const classesDaFicha = ficha?.classes?.length
    ? ficha.classes.map(classe => classe.name)
    : [ficha?.class];

  const listasDeMagia = [...new Set([
    ...classesDaFicha
      .map(nome => normalizarClasseParaEN(nome))
      .filter(nome => classesComLista.has(nome)),
    ...(temSubclasseConjuradora ? ['Wizard'] : []),
    ...Object.keys(fontesIniciado),
  ])];

  const normalizarBuscaFeitico = texto => String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

  const termoFeitico = normalizarBuscaFeitico(buscaFeitico);
  const feiticosFiltrados = availableSpells.filter(feitico =>
    normalizarBuscaFeitico(feitico.name).includes(termoFeitico) &&
    (circuloFeitico === '' || String(feitico.level) === circuloFeitico)
        && (
      !trocaIniciado ||
      !(ficha?.spellcasting?.spells ?? []).some(salva =>
        salva.lista_origem === trocaIniciado.origem &&
        normalizarBuscaFeitico(salva.name) === normalizarBuscaFeitico(feitico.name)
      )
    )
  );

  const concentracaoAtiva = ficha?.escudo_concentracao;
  const usaInspiracao = personagem?.system === 'D&D 5e';
  const temInspiracao = ficha?.inspiracao === true;
  const rotuloInspiracao = String(ficha?.ruleset) === '2024'
    ? 'Inspiração Heroica'
    : 'Inspiração';
  const quantidadePendencias = (ficha?.escolhas_level_up ?? []).filter(
    escolha => !escolha.resolvida
  ).length;

  const iniciativaSalva = ficha?.combat?.initiative;
  const bonusIniciativa = Number(iniciativaSalva);
  const temIniciativa = iniciativaSalva != null && Number.isInteger(bonusIniciativa);

  const nivelIniciativa = Number(ficha?.level ?? ficha?.total_level);
  const proficienciaIniciativa =
    Number.isInteger(nivelIniciativa) && nivelIniciativa >= 1 && nivelIniciativa <= 20
      ? 2 + Math.floor((nivelIniciativa - 1) / 4)
      : null;

  const edicaoDaFicha = String(ficha?.ruleset ?? '2014');

    const edicoesAlerta = (ficha?.feats ?? []).flatMap(talento => {
      const nome = typeof talento === 'string'
        ? talento
        : talento?.nome ?? talento?.name;

      if (!['alerta', 'alert'].includes(String(nome ?? '').trim().toLowerCase())) {
        return [];
      }

      return [String(talento?.edicao_fonte ?? edicaoDaFicha)];
    });

    const temAlerta2024 = edicoesAlerta.includes('2024');

    const bonusAlertaIniciativa = temAlerta2024
      ? (proficienciaIniciativa ?? 0)
      : edicoesAlerta.includes('2014') ? 5 : 0;

  const {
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
  } = useSimulacaoCombate({
    ficha, id, rascunhoParaTreino, calcularPericias, campanhaId: CAMPANHA_ID, 
  });

  if (carregando) return (
    <div className="min-h-screen bg-[#0f0e0c] flex items-center justify-center" style={crimson}>
      <div className="flex flex-col items-center gap-4">
        <div className="w-10 h-10 border border-[#c8a84b40] border-t-[#c8a84b] rounded-full animate-spin" />
        <p style={cinzel} className="text-[#c8a84b] text-sm tracking-widest">CARREGANDO...</p>
      </div>
    </div>
  );

  if (!ficha) return (
    <div className="min-h-screen bg-[#0f0e0c] flex items-center justify-center" style={crimson}>
      <p className="text-red-400">{erro || 'Personagem não encontrado.'}</p>
    </div>
  );

  const classeParaTema = ficha?.classes?.length
    ? ficha.classes[0]?.name
    : ficha?.class;

  const combat = ficha.combat || {};

  const edicaoDaMagia = String(ficha?.ruleset) === '2024' ? '2024' : '2014';
  const nomeMagia = String(spellDetalhes?.name ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

  const magiaCompendio = {
    comando: { slug: 'command', nome: 'Comando' },
    command: { slug: 'command', nome: 'Comando' },
    hex: { slug: 'hex', nome: 'Hex', edicao: '2024' },
  }[nomeMagia];

  const edicaoDestino = magiaCompendio?.edicao ?? edicaoDaMagia;

  const danoParaConcentracao = Number(danoConcentracao);
  const cdConcentracaoBase = Math.max(10, Math.floor(danoParaConcentracao / 2));
  const salvaguardaCon = salvaguardasDaFicha(ficha).con;
  const bonusCon = salvaguardaCon == null ? null : Number(salvaguardaCon);
  const temBonusCon = bonusCon !== null && Number.isInteger(bonusCon);
  const cdConcentracao =
    Number.isInteger(danoParaConcentracao) && danoParaConcentracao > 0
      ? (String(ficha?.ruleset) === '2024'
          ? Math.min(30, cdConcentracaoBase)
          : cdConcentracaoBase)
      : null;

  const podeDesfazerPv =
    ultimoAjustePv?.personagemId === id &&
    Number(ficha?.combat?.hp) === Number(ultimoAjustePv.hpDepois) &&
    Number(ficha?.combat?.hp_temp ?? 0) === Number(ultimoAjustePv.temporarioDepois);

  const sucessosMorte = Number(combat.salvaguardas_morte?.sucessos) || 0;
  const falhasMorte = Number(combat.salvaguardas_morte?.falhas) || 0;
  const hpZerado = combat.hp != null && Number(combat.hp) === 0;
  const podeMarcarMorte = hpZerado && sucessosMorte < 3 && falhasMorte < 3;

  function EspacosMagiaFicha({ reservas, onAlterar, onRecuperar, ocultarPacto, onDescanso = false }) {
    const campo =
      'w-16 rounded-sm border border-[#c8a84b30] bg-[#0f0e0c] px-2 py-1 text-center';
    const botao =
      'rounded-sm border border-[#c8a84b40] px-2 py-1 text-xs text-[#e1c77c] disabled:opacity-40';

    const linhas = [
      ...Array.from({ length: 9 }, (_, i) => [String(i + 1), `${i + 1}º círculo`]),
      ...(ocultarPacto ? [] : [['pacto', 'Pacto']]),
    ];

    return (
      <details className="rounded-sm border border-[#c8a84b25] bg-[#0f0e0c] p-3">
        <summary style={cinzel} className="cursor-pointer text-sm text-[#e1c77c]">
          Espaços de magia
        </summary>

        <div className="mt-3 space-y-2">
          {linhas.map(([chave, rotulo]) => {
            const reserva = reservas[chave] ?? {};
            const total = reserva.total ?? 0;
            const usados = reserva.usados ?? 0;

            return (
              <div key={chave} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="min-w-[6rem]">{rotulo}</span>

                <label className="flex items-center gap-1 text-xs text-[#b5a78e]">
                  Total
                  <input
                    type="number"
                    min={0}
                    step={1}
                    aria-label={`Total · ${rotulo}`}
                    value={total}
                    className={campo}
                    onChange={e => {
                      const novo = Number(e.target.value);
                      if (!Number.isInteger(novo) || novo < 0) return;

                      onAlterar(chave, atual => ({
                        ...atual,
                        total: novo,
                        usados: Math.min(atual.usados ?? 0, novo),
                      }));
                    }}
                  />
                </label>

                <span className="text-xs text-[#b5a78e]">{total - usados}/{total} livres</span>

                <button type="button" className={botao} disabled={usados >= total}
                  aria-label={`Gastar espaço · ${rotulo}`}
                  onClick={() => onAlterar(chave, atual => ({
                    ...atual,
                    usados: Math.min(atual.total ?? 0, (atual.usados ?? 0) + 1),
                  }))}>
                  Gastar
                </button>

                <button type="button" className={botao} disabled={usados === 0}
                  aria-label={`Devolver espaço · ${rotulo}`}
                  onClick={() => onAlterar(chave, atual => ({
                    ...atual,
                    usados: Math.max(0, (atual.usados ?? 0) - 1),
                  }))}>
                  Devolver
                </button>
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-2 border-t border-[#c8a84b20] pt-3">
          <button
            type="button"
            className={botao}
            disabled={!(reservas.pacto?.usados > 0)}
            onClick={() => onRecuperar('pacto')}
          >
            Recuperar espaços de Pacto
          </button>

          <button
            type="button"
            className={botao}
            disabled={!Object.values(reservas).some(reserva => reserva?.usados > 0)}
            onClick={() => onRecuperar('todos')}
          >
            Recuperar todos os espaços
          </button>
        </div>
      </details>
    );
  }

  const circuloDaMagiaAberta = Number(spellDetalhes?.level);
  const podeUsarEspaco =
    Number.isInteger(circuloDaMagiaAberta) &&
    circuloDaMagiaAberta >= 1 && circuloDaMagiaAberta <= 9;

  function reservaServeParaMagia(chave, reserva) {
    const circulo = chave === 'pacto' ? Number(reserva.circulo) : Number(chave);
    const limite = chave === 'pacto' ? 5 : 9;

    return podeUsarEspaco &&
      Number.isInteger(circulo) &&
      circulo >= circuloDaMagiaAberta && circulo <= limite &&
      (reserva.usados ?? 0) < (reserva.total ?? 0);
  }

  const espacosDisponiveis = Object.entries(
    ficha?.spellcasting?.espacos_compartilhados ?? {}
  ).filter(([chave, reserva]) => reservaServeParaMagia(chave, reserva));

  const magiaAbertaAtual = indiceMagiaAberta === null
  ? null
  : ficha?.spellcasting?.spells?.[indiceMagiaAberta];

  const usosDaMagiaAberta = magiaAbertaAtual?.usos_gratuitos;

  const totalGratuitoAberto = Number(usosDaMagiaAberta?.total ?? 0);
  const livresGratuitosAbertos = Math.max(
    0,
    totalGratuitoAberto - Number(usosDaMagiaAberta?.usados ?? 0)
  );

  function gastarEspacoDaMagia() {
    if (!espacoSelecionado) return;

    setFicha(atual => {
      const conjuracao = atual?.spellcasting;
      const reservas = conjuracao?.espacos_compartilhados ?? {};
      const reserva = reservas[espacoSelecionado];

      if (!reserva || !reservaServeParaMagia(espacoSelecionado, reserva)) {
        return atual;
      }

      return {
        ...atual,
        spellcasting: {
          ...conjuracao,
          espacos_compartilhados: {
            ...reservas,
            [espacoSelecionado]: {
              ...reserva,
              usados: (reserva.usados ?? 0) + 1,
            },
          },
        },
      };
    });

    setEspacoSelecionado('');
  }

  function rotuloListaMagia(lista) {
    const fonte = fontesIniciado[lista];
    return fonte
      ? `Iniciado em Magia · ${traduzirClasseParaExibicao(fonte.classe)}`
      : traduzirClasseParaExibicao(lista);
  }

  function resumirGolpeSimulacao(golpe) {
    if (!golpe) return '';

    const partes = [];

    const rotuloExtra = golpe.extra === 'leve' ? 'ataque extra leve'
      : golpe.extra === 'nick' ? 'Nick'
      : golpe.extra === 'bonus' ? 'golpe desarmado bônus'
      : null;
    if (rotuloExtra) partes.push(rotuloExtra);

    if (golpe.dadosAtaque?.length) {
      partes.push(`d20 ${golpe.dadosAtaque.join(' / ')} → ${golpe.total}`);
    }

    partes.push(
      golpe.critico ? 'Crítico' : golpe.acertou ? 'Acertou' : 'Errou'
    );

    if (golpe.acertou) partes.push(`${golpe.dano} de dano`);

    if (golpe.dadosDano?.length) {
      const bonus = Number(golpe.modificadorDano) || 0;
      const textoBonus = bonus > 0
        ? ` + ${bonus}`
        : bonus < 0
          ? ` − ${Math.abs(bonus)}`
          : '';

      partes.push(`Dano base: ${golpe.dadosDano.join(' + ')}${textoBonus}`);
    }

    const teste = golpe.golpeAtordoante;
    if (teste) {
      partes.push(
        `Golpe Atordoante: CON ${teste.total} contra CD ${teste.cd}`,
        teste.atordoou ? 'Atordoado' : 'Resistiu'
      );
    }

    if (golpe.danoHex > 0) {
      const dados = golpe.dadosHex?.length
        ? `${golpe.dadosHex.join(' + ')} = `
        : '';

      partes.push(`Hex: ${dados}${golpe.danoHex}`);
    }

    if (golpe.danoFurtivo > 0) {
      partes.push(`Ataque Furtivo ${golpe.dadosFurtivo.join(' + ')} (${golpe.danoFurtivo} incluídos)`);
    }

    if (golpe.maoAberta) partes.push(`Mão Aberta: ${golpe.maoAberta}`);

    if (golpe.golpeArdiloso) {
      const ardiloso = golpe.golpeArdiloso;

      if (ardiloso.efeito === 'retirar') {
        partes.push(ardiloso.metros > 0
          ? `Golpe Ardiloso: Retirar-se até ${ardiloso.metros} m`
          : 'Golpe Ardiloso: Retirar-se (sem deslocamento)');
      } else if (ardiloso.efeito === 'envenenar') {
        partes.push(`Golpe Ardiloso: CON ${ardiloso.total} contra CD ${ardiloso.cd} · ${ardiloso.afetou ? 'Envenenado' : 'Resistiu'}`);
      } else {
        partes.push(`Golpe Ardiloso: DES ${ardiloso.total} contra CD ${ardiloso.cd} · ${ardiloso.caiu ? 'Caiu' : 'Resistiu'}`);
      }
    }

    if (golpe.encarnacao) {
      partes.push('Liberar Encarnação · Pelo eco');
    } else if (golpe.peloEco) {
      partes.push('Pelo eco');
    }

    if (golpe.encarnacao) partes.push('Liberar Encarnação');
    
    
    return partes.join(' · ');
  }

  const abasDaFicha =
  [
    { id: 'principal', label: 'PRINCIPAL' },
    ...(ficha.spellcasting ? [{ id: 'magias', label: 'MAGIAS' }] : []),
    { id: 'atributos', label: 'ATRIBUTOS' },
    { id: 'habilidades', label: 'HABILIDADES' },
    { id: 'inventario', label: 'INVENTÁRIO' },
    { id: 'personagem', label: 'PERSONAGEM' },
    { id: 'notas', label: 'NOTAS' },
    { id: 'downtime', label: 'DOWNTIME' },
    { id: 'momentos', label: 'CRÔNICA' },
    { id: 'documentos', label: 'DOCUMENTOS' },
    { id: 'diario', label: 'DIÁRIO' },
    { id: 'wiki', label: 'WIKI' },
    { id: 'historico', label: 'HISTÓRICO' },
    { id: 'sessaozero', label: 'SESSÃO ZERO' }
  ]

  const descansar = tipo => {
    setFicha(prev => {
      const recursos = (prev.recursos ?? []).map(recurso => {
        if (tipo === 'longo') return { ...recurso, atual: recurso.max };

        const nome = String(recurso.nome ?? recurso.name ?? '').trim().toLowerCase();
        const retomar2024 = String(prev.ruleset) === '2024' &&
          ['second wind', 'retomar o fôlego', 'retomar o folego'].includes(nome);

        if (retomar2024 || recurso.recuperacao === 'curto_parcial') {
          const max = Number(recurso.max);
          const atual = Number(recurso.atual ?? max);
          if (!Number.isInteger(max) || max < 1 || !Number.isInteger(atual)) return recurso;
          return { ...recurso, atual: Math.min(max, Math.max(0, atual) + 1) };
        }

        return recurso.recuperacao === 'curto' ? { ...recurso, atual: recurso.max } : recurso;
      });

      return {
        ...prev,
        recursos,
        spellcasting: recuperarMagiasNoDescanso(prev.spellcasting, tipo),
        ...(tipo === 'longo'
          ? { combat: { ...prev.combat, hp: prev.combat?.hp_max }, condicoes: [] }
          : {}),
      };
    });
  };

  return (
    <div className={`min-h-screen bg-[#0f0e0c] text-[#e8e0d0] page-fade ${getTemaClasse(classeParaTema)}`} style={crimson}>

      <nav className="flex items-center justify-between px-8 py-4 border-b" 
          style={{ borderColor: 'var(--cor-classe-20, #c8a84b20)' }}>
        <span style={cinzel} className="text-[#c8a84b] text-lg tracking-widest font-bold cursor-pointer"
          onClick={() => navigate('/')}>⚔ TAVERNA</span>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full overflow-hidden border flex items-center justify-center flex-shrink-0"
              style={{ borderColor: 'var(--cor-classe-40, #c8a84b40)' }}>
              {personagem?.avatar_url ? (
                <img src={personagem.avatar_url} alt="avatar" className="w-full h-full object-cover" />
              ) : (
                <span className="text-xs opacity-30">⚔</span>
              )}
            </div>
            <span style={cinzel} className="text-[#e8e0d0] text-sm hidden sm:inline">{ficha?.name}</span>
          </div>

          <button onClick={() => navigate('/personagens')}
            className="text-[#9a8e78] text-sm hover:text-[#c8a84b] transition-colors" style={cinzel}>
            ← Meus Personagens
          </button>
        </div>
      </nav>

      <div id="ficha-conteudo" className="max-w-3xl mx-auto px-8 py-12">

        <div className="flex items-start justify-between mb-8 gap-4 flex-wrap">
          <div className="flex items-start gap-4">

    
            {/* Retrato */}
            <div className="relative flex-shrink-0">
              <Retrato src={personagem?.avatar_url} nome={ficha?.name} tamanho="md" />
              <label className="absolute -bottom-2 -right-2 w-6 h-6 bg-[#c8a84b] rounded-full flex items-center justify-center cursor-pointer hover:bg-[#e0c060] transition-colors"
                title="Trocar foto">
                <span className="text-[#0f0e0c] text-xs">+</span>
                <input type="file" accept="image/jpeg,image/png,image/webp"
                  onChange={uploadAvatar} className="hidden" />
              </label>
              {uploadandoAvatar && (
                <div className="absolute inset-0 bg-black bg-opacity-60 flex items-center justify-center">
                  <div className="w-4 h-4 border border-[#c8a84b40] border-t-[#c8a84b] rounded-full animate-spin" />
                </div>
              )}
            </div>

            {/* Nome e classe */}
            <div>
              <DataMundo campanhaId={CAMPANHA_ID} />
              <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[4px] mb-2 opacity-70">FICHA DO PERSONAGEM</p>
              <h1 style={cinzel} className="text-3xl text-[#f0e8d8] font-bold">
              <span style={{ color: 'var(--cor-classe, #c8a84b)' }} className="mr-2">{getIconeClasse(classeParaTema)}</span>
              {ficha.name}
            </h1>
            <div className="flex flex-wrap gap-2 mt-2">
              <button onClick={() => navigate(`/personagens/${id}/perfil`)} style={cinzel}
                className="border border-[#c8a84b30] text-[#c8a84b] px-3 py-1 text-xs hover:bg-[#c8a84b10] transition-colors">
                🖼 Ver perfil
              </button>
              <OuvirBoatos personagemId={id} compacto />
            </div>
            <p className="text-[#9a8e78] mt-1">{[
          ficha.race,
          ficha.classes?.length
            ? ficha.classes.map(c => `${c.name} ${c.level}`).join(' / ')
            : ficha.class,
          ficha.background
        ].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
          <div className="flex gap-3 flex-wrap">
            <button onClick={handleLevelUp}
              className="border border-[#c8a84b40] text-[#c8a84b] px-5 py-2 text-xs tracking-widest hover:bg-[#c8a84b10] transition-colors"
              style={{ ...cinzel, borderRadius: '2px' }}>
              ↑ Subir de Nível
            </button>
            <button
              type="button"
              onClick={() => setPlanejandoNiveis(true)}
              className="rounded-sm border border-[#c8a84b40] px-4 py-2 text-xs
                        text-[#c8a84b] hover:bg-[#c8a84b10]"
              style={cinzel}
            >
              Planejar níveis
            </button>
            <button onClick={salvarFicha} disabled={salvando}
              className="bg-[#c8a84b] text-[#0f0e0c] px-5 py-2 text-xs tracking-widest font-bold hover:bg-[#e0c060] transition-colors disabled:opacity-50"
              style={{ ...cinzel, borderRadius: '2px' }}>
              {salvando ? 'Salvando...' : 'Salvar Ficha'}
            </button>
            <button
              onClick={() => {
                navigator.clipboard.writeText(`${window.location.origin}/personagens/${id}/publica`);
                alert('Link copiado!');
              }}
              className="border border-[#c8a84b20] text-[#8a7e68] px-4 py-2 text-xs tracking-widest hover:border-[#c8a84b50] hover:text-[#c8a84b] transition-colors"
              style={{ ...cinzel, borderRadius: '2px' }}>
              🔗 Compartilhar
            </button>
            <button onClick={exportarPDF}
              className="border border-[#c8a84b20] text-[#8a7e68] px-4 py-2 text-xs tracking-widest hover:border-[#c8a84b50] hover:text-[#c8a84b] transition-colors"
              style={{ ...cinzel, borderRadius: '2px' }}>
              ↓ PDF
            </button>
          {(ficha.snapshots_nivel ?? []).length > 0 && (
            <button
              type="button"
              onClick={() => {
                const alvo = ficha.snapshots_nivel[ficha.snapshots_nivel.length - 1].nivel;
                if (window.confirm(`Voltar a ficha para o nível ${alvo}? Isso desfaz o último level up.`)) {
                  setFicha(fichaSemOUltimoLevelUp);
                }
              }}
              className="rounded-sm border border-[#c8a84b30] px-3 py-2 text-xs text-[#e1c77c] hover:bg-[#c8a84b10]"
            >
              ↩ Desfazer level up
            </button>
          )}
          </div>
        </div>

        {!exportandoPDF && (concentracaoAtiva || quantidadePendencias > 0 || usaInspiracao) && (
          <div className="my-3 flex flex-wrap gap-2">
            {concentracaoAtiva && ficha.spellcasting && (
              <button
                type="button"
                onClick={() => setAbaAtiva('magias')}
                className="rounded-sm border border-[#c8a84b40] px-3 py-1.5 text-xs text-[#e1c77c] hover:bg-[#c8a84b15]"
              >
                Concentração · {concentracaoAtiva.nome} →
              </button>
            )}

            {quantidadePendencias > 0 && (
              <button
                type="button"
                onClick={() => {
                  setEscolhaTalentoInicial('');
                  setSecaoHabilidades('talentos');
                  setAbaAtiva('habilidades');
                }}
                className="rounded-sm border border-[#c8a84b40] px-3 py-1.5 text-xs text-[#e1c77c] hover:bg-[#c8a84b15]"
              >
                {quantidadePendencias === 1
                  ? '1 escolha pendente'
                  : `${quantidadePendencias} escolhas pendentes`} →
              </button>
            )}

            {usaInspiracao && (
              <button
                type="button"
                aria-pressed={temInspiracao}
                onClick={() => setFicha(atual => ({
                  ...atual,
                  inspiracao: atual.inspiracao !== true,
                }))}
                className={`rounded-sm border border-[#c8a84b40] px-3 py-1.5 text-xs text-[#e1c77c] ${
                  temInspiracao ? 'bg-[#c8a84b25]' : 'hover:bg-[#c8a84b15]'
                }`}
              >
                {temInspiracao ? `Gastar ${rotuloInspiracao}` : `Marcar ${rotuloInspiracao}`}
              </button>
            )}
          </div>
        )}

        {sucesso && (
          <div className="border border-[#4a8a4b] bg-[#1a3a1b] px-4 py-3 mb-6">
            <p className="text-[#8ac88b] text-sm">{sucesso}</p>
          </div>
        )}
        {erro && (
          <div className="border border-red-900 bg-red-950 bg-opacity-30 px-4 py-3 mb-6">
            <p className="text-red-400 text-sm">{erro}</p>
          </div>
        )}
        {avisos.length > 0 && (
          <ul className="my-2 border border-[#c8a84b40] p-3 text-xs text-[#e1c77c]">
            {avisos.map((aviso, i) => <li key={i}>⚠ {aviso}</li>)}
          </ul>
        )}

        {user && user.id === personagem?.user_id && !exportandoPDF && (
          <PedidosRolagemFicha key={id} personagemId={id} />
        )}

        {/* NAVEGAÇÃO DE ABAS */}
        {!exportandoPDF && (
          <select
            aria-label="Aba da ficha"
            value={abaAtiva}
            onChange={e => setAbaAtiva(e.target.value)}
            className="mb-4 w-full rounded-sm border border-[#c8a84b30] bg-[#161410] px-3 py-2 text-sm text-[#e8e0d0] sm:hidden"
            style={cinzel}
          >
            {abasDaFicha.map(({ id, label }) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
        )}
          <div className="hidden sm:flex gap-1 border-b border-[#c8a84b20] mb-6 overflow-x-auto scroll-tema">
            {abasDaFicha.map(({ id, label }) => (
              <button key={id} onClick={() => setAbaAtiva(id)}
                className="px-4 py-3 text-xs tracking-widest whitespace-nowrap transition-colors border-b-2"
                style={{
                  ...cinzel,
                  borderColor: abaAtiva === id ? 'var(--cor-classe, #c8a84b)' : 'transparent',
                  color: abaAtiva === id ? 'var(--cor-classe, #c8a84b)' : '#6a6050',
                }}>
                {label}
              </button>
            ))}
          </div>

        {(abaAtiva === 'principal' || exportandoPDF) && (
        <>

        {/* INFOS BÁSICAS */}
        <div className="border border-[#c8a84b20] bg-[#161410] mb-6">
          <div className="px-6 py-4 border-b border-[#c8a84b15]">
            <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">INFORMAÇÕES BÁSICAS</p>
          </div>
          <div className="p-6 grid grid-cols-2 gap-4">
            {[
              { label: 'NOME', campo: 'name' },
              { label: 'RAÇA', campo: 'race' },
              { label: 'CLASSE', campo: 'class' },
              { label: 'ANTECEDENTE', campo: 'background' },
              { label: 'ALINHAMENTO', campo: 'alignment' },
            ].map(({ label, campo }) => (
              <div key={campo}>
                <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">{label}</label>
                <input 
                  disabled={campo === 'class' || campo === 'subclass'}
                  readOnly={campo === 'class' || campo === 'subclass'}
                  value={
                    campo === 'class'
                      ? (ficha.classes?.length
                          ? ficha.classes.map(c => `${c.name} ${c.level}`).join(' / ')
                          : (ficha.class || ''))
                      : (ficha[campo] || '')
                  }
                  onChange={e => editarCampo(campo, e.target.value)}
                  className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full focus:outline-none focus:border-[#c8a84b50] text-sm disabled:opacity-50"
                  style={{ borderRadius: '2px' }}
                />
              </div>
            ))}
          <div>
              <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">NÍVEL</label>
              <input type="number" min={1} max={20} value={ficha.level || 1}
                onChange={e => editarCampo('level', Number(e.target.value))}
                className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full focus:outline-none focus:border-[#c8a84b50] text-sm"
                style={{ borderRadius: '2px' }} />
            </div>
          {false && (
          <div>
              <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">XP</label>
              <input type="number" min={0} value={ficha.xp || 0}
                 onChange={e => {
                  const novoXP = Number(e.target.value);
                  const tabela = [0,300,900,2700,6500,14000,23000,34000,48000,64000,85000,100000,120000,140000,165000,195000,225000,265000,305000,355000];
                  const novoNivel = tabela.filter(x => x <= novoXP).length;
                  editarCampo('xp', novoXP);
                  editarCampo('level', Math.min(20, novoNivel));
                }}
                className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full focus:outline-none focus:border-[#c8a84b50] text-sm"
                style={{ borderRadius: '2px' }} />
            </div>
          )}
            {(() => {
              const xpAtual = ficha.xp || 0;
              const tabela = [0,300,900,2700,6500,14000,23000,34000,48000,64000,85000,100000,120000,140000,165000,195000,225000,265000,305000,355000];
              const nivelAtual = ficha.level || 1;
              const xpAtualNivel = tabela[nivelAtual - 1] || 0;
              const xpProxNivel = tabela[nivelAtual] || tabela[tabela.length - 1];
              const pct = Math.min(100, ((xpAtual - xpAtualNivel) / (xpProxNivel - xpAtualNivel)) * 100);
              return false && nivelAtual < 20 ? (
                <div className="col-span-2 mt-1">
                  <div className="h-0.5 bg-[#c8a84b15] w-full">
                    <div className="h-full bg-[#c8a84b40] transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <p style={cinzel} className="text-[#8a7e68] text-xs mt-1">{xpAtual} / {xpProxNivel} XP</p>
                </div>
              ) : null;
            })()}
          </div>
        </div>

        {/* CLASSES */}
        <div className="border border-[#c8a84b20] bg-[#161410] mb-6">
          <div className="px-6 py-4 border-b border-[#c8a84b15]">
            <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">
              CLASSES ({(ficha.classes || []).reduce((s, c) => s + (c.level || 1), 0)} total)
            </p>
          </div>
          <div className="p-6 flex flex-col gap-3">
            {(ficha.classes || []).map((cls, idx) => (
              <div key={idx} className="flex gap-2 items-center bg-[#0f0e0c] p-3 border border-[#c8a84b20]">
                <input
                  value={cls.name}
                  onChange={e => {
                    const novas = [...ficha.classes];
                    novas[idx] = { ...novas[idx], name: e.target.value };
                    setFicha(prev => ({ ...prev, classes: novas }));
                  }}
                  className="flex-1 bg-[#161410] border border-[#c8a84b20] text-[#e8e0d0] px-2 py-1 text-sm focus:outline-none focus:border-[#c8a84b50]"
                  style={{ borderRadius: '2px' }}
                />
                <label className="text-[#9a8e78] text-xs">Lvl:</label>
                <input
                  type="number" min={1} max={20}
                  value={cls.level || 1}
                  onChange={e => {
                    const novas = [...ficha.classes];
                    novas[idx] = { ...novas[idx], level: Number(e.target.value) };
                    setFicha(prev => ({ ...prev, classes: novas }));
                  }}
                  className="w-16 bg-[#161410] border border-[#c8a84b20] text-[#e8e0d0] px-2 py-1 text-center text-sm focus:outline-none focus:border-[#c8a84b50]"
                  style={{ borderRadius: '2px' }}
                />
              </div>
            ))}
          </div>
        </div>

        {/* STATS DE COMBATE */}
        <div className="border border-[#c8a84b20] bg-[#161410] mb-6">
          <div className="px-6 py-4 border-b border-[#c8a84b15]">
            <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">STATS DE COMBATE</p>
          </div>
          <div className="p-6">
            {/* HP */}
            <div className="flex items-center gap-4 mb-6 border border-[#c8a84b15] bg-[#0f0e0c] p-4 rounded">
              <div className="flex-1">
                <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">HP ATUAL</label>
                <input type="number" value={combat.hp ?? 0} onChange={e => editarCombat('hp', e.target.value)}
                  className="bg-transparent border-b border-[#c8a84b30] text-[#f0e8d8] text-3xl font-light w-full focus:outline-none focus:border-[#c8a84b60] text-center pb-1"
                  style={cinzel} />
              </div>
              <span className="text-[#8a7e68] text-2xl">/</span>
              <div className="flex-1">
                <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">HP MÁXIMO</label>
                <input type="number" value={combat.hp_max ?? 0} onChange={e => editarCombat('hp_max', e.target.value)}
                  className="bg-transparent border-b border-[#c8a84b30] text-[#f0e8d8] text-3xl font-light w-full focus:outline-none focus:border-[#c8a84b60] text-center pb-1"
                  style={cinzel} />
              </div>
            </div>

    {!exportandoPDF && (
      <div className="mb-6 flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-xs text-[#b5a78e]">
          Dano final recebido
          <input
            type="number"
            min={1}
            step={1}
            value={danoRecebido}
            onChange={e => setDanoRecebido(e.target.value)}
            className="w-24 rounded-sm border border-[#c8a84b30] bg-[#0f0e0c] px-2 py-1"
          />
        </label>

        <button
          type="button"
          onClick={aplicarDanoNaFicha}
          disabled={
            rolandoConcentracao ||
            !Number.isInteger(Number(danoRecebido)) ||
            Number(danoRecebido) <= 0
          }
          className="rounded-sm border border-[#c8a84b40] px-3 py-1 text-xs text-[#e1c77c] disabled:opacity-40"
        >
          Aplicar dano
        </button>

        <label className="grid gap-1 text-xs text-[#b5a78e]">
          PV temporários
          <input
            type="number"
            min={0}
            step={1}
            value={combat.hp_temp ?? 0}
            onChange={e => {
              const valor = Number(e.target.value);
              if (Number.isInteger(valor) && valor >= 0) {
                editarCombat('hp_temp', valor);
              }
            }}
            className="w-24 rounded-sm border border-[#c8a84b30] bg-[#0f0e0c] px-2 py-1"
          />
        </label>

        <label className="grid gap-1 text-xs text-[#b5a78e]">
          Cura recebida
          <input
            type="number"
            min={1}
            step={1}
            value={curaRecebida}
            onChange={e => setCuraRecebida(e.target.value)}
            className="w-24 rounded-sm border border-[#c8a84b30] bg-[#0f0e0c] px-2 py-1"
          />
        </label>

        <button
          type="button"
          onClick={aplicarCuraNaFicha}
          disabled={
            !Number.isInteger(Number(curaRecebida)) ||
            Number(curaRecebida) <= 0 ||
            combat.hp == null ||
            combat.hp_max == null ||
            Number(combat.hp) >= Number(combat.hp_max)
          }
          className="rounded-sm border border-[#c8a84b40] px-3 py-1 text-xs text-[#e1c77c] disabled:opacity-40"
        >
          Aplicar cura
        </button>

        {podeDesfazerPv && (
          <button
            type="button"
            className="px-2 py-1 text-xs text-[#e1c77c] hover:underline"
            onClick={() => {
              setFicha(atual => ({
                ...atual,
                combat: {
                  ...atual.combat,
                  hp: ultimoAjustePv.hpAntes,
                  hp_temp: ultimoAjustePv.temporarioAntes,
                },
              }));
              setUltimoAjustePv(null);
            }}
          >
            Desfazer último ajuste de PV
          </button>
        )}

        {ficha.escudo_concentracao && cdConcentracao !== null && (
          <button
            type="button"
            onClick={() => setAbaAtiva('magias')}
            className="px-2 py-1 text-xs text-[#e1c77c] hover:underline"
          >
            Ver concentração · CD {cdConcentracao} →
          </button>
        )}
      </div>
    )}

    {!exportandoPDF && personagem?.system === 'D&D 5e' &&
    (hpZerado || sucessosMorte > 0 || falhasMorte > 0) && (
      <section className="mb-6 space-y-2 rounded-sm border border-[#c8a84b30] bg-[#161410] p-3">
        <h3 style={cinzel} className="text-xs text-[#e1c77c]">
          Salvaguardas contra a morte
        </h3>

        <p role="status" className="text-sm text-[#b5a78e]">
          Sucessos {sucessosMorte}/3 · Falhas {falhasMorte}/3
          {sucessosMorte === 3 && ' · Estabilização'}
          {falhasMorte === 3 && ' · Três falhas'}
        </p>

        <button
          type="button"
          disabled={!podeMarcarMorte || rolandoMorte}
          onClick={rolarSalvaguardaMorte}
          className="rounded-sm border border-[#c8a84b40] px-3 py-1 text-xs text-[#e1c77c] disabled:opacity-40"
        >
          {rolandoMorte ? 'Rolando…' : 'Rolar salvaguarda'}
        </button>

        {hpZerado && resultadoMorte?.personagemId === id && (
          <p role="status" className="text-sm text-[#e1c77c]">
            d20: {resultadoMorte.d20} · {resultadoMorte.orientacao}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {[
            ['+1 sucesso', 'sucessos', 1],
            ['+1 falha', 'falhas', 1],
            ['+2 falhas', 'falhas', 2],
          ].map(([rotulo, campo, quantidade]) => (
            <button
              key={rotulo}
              type="button"
              disabled={!podeMarcarMorte}
              onClick={() => marcarSalvaguardaMorte(campo, quantidade)}
              className="rounded-sm border border-[#c8a84b40] px-2 py-1 text-xs text-[#e1c77c] disabled:opacity-40"
            >
              {rotulo}
            </button>
          ))}

          <button
            type="button"
            onClick={zerarSalvaguardasMorte}
            className="px-2 py-1 text-xs text-[#b5a78e] hover:underline"
          >
            Zerar marcas
          </button>
        </div>
      </section>
    )}

    {simulacaoCombate?.encontro && (() => {
      const encontro = simulacaoCombate.encontro;
      const pendente = encontro.turnoMonstro?.teiaPendente;
      const podeTentarSair = encontro.faseIniciativa === 'jogador' &&
        encontro.teiaAtiva && !encontro.acaoGastaNaTeia &&
        !encontro.ataqueAbertura && encontro.pvJogador > 0;

      return (
        <div className="space-y-2 text-sm">
          {pendente && (
            <button type="button" onClick={rolarSalvaguardaTeiaTreino}>
              Rolar DES contra Teia · CD {pendente.cd}
            </button>
          )}

          {encontro.teiaAtiva && <p>Contido pela Teia · deslocamento 0 m</p>}

          {podeTentarSair && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => tentarSairDaTeiaTreino('for')}>
                Escapar com FOR · gastar ação
              </button>
              <button type="button" onClick={() => tentarSairDaTeiaTreino('des')}>
                Escapar com DES · gastar ação
              </button>
            </div>
          )}

          {encontro.resultadoEscapeTeia && (
            <p role="status">{encontro.resultadoEscapeTeia}</p>
          )}
        </div>
      );
    })()}

    {simulacaoCombate?.encontro?.turnoMonstro?.venenoPendente &&
      simulacaoCombate.encontro.pvJogador > 0 && (
      <button
        type="button"
        onClick={rolarVenenoSimulacao}
        className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#e1c77c]"
      >
        Rolar salvaguarda de CON
      </button>
    )}

    {!exportandoPDF && personagem?.system === 'D&D 5e' && temIniciativa && (
      <div className="mb-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => rolarPericia('Iniciativa', bonusIniciativa)}
          className="rounded-sm border border-[#c8a84b40] px-3 py-1 text-xs text-[#e1c77c] hover:bg-[#c8a84b15]"
        >
          Rolar iniciativa
        </button>

        {bonusAlertaIniciativa > 0 && (
          <button
            type="button"
            onClick={() => rolarPericia(
              'Iniciativa com Alerta',
              bonusIniciativa + bonusAlertaIniciativa
            )}
            className="rounded-sm border border-[#c8a84b40] px-3 py-1 text-xs text-[#e1c77c] hover:bg-[#c8a84b15]"
          >
            Rolar com Alerta · +{bonusAlertaIniciativa}
            {temAlerta2024 ? ' de proficiência' : ' de Alerta (2014)'}
          </button>
        )}
      </div>
    )}

    {!exportandoPDF && (
      <>
        <button
          type="button"
          onClick={abrirSimulacaoCombate}
          disabled={Boolean(simulacaoCombate?.carregando || simulacaoCombate?.iniciando)}
          className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#e1c77c] hover:bg-[#c8a84b15] disabled:opacity-50"
        >
          Simular combate
        </button>

        {simulacaoCombate && (
          <dialog
              ref={painelSimulacaoRef}
              aria-labelledby="titulo-simulacao-combate"
              onCancel={evento => {
                evento.preventDefault();

                if (!simulacaoCombate.carregando && !simulacaoCombate.iniciando) {
                  setSimulacaoCombate(null);
                }
              }}
              className="fixed inset-y-0 left-auto right-0 m-0 h-full max-h-none
                        w-full max-w-xl overflow-y-auto overscroll-contain border-0
                        border-l border-[#c8a84b40] bg-[#161410] p-0 text-[#e8e0d8]
                        backdrop:bg-black/50"
            >
              <header className="sticky top-0 z-10 flex items-center justify-between gap-4
                                border-b border-[#c8a84b40] bg-[#161410] px-5 py-4">
                <h2 id="titulo-simulacao-combate" style={cinzel} className="text-sm text-[#e1c77c]">
                  Simulação de combate
                </h2>

                <button
                  type="button"
                  disabled={simulacaoCombate.carregando || simulacaoCombate.iniciando}
                  onClick={() => setSimulacaoCombate(null)}
                  className="rounded-sm border border-[#c8a84b40] px-3 py-1 text-xs
                            text-[#e1c77c] disabled:opacity-50"
                >
                  Fechar
                </button>
              </header>

              <div className="space-y-3 p-5">
            {rascunhoParaTreino?.personagemId === id && (
              <label className="flex flex-wrap items-center gap-2 text-sm">
                Personagem no treino
                <select
                  value={simulacaoCombate.origemFicha ?? 'atual'}
                  disabled={simulacaoCombate.iniciando || Boolean(simulacaoCombate.encontro)}
                  onChange={e => {
                    const origemFicha = e.target.value;
                    setSimulacaoCombate(atual => ({ ...atual, origemFicha }));
                  }}
                  className="rounded-sm border border-[#c8a84b40] bg-[#161410] px-2 py-1"
                >
                  <option value="atual">Ficha atual</option>
                  <option value="rascunho">
                    Rascunho · {rascunhoParaTreino.edicao} ·{' '}
                    {rascunhoParaTreino.classes.map(c => `${c.nome} ${c.nivel}`).join(' / ')}
                  </option>
                </select>
              </label>
            )}
            {rascunhoParaTreino?.personagemId === id &&
              simulacaoCombate.origemFicha === 'rascunho' && (
                <label className="flex flex-wrap items-center gap-2 text-sm">
                  Cálculo da CA no treino
                  <select
                    value={simulacaoCombate.regraCaTreino ?? 'manual'}
                    disabled={simulacaoCombate.iniciando || Boolean(simulacaoCombate.encontro)}
                    onChange={e => {
                      const regraCaTreino = e.target.value;
                      setSimulacaoCombate(atual => ({ ...atual, regraCaTreino }));
                    }}
                    className="rounded-sm border border-[#c8a84b40] bg-[#161410] px-2 py-1"
                  >
                    {Object.entries(REGRAS_CA_TREINO).map(([regra, rotulo]) => (
                      <option key={regra} value={regra}>{rotulo}</option>
                    ))}
                  </select>
                </label>
              )}
            {simulacaoCombate.carregando ? (
              <p role="status">Carregando monstros revelados…</p>
            ) : simulacaoCombate.erro ? (
              <p role="alert">{simulacaoCombate.erro}</p>
            ) : simulacaoCombate.monstros.length === 0 ? (
              <p>Nenhum monstro revelado no Bestiário.</p>
            ) : (
              <label className="flex flex-wrap items-center gap-2 text-sm">
                Adversário
                <select
                  value={simulacaoCombate.monstroId}
                  onChange={e => {
                    const monstroId = e.target.value;
                    setSimulacaoCombate(atual => ({ ...atual, monstroId }));
                  }}
                  className="rounded-sm border border-[#c8a84b40] bg-[#0f0e0c] px-2 py-1"
                >
                  <option value="">Escolha um monstro revelado</option>
                  {simulacaoCombate.monstros.map(monstro => (
                    <option key={monstro.id} value={monstro.id}>
                      {monstro.nome}{monstro.subtitulo ? ` · ${monstro.subtitulo}` : ''}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {simulacaoCombate?.monstroId && !simulacaoCombate.encontro && (
              <div className="space-y-2 text-sm">
                <button
                  type="button"
                  disabled={simulacaoCombate.iniciando}
                  onClick={() => setSimulacaoCombate(atual => {
                    const ids = atual.adversariosEscolhidos ?? [];
                    return {
                      ...atual,
                      adversariosEscolhidos: [...ids, atual.monstroId],
                    };
                  })}
                  className="rounded-sm border border-[#c8a84b40] px-3 py-1"
                >
                  Adicionar adversário
                </button>

                {(simulacaoCombate.adversariosEscolhidos ?? []).map((monstroId, indice) => {
                  const monstro = simulacaoCombate.monstros.find(
                    item => String(item.id) === String(monstroId)
                  );

                  return (
                    <div key={indice} className="flex items-center gap-2">
                      <span>{monstro?.nome ?? 'Adversário'} #{indice + 1}</span>
                      <button
                        type="button"
                        disabled={simulacaoCombate.iniciando}
                        onClick={() => setSimulacaoCombate(atual => ({
                          ...atual,
                          adversariosEscolhidos: atual.adversariosEscolhidos.filter(
                            (_, posicao) => posicao !== indice
                          ),
                        }))}
                        className="text-xs text-[#e1c77c] hover:underline"
                      >
                        Remover
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {(simulacaoCombate?.encontro?.alvos?.length ?? 0) > 1 && (() => {
              const encontro = simulacaoCombate.encontro;

              return (
                <div className="flex flex-wrap gap-2" aria-label="Alvo do ataque">
                  {encontro.alvos.map(alvo => {
                    const selecionado = alvo.id === encontro.alvoSelecionadoId;
                    const pv = selecionado ? encontro.pvAdversario : alvo.pvAdversario;
                    const distancia = selecionado ? encontro.distancia : alvo.distancia;

                    return (
                      <button
                        key={alvo.id}
                        type="button"
                        aria-pressed={selecionado}
                        disabled={pv <= 0 || Boolean(encontro.turnoMonstro) ||
                          encontro.furtividadePendente || encontro.pvJogador <= 0}
                        onClick={() => selecionarAlvoTreino(alvo.id)}
                        className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs
                                  aria-pressed:bg-[#c8a84b20] disabled:opacity-50"
                      >
                        {alvo.nome} · {pv} PV · {distancia} m
                      </button>
                    );
                  })}
                </div>
              );
            })()}

            <CondicoesDoTreino
              encontro={simulacaoCombate?.encontro}
              onAlternar={alternarCondicaoTreino}
            />

            {simulacaoCombate.monstroId && (
              <fieldset className="space-y-3 border-t border-[#c8a84b20] pt-3 text-sm">
                <legend className="pr-2 text-xs text-[#e1c77c]">Situação inicial</legend>

                <label className="flex items-center gap-2">
                  Distância inicial (m)
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={simulacaoCombate.distancia}
                    onChange={e => {
                      const distancia = e.target.value;
                      setSimulacaoCombate(atual => ({ ...atual, distancia }));
                    }}
                    className="w-20 rounded-sm border border-[#c8a84b40] bg-[#0f0e0c] px-2 py-1"
                  />
                </label>

                <label className="flex items-center gap-2">
                  Deslocamento por turno (m)
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={simulacaoCombate.deslocamentoJogador ?? '9'}
                    onChange={e => {
                      const deslocamentoJogador = e.target.value;
                      setSimulacaoCombate(atual => ({ ...atual, deslocamentoJogador }));
                    }}
                    className="w-20 rounded-sm border border-[#c8a84b40] bg-[#161410] px-2 py-1"
                  />
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={simulacaoCombate.temOndeSeEsconder}
                    onChange={e => {
                      const temOndeSeEsconder = e.target.checked;
                      setSimulacaoCombate(atual => ({
                        ...atual,
                        temOndeSeEsconder,
                        tentarFurtividade: temOndeSeEsconder && atual.tentarFurtividade,
                      }));
                    }}
                  />
                  Há um local fora da visão do adversário
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={simulacaoCombate.tentarFurtividade}
                    disabled={!simulacaoCombate.temOndeSeEsconder}
                    onChange={e => {
                      const tentarFurtividade = e.target.checked;
                      setSimulacaoCombate(atual => ({ ...atual, tentarFurtividade }));
                    }}
                  />
                  Tentar começar escondido
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(simulacaoCombate.adversarioSurpreso)}
                    onChange={e => {
                      const adversarioSurpreso = e.target.checked;
                      setSimulacaoCombate(atual => ({ ...atual, adversarioSurpreso }));
                    }}
                  />
                  O adversário está surpreso na abertura (2014)
                </label>
              </fieldset>
            )}

            {simulacaoCombate.monstroId && !simulacaoCombate.encontro && (
              <button
                type="button"
                onClick={iniciarSimulacaoCombate}
                disabled={simulacaoCombate.iniciando}
                className="block rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#e1c77c] disabled:opacity-50"
              >
                {simulacaoCombate.iniciando ? 'Preparando treino…' : 'Iniciar treino'}
              </button>
            )}

            {simulacaoCombate.erroInicio && (
              <p role="alert" className="text-sm text-red-300">{simulacaoCombate.erroInicio}</p>
            )}

            {simulacaoCombate?.encontro?.furtividadePendente && (
              <button
                type="button"
                onClick={rolarFurtividadeSimulacao}
                className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#e1c77c]"
              >
                Rolar Furtividade
              </button>
            )}

            {simulacaoCombate?.encontro?.testeFurtividade && (() => {
              const teste = simulacaoCombate.encontro.testeFurtividade;

              return (
                <p role="status">
                  Furtividade · d20 {teste.dado}{' '}
                  {teste.bonus < 0 ? '−' : '+'} {Math.abs(teste.bonus)} = {teste.total}
                  {teste.edicao2024 && <> · CD {teste.cd}</>}
                  {' · '}{teste.sucesso ? 'Começou escondido' : 'Foi percebido'}
                </p>
              );
            })()}

            {simulacaoCombate?.encontro && (
              simulacaoCombate.encontro.iniciativa ? (
                <p className="text-sm text-[#b5a78e]">
                  Iniciativa · {simulacaoCombate.encontro.iniciativa
                    .map(item => `${item.nome} ${item.total}`)
                    .join(' → ')}
                </p>
              ) : !simulacaoCombate.encontro.furtividadePendente && (
                <button
                  type="button"
                  onClick={() => rolarIniciativaTreino(
                    Number(bonusIniciativa) + (bonusAlertaIniciativa ?? 0)
                  )}
                  className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#e1c77c]"
                >
                  Rolar iniciativa
                </button>
              )
            )}

            {simulacaoCombate?.encontro && (() => {
              const encontro = simulacaoCombate.encontro;
              const valor = simulacaoCombate.distanciaMovimento ?? '1,5';
              const metros = Number(valor.trim().replace(',', '.'));
              const podeMover = !encontro.turnoMonstro && !encontro.furtividadePendente && encontro.faseIniciativa === 'jogador' &&
                encontro.pvJogador > 0 && encontro.pvAdversario > 0 &&
                Number.isFinite(metros) && metros > 0 && metros <= encontro.movimentoRestante;

              return (
                <div className="space-y-2 text-sm">
                  <p>Distância atual: {encontro.distancia} m · Movimento restante: {encontro.movimentoRestante} m</p>

                  <label className="flex items-center gap-2">
                    Caminhar (m)
                    <input
                      type="text"
                      inputMode="decimal"
                      value={valor}
                      onChange={e => {
                        const distanciaMovimento = e.target.value;
                        setSimulacaoCombate(atual => ({ ...atual, distanciaMovimento }));
                      }}
                      className="w-20 rounded-sm border border-[#c8a84b40] bg-[#161410] px-2 py-1"
                    />
                  </label>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={!podeMover || metros > encontro.distancia - 1.5}
                      onClick={() => moverJogadorNoTreino('aproximar', valor)}
                      className="rounded-sm border border-[#c8a84b40] px-3 py-2 disabled:opacity-50"
                    >
                      Aproximar
                    </button>
                    <button
                      type="button"
                      disabled={!podeMover}
                      onClick={() => moverJogadorNoTreino('afastar', valor)}
                      className="rounded-sm border border-[#c8a84b40] px-3 py-2 disabled:opacity-50"
                    >
                      Afastar
                    </button>
                  </div>
                </div>
              );
            })()}

            {simulacaoCombate?.encontro?.usosEncarnacao != null && (
              <fieldset className="space-y-2 border border-[#c8a84b40] p-3 text-sm">
                <legend>Cavaleiro do Eco</legend>
                <p>Liberar Encarnação · {simulacaoCombate.encontro.usosEncarnacao} usos</p>

                {simulacaoCombate.encontro.ecoCavaleiro && (
                  <p>
                    Eco manifestado · posição inicial a{' '}
                    {simulacaoCombate.encontro.ecoCavaleiro.distanciaInicialDoJogador} m de você
                  </p>
                )}

                <form onSubmit={e => {
                  e.preventDefault();
                  manifestarEcoTreino(new FormData(e.currentTarget).get('distanciaEco'));
                }}>
                  <label className="flex flex-wrap items-center gap-2">
                    Distância na direção do alvo (m)
                    <input
                      name="distanciaEco"
                      type="number"
                      min="0"
                      max="4.5"
                      step="any"
                      defaultValue="3"
                      required
                      className="w-20 border border-[#c8a84b40] bg-[#161410] px-2 py-1"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={!acaoBonusDisponivel(simulacaoCombate.encontro) ||
                      Boolean(simulacaoCombate.encontro.golpeArdilosoPendente)}
                    className="mt-2 rounded-sm border border-[#c8a84b40] px-3 py-1 disabled:opacity-50"
                  >
                    Manifestar Eco · ação bônus
                  </button>
                </form>
                {(() => {
                  const encontro = simulacaoCombate.encontro;
                  const distanciaEco = distanciaDoEcoAoAlvo(encontro);
                  const ataquesFeitos = Number(Boolean(encontro.ataqueAbertura)) +
                    (encontro.ataquesAcaoExtras?.length ?? 0);

                  if (
                    distanciaEco == null ||
                    encontro.faseIniciativa !== 'jogador' ||
                    encontro.turnoMonstro || encontro.golpeArdilosoPendente ||
                    encontro.pvJogador <= 0 || encontro.pvAdversario <= 0 ||
                    ataquesFeitos >= (encontro.limiteAtaquesAcao ?? 1)
                  ) return null;

                  return (
                    <div className="flex flex-wrap gap-2">
                      {ataques.filter(ataque => ataqueAlcancaNoTreino(ataque, distanciaEco))
                        .map((ataque, indice) => (
                          <button
                            key={indice}
                            type="button"
                            onClick={() => atacarNaSimulacao(ataque, false, null, true)}
                            className="rounded-sm border border-[#c8a84b40] px-3 py-1 text-xs text-[#e1c77c]"
                          >
                            {ataque.nome} pelo eco
                          </button>
                        ))}
                    </div>
                  );
                })()}
              </fieldset>
            )}

            {(() => {
              const encontro = simulacaoCombate.encontro;
              const distanciaEco = distanciaDoEcoAoAlvo(encontro);

              if (
                distanciaEco == null ||
                encontro.faseIniciativa !== 'jogador' ||
                encontro.turnoMonstro || encontro.golpeArdilosoPendente ||
                encontro.pvJogador <= 0 || encontro.pvAdversario <= 0 ||
                !encontro.ataqueAbertura || encontro.encarnacaoUsadaNaRodada ||
                !(encontro.usosEncarnacao > 0)
              ) return null;

              return (
                <div className="flex flex-wrap gap-2">
                  {ataques.filter(ataque =>
                    ataqueCorpoACorpoNoTreino(ataque) &&
                    ataqueAlcancaNoTreino(ataque, distanciaEco)
                  ).map((ataque, indice) => (
                    <button
                      key={indice}
                      type="button"
                      onClick={() => atacarNaSimulacao(ataque, false, null, true, true)}
                      className="rounded-sm border border-[#c8a84b40] px-3 py-1 text-xs text-[#e1c77c]"
                    >
                      Liberar Encarnação · {ataque.nome}
                    </button>
                  ))}
                </div>
              );
            })()}

            {simulacaoCombate?.encontro && (
              <>
                {!simulacaoCombate.encontro.furtividadePendente &&
                  !simulacaoCombate.encontro.rajadaUsada &&
                  !simulacaoCombate.encontro.turnoMonstro &&
                  simulacaoCombate.encontro.pvAdversario > 0 &&
                  simulacaoCombate.encontro.pvJogador > 0 &&
                  (
                    Number(Boolean(simulacaoCombate.encontro.ataqueAbertura)) +
                      (simulacaoCombate.encontro.ataquesAcaoExtras ?? [])
                        .filter(golpe => !golpe.encarnacao).length
                  ) < (simulacaoCombate.encontro.limiteAtaquesAcao ?? 1) && (
                    <div className="space-y-2">
                      <p className="text-xs text-[#b5a78e]">
                        Escolha um ataque que alcance o adversário à distância atual.
                      </p>

                      {ataques.length === 0 ? (
                        <p className="text-xs">Cadastre um ataque na aba Principal pra testar.</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {ataques.map((ataque, indice) => (
                            <button
                              key={indice}
                              type="button"
                              onClick={() => atacarNaSimulacao(ataque)}
                              disabled={
                                simulacaoCombate.encontro.faseIniciativa !== 'jogador' ||
                                simulacaoCombate.encontro.acaoGastaNaTeia ||
                                !ataqueAlcancaNoTreino(ataque, simulacaoCombate.encontro.distancia)
                              }
                              className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#e1c77c] disabled:opacity-50"
                            >
                              {ataque.nome}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                {simulacaoCombate.encontro.ataqueAbertura && (() => {
                  const ataque = simulacaoCombate.encontro.ataqueAbertura;

                  return (
                    <p role="status" className="text-sm text-[#b5a78e]">
                      {ataque.nome} · {resumirGolpeSimulacao(ataque)}
                    </p>
                  );
                })()}

                {simulacaoCombate?.encontro && (() => {
                  const encontro = simulacaoCombate.encontro;
                  const pendente = encontro.lamentosPendentes;
                  const distancia = simulacaoCombate.distanciaLamentos ?? '';
                  const metros = Number(String(distancia).replace(',', '.'));
                  const alcance = Number(encontro.mecanicaLamentos?.alcance_pes ?? 30) * 0.3;

                  const alvosDisponiveis = (encontro.alvos ?? []).filter(alvo =>
                    alvo.id !== pendente?.alvoOriginalId &&
                    (alvo.id === encontro.alvoSelecionadoId
                      ? encontro.pvAdversario
                      : alvo.pvAdversario) > 0
                  );

                  const distanciaValida = String(distancia).trim() !== '' &&
                    Number.isFinite(metros) && metros >= 0 && metros <= alcance;

                  return (
                    <>
                      {pendente && !encontro.golpeArdilosoPendente && alvosDisponiveis.length > 0 && (
                        <fieldset className="space-y-2 border border-[#c8a84b40] p-3 text-sm">
                          <legend>Lamentos do Túmulo · {encontro.usosLamentos} usos</legend>

                          <label className="flex flex-wrap items-center gap-2">
                            Distância do alvo original ao segundo alvo (m)
                            <input
                              type="number"
                              min="0"
                              max={alcance}
                              step="any"
                              value={distancia}
                              className="w-20 border border-[#c8a84b40] bg-[#161410] px-2 py-1"
                              onChange={e => {
                                const distanciaLamentos = e.target.value;
                                setSimulacaoCombate(atual => ({ ...atual, distanciaLamentos }));
                              }}
                            />
                          </label>

                          <div className="flex flex-wrap gap-2">
                            {alvosDisponiveis.map(alvo => (
                              <button
                                key={alvo.id}
                                type="button"
                                disabled={!distanciaValida}
                                onClick={() => usarLamentosDoTumulo(alvo.id, distancia)}
                                className="rounded-sm border border-[#c8a84b40] px-3 py-1 disabled:opacity-50"
                              >
                                {alvo.nome} · {pendente.dados}d6 necróticos
                              </button>
                            ))}
                          </div>
                        </fieldset>
                      )}

                      {encontro.resultadoLamentos && (
                        <p role="status" className="text-sm text-[#b5a78e]">
                          {encontro.resultadoLamentos}
                        </p>
                      )}
                    </>
                  );
                })()}

                {simulacaoCombate.encontro.golpeArdilosoPendente && (() => {
                  const { ataque, rajada, total, opcoes = [] } =
                    simulacaoCombate.encontro.golpeArdilosoPendente;

                  return (
                    <fieldset className="space-y-2 border border-[#c8a84b40] p-3">
                      <legend>Golpe Ardiloso</legend>
                      <p>{ataque.nome} · Total {total} · Acertou</p>
                      <div className="flex flex-wrap gap-3">
                        {opcoes.map(opcao => (
                          <button
                            key={opcao.id}
                            type="button"
                            onClick={() => atacarNaSimulacao(ataque, rajada, opcao.id)}
                          >
                            {opcao.rotulo} · gastar {opcao.custo}d6 do Furtivo
                          </button>
                        ))}
                        <button type="button" onClick={() => atacarNaSimulacao(ataque, rajada, 'dano')}>
                          Rolar dano completo
                        </button>
                      </div>
                    </fieldset>
                  );
                })()}

                {simulacaoCombate.encontro.retiradaArdilosaPendente && (() => {
                  const { metros } = simulacaoCombate.encontro.retiradaArdilosaPendente;
                  const valor = simulacaoCombate.distanciaRetirada ?? String(metros);

                  return (
                    <fieldset className="space-y-2 border border-[#c8a84b40] p-3">
                      <legend>Retirar-se (Golpe Ardiloso)</legend>
                      <p>Mova-se até {metros} m sem provocar ataques de oportunidade.</p>
                      <label className="flex items-center gap-2">
                        Afastar (m)
                        <input
                          type="number"
                          min="0.1"
                          max={metros}
                          step="any"
                          value={valor}
                          onChange={e => {
                            const distanciaRetirada = e.target.value;
                            setSimulacaoCombate(atual => ({ ...atual, distanciaRetirada }));
                          }}
                          className="w-20 rounded-sm border border-[#c8a84b40] bg-[#161410] px-2 py-1"
                        />
                      </label>
                      <div className="flex flex-wrap gap-3">
                        <button type="button" onClick={() => retirarArdilosoSimulacao(valor)}>
                          Afastar
                        </button>
                        <button type="button" onClick={() => retirarArdilosoSimulacao(null)}>
                          Ficar onde está
                        </button>
                      </div>
                    </fieldset>
                  );
                })()}

                {(simulacaoCombate.encontro.ataquesAcaoExtras ?? []).map((golpe, indice) => (
                  <p key={indice} className="text-sm text-[#b5a78e]">
                    Ataque {indice + 2} · {golpe.nome} · {resumirGolpeSimulacao(golpe)}
                  </p>
                ))}

                <p className="text-sm text-[#b5a78e]">
                  Seus PV no treino: {simulacaoCombate.encontro.pvJogador}
                  {' · CA '}{simulacaoCombate.encontro.caJogador}
                </p>

                {simulacaoCombate.encontro.pvJogador > 0 &&
                simulacaoCombate.encontro.pvAdversario <= 0 &&
                (simulacaoCombate.encontro.alvos ?? []).every(alvo =>
                  alvo.id === simulacaoCombate.encontro.alvoSelecionadoId ||
                  alvo.pvAdversario <= 0
                ) && (
                  <p role="status">Todos os adversários foram derrotados.</p>
                )}

                {simulacaoCombate.encontro.faseIniciativa === 'jogador' &&
                simulacaoCombate.encontro.pvJogador > 0 &&
                simulacaoCombate.encontro.alvos.some(alvo =>
                  (alvo.id === simulacaoCombate.encontro.alvoSelecionadoId
                    ? simulacaoCombate.encontro.pvAdversario
                    : alvo.pvAdversario) > 0
                ) &&
                !simulacaoCombate.encontro.furtividadePendente &&
                !simulacaoCombate.encontro.golpeArdilosoPendente && (
                  <button
                    type="button"
                    onClick={encerrarTurnoJogadorTreino}
                    className="rounded-sm border border-[#c8a84b40] px-3 py-1 text-xs text-[#e1c77c] hover:bg-[#c8a84b15]"
                  >
                    Encerrar turno
                  </button>
                )}

                {simulacaoCombate.encontro.turnoMonstro && (() => {
                  const turno = simulacaoCombate.encontro.turnoMonstro;

                  return (
                    <>
                    <p role="status" className="text-sm text-[#b5a78e]">
                      {turno.movimento > 0 && `Avançou ${turno.movimento} m · `}
                      {turno.mensagem ?? (
                        <>
                          {turno.nome}
                          {turno.origemEscolha === 'ia' && ' · Escolhido pela IA'}
                          {' · d20 '}{turno.dadosAtaqueMonstro?.join(' / ') ?? turno.d20}
                          {turno.dadosAtaqueMonstro?.length > 1 && ` → ${turno.d20}`}
                          {' · Total '}{turno.total}
                          {' · '}{turno.critico ? 'Crítico' : turno.acertou ? 'Acertou' : 'Errou'}
                          {turno.acertou && ` · ${turno.dano} de dano`}
                          {turno.dadosDano?.length > 0 && (
                            ` · Dados: ${turno.dadosDano.join(' + ')}${
                              turno.modificadorDano > 0
                                ? ` + ${turno.modificadorDano} de bônus`
                                : turno.modificadorDano < 0
                                  ? ` − ${Math.abs(turno.modificadorDano)}`
                                  : ''
                            }`
                          )}
                          {(turno.parcelasAdicionais ?? []).map(parcela =>
                            ` · ${parcela.tipo}: ${parcela.dados.join(' + ')} = ${parcela.danoRolado}${
                              parcela.dano < parcela.danoRolado
                                ? ` → ${parcela.dano} após resistência`
                                : ''
                            }`
                          ).join('')}
                          {turno.reacao &&
                            ` · ${turno.reacao.nome}: ${turno.reacao.danoOriginal} → ${turno.reacao.danoFinal} (${turno.reacao.detalhe})`}
                            {turno.venenoArdiloso &&
                              ` · Veneno: ${turno.venenoArdiloso.expirou
                                ? 'acabou o prazo'
                                : `CON ${turno.venenoArdiloso.total} contra CD ${turno.venenoArdiloso.cd}`}
                                · ${turno.venenoArdiloso.terminou ? 'deixou de estar Envenenado' : 'continua Envenenado'}`}
                        </>
                      )}
                    </p>
                    </>
                  );
                })()}

                {simulacaoCombate?.encontro?.turnoMonstro?.resultadoVeneno && (() => {
                  const teste = simulacaoCombate.encontro.turnoMonstro.resultadoVeneno;

                  return (
                    <p role="status" className="text-sm text-[#b5a78e]">
                      Veneno · CON {teste.total} contra CD {teste.cd}
                      {' · '}{teste.passou ? 'Sucesso, metade do dano' : 'Falha, dano inteiro'}
                      {' · '}{teste.dano} de {teste.danoRolado} de dano
                      {teste.dadosVeneno?.length > 0 &&
                      ` · Dados de veneno: ${teste.dadosVeneno.join(' + ')}`}
                    </p>
                  );
                })()}

                <SalvaguardasDoTreino
                  encontro={simulacaoCombate?.encontro}
                  onRolarTeia={rolarSalvaguardaTeiaTreino}
                  onRolarVeneno={rolarVenenoSimulacao}
                  onRolarConcentracao={rolarConcentracaoHexSimulacao}
                />

                {simulacaoCombate?.encontro && (() => {
                  const encontro = simulacaoCombate.encontro;
                  const turno = encontro.turnoMonstro;
                  const temSalvaguardaPendente = turno?.venenoPendente || turno?.teiaPendente ||
                    (encontro.hexAtivo && encontro.testesHexPendentes?.length > 0);

                  const proximoAlvo = proximoAdversarioDaRodada(encontro);

                  const podeAvancar = encontro.faseIniciativa === 'depois' && !temSalvaguardaPendente &&
                    !proximoAlvo && encontro.pvJogador > 0 &&
                    encontro.alvos.some(alvo =>
                      (alvo.id === encontro.alvoSelecionadoId
                        ? encontro.pvAdversario
                        : alvo.pvAdversario) > 0
                    );

                  return (
                    <div className="space-y-2 border-t border-[#c8a84b20] pt-3 text-sm">
                      <p>Rodada {encontro.rodada ?? 1}</p>

                      {!!encontro.historicoRodadas?.length && (
                        <details>
                          <summary className="cursor-pointer text-[#e1c77c]">
                            Rodadas anteriores
                          </summary>
                          <ol className="mt-2 space-y-2 text-[#b5a78e]">
                            {encontro.historicoRodadas.map(registro => (
                              <li key={registro.rodada}>
                                <strong>Rodada {registro.rodada}</strong>
                                {' · '}
                                {registro.ataque
                                  ? `${registro.ataque.nome} ${registro.ataque.acertou
                                    ? `causou ${registro.ataque.dano} de dano`
                                    : 'errou'}`
                                  : registro.golpesRajada?.length
                                    ? 'Usou Rajada de Golpes'
                                    : 'Passou a vez'}
                                {(registro.turnosMonstros ?? [registro.turnoMonstro]).map((turno, indice) => (
                                  <div key={turno.alvoId ?? indice}>
                                    {turno.nomeAdversario ?? 'Adversário'} ·{' '}
                                    {turno.movimento > 0 && `Avançou ${turno.movimento} m · `}
                                    {turno.mensagem ?? (
                                      turno.acertou ? `${turno.nome}: ${turno.dano} de dano` : `${turno.nome} errou`
                                    )}
                                  </div>
                                ))}
                                {' · Seus PV: '}{registro.pvJogador}
                                {' · PV do adversário: '}{registro.pvAdversario}
                                {registro.ataque && (
                                  <div>
                                    {registro.ataque.nome} · {resumirGolpeSimulacao(registro.ataque)}
                                  </div>
                                )}

                                {(registro.ataquesAcaoExtras ?? []).map((golpe, indice) => (
                                  <div key={indice}>
                                    Ataque {indice + 2} · {golpe.nome} · {resumirGolpeSimulacao(golpe)}
                                  </div>
                                ))}

                                {(registro.golpesRajada ?? []).map((golpe, indice) => (
                                  <div key={indice}>
                                    Rajada {indice + 1} · {resumirGolpeSimulacao(golpe)}
                                  </div>
                                ))}
                              </li>
                            ))}
                          </ol>
                        </details>
                      )}

                      <AcoesDoTreino
                        simulacaoCombate={simulacaoCombate}
                        setSimulacaoCombate={setSimulacaoCombate}
                        ataques={ataques}
                        atacarNaSimulacao={atacarNaSimulacao}
                        ativarRajadaSimulacao={ativarRajadaSimulacao}
                        usarGolpeAtordoanteSimulacao={usarGolpeAtordoanteSimulacao}
                        usarTecnicaMaoAberta={usarTecnicaMaoAberta}
                        usarMiraFirmeSimulacao={usarMiraFirmeSimulacao}
                        conjurarHexSimulacao={conjurarHexSimulacao}
                        conjurarPassoNebulosoSimulacao={conjurarPassoNebulosoSimulacao}
                        resumirGolpeSimulacao={resumirGolpeSimulacao}
                      />

                      {simulacaoCombate?.encontro && (() => {
                        const encontro = simulacaoCombate.encontro;
                        const teste = encontro.testesHexPendentes?.[0];

                        return (
                          <>
                            {encontro.hexAtivo && teste && !encontro.turnoMonstro?.venenoPendente && (
                              <button
                                type="button"
                                onClick={rolarConcentracaoHexSimulacao}
                                className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#e1c77c]"
                              >
                                Rolar CON pra manter Hex · CD {teste.cd} ({teste.origem})
                              </button>
                            )}

                            {(encontro.turnoMonstro?.testesConcentracaoHex ?? []).map((resultado, indice) => (
                              <p key={indice} role="status" className="text-sm text-[#b5a78e]">
                                Hex · {resultado.origem} · CON {resultado.total} contra CD {resultado.cd}
                                {' · '}{resultado.passou ? 'Concentração mantida' : 'Concentração perdida'}
                              </p>
                            ))}
                          </>
                        );
                      })()}

                      {proximoAlvo && !temSalvaguardaPendente && encontro.pvJogador > 0 && (
                        <button
                          type="button"
                          onClick={resolverTurnoMonstro}
                          className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#e1c77c]"
                        >
                          Próximo adversário · {proximoAlvo.nome}
                        </button>
                      )}

                      {encontro.faseIniciativa === 'antes' && !proximoAlvo &&
                      !temSalvaguardaPendente && encontro.pvJogador > 0 && (
                        <button type="button" onClick={comecarTurnoJogadorTreino}>
                          Começar meu turno
                        </button>
                      )}

                      {podeAvancar && (
                        <button
                          type="button"
                          onClick={avancarRodadaSimulacao}
                          className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#e1c77c]"
                        >
                          Próxima rodada
                        </button>
                      )}
                    </div>
                  );
                })()}

                {simulacaoCombate.encontro.pvJogador === 0 && (
                  <p role="status">Você chegou a 0 PV no treino.</p>
                )}

                {simulacaoCombate?.encontro && (() => {
                  const encontro = simulacaoCombate.encontro;
                  const pvIniciais = encontro.pvIniciaisAdversarios;

                  if (!Number.isFinite(pvIniciais)) return null;

                  const pvRestantes = encontro.alvos.reduce((total, alvo) => {
                    const pv = alvo.id === encontro.alvoSelecionadoId
                      ? encontro.pvAdversario
                      : alvo.pvAdversario;

                    return total + Math.max(0, pv);
                  }, 0);

                  const derrota = encontro.pvJogador <= 0;
                  const vitoria = pvRestantes === 0;
                  if (!vitoria && !derrota) return null;

                  const rodadas = Math.max(1, encontro.rodada ?? 1);
                  const danoEfetivo = Math.max(0, pvIniciais - pvRestantes);
                  const dpr = (danoEfetivo / rodadas).toLocaleString('pt-BR', {
                    maximumFractionDigits: 1,
                  });

                  return (
                    <section className="space-y-2 border border-[#c8a84b40] p-3 text-sm">
                      <h3 className="text-[#e1c77c]">Resumo da luta</h3>
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
                        <dt>Resultado</dt>
                        <dd>{derrota ? 'Derrota' : 'Vitória'}</dd>
                        <dt>Rodadas</dt>
                        <dd>{rodadas}</dd>
                        <dt>Dano efetivo</dt>
                        <dd>{danoEfetivo}</dd>
                        <dt>Dano por rodada</dt>
                        <dd>{dpr}</dd>
                        <dt>Seus PV restantes</dt>
                        <dd>{encontro.pvJogador}</dd>
                      </dl>
                    </section>
                  );
                })()}
              </>
            )}
            </div>
          </dialog>
        )}
      </>
    )}

    {/* ATAQUES */}
    <div className="border border-[#c8a84b20] bg-[#161410] mb-6">
      <div className="px-6 py-4 border-b border-[#c8a84b15] flex items-center justify-between">
        <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">ATAQUES</p>
        <button onClick={() => setAdicionandoAtaque(true)}
          className="text-[#8a7e68] text-xs tracking-widest hover:text-[#c8a84b] transition-colors"
          style={cinzel}>
          + Adicionar
        </button>
      </div>
      <div className="p-6 flex flex-col gap-3">

    {/* Lista de ataques */}
    {ataques.length === 0 && !adicionandoAtaque && (
      <p style={cinzel} className="text-[#8a7e68] text-xs tracking-widest text-center py-4">
        Nenhum ataque cadastrado
      </p>
    )}

    {ataques.map((ataque, idx) => (
      <div key={idx} className="flex items-center gap-3 border border-[#c8a84b15] bg-[#0f0e0c] px-4 py-3">
        <div className="flex-1">
          <p style={cinzel} className="text-[#e8e0d0] text-sm">{ataque.nome}</p>
          <p style={cinzel} className="text-[#8a7e68] text-xs mt-0.5">
            {ataque.bonus && `+${ataque.bonus} para acertar`} {ataque.dano && `· ${ataque.dano}`} {ataque.tipo && `· ${ataque.tipo}`}
          </p>
        </div>
        <button onClick={() => rolarAtaque(ataque)}
          className="bg-[#c8a84b] text-[#0f0e0c] px-3 py-1.5 text-xs font-bold hover:bg-[#e0c060] transition-colors"
          style={{ ...cinzel, borderRadius: '2px' }}>
          ⚄ Rolar
        </button>
        <button onClick={() => removerAtaque(idx)}
          className="text-[#8a7e68] hover:text-red-500 transition-colors text-lg leading-none">
          ×
        </button>
      </div>
    ))}

    {/* Formulário de novo ataque */}
    {adicionandoAtaque && (
      <div className="border border-[#c8a84b30] bg-[#0f0e0c] p-4 flex flex-col gap-3">
        <input placeholder="Nome do ataque" aria-label="Nome do ataque" value={novoAtaque.nome}
          onChange={e => setNovoAtaque(prev => ({ ...prev, nome: e.target.value }))}
          className="bg-transparent border-b border-[#c8a84b20] text-[#e8e0d0] text-sm px-1 py-1 focus:outline-none focus:border-[#c8a84b50] placeholder-[#3a3020]"
          style={cinzel} />
        <div className="grid grid-cols-3 gap-2">
          <input placeholder="Bônus (ex: 5)" aria-label="Bônus (ex: 5)" value={novoAtaque.bonus}
            onChange={e => setNovoAtaque(prev => ({ ...prev, bonus: e.target.value }))}
            className="bg-transparent border-b border-[#c8a84b20] text-[#e8e0d0] text-sm px-1 py-1 focus:outline-none focus:border-[#c8a84b50] placeholder-[#3a3020] text-center"
            style={cinzel} />
          <input placeholder="Dano (ex: 1d8+3)" aria-label="Dano (ex: 1d8+3)" value={novoAtaque.dano}
            onChange={e => setNovoAtaque(prev => ({ ...prev, dano: e.target.value }))}
            className="bg-transparent border-b border-[#c8a84b20] text-[#e8e0d0] text-sm px-1 py-1 focus:outline-none focus:border-[#c8a84b50] placeholder-[#3a3020] text-center"
            style={cinzel} />
          <input placeholder="Tipo (ex: Cortante)" aria-label="Tipo (ex: Cortante)" value={novoAtaque.tipo}
            onChange={e => setNovoAtaque(prev => ({ ...prev, tipo: e.target.value }))}
            className="bg-transparent border-b border-[#c8a84b20] text-[#e8e0d0] text-sm px-1 py-1 focus:outline-none focus:border-[#c8a84b50] placeholder-[#3a3020] text-center"
            style={cinzel} />
        </div>
        <label className="flex items-center gap-2 text-xs text-[#b5a78e]">
          Alcance do ataque
          <select
            value={novoAtaque.alcanceTipo}
            onChange={e => setNovoAtaque(prev => ({ ...prev, alcanceTipo: e.target.value }))}
            className="border border-[#c8a84b20] bg-[#161410] px-2 py-1"
          >
            <option value="">Não informado</option>
            <option value="corpo a corpo">Corpo a corpo</option>
            <option value="à distância">À distância</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-xs text-[#b5a78e]">
          Tipo da arma
          <select
            value={novoAtaque.arma}
            onChange={e => setNovoAtaque(prev => ({ ...prev, arma: e.target.value }))}
            className="border border-[#c8a84b20] bg-[#161410] px-2 py-1"
          >
            <option value="">Não informado</option>
            {ARMAS_PARA_SELECAO.map(arma => (
              <option key={arma.id} value={arma.id}>{arma.rotulo}</option>
            ))}
          </select>
        </label>
        <div className="flex gap-2">
          <button onClick={adicionarAtaque}
            className="flex-1 bg-[#c8a84b] text-[#0f0e0c] py-2 text-xs font-bold hover:bg-[#e0c060] transition-colors"
            style={{ ...cinzel, borderRadius: '2px' }}>
            Salvar Ataque
          </button>
          <button onClick={() => setAdicionandoAtaque(false)}
            className="flex-1 border border-[#c8a84b20] text-[#8a7e68] py-2 text-xs hover:border-[#c8a84b40] transition-colors"
            style={{ ...cinzel, borderRadius: '2px' }}>
            Cancelar
          </button>
        </div>
      </div>
    )}
  </div>
</div>
    

    {/* Outros campos de combate */}
    <div className="grid grid-cols-3 gap-4 mb-6">
      {combatFields.filter(f => !['hp', 'hp_max'].includes(f.campo)).map(({ label, campo, tipo }) => (
        <div key={campo} className="flex flex-col items-center border border-[#c8a84b15] bg-[#0f0e0c] p-3 rounded">
          <label style={cinzel} className="text-[#8a7e68] text-xs tracking-widest mb-2 text-center">{label}</label>
          <input type={tipo} value={combat[campo] ?? (tipo === 'number' ? 0 : '')}
            onChange={e => editarCombat(campo, e.target.value)}
            className="bg-transparent text-[#c8a84b] text-xl font-light w-full focus:outline-none text-center"
            style={cinzel} />
        </div>
      ))}
    </div>

    {/* Salvaguardas */}
    <div>
      <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-3">SALVAGUARDAS</p>
        {personagem?.system === 'D&D 5e' && !exportandoPDF && (
          <label className="mb-3 flex flex-wrap items-center gap-2 text-xs text-[#b5a78e]">
            Classe inicial
            <select
              className="rounded border border-[#c8a84b30] bg-[#161410] px-2 py-1"
              value={ficha.classeInicialSalvaguardas ?? ''}
              onChange={e => {
                const classeInicialSalvaguardas = e.target.value;
                setFicha(prev => ({ ...prev, classeInicialSalvaguardas }));
              }}
            >
              <option value="">Valores salvos</option>
              {(ficha.classes?.length ? ficha.classes : [{ name: ficha.class }])
                .filter(classe => classe.name)
                .map(classe => {
                  const valor = normalizarClasseParaEN(classe.name)?.toLowerCase();

                  return <option key={valor} value={valor}>{classe.name}</option>;
                })}
            </select>
          </label>
        )}
      <div className="grid grid-cols-6 gap-2">
        {Object.entries(salvaguardasDaFicha(ficha)).map(([attr, val]) => (
          <div key={attr} className="flex flex-col items-center gap-1">
            <label style={cinzel} className="text-[#8a7e68] text-xs">{saveLabel[attr] || attr.toUpperCase()}</label>
            <input type="number" value={val ?? 0} onChange={e => editarSavingThrow(attr, e.target.value)}
              readOnly={Boolean(ficha.classeInicialSalvaguardas) || exportandoPDF}
              className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#c8a84b] text-center text-sm w-full py-1.5 focus:outline-none focus:border-[#c8a84b50]"
              style={{ borderRadius: '2px', ...cinzel }} />
          </div>
        ))}
      </div>
    </div>

    {/* Condições */}
    <div className="mt-6">
      <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-3">
        CONDIÇÕES
      </p>
      <div className="flex flex-wrap gap-2">
        {CONDICOES.map(({ label, cor }) => {
          const ativo = (ficha.condicoes ?? []).includes(label);

          return (
            <button
              key={label}
              type="button"
              aria-pressed={ativo}
              onClick={() => setFicha(prev => {
                const atual = prev.condicoes ?? [];
                const novo = atual.includes(label)
                  ? atual.filter(c => c !== label)
                  : [...atual, label];

                return { ...prev, condicoes: novo };
              })}
              className="px-3 py-1 text-xs border transition-all"
              style={{
                ...cinzel,
                borderRadius: '2px',
                borderColor: ativo ? cor : '#c8a84b15',
                backgroundColor: ativo ? `${cor}25` : 'transparent',
                color: ativo ? cor : '#4a4030',
              }}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  </div>
</div>
</>
)}

{/* Resultado de rolagem */}
    {resultadoRolagem && createPortal(
  <div className="fixed bottom-6 right-6 z-50 modal-anim">
    <div className={`border p-4 text-center shadow-lg ${resultadoRolagem.critico ? 'border-[#c8a84b] bg-[#161410]' : resultadoRolagem.falha ? 'border-red-900 bg-[#161410]' : 'border-[#c8a84b30] bg-[#161410]'}`}
      style={{ borderRadius: '2px', minWidth: '200px' }}>
      <p style={cinzel} className="text-[#8a7e68] text-xs mb-1">{resultadoRolagem.nome}</p>
      {resultadoRolagem.critico && <p style={cinzel} className="text-[#c8a84b] text-xs mb-1">⚔ CRÍTICO!</p>}
      {resultadoRolagem.falha && <p style={cinzel} className="text-red-500 text-xs mb-1">✕ FALHA CRÍTICA</p>}
      <p style={cinzel} className="text-[#f0e8d8] text-2xl">
        {resultadoRolagem.total}
        <span className="text-[#8a7e68] text-sm ml-2">(d20:{resultadoRolagem.d20} {resultadoRolagem.bonus >= 0 ? '+' : ''}{resultadoRolagem.bonus})</span>
      </p>
      {resultadoRolagem.dano !== null && (
        <p style={cinzel} className="text-[#c8a84b] text-sm mt-1">
          Dano: {resultadoRolagem.dano} {resultadoRolagem.tipoDano}
        </p>
      )}
    </div>
  </div>,
  document.body
)}

        {/* SPELLCASTING */}
        {(abaAtiva === 'magias' || exportandoPDF) && ficha.spellcasting && (
          <div className="border border-[#c8a84b20] bg-[#161410] mb-6">
            <div className="px-6 py-4 border-b border-[#c8a84b15]">
              <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">LANÇAMENTO DE FEITIÇOS</p>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">HABILIDADE</label>
                  <select value={ficha.spellcasting.ability || 'int'}
                    onChange={e => setFicha(prev => ({
                      ...prev,
                      spellcasting: { ...prev.spellcasting, ability: e.target.value }
                    }))}
                    className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full focus:outline-none focus:border-[#c8a84b50] text-sm"
                    style={{ borderRadius: '2px' }}>
                    {Object.entries(attrLabel).map(([key, val]) => (
                      <option key={key} value={key}>{val}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">DC DO FEITIÇO</label>
                  <input type="number" value={
                      personagem?.system === 'D&D 5e'
                        ? (calcularConjuracao(ficha.spellcasting.ability || 'int')?.cd ?? '')
                        : (ficha.spellcasting.dc || 0)
                    }
                    readOnly={personagem?.system === 'D&D 5e'}
                    onChange={e => setFicha(prev => ({
                      ...prev,
                      spellcasting: { ...prev.spellcasting, dc: Number(e.target.value) }
                    }))}
                    className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full focus:outline-none focus:border-[#c8a84b50] text-sm"
                    style={{ borderRadius: '2px' }} />
                </div>
              </div>

              {!exportandoPDF && abaAtiva === 'magias' && (
              <>
                <PactoBruxo
                  ficha={ficha}
                  reservas={ficha.spellcasting?.espacos_compartilhados ?? {}}
                  onAlterar={(chave, fn) => setFicha(atual => ({
                    ...atual,
                    spellcasting: {
                      ...atual.spellcasting,
                      espacos_compartilhados: {
                        ...(atual.spellcasting?.espacos_compartilhados ?? {}),
                        [chave]: fn(atual.spellcasting?.espacos_compartilhados?.[chave] ?? {}),
                      },
                    },
                  }))}
                  onSalvarBruxo={salvarBruxo}
                  onDescanso={descansar}
                />

                <EspacosMagiaFicha
                  ocultarPacto={nivelDeBruxo(ficha) > 0}
                  reservas={ficha.spellcasting.espacos_compartilhados ?? {}}
                  onRecuperar={tipo => setFicha(atual => {
                    const conjuracao = atual?.spellcasting;
                    const reservas = conjuracao?.espacos_compartilhados;
                    if (!reservas) return atual;

                    const recuperadas = Object.fromEntries(
                      Object.entries(reservas).map(([chave, reserva]) => [
                        chave,
                        reserva && (tipo === 'todos' || chave === 'pacto')
                          ? { ...reserva, usados: 0 }
                          : reserva,
                      ])
                    );

                    return {
                      ...atual,
                      spellcasting: {
                        ...conjuracao,
                        espacos_compartilhados: recuperadas,
                      },
                    };
                  })}
                  onAlterar={(chave, atualizar) => setFicha(atual => {
                    const conjuracao = atual.spellcasting;
                    if (!conjuracao) return atual;

                    const reservas = conjuracao.espacos_compartilhados ?? {};

                    return {
                      ...atual,
                      spellcasting: {
                        ...conjuracao,
                        espacos_compartilhados: {
                          ...reservas,
                          [chave]: atualizar(reservas[chave] ?? {}),
                        },
                      },
                    };
                  })}
                />
              </>
            )}

              {ficha.spellcasting.spells && ficha.spellcasting.spells.length > 0 ? (
                <div>
                  <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-3">FEITIÇOS</p>
                  {!exportandoPDF && (
                    <label className="mb-3 flex items-center gap-2 text-xs text-[#b5a78e]">
                      <input
                        type="checkbox"
                        checked={somenteMagiasFixadas}
                        onChange={e => setSomenteMagiasFixadas(e.target.checked)}
                        className="accent-[#c8a84b]"
                      />
                      Só fixadas
                    </label>
                  )}

                  {!exportandoPDF && ficha.escudo_concentracao && (
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#c8a84b40] bg-[#c8a84b10] p-3 text-sm">
                      <span>
                        <strong>Concentração ativa</strong> · {ficha.escudo_concentracao.nome}
                      </span>
                      <button
                        type="button"
                        onClick={encerrarConcentracao}
                        disabled={rolandoConcentracao}
                        className="text-xs text-[#e1c77c] hover:underline"
                      >
                        Encerrar concentração
                      </button>
                      <div className="flex w-full flex-wrap items-center gap-3 border-t border-[#c8a84b20] pt-2">

                        {cdConcentracao !== null && (
                          <>
                            <span className="text-xs text-[#e1c77c]">
                              Salvaguarda de CON · CD {cdConcentracao}
                            </span>

                            <button
                              type="button"
                              disabled={!temBonusCon || rolandoConcentracao}
                              onClick={rolarConcentracao}
                              className="rounded-sm border border-[#c8a84b40] px-2 py-1 text-xs text-[#e1c77c] disabled:opacity-40"
                            >
                              {rolandoConcentracao ? 'Rolando…' : 'Rolar CON'}
                            </button>

                            {!temBonusCon && (
                              <span className="text-xs text-[#b5a78e]">
                                Preencha a salvaguarda de CON na aba Atributos.
                              </span>
                            )}
                          </>
                        )}

                        {resultadoConcentracao && (
                          <p role="status" className="w-full text-xs text-[#e1c77c]">
                            d20 {resultadoConcentracao.d20}
                            {resultadoConcentracao.bonus >= 0 ? ' +' : ' −'}
                            {' '}{Math.abs(resultadoConcentracao.bonus)}
                            {' = '}{resultadoConcentracao.total}
                            {' contra CD '}{resultadoConcentracao.cd}
                            {' · '}{resultadoConcentracao.total >= resultadoConcentracao.cd ? 'Sucesso' : 'Falha'}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    {ficha.spellcasting.spells
                      .map((spell, idx) => ({ spell, idx }))
                      .filter(({ spell }) =>
                        !somenteMagiasFixadas || exportandoPDF || Boolean(spell.fixada)
                      )
                      .map(({ spell, idx }) => (
                      <div key={idx} className="border border-[#c8a84b15] bg-[#0f0e0c] p-3 flex items-end gap-3">
                      <div className="flex-1">
                    <label style={cinzel} className="text-[#8a7e68] text-xs tracking-widest block mb-1">NOME</label>
                    <button
                      type="button"
                      onClick={() => {
                        setEspacoSelecionado('');
                        setIndiceMagiaAberta(idx);
                        setSpellDetalhes(spell);
                      }}
                      className="w-full text-left text-sm text-[#e8e0d0] transition-colors hover:text-[#c8a84b]"
                      style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}
                    >
                      {spell.name || '—'}
                    </button>

                    {!exportandoPDF && (
                      <button
                        type="button"
                        aria-pressed={Boolean(spell.fixada)}
                        onClick={() => alternarMagiaFixada(idx)}
                        className="mt-1 block text-xs text-[#c8a84b] hover:underline"
                      >
                        {spell.fixada ? 'Desafixar' : 'Fixar magia'}
                      </button>
                    )}

                    {!exportandoPDF ? (
                      <select
                        aria-label={`Origem de ${spell.name}`}
                        value={spell.origem ?? ''}
                        onChange={e => {
                          const origem = e.target.value;
                          setFicha(prev => ({
                            ...prev,
                            spellcasting: {
                              ...prev.spellcasting,
                              spells: prev.spellcasting.spells.map((m, i) =>
                                i === idx ? { ...m, origem } : m
                              ),
                            },
                          }));
                        }}
                        className="mt-1 rounded-sm border border-[#8b7fd460] bg-[#161410] px-1 text-xs text-[#a99ee8]"
                      >
                        <option value="">Origem…</option>
                        <option value="Bruxo">Bruxo</option>
                        <option value="Patrono">Patrono</option>
                        <option value="Invocação">Invocação</option>
                        <option value="Aasimar">Aasimar</option>
                      </select>
                    ) : (
                      spell.origem && <p className="mt-1 text-xs text-[#a99ee8]">{spell.origem}</p>
                    )}

                    {mostrarCalculoMagia(spell)}
                    {!exportandoPDF && exigeConcentracao(spell) && (
                      estaConcentrando(spell) ? (
                        <span className="mt-1 block text-xs text-[#e1c77c]">Concentrando</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => iniciarConcentracao(spell)}
                          disabled={rolandoConcentracao}
                          className="mt-1 block text-xs text-[#e1c77c] hover:underline"
                        >
                          {ficha.escudo_concentracao
                            ? `Trocar concentração para ${spell.name}`
                            : 'Concentrar sem gastar espaço'}
                        </button>
                      )
                    )}

                      {spell.lista_origem && (
                      <p className="mt-1 text-xs text-[#b5a78e]">
                        Lista de {traduzirClasseParaExibicao(spell.lista_origem)}
                      </p>
                    )}

                    {spell.lista_origem === 'talento:toque-feerico' && (
                      <span className="text-xs text-[#c8a84b]">Toque Feérico</span>
                    )}

                    {!exportandoPDF && fontesIniciado[spell.lista_origem] && (
                      <button
                        type="button"
                        onClick={() => {
                          abrirModalAddSpell(spell.lista_origem);
                          setCirculoFeitico(String(spell.level));
                          setTrocaIniciado({
                            indice: idx,
                            origem: spell.lista_origem,
                            circulo: Number(spell.level),
                            nome: spell.name,
                          });
                        }}
                        className="mt-1 block text-xs text-[#c8a84b] hover:underline"
                      >
                        Trocar magia do talento
                      </button>
                    )}

                    {!exportandoPDF && abaAtiva === 'magias' && (
                      <div className="flex flex-wrap gap-2">
                        {['Ao amanhecer', 'Descanso curto', 'Descanso longo']
                          .filter(recarga => (ficha.spellcasting?.spells ?? []).some(magia =>
                            magia.usos_gratuitos?.recarga === recarga &&
                            magia.usos_gratuitos.usados > 0
                          ))
                          .map(recarga => (
                            <button
                              key={recarga}
                              type="button"
                              onClick={() => recuperarUsosGratuitosPorRecarga(recarga)}
                              className="rounded-sm border border-[#c8a84b40] px-3 py-1 text-xs text-[#e1c77c] hover:bg-[#c8a84b15]"
                            >
                              Recuperar usos · {recarga}
                            </button>
                          ))}
                      </div>
                    )}

                    {!exportandoPDF && Number(spell.level) > 0 && (
                      <details className="mt-2 text-xs text-[#b5a78e]">
                        <summary className="cursor-pointer text-[#e1c77c]">
                          Usos sem gastar espaço
                          {(spell.usos_gratuitos?.total ?? 0) > 0 && (
                            <span>
                              {' · '}
                              {spell.usos_gratuitos.total - (spell.usos_gratuitos.usados ?? 0)}
                              /{spell.usos_gratuitos.total} livres
                            </span>
                          )}
                        </summary>

                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <label className="flex items-center gap-2">
                            Total
                            <input
                              type="number"
                              min={0}
                              step={1}
                              value={spell.usos_gratuitos?.total ?? 0}
                              onChange={e => {
                                const total = Number(e.target.value);
                                if (!Number.isInteger(total) || total < 0) return;

                                alterarUsosGratuitos(idx, usos => ({
                                  ...usos,
                                  total,
                                  usados: Math.min(usos.usados ?? 0, total),
                                }));
                              }}
                              className="w-14 rounded-sm border border-[#c8a84b30] bg-[#161410] px-2 py-1"
                            />
                          </label>

                          <label className="grid gap-1">
                            Fonte do uso
                            <input
                              value={spell.usos_gratuitos?.fonte ?? ''}
                              onChange={e => {
                                const fonte = e.target.value;
                                alterarUsosGratuitos(idx, usos => ({ ...usos, fonte }));
                              }}
                              placeholder="Ex.: Coroa do Rei Esquecido"
                              maxLength={100}
                              className="rounded-sm border border-[#c8a84b30] bg-[#161410] px-2 py-1"
                            />
                          </label>

                          <label className="grid gap-1">
                            Quando recupera
                            <select
                              value={spell.usos_gratuitos?.recarga ?? ''}
                              onChange={e => {
                                const recarga = e.target.value;
                                alterarUsosGratuitos(idx, usos => ({ ...usos, recarga }));
                              }}
                              className="rounded-sm border border-[#c8a84b30] bg-[#161410] px-2 py-1"
                            >
                              <option value="">A critério da mesa</option>
                              <option value="Ao amanhecer">Ao amanhecer</option>
                              <option value="Descanso curto">Descanso curto</option>
                              <option value="Descanso longo">Descanso longo</option>
                            </select>
                          </label>

                          <button
                            type="button"
                            disabled={(spell.usos_gratuitos?.usados ?? 0) >= (spell.usos_gratuitos?.total ?? 0)}
                            onClick={() => alterarUsosGratuitos(idx, usos => ({
                              ...usos,
                              usados: Math.min(usos.total, usos.usados + 1),
                            }))}
                            className="rounded-sm border border-[#c8a84b40] px-2 py-1 text-[#e1c77c] disabled:opacity-40"
                          >
                            Marcar uso gratuito
                          </button>

                          <button
                            type="button"
                            disabled={!(spell.usos_gratuitos?.usados > 0)}
                            onClick={() => alterarUsosGratuitos(idx, usos => ({
                              ...usos,
                              usados: 0,
                            }))}
                            className="rounded-sm border border-[#c8a84b40] px-2 py-1 text-[#e1c77c] disabled:opacity-40"
                          >
                            Recuperar usos
                          </button>
                        </div>
                      </details>
                    )}
                  </div>

                  <div className="w-16">
                    <label style={cinzel} className="text-[#8a7e68] text-xs tracking-widest block mb-1">NÍVEL</label>
                    <input type="number" min={0} max={9} value={spell.level || 0}
                      onChange={e => {
                        const novoSpell = [...ficha.spellcasting.spells];
                        novoSpell[idx].level = Number(e.target.value);
                        setFicha(prev => ({ ...prev, spellcasting: { ...prev.spellcasting, spells: novoSpell } }));
                      }}
                      className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#c8a84b] text-center text-sm w-full focus:outline-none focus:border-[#c8a84b50]"
                      style={{ borderRadius: '2px' }} />
                  </div>

                  <div className="w-16">
                    <label style={cinzel} className="text-[#8a7e68] text-xs tracking-widest block mb-1">SLOTS</label>
                    <input type="number" min={0} value={spell.slots || 0}
                      onChange={e => {
                        const novoSpell = [...ficha.spellcasting.spells];
                        novoSpell[idx].slots = Number(e.target.value);
                        setFicha(prev => ({ ...prev, spellcasting: { ...prev.spellcasting, spells: novoSpell } }));
                      }}
                      className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#c8a84b] text-center text-sm w-full focus:outline-none focus:border-[#c8a84b50]"
                      style={{ borderRadius: '2px' }} />
                  </div>

                  <div className="w-16">
                    <label style={cinzel} className="text-[#8a7e68] text-xs tracking-widest block mb-1">USADOS</label>
                    <input type="number" min={0} value={spell.slots_used || 0}
                      onChange={e => {
                        const novoSpell = [...ficha.spellcasting.spells];
                        novoSpell[idx].slots_used = Number(e.target.value);
                        setFicha(prev => ({ ...prev, spellcasting: { ...prev.spellcasting, spells: novoSpell } }));
                      }}
                      className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#c8a84b] text-center text-sm w-full focus:outline-none focus:border-[#c8a84b50]"
                      style={{ borderRadius: '2px' }} />
                  </div>

                  <button onClick={() => {
                    const novoSpells = ficha.spellcasting.spells.filter((_, i) => i !== idx);
                    setFicha(prev => ({ ...prev, spellcasting: { ...prev.spellcasting, spells: novoSpells } }));
                  }}
                    className="text-red-600 hover:text-red-600 px-2 py-1 text-xs border border-red-600 transition-colors"
                    style={{ ...cinzel, borderRadius: '2px' }}>
                    ✕
                  </button>
                </div>
                  ))}

                  </div>
                  <button onClick={abrirModalAddSpell}
                    className="mt-3 border border-[#c8a84b30] text-[#c8a84b] px-4 py-2 text-xs tracking-widest hover:bg-[#c8a84b10] transition-colors"
                    style={{ ...cinzel, borderRadius: '2px' }}>
                    + Adicionar Feitiço
                  </button>
                </div>

              ) : (
                <div className="border border-[#c8a84b15] bg-[#0f0e0c] px-4 py-3 text-center">
                  <p className="text-[#8a7e68] text-sm font-light">Nenhum feitiço registrado</p>
                  <button onClick={abrirModalAddSpell}
                    className="mt-2 border border-[#c8a84b30] text-[#c8a84b] px-4 py-1 text-xs tracking-widest hover:bg-[#c8a84b10] transition-colors"
                    style={{ ...cinzel, borderRadius: '2px' }}>
                    + Adicionar Feitiço
                  </button>
                </div>
              )}

              {spellDetalhes && (
                <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50"
                  onClick={() => setSpellDetalhes(null)}>
                  <div className="bg-[#161410] border border-[#c8a84b30] max-w-md w-full mx-4 p-6"
                    style={{ borderRadius: '2px' }}
                    onClick={e => e.stopPropagation()}>
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <p style={cinzel} className="text-[#c8a84b] text-lg font-bold">{spellDetalhes.name}</p>
                        <p className="text-[#8a7e68] text-xs mt-1" style={cinzel}>
                          Nível {spellDetalhes.level} · {spellDetalhes.school || ''}
                        </p>
                      </div>
                      <button onClick={() => setSpellDetalhes(null)}
                        className="text-[#8a7e68] hover:text-[#c8a84b] text-xl transition-colors">✕</button>
                    </div>

                    {spellDetalhes.description && (
                      <div className="mb-3">
                        <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-1">DESCRIÇÃO</p>
                        <p className="text-[#a09880] text-sm leading-relaxed">{spellDetalhes.description}</p>
                      </div>
                    )}

                    {spellDetalhes?.name && (
                      <Link
                        to={{
                          pathname: '/compendio',
                          search: `?${new URLSearchParams({
                            edicao: edicaoDestino,
                            q: magiaCompendio?.nome ?? spellDetalhes.name.trim().slice(0, 80),
                            ...(magiaCompendio && { slug: magiaCompendio.slug }),
                          })}`,
                        }}

                        className="inline-block rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#e1c77c] hover:bg-[#c8a84b15]"
                      >
                        {edicaoDestino !== edicaoDaMagia
                          ? `Ver referência de ${edicaoDestino} ↗`
                          : magiaCompendio
                            ? 'Ver no Compêndio ↗'
                            : 'Buscar no Compêndio ↗'}
                      </Link>
                    )}

                    {(spellDetalhes.origem || spellDetalhes.condicao_uso) && (
                      <p className="mb-3 text-xs text-[#b5a78e]">
                        {[
                          spellDetalhes.origem && `Origem: ${spellDetalhes.origem}`,
                          spellDetalhes.condicao_uso,
                        ].filter(Boolean).join(' · ')}
                      </p>
                    )}

                    {spellDetalhes.mechanics && (
                      <div className="mb-3">
                        <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-1">MECÂNICA</p>
                        <p className="text-[#a09880] text-sm leading-relaxed">{spellDetalhes.mechanics}</p>
                      </div>
                    )}
                    
                    {podeUsarEspaco && (
                      <div className="mt-3 space-y-2 border-t border-[#c8a84b20] pt-3">
                        {espacosDisponiveis.length > 0 ? (
                          <div className="flex flex-wrap gap-2">
                            <select
                              aria-label="Espaço a gastar"
                              value={espacoSelecionado}
                              onChange={e => setEspacoSelecionado(e.target.value)}
                              className="rounded-sm border border-[#c8a84b30] bg-[#0f0e0c] px-2 py-1 text-sm"
                            >
                              <option value="">Escolher espaço…</option>
                              {espacosDisponiveis.map(([chave, reserva]) => (
                                <option key={chave} value={chave}>
                                  {chave === 'pacto' ? `Pacto · ${reserva.circulo}º círculo` : `${chave}º círculo`}
                                  {' · '}{reserva.total - (reserva.usados ?? 0)} livres
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              disabled={!espacosDisponiveis.some(([chave]) => chave === espacoSelecionado)}
                              onClick={gastarEspacoDaMagia}
                              className="rounded-sm border border-[#c8a84b40] px-3 py-1 text-xs text-[#e1c77c] disabled:opacity-40"
                            >
                              Gastar espaço
                            </button>
                          </div>
                        ) : (
                          <p className="text-xs text-[#b5a78e]">Nenhum espaço compatível disponível.</p>
                        )}
                      </div>
                    )}

                    {totalGratuitoAberto > 0 && (
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#c8a84b20] pt-3">
                        <span className="text-xs text-[#b5a78e]">
                          Usos sem gastar espaço · {livresGratuitosAbertos}/{totalGratuitoAberto} livres
                        </span>

                        {(usosDaMagiaAberta?.fonte || usosDaMagiaAberta?.recarga) && (
                          <p className="w-full text-xs text-[#b5a78e]">
                            {[usosDaMagiaAberta.fonte, usosDaMagiaAberta.recarga]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}

                        <button
                          type="button"
                          disabled={livresGratuitosAbertos === 0}
                          onClick={() => alterarUsosGratuitos(indiceMagiaAberta, usos => ({
                            ...usos,
                            usados: Math.min(Number(usos.total ?? 0), Number(usos.usados ?? 0) + 1),
                          }))}
                          className="rounded-sm border border-[#c8a84b40] px-2 py-1 text-xs text-[#e1c77c] disabled:opacity-40"
                        >
                          Marcar uso gratuito
                        </button>
                      </div>
                    )}

                    {magiaAbertaAtual && (
                      <label className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#b5a78e]">
                        CD própria da magia
                        <input
                          type="number"
                          min={1}
                          step={1}
                          value={magiaAbertaAtual.cd_propria ?? ''}
                          onChange={e => alterarCdDaMagiaAberta(e.target.value)}
                          placeholder="—"
                          className="w-16 rounded-sm border border-[#c8a84b30] bg-[#0f0e0c] px-2 py-1"
                        />
                      </label>
                    )}

                    <div className="grid grid-cols-3 gap-2 mt-4 text-xs text-center">
                      {spellDetalhes.range && (
                        <div className="border border-[#c8a84b15] p-2">
                          <p style={cinzel} className="text-[#8a7e68] tracking-widest mb-1">ALCANCE</p>
                          <p className="text-[#e8e0d0]">{spellDetalhes.range}</p>
                        </div>
                      )}

                      {spellDetalhes.duration && (
                        <div className="border border-[#c8a84b15] p-2">
                          <p style={cinzel} className="text-[#8a7e68] tracking-widest mb-1">DURAÇÃO</p>
                          <p className="text-[#e8e0d0]">{spellDetalhes.duration}</p>
                        </div>
                      )}

                      {spellDetalhes.components && (
                        <div className="border border-[#c8a84b15] p-2">
                          <p style={cinzel} className="text-[#8a7e68] tracking-widest mb-1">COMPONENTES</p>
                          <p className="text-[#e8e0d0]">{spellDetalhes.components}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* MODAL ADICIONAR FEITIÇO */}
        {modalAddSpell && (
          <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 px-4"
            onClick={() => setModalAddSpell(false)}>
            <div className="modal-anim bg-[#161410] border border-[#c8a84b30] max-w-md w-full"
              style={{ borderRadius: '2px' }}
              onClick={e => e.stopPropagation()}>
              
              <div className="px-6 py-4 border-b border-[#c8a84b15] flex items-center justify-between">
                <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">ADICIONAR FEITIÇO</p>
                <button onClick={() => setModalAddSpell(false)}
                  className="text-[#8a7e68] hover:text-[#c8a84b] text-xl transition-colors">×</button>
              </div>
              
              <div className="px-6 py-6 flex flex-col gap-4">
                
                <div className="flex gap-2">
                  <button 
                    onClick={() => setTab('procurar')}
                    className={`flex-1 px-3 py-2 text-xs tracking-widest transition-colors ${
                      tab === 'procurar' 
                        ? 'bg-[#c8a84b] text-[#0f0e0c]' 
                        : 'border border-[#c8a84b30] text-[#c8a84b]'
                    }`}
                    style={{ ...cinzel, borderRadius: '2px' }}>
                    PROCURAR
                  </button>

                  <button onClick={() => setTab('manual')}
                    className={`flex-1 px-3 py-2 text-xs tracking-widest transition-colors ${tab === 'manual' ? 'bg-[#c8a84b] text-[#0f0e0c]' : 'border border-[#c8a84b30] text-[#c8a84b]'}`}
                    style={{ ...cinzel, borderRadius: '2px' }}>
                    MANUAL
                  </button>
                  
                  <button 
                    onClick={() => setTab('criar')}
                    className={`flex-1 px-3 py-2 text-xs tracking-widest transition-colors ${
                      tab === 'criar' 
                        ? 'bg-[#c8a84b] text-[#0f0e0c]' 
                        : 'border border-[#c8a84b30] text-[#c8a84b]'
                    }`}
                    style={{ ...cinzel, borderRadius: '2px' }}>
                    CRIAR COM IA
                  </button>
                </div>

                {listasDeMagia.length > 1 && (
                <label className="mb-3 block text-sm text-[#b5a78e]">
                  Lista de magias
                  <select
                    value={listaMagiasAtiva}
                    disabled={loadingSpells || Boolean(trocaIniciado)}
                    onChange={e => buscarFeiticosDaLista(e.target.value)}
                    className="mt-1 block w-full rounded-sm border border-[#c8a84b40] bg-[#0f0e0c] px-3 py-2"
                  >
                    {listasDeMagia.map(lista => (
                      <option key={lista} value={lista}>
                        {rotuloListaMagia(lista)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              
              {magiasDoIniciadoAtivo && (
                <p className="mb-3 text-xs text-[#b5a78e]">
                  {rotuloListaMagia(listaMagiasAtiva)}
                  {' · Truques '}
                  {magiasDoIniciadoAtivo.filter(magia => Number(magia.level) === 0).length}/2
                  {' · Magia de 1º círculo '}
                  {magiasDoIniciadoAtivo.filter(magia => Number(magia.level) === 1).length}/1
                </p>
              )}

                {tab === 'procurar' && (
                  <>
                  {trocaIniciado && (
                    <p className="mb-2 text-xs text-[#e1c77c]">
                      Trocando {trocaIniciado.nome} · escolha outra magia do mesmo círculo.
                    </p>
                  )}
                  <div className="mb-3 grid gap-2 sm:grid-cols-[1fr_auto]">
                    <input
                      type="search"
                      aria-label="Buscar feitiço por nome"
                      placeholder="Buscar feitiço pelo nome…"
                      value={buscaFeitico}
                      onChange={e => setBuscaFeitico(e.target.value)}
                      className="rounded-sm border border-[#c8a84b30] bg-[#0f0e0c] px-3 py-2 text-sm"
                    />

                    <select
                      aria-label="Filtrar pelo círculo do feitiço"
                      value={circuloFeitico}
                      onChange={e => setCirculoFeitico(e.target.value)}
                      disabled={Boolean(trocaIniciado)}
                      className="rounded-sm border border-[#c8a84b30] bg-[#0f0e0c] px-3 py-2 text-sm"
                    >
                      <option value="">Todos os círculos</option>
                      <option value="0">Truques</option>
                      {Array.from({ length: 9 }, (_, i) => i + 1).map(circulo => (
                        <option key={circulo} value={circulo}>{circulo}º círculo</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {loadingSpells ? (
                      <div className="flex items-center gap-3 justify-center py-4">
                        <div className="w-5 h-5 border border-[#c8a84b40] border-t-[#c8a84b] rounded-full animate-spin" />
                        <p style={cinzel} className="text-[#8a7e68] text-xs">CARREGANDO...</p>
                      </div>
                    ) : (
                      feiticosFiltrados.map((spell, i) => (
                        <button key={i} onClick={() => selecionarFeiticoDoCatalogo(spell)}
                          disabled={
                            (trocaIniciado
                              ? listaMagiasAtiva !== trocaIniciado.origem ||
                                Number(spell.level) !== trocaIniciado.circulo
                              : !temVagaNaListaIniciado(
                                  spell,
                                  listaMagiasAtiva,
                                  ficha.spellcasting?.spells ?? []
                                )
                            ) ||
                              (ficha.spellcasting?.spells ?? []).some(salva =>
                                Boolean(listaMagiasAtiva) &&
                                salva.lista_origem === listaMagiasAtiva &&
                                normalizarBuscaFeitico(salva.name) === normalizarBuscaFeitico(spell.name)
                              )
                            }
                            className="w-full text-left border border-[#c8a84b25] bg-[#c8a84b08] text-[#c8a84b] px-3 py-2 text-xs hover:bg-[#c8a84b18] transition-colors"
                            style={{ borderRadius: '2px', letterSpacing: '0.5px' }}>
                          <span className="font-bold">{spell.name}</span> <span className="text-[#8a7e68]">(Nível {spell.level})</span>
                        </button>
                      ))
                    )}
                  </div>
                  </>
                )}

                {tab === 'manual' && (
                  <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                    <div>
                      <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">NOME</label>
                      <input value={manualSpell.name}
                        onChange={e => setManualSpell(prev => ({ ...prev, name: e.target.value }))}
                        placeholder="ex: Beijo do Desespero" aria-label="ex: Beijo do Desespero"
                        className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full focus:outline-none focus:border-[#c8a84b50] text-sm"
                        style={{ borderRadius: '2px' }} />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">NÍVEL</label>
                        <input type="number" min={0} max={9} value={manualSpell.level}
                          onChange={e => setManualSpell(prev => ({ ...prev, level: Number(e.target.value) }))}
                          className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full focus:outline-none focus:border-[#c8a84b50] text-sm"
                          style={{ borderRadius: '2px' }} />
                      </div>

                      <div>
                        <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">ESCOLA</label>
                        <input value={manualSpell.school}
                          onChange={e => setManualSpell(prev => ({ ...prev, school: e.target.value }))}
                          placeholder="ex: Enchantment" aria-label="ex: Enchantment"
                          className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full focus:outline-none focus:border-[#c8a84b50] text-sm"
                          style={{ borderRadius: '2px' }} />
                      </div>
                    </div>

                    <div>
                      <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">DESCRIÇÃO</label>
                      <textarea value={manualSpell.description}
                        onChange={e => setManualSpell(prev => ({ ...prev, description: e.target.value }))}
                        placeholder="ex: Usa carisma para enfeitiçar o alvo..." aria-label="ex: Usa carisma para enfeitiçar o alvo..."
                        rows={2}
                        className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full focus:outline-none focus:border-[#c8a84b50] text-sm resize-none"
                        style={{ borderRadius: '2px' }} />
                    </div>

                    <div>
                      <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">MECÂNICA</label>
                      <textarea value={manualSpell.mechanics}
                        onChange={e => setManualSpell(prev => ({ ...prev, mechanics: e.target.value }))}
                        placeholder="ex: Se falhar num teste de Destreza, fica enfeitiçado por 1 minuto..." aria-label="ex: Se falhar num teste de Destreza, fica enfeitiçado por 1 minuto..."
                        rows={2}
                        className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full focus:outline-none focus:border-[#c8a84b50] text-sm resize-none"
                        style={{ borderRadius: '2px' }} />
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">ALCANCE</label>
                        <input value={manualSpell.range}
                          onChange={e => setManualSpell(prev => ({ ...prev, range: e.target.value }))}
                          placeholder="60 feet" aria-label="60 feet"
                          className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full focus:outline-none focus:border-[#c8a84b50] text-sm"
                          style={{ borderRadius: '2px' }} />
                      </div>
                      <div>
                        <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">DURAÇÃO</label>
                        <input value={manualSpell.duration}
                          onChange={e => setManualSpell(prev => ({ ...prev, duration: e.target.value }))}
                          placeholder="1 minute" aria-label="1 minute"
                          className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full focus:outline-none focus:border-[#c8a84b50] text-sm"
                          style={{ borderRadius: '2px' }} />
                      </div>
                      <div>
                        <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">COMPONENTES</label>
                        <input value={manualSpell.components}
                          onChange={e => setManualSpell(prev => ({ ...prev, components: e.target.value }))}
                          placeholder="V, S" aria-label="V, S"
                          className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full focus:outline-none focus:border-[#c8a84b50] text-sm"
                          style={{ borderRadius: '2px' }} />
                      </div>
                    </div>

                    <button onClick={criarMagiaManual}
                      disabled={criandoManual || !manualSpell.name.trim()}
                      className="w-full bg-[#c8a84b] text-[#0f0e0c] px-4 py-2 text-xs tracking-widest font-bold hover:bg-[#e0c060] transition-colors disabled:opacity-30"
                      style={{ ...cinzel, borderRadius: '2px' }}>
                      {criandoManual ? 'Salvando...' : 'ADICIONAR MAGIA →'}
                    </button>
                  </div>
                )}

                {tab === 'criar' && (
                  <div className="space-y-3">
                    <div>
                      <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">
                        NOME DA MAGIA
                      </label>
                      <input 
                        type="text"
                        value={homebrewInput}
                        onChange={e => setHomebrewInput(e.target.value)}
                        placeholder="ex: Magia Obscura da Perdição" aria-label="ex: Magia Obscura da Perdição"
                        className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full focus:outline-none focus:border-[#c8a84b50] text-sm"
                        style={{ borderRadius: '2px' }}
                      />
                    </div>

                    <div className="border border-[#c8a84b15] bg-[#0f0e0c] px-4 py-3">
                      <p className="text-[#9a8e78] text-xs font-light">
                        ✦ A IA vai criar uma magia completa baseada no nome e sua classe. 
                        A magia fica salva no banco pra próxima vez!
                      </p>
                    </div>

                    {criandoHomebrew && (
                      <div className="flex items-center gap-3">
                        <div className="w-5 h-5 border border-[#c8a84b40] border-t-[#c8a84b] rounded-full animate-spin flex-shrink-0" />
                        <p style={cinzel} className="text-[#c8a84b] text-xs tracking-widest">CRIANDO MAGIA...</p>
                      </div>
                    )}

                    <button 
                      onClick={criarMagiaHomebrew}
                      disabled={criandoHomebrew || !homebrewInput.trim()}
                      className="w-full bg-[#c8a84b] text-[#0f0e0c] px-4 py-2 text-xs tracking-widest font-bold hover:bg-[#e0c060] transition-colors disabled:opacity-30"
                      style={{ ...cinzel, borderRadius: '2px' }}>
                      {criandoHomebrew ? 'Aguarde...' : 'CRIAR MAGIA COM IA →'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ATRIBUTOS */}
        {(abaAtiva === 'atributos' || exportandoPDF) && ficha.attributes && (
          <div className="border border-[#c8a84b20] bg-[#161410] mb-6">
            <div className="px-6 py-4 border-b border-[#c8a84b15]">
              <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">ATRIBUTOS</p>
            </div>
            <div className="p-6 grid grid-cols-6 gap-3">
              {Object.entries(ficha.attributes).map(([attr, val]) => (
                <div key={attr} className="flex flex-col items-center gap-2">
                  <label style={cinzel} className="text-[#c8a84b] text-xs tracking-widest">
                    {attrLabel[attr] || attr.toUpperCase()}
                  </label>
                  <input type="number" min={1} max={30} value={val}
                    onChange={e => editarAtributo(attr, e.target.value)}
                    className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] text-center text-xl font-light w-full py-3 focus:outline-none focus:border-[#c8a84b50]"
                    style={{ borderRadius: '2px' }} />
                  <span className="text-[#8a7e68] text-xs" style={cinzel}>
                    {Math.floor((val - 10) / 2) >= 0 ? '+' : ''}{Math.floor((val - 10) / 2)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {abaAtiva === 'atributos' && !exportandoPDF && String(ficha.ruleset) === '2024' &&
        (ficha.escolhas_level_up ?? [])
          .filter(item => !item.resolvida && item.classe && Number.isInteger(item.nivel))
          .map(escolha => (
            <MelhoriaAtributo2024
              key={escolha.id}
              escolha={escolha}
              atributos={ficha.atributos ?? ficha.attributes ?? {}}
              rotulos={attrLabel}
              onAplicar={aplicarMelhoria2024}
              onEscolherTalento={() => {
                setEscolhaTalentoInicial(escolha.id);
                setAbaAtiva('habilidades');
                setSecaoHabilidades('talentos');
              }}
            />
        ))}

        {/* PERÍCIAS */}
          {(abaAtiva === 'atributos' || exportandoPDF) && ficha.attributes && (
            <div className="border border-[#c8a84b20] bg-[#161410] mb-6">
              <div className="px-6 py-4 border-b border-[#c8a84b15]">
                <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">PERÍCIAS</p>
              </div>
              <div className="grid grid-cols-1 gap-2 p-3 sm:p-6 md:grid-cols-2">
                {Object.entries(calcularPericias()).map(([skill, val]) => {
                  const treino = ficha.treinamentoPericias?.[skill];
                  const temProficiencia = ficha.skills && ficha.skills[skill] !== undefined && ficha.skills[skill] !== Math.floor(((ficha.attributes[PERICIAS_ATTRS[skill]] || 10) - 10) / 2);
                  return (
                    <div key={skill} className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-[#c8a84b08] py-2">
                      <span className={`text-sm capitalize ${temProficiencia ? 'text-[#c8a84b]' : 'text-[#8a8070]'}`}>{skill}</span>
                      <div className="flex items-center gap-2">
                        {!exportandoPDF && (
                          <select
                            aria-label={`Treinamento em ${skill}`}
                            value={treino?.grau ?? ''}
                            className="rounded border border-[#c8a84b30] bg-[#161410] px-1 text-xs"
                            onChange={e => {
                              const grau = Number(e.target.value);
                              setFicha(prev => ({
                                ...prev,
                                treinamentoPericias: {
                                  ...prev.treinamentoPericias,
                                  [skill]: { grau, ajuste: 0 },
                                },
                              }));
                            }}
                          >
                            <option value="" disabled>Bônus salvo</option>
                            <option value="0">Sem proficiência</option>
                            <option value="1">Proficiente</option>
                            <option value="2">Especialização</option>
                          </select>
                        )}
                        <input
                          key={`${skill}:${val}`}
                          type="number"
                          step="1"
                          defaultValue={val}
                          aria-label={`Bônus de ${skill}`}
                          className="w-16 rounded border border-[#c8a84b30] bg-transparent px-1 text-center text-sm text-[#e8e0d0]"
                          onBlur={e => {
                            const texto = e.currentTarget.value.trim();
                            const bonus = Number(texto);

                            if (!texto || !Number.isInteger(bonus)) {
                              e.currentTarget.value = String(val);
                              return;
                            }

                            if (bonus === val) return;

                            setFicha(prev => {
                              const atual = prev.treinamentoPericias?.[skill];

                              if (!atual) {
                                return { ...prev, skills: { ...prev.skills, [skill]: bonus } };
                              }

                              return {
                                ...prev,
                                treinamentoPericias: {
                                  ...prev.treinamentoPericias,
                                  [skill]: {
                                    ...atual,
                                    ajuste: bonus - basePericia(prev, skill, atual.grau),
                                  },
                                },
                              };
                            });
                          }}
                        />
                        <button onClick={() => rolarPericia(skill, val)}
                          className="text-[#8a7e68] hover:text-[#c8a84b] text-xs transition-colors px-1"
                          title="Rolar">
                          🎲
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

        {abaAtiva === 'habilidades' && !exportandoPDF && (
          <SinergiasFicha ficha={ficha} />
        )}

        {abaAtiva === 'habilidades' && !exportandoPDF && (
          <>
            <div className="mb-4 flex gap-2">
              {[
                ['classe', 'Habilidades'],
                ['talentos', 'Talentos'],
              ].map(([idSecao, rotulo]) => (
                <button
                  key={idSecao}
                  type="button"
                  aria-pressed={secaoHabilidades === idSecao}
                  onClick={() => {
                    setEscolhaTalentoInicial('');
                    setSecaoHabilidades(idSecao);
                  }}
                  className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#e1c77c] aria-pressed:bg-[#c8a84b25]"
                >
                  {rotulo}
                </button>
              ))}
            </div>

            {secaoHabilidades === 'talentos' && (
              <TalentosFicha
                talentos={ficha.feats ?? []}
                edicao={String(ficha.ruleset) === '2024' ? '2024' : '2014'}
                onRemover={removerTalentoDaFicha}
                onAbrirMagiasDoTalento={lista => {
                  setAbaAtiva('magias');
                  abrirModalAddSpell(`iniciado:${lista}`);
                }}
                edicaoDefinida={['2014', '2024'].includes(String(ficha.ruleset))}
                key={escolhaTalentoInicial || 'talentos'}
                escolhaInicial={escolhaTalentoInicial}
                escolhasPendentes={(ficha.escolhas_level_up ?? []).filter(item => !item.resolvida)}
                historicoEscolhas={ficha.escolhas_level_up ?? []}
                onAdicionar={(talento, escolhaId) => setFicha(atual => {
                  const escolhas = atual.escolhas_level_up ?? [];

                  if (escolhaId && !escolhas.some(item => item.id === escolhaId && !item.resolvida)) {
                    return atual;
                  }

                  const talentosAtuais = atual.feats ?? [];
                  const chave = chaveDoTalento(talento);
                  const jaRegistrado = talentosAtuais.some(entrada => chaveDoTalento(entrada) === chave);

                  const atributo = talento.salvaguardaResiliente;
                  const valor = Number(atual.attributes?.[atributo]);
                  const podeAplicarResiliente = !jaRegistrado &&
                    Object.hasOwn(saveLabel, atributo) &&
                    Number.isInteger(valor);

                  const aumentoResiliente = podeAplicarResiliente && valor < 20 ? 1 : 0;

                  const talentoParaSalvar = podeAplicarResiliente
                    ? { ...talento, aumentoResiliente }
                    : talento;

                  return aplicarPvDeTalaento({
                    ...atual,
                    feats: jaRegistrado ? talentosAtuais : [...talentosAtuais, talentoParaSalvar],
                    ...(aumentoResiliente > 0 && {
                      attributes: {
                        ...atual.attributes,
                        [atributo]: valor + aumentoResiliente,
                      },
                      ...(atributo === 'con' && {
                        combat: combateAposMudancaDeCon(atual, valor + aumentoResiliente),
                      }),
                    }),
                    ...(escolhaId && {
                      escolhas_level_up: escolhas.map(item =>
                        item.id === escolhaId
                          ? { ...item, resolvida: true, tipo: 'talento', talento: talento.nome, chave_talento: chave }
                          : item
                      ),
                    }),
                  });
                })}
              />
            )}
          </>
        )}

        {abaAtiva === 'habilidades' &&
          secaoHabilidades === 'classe' &&
          String(ficha.ruleset) === '2024' && (
          <section className="my-4 border border-[#c8a84b20] bg-[#161410]">
            <div className="border-b border-[#c8a84b15] px-6 py-4">
              <h3
                className="text-xs tracking-[3px]"
                style={{ ...cinzel, color: 'var(--cor-classe, #c8a84b)' }}
              >
                TREINAMENTO DE COMBATE
              </h3>
              <p className="mt-1 text-xs text-[#8a7e68]">Clique para ver descrição</p>
            </div>

            <div className="space-y-4 p-6">
              <EstiloDeLutaFicha
                key={id}
                ficha={ficha}
                setFicha={setFicha}
                onAbrir={nome => abrirSkill(nome, edicaoDasDescricoes)}
              />
              <MaestriaEmArmasFicha
                ficha={ficha}
                onAbrir={nome => abrirSkill(nome, edicaoDasDescricoes)}
              />
            </div>
          </section>
        )}

        {abaAtiva === 'habilidades' && secaoHabilidades === 'classe' && !exportandoPDF && (
          <label className="mb-4 flex flex-wrap items-center gap-2 text-xs text-[#b5a78e]">
            Edição das descrições
            <select
              value={edicaoDasDescricoes}
              onChange={e => setVisualizacaoHabilidades({ fichaId: id, edicao: e.target.value })}
              className="rounded-sm border border-[#c8a84b40] bg-[#161410] px-2 py-1 text-[#e8e0d8]"
            >
              <option value="2014">2014</option>
              <option value="2024">2024</option>
            </select>
          </label>
        )}

        {/* HABILIDADES DE CLASSE */}
        {((abaAtiva === 'habilidades' && secaoHabilidades === 'classe') || exportandoPDF) && ficha.features && (
          <div className="border border-[#c8a84b20] bg-[#161410] mb-6">
            <div className="px-6 py-4 border-b border-[#c8a84b15]">
              <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">HABILIDADES DE CLASSE</p>
              <p className="text-[#8a7e68] text-xs mt-1">Clique para ver descrição</p>
            </div>
            <div className="p-6 flex flex-wrap gap-2">
              {ficha.features
                .filter(f => typeof f === 'object' ? f.origem === 'classe' : true)
                .filter(f => {
                  const nome = typeof f === 'object' ? f.nome : f;
                  return nome && nome.trim() !== '' && !nome.startsWith('**') && !nome.endsWith('**') && !nome.toLowerCase().includes('spellcasting');
                })
                .filter(feature => {
                  if (
                    String(ficha.ruleset) !== '2024' ||
                    secaoHabilidades !== 'classe' ||
                    exportandoPDF
                  ) return true;

                  const nome = String(
                    typeof feature === 'string' ? feature : feature?.nome ?? feature?.name ?? ''
                  ).trim();

                  const estiloEscolhido = feature?.tipo === 'estilo_de_luta' ||
                    /^(?:fighting style|estilo de luta)\s*\(.+\)$/i.test(nome);

                  const maestriaEscolhida =
                    /^(?:weapon mastery|maestria em armas)\s*\(.+\)$/i.test(nome);

                  return !estiloEscolhido && !maestriaEscolhida;
                })
                .map((f, i) => {
                  const nome = typeof f === 'object' ? f.nome : f;
                  return (
                    <button key={i} onClick={() => abrirSkill(nome, edicaoDasDescricoes)}
                      className="border border-[#c8a84b25] bg-[#c8a84b08] text-[#c8a84b] px-3 py-1 text-xs hover:bg-[#c8a84b18] hover:border-[#c8a84b50] transition-all"
                      style={{ ...cinzel, borderRadius: '2px', letterSpacing: '0.5px' }}>
                      {nome} ↗
                    </button>
                  );
                })}
            </div>
          </div>
        )}

        {/* FEATURES RACIAIS & ANTECEDENTE */}
        {((abaAtiva === 'habilidades' && secaoHabilidades === 'classe') || exportandoPDF) && ficha.features && ficha.features.some(f => typeof f === 'object' && (f.origem === 'racial' || f.origem === 'antecedente')) && (
          <div className="border border-[#c8a84b20] bg-[#161410] mb-6">
            <div className="px-6 py-4 border-b border-[#c8a84b15]">
              <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">RAÇA & ANTECEDENTE</p>
              <p className="text-[#8a7e68] text-xs mt-1">Clique para ver descrição</p>
            </div>
            <div className="p-6 flex flex-wrap gap-2">
              {ficha.features
                .filter(f => typeof f === 'object' && (f.origem === 'racial' || f.origem === 'antecedente'))
                .map((f, i) => (
                  <button key={i} onClick={() => abrirSkill(f.nome, edicaoDasDescricoes)}
                    className="border border-[#a8c87a25] bg-[#a8c87a08] text-[#a8c87a] px-3 py-1 text-xs hover:bg-[#a8c87a18] hover:border-[#a8c87a50] transition-all"
                    style={{ ...cinzel, borderRadius: '2px', letterSpacing: '0.5px' }}>
                    {f.nome} ↗
                  </button>
                ))}
            </div>
          </div>
        )}

        {/* AÇÕES EM COMBATE */}
        {((abaAtiva === 'habilidades' && secaoHabilidades === 'classe') || exportandoPDF) && ficha.features && (
          <div className="border border-[#c8a84b20] bg-[#161410] mb-6">
            <div className="px-6 py-4 border-b border-[#c8a84b15]">
              <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">AÇÕES EM COMBATE</p>
              <p className="text-[#8a7e68] text-xs mt-1">Clique para ver descrição</p>
            </div>
            <div className="p-6 flex flex-wrap gap-2">
              {Object.keys(ACOES_COMBATE).map((acao, i) => (
                <button key={i} onClick={() => abrirAcaoFixa(acao, ACOES_COMBATE[acao])}
                  className="border border-[#c8a84b15] text-[#9a8e78] px-3 py-1 text-xs hover:bg-[#c8a84b10] hover:border-[#c8a84b40] hover:text-[#c8a84b] transition-all"
                  style={{ borderRadius: '2px', ...cinzel, letterSpacing: '0.5px' }}>
                  {acao}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* CONTADOR DE RECURSOS */}
        {(abaAtiva === 'inventario' || exportandoPDF) && (
        <div className="border border-[#c8a84b20] bg-[#161410] mb-6">
          <div className="px-6 py-4 border-b border-[#c8a84b15] flex items-center justify-between">
            <div>
              <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">RECURSOS</p>
              <p className="text-[#8a7e68] text-xs mt-1">Features e habilidades com usos limitados</p>
            </div>
            <button onClick={() => {
              const nome = prompt('Nome do recurso (ex: Imposição de Mãos, Metamagia):');
              if (!nome?.trim()) return;
              const max = Number(prompt('Usos máximos:') || 1);
              const recuperacao = prompt(
                'Recuperação:\n1 - Todos os usos no descanso curto\n2 - Todos os usos no descanso longo\n3 - 1 uso no descanso curto e todos no longo'
              )?.trim();

              const tipo = {
                '1': 'curto',
                '2': 'longo',
                '3': 'curto_parcial',
              }[recuperacao];

              if (!tipo) return;
              const novos = [...(ficha.recursos || []), { nome, max, atual: max, recuperacao: tipo }];
              setFicha(prev => ({ ...prev, recursos: novos }));
            }}
              className="border border-[#c8a84b30] text-[#c8a84b] px-3 py-1 text-xs hover:bg-[#c8a84b10] transition-colors"
              style={{ ...cinzel, borderRadius: '2px' }}>
              + ADICIONAR
            </button>
        </div>

        <div className="p-6">
          {!ficha.recursos || ficha.recursos.length === 0 ? (
            <p className="text-[#8a7e68] text-sm text-center py-4">Nenhum recurso adicionado.</p>
          ) : (
            <div className="space-y-3">
              {ficha.recursos.map((recurso, idx) => (
                <div key={idx} className="border border-[#c8a84b15] bg-[#0f0e0c] p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span style={cinzel} className="text-[#e8e0d0] text-sm">{recurso.nome}</span>
                    {recurso.recuperacao && (
                      <span style={{ ...cinzel, borderRadius: '2px', borderColor: recurso.recuperacao === 'curto' ? '#6a8aaa40' : '#a86aa840', color: recurso.recuperacao === 'curto' ? '#6a8aaa' : '#a86aa8' }}
                        className="text-xs border px-1.5 py-0.5 ml-2">
                        {recurso.recuperacao === 'curto' ? 'CURTO' : recurso.recuperacao === 'curto_parcial' ? 'CURTO +1' : 'LONGO'}
                      </span>
                    )}
                    <div className="flex items-center gap-2">
                      <span style={cinzel} className="text-[#8a7e68] text-xs">{recurso.atual}/{recurso.max}</span>
                      <button onClick={() => {
                        const novos = ficha.recursos.filter((_, i) => i !== idx);
                        setFicha(prev => ({ ...prev, recursos: novos }));
                      }} className="text-red-600 hover:text-red-600 text-sm transition-colors">×</button>
                    </div>
                  </div>
                  <div className="flex gap-1 flex-wrap">
                    {Array.from({ length: recurso.max }).map((_, i) => (
                      <button key={i}
                        onClick={() => {
                          const novos = [...ficha.recursos];
                          novos[idx] = {
                            ...novos[idx],
                            atual: i < novos[idx].atual ? i : i + 1
                          };
                          setFicha(prev => ({ ...prev, recursos: novos }));
                        }}
                        className="w-6 h-6 border transition-all"
                        style={{
                          borderRadius: '2px',
                          borderColor: i < recurso.atual ? '#c8a84b' : '#c8a84b20',
                          backgroundColor: i < recurso.atual ? '#c8a84b25' : 'transparent',
                        }} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      )}

        {/* DESCANSO */}
        {(abaAtiva === 'inventario' || exportandoPDF) && (
        <div className="border border-[#c8a84b20] bg-[#161410] mb-6">
          <div className="px-6 py-4 border-b border-[#c8a84b15]">
            <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">DESCANSO</p>
          </div>
          <div className="p-6 flex gap-3">
            <button onClick={() => {
              setFicha(prev => ({
                ...prev,
                spellcasting: recuperarMagiasNoDescanso(prev.spellcasting, 'curto'),
                recursos: (prev.recursos ?? []).map(recurso => {
                  const nome = String(recurso.nome ?? recurso.name ?? '').trim().toLowerCase();
                  const retomar2024 = String(prev.ruleset) === '2024' &&
                    ['second wind', 'retomar o fôlego', 'retomar o folego'].includes(nome);

                  if (retomar2024 || recurso.recuperacao === 'curto_parcial') {
                    const max = Number(recurso.max);
                    const atual = Number(recurso.atual ?? max);

                    if (!Number.isInteger(max) || max < 1 || !Number.isInteger(atual)) {
                      return recurso;
                    }

                    return { ...recurso, atual: Math.min(max, Math.max(0, atual) + 1) };
                  }

                  return recurso.recuperacao === 'curto'
                    ? { ...recurso, atual: recurso.max }
                    : recurso;
                }),
              }));
            }}
              className="flex-1 border border-[#6a8aaa50] text-[#6a8aaa] py-3 text-xs hover:bg-[#6a8aaa10] transition-colors"
              style={{ ...cinzel, borderRadius: '2px' }}>
              🌙 DESCANSO CURTO
            </button>
            <button type="button" onClick={() => descansar('curto')}
              className="flex-1 border border-[#6a8aaa50] text-[#6a8aaa] py-3 text-xs hover:bg-[#6a8aaa10] transition-colors"
              style={{ ...cinzel, borderRadius: '2px' }}>
              🌙 DESCANSO CURTO
            </button>
            <button type="button" onClick={() => descansar('longo')}
              className="flex-1 border border-[#a86aa850] text-[#a86aa8] py-3 text-xs hover:bg-[#a86aa810] transition-colors"
              style={{ ...cinzel, borderRadius: '2px' }}>
              ☀ DESCANSO LONGO
            </button>
          </div>
        </div>
        )}

        {/* MOEDAS */}
        {(abaAtiva === 'inventario' || exportandoPDF) && (
        <div className="border border-[#c8a84b20] bg-[#161410] mb-6">
          <div className="px-6 py-4 border-b border-[#c8a84b15]">
            <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">MOEDAS</p>
          </div>
          <div className="p-6 grid grid-cols-4 gap-4">
            {[
              { label: 'PC', key: 'pc', cor: '#a07050' },
              { label: 'PP', key: 'pp', cor: '#a0a0b0' },
              { label: 'PE', key: 'pe', cor: '#6a9a6a' },
              { label: 'PO', key: 'po', cor: '#c8a84b' },
            ].map(({ label, key, cor }) => (
              <div key={key} className="flex flex-col items-center border border-[#c8a84b15] bg-[#0f0e0c] p-3">
                <label style={{ ...cinzel, color: cor }} className="text-xs tracking-widest mb-2">{label}</label>
                <input
                  type="number"
                  min={0}
                  value={moedas[key]}
                  onChange={e => {
                    const novo = { ...moedas, [key]: Number(e.target.value) };
                    setMoedas(novo);
                    setFicha(prev => ({ ...prev, moedas: novo }));
                  }}
                  className="bg-transparent text-xl font-light w-full focus:outline-none text-center"
                  style={{ color: cor, ...cinzel }}
                />
              </div>
            ))}
          </div>
          {/* Conversões */}
        <div className="px-6 pb-4 flex flex-wrap gap-2">
          <button
            onClick={() => {
              if (moedas.pc < 100) return;
              const novo = { ...moedas, pc: moedas.pc - 100, pp: moedas.pp + 1 };
              setMoedas(novo);
              setFicha(prev => ({ ...prev, moedas: novo }));
            }}
            disabled={moedas.pc < 100}
            className="text-xs border border-[#c8a84b20] text-[#8a7e68] px-3 py-1 hover:border-[#c8a84b50] hover:text-[#c8a84b] transition-colors disabled:opacity-30"
            style={{ ...cinzel, borderRadius: '2px' }}>
            100 PC → 1 PP
          </button>
          <button
            onClick={() => {
              if (moedas.pp < 100) return;
              const novo = { ...moedas, pp: moedas.pp - 100, pe: moedas.pe + 1 };
              setMoedas(novo);
              setFicha(prev => ({ ...prev, moedas: novo }));
            }}
            disabled={moedas.pp < 100}
            className="text-xs border border-[#c8a84b20] text-[#8a7e68] px-3 py-1 hover:border-[#c8a84b50] hover:text-[#c8a84b] transition-colors disabled:opacity-30"
            style={{ ...cinzel, borderRadius: '2px' }}>
            100 PP → 1 PE
          </button>
          <button
            onClick={() => {
              if (moedas.pe < 100) return;
              const novo = { ...moedas, pe: moedas.pe - 100, po: moedas.po + 1 };
              setMoedas(novo);
              setFicha(prev => ({ ...prev, moedas: novo }));
            }}
            disabled={moedas.pe < 100}
            className="text-xs border border-[#c8a84b20] text-[#8a7e68] px-3 py-1 hover:border-[#c8a84b50] hover:text-[#c8a84b] transition-colors disabled:opacity-30"
            style={{ ...cinzel, borderRadius: '2px' }}>
            100 PE → 1 PO
          </button>
        </div>
        </div>
        )}

        {/* INVENTÁRIO */}
        {(abaAtiva === 'inventario' || exportandoPDF) && ficha.inventory && ficha.inventory.length > 0 && (
          <div className="border border-[#c8a84b20] bg-[#161410] mb-6">
            <div className="px-6 py-4 border-b border-[#c8a84b15] flex items-center justify-between">
              <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">INVENTÁRIO</p>
              <div className="flex gap-2">
                {['todos', 'magicos'].map(aba => (
                  <button key={aba}
                    onClick={() => setAbaInventario(aba)}
                    className={`px-3 py-1 text-xs transition-colors ${abaInventario === aba ? 'bg-[#c8a84b] text-[#0f0e0c]' : 'border border-[#c8a84b30] text-[#c8a84b]'}`}
                    style={{ ...cinzel, borderRadius: '2px' }}>
                    {aba === 'todos' ? 'TODOS' : '✦ MÁGICOS'}
                  </button>
                ))}
              </div>
            </div>
            <div className="p-6 flex flex-wrap gap-2">
              {ficha.inventory
          .filter(item => {
            if (abaInventario === 'todos') return true;
            const rarity = typeof item === 'object' ? item.rarity : item;
            return ['Comum','Incomum','Raro','Muito Raro','Lendário'].some(r => rarity?.includes(r));
          })
          .map((item, i) => {
            const isObj = typeof item === 'object';
            const nome = isObj ? item.name : item;
            const quantidadeItem = isObj ? Number(item.quantity ?? 1) : 1;
            const isMagico = isObj ? item.is_magic : ['(comum)','(incomum)','(raro)','(muito raro)','(lendário)'].some(r => item.toLowerCase().includes(r));
            const rarCor = {
              'Comum': '#a09880', 'Incomum': '#4a8a4a', 'Raro': '#4a6aaa',
              'Muito Raro': '#8a4aaa', 'Lendário': '#c8a84b'
            }[isObj ? item.rarity : null] || (isMagico ? '#c8a84b' : '#6a6050');
            return (
              <div key={i} className="flex items-center gap-1 group">
          <span
            onClick={() => {
          if (isObj && item.is_magic) {
            setItemInventarioDetalhes({ ...item, _index: i });
          } else {
            setModalEnviarItem({ item, index: i });
            setEnviarCopia(false);
          }
        }}
        className="border px-3 py-1 text-sm"
        style={{
          borderRadius: '2px',
          borderColor: `${rarCor}40`,
          color: rarCor,
          backgroundColor: `${rarCor}10`,
          cursor: 'pointer',
        }}>
            {nome}{quantidadeItem > 1 ? ` ×${quantidadeItem}` : ''}
          </span>
          <button
            onClick={() => {
              const novos = ficha.inventory.filter((_, idx) => idx !== i);
              setFicha(prev => ({ ...prev, inventory: novos }));
            }}
            className="text-red-600 hover:text-red-600 text-xs opacity-0 group-hover:opacity-100 transition-opacity">
            ×
          </button>
        </div>
      );
      })}
    </div>
  </div>
)}

{itemInventarioDetalhes && (
  <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50"
    onClick={() => setItemInventarioDetalhes(null)}>
    <div className="bg-[#161410] border border-[#c8a84b30] max-w-md w-full mx-4 p-6"
      style={{ borderRadius: '2px' }}
      onClick={e => e.stopPropagation()}>
      <div className="flex justify-between items-start mb-4">
        <div>
          <p style={cinzel} className="text-[#c8a84b] text-lg font-bold">{itemInventarioDetalhes.name}</p>
          <p className="text-[#8a7e68] text-xs mt-1" style={cinzel}>{itemInventarioDetalhes.rarity}</p>
        </div>
        <button onClick={() => setItemInventarioDetalhes(null)}
          className="text-[#8a7e68] hover:text-[#c8a84b] text-xl transition-colors">✕</button>
      </div>
      {itemInventarioDetalhes.identificado ? (
        <>
          {itemInventarioDetalhes.description && (
            <p className="text-[#a09880] text-sm leading-relaxed mb-3">{itemInventarioDetalhes.description}</p>
          )}
          {itemInventarioDetalhes.mechanics && (
            <div className="bg-[#0f0e0c] border border-[#c8a84b10] px-3 py-2">
              <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-1">MECÂNICA</p>
              <p className="text-[#8a8070] text-sm leading-relaxed">{itemInventarioDetalhes.mechanics}</p>
            </div>
          )}
        </>
      ) : (
        <div className="text-center py-4">
          <p style={cinzel} className="text-[#b07050] text-xs tracking-[2px] mb-2">? NÃO IDENTIFICADO</p>
          <p className="text-[#8a7e68] text-sm">As propriedades deste item são desconhecidas.</p>
        </div>
      )}
      

      {/* Botão enviar */}
      <div className="mt-4 pt-4 border-t border-[#c8a84b15]">
        <button
          onClick={() => {
            setModalEnviarItem({ 
              item: itemInventarioDetalhes, 
              index: itemInventarioDetalhes._index ?? null 
            });
            setItemInventarioDetalhes(null);
            setEnviarCopia(false);
          }}
          className="border border-[#c8a84b30] text-[#c8a84b] px-4 py-2 text-xs w-full hover:bg-[#c8a84b10] transition-colors"
          style={{ ...cinzel, borderRadius: '2px' }}>
          📦 Enviar Item
        </button>
      </div>
    </div>
  </div>
)}

{/* MODAL ENVIAR ITEM */}
{modalEnviarItem && (
  <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 px-4"
    onClick={() => setModalEnviarItem(null)}>
    <div className="bg-[#161410] border border-[#c8a84b30] max-w-md w-full p-6"
      style={{ borderRadius: '2px' }}
      onClick={e => e.stopPropagation()}>
      <div className="flex justify-between items-start mb-4">
        <p style={cinzel} className="text-[#c8a84b] text-sm font-bold">📦 Enviar Item</p>
        <button onClick={() => setModalEnviarItem(null)}
          className="text-[#8a7e68] hover:text-[#c8a84b] text-xl">✕</button>
      </div>

      <p className="text-[#e8e0d0] text-sm mb-4">
        {typeof modalEnviarItem.item === 'object'
          ? modalEnviarItem.item.name
          : modalEnviarItem.item}
      </p>

      <div className="flex gap-2 mb-4">
        <button onClick={() => setEnviarCopia(false)}
          className={`flex-1 px-3 py-2 text-xs transition-colors ${!enviarCopia ? 'bg-[#c8a84b] text-[#0f0e0c]' : 'border border-[#c8a84b30] text-[#8a7e68]'}`}
          style={{ ...cinzel, borderRadius: '2px' }}>
          Enviar e Remover
        </button>
        <button onClick={() => setEnviarCopia(true)}
          className={`flex-1 px-3 py-2 text-xs transition-colors ${enviarCopia ? 'bg-[#c8a84b] text-[#0f0e0c]' : 'border border-[#c8a84b30] text-[#8a7e68]'}`}
          style={{ ...cinzel, borderRadius: '2px' }}>
          Enviar Cópia
        </button>
      </div>

      <p style={cinzel} className="text-[#8a7e68] text-xs tracking-[2px] mb-2">ENVIAR PARA:</p>
      <div className="flex flex-col gap-2 max-h-48 overflow-y-auto">
        {personagens
          .filter(p => p.id !== id)
          .map(p => (
            <button key={p.id}
              onClick={() => enviarItemParaPersonagem(p)}
              disabled={enviandoItem}
              className="border border-[#c8a84b20] text-[#e8e0d0] px-4 py-2 text-sm text-left hover:border-[#c8a84b50] hover:bg-[#c8a84b08] transition-colors disabled:opacity-50"
              style={{ borderRadius: '2px' }}>
              {p.data?.name || p.name}
              <span className="text-[#8a7e68] text-xs ml-2">
                {p.data?.race} · Nível {p.data?.level}
              </span>
            </button>
          ))}
      </div>
    </div>
  </div>
)}


        {/* HISTÓRIA */}
        {(abaAtiva === 'personagem' || exportandoPDF) && ficha.background_story && (
          <div className="border border-[#c8a84b20] bg-[#161410] mb-6">
            <div className="px-6 py-4 border-b border-[#c8a84b15]">
              <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">HISTÓRIA</p>
            </div>
            <div className="p-6">
              <textarea value={ficha.background_story} onChange={e => editarCampo('background_story', e.target.value)}
                rows={4}
                className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#a09880] px-4 py-3 w-full focus:outline-none focus:border-[#c8a84b50] resize-none"
                style={{ fontSize: '1rem', borderRadius: '2px', lineHeight: '1.7' }} />
            </div>
          </div>
        )}

        {/* PERSONALIDADE & MOTIVAÇÕES */}
          {(abaAtiva === 'personagem' || exportandoPDF) && (
          <div className="border border-[#c8a84b20] bg-[#161410] mb-6">
            <div className="px-6 py-4 border-b border-[#c8a84b15]">
              <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">PERSONALIDADE & MOTIVAÇÕES</p>
            </div>
            <div className="p-6 flex flex-col gap-5">
              {[
                { label: 'APARÊNCIA', campo: 'appearance', placeholder: 'Como você se parece fisicamente...' },
                { label: 'IDEAIS', campo: 'ideais', placeholder: 'O que guia suas ações e decisões...' },
                { label: 'VÍNCULOS', campo: 'vinculos', placeholder: 'Pessoas, lugares ou coisas que você protege...' },
                { label: 'DEFEITOS', campo: 'defeitos', placeholder: 'Suas fraquezas e vícios...' },
                { label: 'OBJETIVO ATUAL', campo: 'objetivo_atual', placeholder: 'O que você busca alcançar agora...' },
                { label: 'MEDOS E FOBIAS', campo: 'medos', placeholder: 'Aquilo que te assombra...' },
              ].map(({ label, campo, placeholder }) => (
                <div key={campo}>
                  <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-2">{label}</label>
                  <textarea
                    value={ficha[campo] || ''}
                    onChange={e => editarCampo(campo, e.target.value)}
                    placeholder={placeholder}
                    rows={2}
                    className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#a09880] px-4 py-3 w-full focus:outline-none focus:border-[#c8a84b50] resize-none placeholder-[#3a3020] text-sm"
                    style={{ borderRadius: '2px', lineHeight: '1.7' }} />
                </div>
              ))}
            </div>
          </div>
          )}

        {/* IDIOMAS */}
        {(abaAtiva === 'personagem' || exportandoPDF) && (
          <div className="border border-[#c8a84b20] bg-[#161410] mb-6">
            <div className="px-6 py-4 border-b border-[#c8a84b15] flex items-center justify-between">
              <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">IDIOMAS</p>
              <button onClick={() => {
                const novo = prompt('Nome do idioma:');
                if (!novo?.trim()) return;
                const atuais = ficha.languages || [];
                editarCampo('languages', [...atuais, novo.trim()]);
              }}
                className="text-[#8a7e68] text-xs tracking-widest hover:text-[#c8a84b] transition-colors"
                style={cinzel}>
                + Adicionar
              </button>
            </div>
            <div className="p-6 flex flex-wrap gap-2">
              {(ficha.languages || []).length === 0 ? (
                <p className="text-[#8a7e68] text-sm">Nenhum idioma registrado.</p>
              ) : (
                ficha.languages.map((idioma, i) => (
                  <span key={i} className="border border-[#c8a84b15] text-[#9a8e78] px-3 py-1 text-sm flex items-center gap-2"
                    style={{ borderRadius: '2px' }}>
                    {idioma}
                    <button onClick={() => {
                      const novos = ficha.languages.filter((_, idx) => idx !== i);
                      editarCampo('languages', novos);
                    }}
                      className="text-red-600 hover:text-red-600 text-xs">×</button>
                  </span>
                ))
              )}
            </div>
          </div>
          )}

        {abaAtiva === 'momentos' && (
          <Momentos
            momentos={ficha.momentos || []}
            onChange={lista => setFicha(f => ({ ...f, momentos: lista }))}
          />
        )}
        
        {/* NOTAS PRIVADAS */}
          {(abaAtiva === 'notas' || exportandoPDF) && (
          <div className="border border-[#c8a84b20] bg-[#161410] mb-6">
            <div className="px-6 py-4 border-b border-[#c8a84b15] flex items-center justify-between">
              <div>
                <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">NOTAS PRIVADAS</p>
                <p style={cinzel} className="text-[#8a7e68]text-xs mt-1">Só você vê isso</p>
              </div>
              <span className="text-[#8a7e68] text-xs">🔒</span>
            </div>
            <div className="p-4 sm:p-6">
              <textarea
                value={notas}
                onChange={e => {
                  setNotas(e.target.value);
                  setFicha(prev => ({ ...prev, notas_privadas: e.target.value }));
                }}
                placeholder="Anotações, segredos, objetivos pessoais do personagem..." aria-label="Anotações, segredos, objetivos pessoais do personagem..."
                rows={5}
                className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#a09880] px-4 py-3 w-full focus:outline-none focus:border-[#c8a84b50] resize-none placeholder-[#3a3020]"
                style={{ fontSize: '1rem', borderRadius: '2px', lineHeight: '1.7' }} />
            </div>
          </div>
          )}

        <div className="flex gap-4">
          <button onClick={handleLevelUp}
            className="border border-[#c8a84b40] text-[#c8a84b] px-8 py-3 text-sm tracking-widest hover:bg-[#c8a84b10] transition-colors"
            style={{ ...cinzel, borderRadius: '2px' }}>
            ↑ Subir de Nível
          </button>
        </div>
        
        {planejandoNiveis && (
          <PlanejarNiveis
            key={id}
            personagemId={id}
            ficha={ficha}
            onFechar={() => setPlanejandoNiveis(false)}
            onUsarNoTreino={rascunho => {
              setRascunhoParaTreino({ personagemId: id, ...rascunho });
              setPlanejandoNiveis(false);
            }}
          />
        )}

        {/* MODAL LEVEL UP COM IA */}
        {modalLevelUp && (
          <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 px-4"
            onClick={() => !upando && setModalLevelUp(false)}>
            <div className="modal-anim bg-[#161410] border border-[#c8a84b30] max-w-md w-full"
              style={{ borderRadius: '2px' }}
              onClick={e => e.stopPropagation()}>
              <div className="px-6 py-4 border-b border-[#c8a84b15] flex items-center justify-between">
                <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">SUBIR DE NÍVEL</p>
                {!upando && (
                  <button onClick={() => setModalLevelUp(false)}
                    className="text-[#8a7e68] hover:text-[#c8a84b] text-xl transition-colors">×</button>
                )}
              </div>
              <div className="px-6 py-6 flex flex-col gap-5">
                <div className="flex items-center gap-4">
                  <div className="text-center">
                    <p style={cinzel} className="text-[#8a7e68] text-xs tracking-widest mb-1">ATUAL</p>
                    <p style={cinzel} className="text-[#c8a84b] text-3xl font-bold">{ficha.level}</p>
                  </div>
                  <div className="text-[#8a7e68] text-2xl flex-1 text-center">→</div>
                  <div className="text-center">
                    <p style={cinzel} className="text-[#8a7e68] text-xs tracking-widest mb-1">NOVO NÍVEL</p>
                    <input type="number" min={ficha.level + 1} max={20} value={nivelAlvo}
                      onChange={e => setNivelAlvo(Number(e.target.value))}
                      className="bg-[#0f0e0c] border border-[#c8a84b30] text-[#c8a84b] text-center text-3xl font-bold w-20 py-2 focus:outline-none focus:border-[#c8a84b60]"
                      style={{ ...cinzel, borderRadius: '2px' }} />
                  </div>
                </div>
                <div className="border border-[#c8a84b15] bg-[#0f0e0c] px-4 py-3">
                  <p className="text-[#9a8e78] text-sm font-light">
                    ✦ A IA vai adicionar automaticamente todas as features, melhorias de atributos e recalcular os stats de combate.
                  </p>
                </div>
                {upando && (
                  <div className="flex items-center gap-3">
                    <div className="w-5 h-5 border border-[#c8a84b40] border-t-[#c8a84b] rounded-full animate-spin flex-shrink-0" />
                    <p style={cinzel} className="text-[#c8a84b] text-xs tracking-widest">SUBINDO DE NÍVEL...</p>
                  </div>
                )}
                <button onClick={() => fazerLevelUpComClasse(nivelAlvo, null)} disabled={upando}
                  className="bg-[#c8a84b] text-[#0f0e0c] px-6 py-2 text-xs tracking-widest font-bold hover:bg-[#e0c060] transition-colors disabled:opacity-30"
                  style={{ ...cinzel, borderRadius: '2px' }}>
                  {upando ? 'Aguarde...' : `Subir para Nível ${nivelAlvo} com IA →`}
                </button>
                <button onClick={() => !upando && setModalLevelUp(false)}
                  className="text-[#8a7e68] text-xs tracking-widest hover:text-[#9a8e78] transition-colors text-center"
                  style={cinzel}>
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        )}

        {modalRevisao && fichaPreview && (
          <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 px-4">
            <div className="modal-anim bg-[#161410] border border-[#c8a84b30] max-w-lg w-full max-h-[85vh] flex flex-col"
              style={{ borderRadius: '2px' }}>

              {/* Header */}
              <div className="px-6 py-4 border-b border-[#c8a84b15] flex items-center justify-between flex-shrink-0">
                <div>
                  <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">REVISÃO DE LEVEL UP</p>
                  <p style={cinzel} className="text-[#8a7e68] text-xs mt-1">
                    Nível {ficha.level} → {fichaPreview.level}
                  </p>
                </div>
                <button onClick={() => setModalRevisao(false)}
                  className="text-[#8a7e68] hover:text-[#c8a84b] text-xl transition-colors">×</button>
              </div>
        
      {/* Lista de mudanças */}
      <div className="px-6 py-4 overflow-y-auto flex-1 flex flex-col gap-4">
        {levelUpDiff.length === 0 && (
          <p style={cinzel} className="text-[#8a7e68] text-xs text-center py-4">
            Nenhuma mudança detectada.
          </p>
        )}

        {hpLevelUp && (
          <div className="space-y-2 border-b border-[#c8a84b20] pb-3">
            <p className="text-sm text-[#b5a78e]">
              Pontos de vida · d{hpLevelUp.dado} · CON {hpLevelUp.mod_con >= 0 ? '+' : ''}
              {hpLevelUp.mod_con}
            </p>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={salvando}
                aria-pressed={modoHp === 'fixo'}
                onClick={() => escolherHpLevelUp('fixo')}
                className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#e1c77c] aria-pressed:bg-[#c8a84b25]"
              >
                Valor fixo ({hpLevelUp.valor_fixo})
              </button>

              <button
                type="button"
                disabled={salvando}
                aria-pressed={modoHp === 'rolado'}
                onClick={() => escolherHpLevelUp('rolado')}
                className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#e1c77c] aria-pressed:bg-[#c8a84b25]"
              >
                {rolagemHp === null ? 'Rolar dado de vida' : `Usar rolagem (${rolagemHp})`}
              </button>
            </div>
          </div>
        )}

        {marcosLevelUp.length > 0 && (
          <section className="space-y-2 border-b border-[#c8a84b20] pb-3">
            <h3 style={cinzel} className="text-xs tracking-widest text-[#e1c77c]">
              Escolhas ao subir de nível · 2024
            </h3>
            <ul className="list-disc space-y-1 pl-5 text-sm text-[#b5a78e]">
              {marcosLevelUp.map(marco => <li key={marco}>{marco}</li>)}
            </ul>
          </section>
        )}

        {/* Mudanças numéricas — editáveis */}
        {levelUpDiff.filter(m => m.tipo === 'numero').length > 0 && (
          <div>
            <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-3">ATRIBUTOS ALTERADOS</p>
            <div className="flex flex-col gap-2">
              {levelUpDiff.filter(m => m.tipo === 'numero').map((m, i) => (
                <div key={i} className="flex items-center justify-between border border-[#c8a84b15] bg-[#0f0e0c] px-4 py-3">
                  <span style={cinzel} className="text-[#9a8e78] text-xs tracking-widest">{m.label}</span>
                  <div className="flex items-center gap-3">
                    <span style={cinzel} className="text-[#8a7e68] text-sm line-through">{m.de ?? '—'}</span>
                    <span className="text-[#8a7e68]">→</span>
                    {m.campo === 'combat.hp_max' && hpLevelUp ? (
                      <span className="text-[#c8a84b] text-sm">
                        {m.para}
                      </span>
                    ) : (
                      <input
                        type="number"
                        defaultValue={m.para}
                        onChange={e => {
                          const val = Number(e.target.value);
                          setFichaPreview(prev => {
                            const copia = structuredClone(prev);
                            const partes = m.campo.split('.');
                            if (partes.length === 1) copia[partes[0]] = val;
                            else if (partes.length === 2) copia[partes[0]][partes[1]] = val;
                            else if (partes.length === 3) copia[partes[0]][partes[1]][partes[2]] = val;
                            return copia;
                          });
                        }}
                        className="bg-[#161410] border border-[#c8a84b40] text-[#c8a84b] text-center text-sm w-16 py-1"
                        style={{ ...cinzel, borderRadius: '2px' }}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Features novas */}
        {levelUpDiff.filter(m => m.tipo === 'feature').length > 0 && (
          <div>
            <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-3">NOVAS HABILIDADES</p>
            <div className="flex flex-col gap-2">
              {levelUpDiff.filter(m => m.tipo === 'feature').map((m, i) => (
                <div key={i} className="border border-[#c8a84b20] bg-[#0f0e0c] px-4 py-3">
                  <p style={cinzel} className="text-[#c8a84b] text-xs mb-1">{m.label}</p>
                  {m.descricao && (
                    <p className="text-[#9a8e78] text-xs leading-relaxed font-light">{m.descricao}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recursos novos */}
        {levelUpDiff.filter(m => m.tipo === 'recurso').length > 0 && (
          <div>
            <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-3">NOVOS RECURSOS</p>
            <div className="flex flex-col gap-2">
              {levelUpDiff.filter(m => m.tipo === 'recurso').map((m, i) => (
                <div key={i} className="flex items-center justify-between border border-[#c8a84b20] bg-[#0f0e0c] px-4 py-3">
                  <span style={cinzel} className="text-[#c8a84b] text-xs">{m.label}</span>
                  <span style={cinzel} className="text-[#8a7e68] text-xs">
                    {m.max && `${m.max}×`} {m.recarga && `· ${m.recarga}`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {erroRevisao && (
        <p role="alert" className="px-6 pb-3 text-sm text-red-400">
          {erroRevisao}
        </p>
      )}

      {/* Footer */}
      <div className="px-6 py-4 border-t border-[#c8a84b15] flex gap-3 flex-shrink-0">
        <button
          onClick={() => setModalRevisao(false)}
          disabled={salvando}
          className="flex-1 border border-[#c8a84b20] text-[#8a7e68] text-xs tracking-widest py-2 hover:border-[#c8a84b40] hover:text-[#9a8e78] transition-colors"
          style={{ ...cinzel, borderRadius: '2px' }}>
          Descartar
        </button>
        <button
          onClick={confirmarLevelUp}
          disabled={salvando}
          className="flex-1 bg-[#c8a84b] text-[#0f0e0c] text-xs tracking-widest py-2 font-bold hover:bg-[#e0c060] transition-colors"
          style={{ ...cinzel, borderRadius: '2px' }}>
          Confirmar Level Up ✦
        </button>
      </div>
    </div>
  </div>
)}

{modalArquetipo && createPortal(
  <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 px-4">
    <div className="bg-[#161410] border border-[#c8a84b30] max-w-md w-full" style={{ borderRadius: '2px' }}>
      <div className="modal-anim bg-[#161410] border border-[#c8a84b30] max-w-md w-full" style={{ borderRadius: '2px' }}>
        <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">ESCOLHA SEU ARQUÉTIPO</p>
        <p style={cinzel} className="text-[#8a7e68] text-xs mt-1">
          Nível {pendingLevelUp?.novoNivel} — esta escolha é permanente
        </p>
      </div>
      <div className="px-6 py-4 flex flex-col gap-2 max-h-80 overflow-y-auto">
        {arquetiposDisponiveis.map(arq => (
          <button key={arq}
            onClick={() => setArquetipoSelecionado(arq)}
            className="px-4 py-3 text-xs tracking-widest border text-left transition-all"
            style={{
              ...cinzel,
              borderRadius: '2px',
              borderColor: arquetipoSelecionado === arq ? '#c8a84b' : '#c8a84b20',
              backgroundColor: arquetipoSelecionado === arq ? '#c8a84b15' : 'transparent',
              color: arquetipoSelecionado === arq ? '#c8a84b' : '#6a6050',
            }}>
            {arq}
          </button>
        ))}
      </div>
      <div className="px-6 py-4 border-t border-[#c8a84b15] flex gap-3">
        <button onClick={() => { setModalArquetipo(false); setPendingLevelUp(null); }}
          className="flex-1 border border-[#c8a84b20] text-[#8a7e68] text-xs tracking-widest py-2 hover:border-[#c8a84b40] transition-colors"
          style={{ ...cinzel, borderRadius: '2px' }}>
          Cancelar
        </button>
        <button
          disabled={!arquetipoSelecionado}
          onClick={async () => {
            setModalArquetipo(false);

            if (pendingLevelUp?.retroativo) {
              const multiclasse = Array.isArray(ficha.classes) && ficha.classes.length > 1;
              const classNameAlvo = pendingLevelUp.classNameAlvo;

              let fichaAtualizada;
              if (multiclasse && classNameAlvo) {
                fichaAtualizada = {
                  ...ficha,
                  arquetipos: {
                    ...(ficha.arquetipos || {}),
                    [classNameAlvo]: arquetipoSelecionado
                  }
                };
              } else {
                fichaAtualizada = { ...ficha, arquetipo: arquetipoSelecionado };
              }

              setFicha(fichaAtualizada);
              await api.put(`/characters/${id}`, { data: fichaAtualizada });
              setSucesso(`Arquétipo ${arquetipoSelecionado} salvo!`);
              setTimeout(() => setSucesso(''), 4000);
            } else {
              await fazerLevelUpComClasse(
                pendingLevelUp.novoNivel,
                pendingLevelUp.classNameAlvo,
                arquetipoSelecionado
              );
            }

            setPendingLevelUp(null);
            setArquetipoSelecionado('');
          }}
          className="flex-1 bg-[#c8a84b] text-[#0f0e0c] text-xs tracking-widest py-2 font-bold hover:bg-[#e0c060] transition-colors disabled:opacity-30"
          style={{ ...cinzel, borderRadius: '2px' }}>
          Confirmar →
        </button>
      </div>
    </div>
  </div>,
  document.body
)}

{modalAsi && String(ficha?.ruleset ?? '2014') === '2014' && createPortal(
  <ModalAsi
    aberto={modalAsi}
    atributos={ficha?.atributos || ficha?.attributes || {}}
    pontosGuardados={ficha?.asi_points ?? 0}
    onFechar={() => setModalAsi(false)}
    onConfirmar={confirmarAsi}
  />,
  document.body
)}

        {/* MODAL ESCOLHER CLASSE (Multiclassing) */}
        {showClassLevelUpModal && (
          <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 px-4"
            onClick={() => !upando && setShowClassLevelUpModal(false)}>
            <div className="bg-[#161410] border border-[#c8a84b30] max-w-md w-full"
              style={{ borderRadius: '2px' }}
              onClick={e => e.stopPropagation()}>
              <div className="px-6 py-4 border-b border-[#c8a84b15]">
                <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">QUAL CLASSE SUBIR?</p>
              </div>
              <div className="px-6 py-6 space-y-3">
                {ficha.classes && ficha.classes.map((cls, idx) => (
                  <button key={idx}
                    onClick={() => confirmarLevelUpComClasse(cls.name)}
                    disabled={upando}
                    className="w-full bg-[#0f0e0c] hover:bg-[#1a1814] border border-[#c8a84b30] text-[#e8e0d0] p-4 rounded text-left transition disabled:opacity-50"
                    style={{ borderRadius: '2px' }}>
                    <span style={cinzel} className="font-bold text-[#c8a84b]">{cls.name}</span>
                    <span className="text-[#8a7e68] text-sm float-right">{cls.level} → {cls.level + 1}</span>
                  </button>
                ))}
                <button
                  onClick={() => setShowClassLevelUpModal(false)}
                  disabled={upando}
                  className="w-full border border-[#4a4030] text-[#8a7e68] hover:text-[#9a8e78] p-2 rounded transition disabled:opacity-50"
                  style={{ borderRadius: '2px', ...cinzel }}>
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL HABILIDADE */}
        {modal && (
          <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 px-4"
            onClick={() => { setModal(null); setDescricaoSkill(null); }}>
            <div className="modal-anim bg-[#161410] border border-[#c8a84b30] max-w-lg w-full max-h-[80vh] overflow-y-auto"
              style={{ borderRadius: '2px' }}
              onClick={e => e.stopPropagation()}>
              <div className="px-6 py-4 border-b border-[#c8a84b15] flex items-center justify-between">
                <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">HABILIDADE</p>
                <button onClick={() => { setModal(null); setDescricaoSkill(null); }}
                  className="text-[#8a7e68] hover:text-[#c8a84b] text-xl transition-colors">×</button>
              </div>
              <div className="px-6 py-6">
                {carregandoSkill && (
                  <div className="flex flex-col items-center py-10 gap-4">
                    <div className="w-8 h-8 border border-[#c8a84b40] border-t-[#c8a84b] rounded-full animate-spin" />
                    <p style={cinzel} className="text-[#8a7e68] text-xs tracking-widest">CONSULTANDO A IA...</p>
                  </div>
                )}
                {!carregandoSkill && descricaoSkill && !descricaoSkill.error && (
                  <div className="flex flex-col gap-5">
                    <div>
                      <h2 style={cinzel} className="text-[#f0e8d8] text-xl font-semibold mb-2">
                        {descricaoSkill.name || modal.skill}
                      </h2>
                      {descricaoSkill.type && (
                        <span className="text-xs px-3 py-1 border"
                          style={{
                            ...cinzel, borderRadius: '2px', letterSpacing: '1px',
                            color: tipoColor[descricaoSkill.type] || '#c8a84b',
                            borderColor: `${tipoColor[descricaoSkill.type] || '#c8a84b'}40`,
                            background: `${tipoColor[descricaoSkill.type] || '#c8a84b'}10`,
                          }}>
                          {descricaoSkill.type.toUpperCase()}
                        </span>
                      )}
                    </div>
                    {descricaoSkill.source && (
                      <div>
                        <p style={cinzel} className="text-[#8a7e68] text-xs tracking-[2px] mb-1">ORIGEM</p>
                        <p className="text-[#9a8e78] text-sm font-light">
                          {descricaoSkill.sourceUrl ? (
                            <a
                              href={descricaoSkill.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#c8a84b] hover:underline"
                            >
                              {descricaoSkill.source}
                            </a>
                          ) : descricaoSkill.source}
                        </p>
                      </div>
                    )}
                    {descricaoSkill.description && (
                      <div>
                        <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-2">DESCRIÇÃO</p>
                        <p className="text-[#a09880] text-base leading-relaxed font-light">{descricaoSkill.description}</p>
                      </div>
                    )}
                    {descricaoSkill.mechanics && (
                      <div className="border border-[#c8a84b15] bg-[#0f0e0c] px-4 py-4">
                        <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-2">EM JOGO</p>
                        <p className="text-[#8a8070] text-sm leading-relaxed font-light">{descricaoSkill.mechanics}</p>
                      </div>
                    )}
                  </div>
                )}
                {!carregandoSkill && descricaoSkill?.error && (
                  <p className="text-red-400 text-sm text-center py-8">{descricaoSkill.error}</p>
                )}
              </div>
              <div className="px-6 pb-6">
                <button onClick={() => { setModal(null); setDescricaoSkill(null); }}
                  className="border border-[#c8a84b30] text-[#9a8e78] px-6 py-2 text-xs tracking-widest hover:border-[#c8a84b60] hover:text-[#c8a84b] transition-colors w-full"
                  style={{ ...cinzel, borderRadius: '2px' }}>
                  Fechar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {descricaoSkill?.sourceUrl && descricaoSkill?.name && (
        <Link
          to={{
            pathname: '/compendio',
            search: `?${new URLSearchParams({
              edicao: String(ficha?.ruleset) === '2024' ? '2024' : '2014',
              oraculo: descricaoSkill.name,
            })}`,
          }}
          className="inline-block rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#e1c77c] hover:bg-[#c8a84b15]"
        >
          Perguntar ao Oráculo ↗
        </Link>
      )}

      {abaAtiva === 'downtime' && (
        <div className="border border-[#c8a84b20] bg-[#161410] mb-6 p-6">
          <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-4">O QUE SEU PERSONAGEM FEZ?</p>
          <div className="grid grid-cols-2 gap-2 mb-4">
            {ATIVIDADES_DOWNTIME.map(a => (
              <button key={a} onClick={() => setAtividadeDowntime(a)}
                className={`border px-3 py-2 text-xs capitalize transition-colors ${
                  atividadeDowntime === a ? 'border-[#c8a84b] text-[#c8a84b] bg-[#c8a84b10]' : 'border-[#c8a84b20] text-[#9a8e78]'
                }`}
                style={{ borderRadius: '2px' }}>
                {a}
              </button>
            ))}
          </div>
          <textarea value={focoDowntime} onChange={e => setFocoDowntime(e.target.value)}
            placeholder="Algum detalhe? (opcional — ex: 'treinando com espadas', 'investigando o Vazio')" aria-label="Algum detalhe? (opcional — ex: 'treinando com espadas', 'investigando o Vazio')"
            rows={3}
            className="w-full bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 text-sm mb-4 focus:outline-none focus:border-[#c8a84b50]"
            style={{ borderRadius: '2px' }} />
          <button onClick={enviarDowntime} disabled={!atividadeDowntime || enviandoDowntime}
            className="w-full bg-[#6a8aaa] text-[#0f0e0c] px-5 py-2 text-xs tracking-widest font-bold hover:bg-[#7a9aaa] transition-colors disabled:opacity-30"
            style={{ ...cinzel, borderRadius: '2px' }}>
            {enviandoDowntime ? 'Enviando...' : 'Enviar para o Mestre'}
          </button>
        </div>
      )}

      {modalDowntimeResultado && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-end sm:items-center justify-center z-50 px-4"
          onClick={() => setModalDowntimeResultado(false)}>
          <div className="bg-[#0f0e0c] border border-[#a86aa850] max-w-md w-full p-6 mb-4 sm:mb-0"
            style={{ borderRadius: '2px', boxShadow: '0 0 30px #a86aa820' }}
            onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <p style={cinzel} className="text-[#a86aa8] text-xs tracking-[4px]">🌙 RESULTADO DO DOWNTIME</p>
              <button onClick={() => setModalDowntimeResultado(false)}
                className="text-[#8a7e68] hover:text-[#c8a84b] transition-colors">✕</button>
            </div>
            <div className="flex flex-col gap-3">
              {downtimeResolvidos.map(d => (
                <div key={d.id} className="border border-[#a86aa830] bg-[#161410] p-4">
                  <p style={cinzel} className="text-[#a86aa8] text-xs capitalize mb-1">
                    {d.atividade} {d.status === 'rejeitado' && '(não aconteceu)'}
                  </p>
                  <p className="text-[#e8e0d0] text-sm leading-relaxed italic mb-3">"{d.consequencia_final}"</p>
                  <button onClick={() => marcarDowntimeVisto(d.id)}
                    className="border border-[#a86aa850] text-[#a86aa8] px-3 py-1 text-xs hover:bg-[#a86aa810] transition-colors w-full"
                    style={{ ...cinzel, borderRadius: '2px' }}>
                    ENTENDIDO
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {abaAtiva === 'sessaozero' && <SessaoZeroFicha personagemId={id} />}

      {caixaMundoMudou && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-end sm:items-center justify-center z-50 px-4"
          onClick={() => setCaixaMundoMudou(false)}>
          <div className="bg-[#0f0e0c] border border-[#c8a84b50] max-w-md w-full p-6 mb-4 sm:mb-0"
            style={{ borderRadius: '2px', boxShadow: '0 0 30px #c8a84b20' }}
            onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[4px]">🌎 O MUNDO MUDOU</p>
              <button onClick={() => setCaixaMundoMudou(false)}
                className="text-[#8a7e68] hover:text-[#c8a84b] transition-colors">✕</button>
            </div>
            {changelogNaoLido.length === 0 ? (
              <p className="text-[#8a7e68] text-sm text-center py-4">Nada novo.</p>
            ) : (
              <div className="flex flex-col gap-3">
                {changelogNaoLido.map(item => (
                  <div key={item.id} className="border border-[#c8a84b30] bg-[#161410] p-4">
                    <p className="text-[#e8e0d0] text-sm leading-relaxed whitespace-pre-line mb-3">{item.content}</p>
                    <button onClick={() => marcarChangelogLido(item.id)}
                      className="border border-[#c8a84b50] text-[#c8a84b] px-3 py-1 text-xs hover:bg-[#c8a84b10] transition-colors w-full"
                      style={{ ...cinzel, borderRadius: '2px' }}>
                      ENTENDIDO
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <button onClick={abrirGazeta}
        className="fixed bottom-4 left-4 z-40 border border-[#c8a84b50] bg-[#0f0e0c] text-[#c8a84b] px-3 py-2 text-xs hover:bg-[#c8a84b10] transition-colors"
        style={{ ...cinzel, borderRadius: '2px' }}>
        📰 GAZETA
      </button>

      {modalGazeta && (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-end sm:items-center justify-center z-50 px-4"
          onClick={() => setModalGazeta(false)}>
          <div className="bg-[#0f0e0c] border border-[#c8a84b50] max-w-md w-full max-h-[80vh] overflow-y-auto p-6 mb-4 sm:mb-0"
            style={{ borderRadius: '2px', boxShadow: '0 0 30px #c8a84b20' }}
            onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[4px]">📰 GAZETA</p>
              <button onClick={() => setModalGazeta(false)}
                className="text-[#8a7e68] hover:text-[#c8a84b] transition-colors">✕</button>
            </div>
            {!gazetaAtual ? (
              <p className="text-[#8a7e68] text-sm text-center py-4">Nenhuma edição publicada ainda.</p>
            ) : (
              <>
                <p style={cinzel} className="text-[#9a8e78] text-xs tracking-[2px]">EDIÇÃO Nº {gazetaAtual.edicao}{gazetaAtual.data_mundo ? ` · ${gazetaAtual.data_mundo}` : ''}</p>
                <h3 style={cinzel} className="text-[#e8e0d0] text-lg mb-4">{gazetaAtual.titulo}</h3>
                <div className="flex flex-col gap-3">
                  {(gazetaAtual.noticias || []).map((n, i) => (
                    <div key={i} className="flex items-start gap-2 border-t border-[#c8a84b15] pt-3">
                      <span>{n.icone}</span>
                      <p className="text-[#8a8070] text-sm leading-relaxed">{n.texto}</p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {abaAtiva === 'documentos' && (
        <div className="border border-[#c8a84b20] bg-[#161410] mb-6 p-6">
          <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-4">DOCUMENTOS RECEBIDOS</p>
          {handoutsRecebidos.length === 0 ? (
            <EstadoVazio
              titulo="Nenhum documento recebido ainda"
              texto="Cartas, mapas e outros documentos que o mestre entregar ao seu personagem aparecem aqui."
            />
          ) : (
            <div className="flex flex-col gap-3">
              {handoutsRecebidos.map(h => (
                <div
                  key={h.id}
                  id={`documento-${h.id}`}
                  className={`border bg-[#0f0e0c] p-4 ${
                    documentoDoDiario === h.id ? 'border-[#c8a84b]' : 'border-[#c8a84b15]'
                  }`}
                  style={{ borderRadius: '2px' }}
                >
                  <p style={cinzel} className="text-[#e8e0d0] text-sm mb-2">{h.name}</p>
                  {h.bloqueado ? (
                    <div>
                      <p style={cinzel} className="text-[#b07050] text-xs tracking-[2px] mb-2">🔒 DOCUMENTO TRANCADO</p>
                      {h.cofre_dica && <p className="text-[#9a8e78] text-sm italic mb-3">"{h.cofre_dica}"</p>}
                      <div className="flex gap-2">
                        <input value={respostasCofre[h.id] || ''}
                          onChange={e => setRespostasCofre(prev => ({ ...prev, [h.id]: e.target.value }))}
                          onKeyDown={e => { if (e.key === 'Enter') abrirCofre(h); }}
                          placeholder="Sua resposta..." aria-label="Sua resposta..."
                          className="flex-1 bg-[#161410] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 text-sm focus:outline-none focus:border-[#c8a84b50]"
                          style={{ borderRadius: '2px' }} />
                        <button onClick={() => abrirCofre(h)} disabled={abrindoCofre === h.id}
                          className="border border-[#c8a84b50] text-[#c8a84b] px-4 py-2 text-xs hover:bg-[#c8a84b10] disabled:opacity-30"
                          style={{ ...cinzel, borderRadius: '2px' }}>
                          {abrindoCofre === h.id ? '...' : 'ABRIR'}
                        </button>
                      </div>
                    </div>
                  ) : h.url ? (
                    <img src={h.url} alt={h.name} className="w-full rounded" />
                  ) : (
                    <p className="text-[#a09880] text-sm whitespace-pre-wrap leading-relaxed">{limparTexto(h.text_content)}</p>
                  )}
                  {!h.bloqueado && h.pista && (
                    <Link
                      to={h.pista.tipo === 'npc'
                        ? `/enciclopedia?npc=${encodeURIComponent(h.pista.entidade_id)}`
                        : `/atlas?local=${encodeURIComponent(h.pista.entidade_id)}`}
                      className="mt-3 inline-block text-xs text-[#c8a84b] underline"
                    >
                      {h.pista.tipo === 'npc' ? 'Ver NPC na Enciclopédia' : 'Ver local no Atlas'}
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {abaAtiva === 'diario' && (
        <div className="flex flex-col gap-6 mb-6">
          {!diario ? (
              <p className="text-[#8a7e68] text-sm text-center py-6">
                {erroDiario
                  ? 'Não foi possível carregar o Diário. Saia da aba e abra de novo para tentar.'
                  : 'Carregando…'}
              </p>
            ) : (
            <>
              <div className="border border-[#c8a84b20] bg-[#161410] p-6">
                <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-4">O QUE EU SEI</p>
                {diario.fatos.length === 0 ? (
                  <p className="text-[#8a7e68] text-sm">Nada descoberto ainda.</p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {diario.fatos.map(f => (
                      <p key={f.id} className="text-[#a09880] text-sm leading-relaxed border-l-2 border-[#c8a84b30] pl-3">
                        {f.texto}
                      </p>
                    ))}
                  </div>
                )}
              </div>

              <section className="border border-[#c8a84b20] bg-[#161410] p-6">
                <h2 style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-4">
                  DESCOBERTAS DO GRUPO
                </h2>

                {!(diario.descobertas || []).length ? (
                  <p className="text-[#8a7e68] text-sm">Nenhuma descoberta registrada ainda.</p>
                ) : (
                  <ul className="divide-y divide-[#c8a84b20]">
                    {diario.descobertas.map(item => (
                      <li
                        key={`${item.tipo}:${item.entidade_id}`}
                        className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                      >
                        <div>
                          <p className="text-[#8a7e68] text-xs">Dia {item.dia_total + 1}</p>
                          <p className="text-[#e8e0d0]">
                            {item.tipo === 'npc' ? 'O grupo conheceu ' : 'Lenda descoberta · '}
                            {item.titulo}
                          </p>
                        </div>
                        {(item.tipo === 'npc' || item.local_id) && (
                          <Link
                            to={item.tipo === 'npc'
                              ? `/enciclopedia?npc=${encodeURIComponent(item.entidade_id)}`
                              : `/atlas?local=${encodeURIComponent(item.local_id)}`}
                            className="text-xs text-[#c8a84b] underline"
                          >
                            {item.tipo === 'npc' ? 'Ver na Enciclopédia' : 'Ver no Atlas'}
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {!!diario.rumores_concluidos?.length && (
                <section className="border border-[#c8a84b20] bg-[#161410] p-6">
                  <h2 style={cinzel} className="mb-4 text-xs tracking-[3px] text-[#c8a84b]">
                    RUMORES INVESTIGADOS
                  </h2>

                  <ul className="divide-y divide-[#c8a84b20]">
                    {diario.rumores_concluidos.map(rumor => (
                      <li key={rumor.id} className="space-y-1 py-3 text-sm">
                        <p className="text-xs text-[#9a8e78]">
                          Dia {rumor.conclusao_dia + 1} · {{
                            confirmado: 'Confirmado',
                            desmentido: 'Desmentido',
                            parcial: 'Parcialmente verdadeiro',
                          }[rumor.conclusao_estado]}
                        </p>
                        <p className="whitespace-pre-wrap break-words text-[#e8e0d0]">
                          {rumor.conclusao_texto}
                        </p>
                        <Link to={`/quadro#rumor-${rumor.id}`} className="text-xs text-[#c8a84b] underline">
                          Ver rumor original
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {!!diario.mudancas_mundo?.length && (
                <section className="border border-[#c8a84b20] bg-[#161410] p-6">
                  <h2 style={cinzel} className="mb-4 text-xs tracking-[3px] text-[#c8a84b]">
                    MUDANÇAS NO MUNDO
                  </h2>
                  <ul className="divide-y divide-[#c8a84b20]">
                    {diario.mudancas_mundo.map(item => (
                      <li key={item.id} className="space-y-1 py-3 text-sm">
                        <p className="text-xs text-[#9a8e78]">Dia {item.mudanca_dia + 1}</p>
                        <p className="font-semibold text-[#e8e0d0]">{item.mudanca_titulo}</p>
                        <p className="whitespace-pre-wrap break-words text-[#9a8e78]">
                          {item.mudanca_texto}
                        </p>
                        {item.mudanca_local_id && (
                          <Link to={`/atlas?local=${encodeURIComponent(item.mudanca_local_id)}`}
                            className="text-xs text-[#c8a84b] underline">
                            Ver no Atlas
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <div className="border border-[#c8a84b20] bg-[#161410] p-6">
                <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-4">QUEM EU CONHEÇO</p>
                {diario.npcs.length === 0 ? (
                  <p className="text-[#8a7e68] text-sm">Ninguém ainda.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {diario.npcs.map(n => (
                      <div key={n.id} className="flex items-center gap-3 border border-[#c8a84b15] bg-[#0f0e0c] p-3"
                        style={{ borderRadius: '2px' }}>
                        {n.art_url && (
                          <img src={n.art_url} alt="" className="w-12 h-12 object-cover" style={{ borderRadius: '2px' }} />
                        )}
                        <div>
                          <p style={cinzel} className="text-[#e8e0d0] text-sm">{n.name}</p>
                          <p className="text-[#9a8e78] text-xs">{[n.race, n.occupation].filter(Boolean).join(' · ')}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {handoutsRecebidos.length > 0 && (
                <section className="border border-[#c8a84b20] bg-[#161410] p-6">
                  <h2 style={cinzel} className="mb-3 text-xs tracking-[3px] text-[#c8a84b]">
                    PISTAS RECEBIDAS
                  </h2>

                  <ul className="divide-y divide-[#c8a84b20]">
                    {handoutsRecebidos.map(h => (
                      <li key={h.id} className="py-2">
                        <button
                          type="button"
                          className="text-left text-sm text-[#c8a84b] hover:underline"
                          onClick={() => {
                            setDocumentoDoDiario(h.id);
                            setAbaAtiva('documentos');
                          }}
                        >
                          {h.name}{h.bloqueado ? ' · 🔒 Trancado' : ''}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <div className="border border-[#c8a84b20] bg-[#161410] p-6">
                <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-4">MINHAS ANOTAÇÕES</p>
                <div className="flex flex-col gap-2">
                  {diario.sessoes.length === 0 && (
                    <p className="text-[#8a7e68] text-sm">As sessões aparecem aqui depois que o mestre as encerra.</p>
                  )}
                  {diario.sessoes.map(s => ({ session_number: s.session_number, title: s.title || `Sessão ${s.session_number}` })).map(s => (
                    <div key={s.session_number} className="border border-[#c8a84b15] bg-[#0f0e0c]" style={{ borderRadius: '2px' }}>
                      <button onClick={() => setNotaAberta(notaAberta === s.session_number ? null : s.session_number)}
                        className="w-full flex items-center justify-between px-4 py-3 text-left">
                        <span style={cinzel} className="text-[#e8e0d0] text-sm">
                          {s.session_number > 0 && <span className="text-[#9a8e78] mr-2">#{s.session_number}</span>}
                          {s.title}
                        </span>
                        <span className="text-[#8a7e68] text-xs">
                          {notasDiario[s.session_number] ? '✎ ' : ''}{notaAberta === s.session_number ? '▲' : '▼'}
                        </span>
                      </button>
                      {notaAberta === s.session_number && (
                        <div className="px-4 pb-4">
                          <textarea value={notasDiario[s.session_number] || ''} rows={5}
                            onChange={e => setNotasDiario(prev => ({ ...prev, [s.session_number]: e.target.value }))}
                            placeholder="O que aconteceu, o que você suspeita, perguntas pendentes..." aria-label="O que aconteceu, o que você suspeita, perguntas pendentes..."
                            className="w-full bg-[#161410] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 text-sm mb-2 focus:outline-none focus:border-[#c8a84b50]"
                            style={{ borderRadius: '2px' }} />
                          <button onClick={() => salvarNotaDiario(s.session_number)} disabled={salvandoNota}
                            className="border border-[#c8a84b50] text-[#c8a84b] px-4 py-1 text-xs hover:bg-[#c8a84b10] disabled:opacity-30"
                            style={{ ...cinzel, borderRadius: '2px' }}>
                            {salvandoNota ? 'Salvando...' : 'Salvar'}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Aba WIki */}
      {abaAtiva === 'historico' && <HistoricoFicha characterId={id} />} {!exportandoPDF && <MesaFeed flutuante />}
      <PopupMensagem mensagens={mensagensSecretas} onLida={marcarComoLida} />
      {abaAtiva === 'wiki' && (
        <div className="border border-[#c8a84b20] bg-[#161410] mb-6 p-6">
          {wikiAberta ? (() => {
            const p = wikiPaginas.find(x => x.id === wikiAberta);
            if (!p) return null;
            return (
              <>
                <button onClick={() => setWikiAberta(null)} className="text-[#9a8e78] hover:text-[#c8a84b] text-xs mb-4">← Voltar</button>
                <p style={cinzel} className="text-[#9a8e78] text-xs tracking-[2px]">{p.categoria.toUpperCase()}</p>
                <h3 style={cinzel} className="text-[#e8e0d0] text-lg mb-3">{p.titulo}</h3>
                <TextoWiki texto={p.conteudo} paginas={wikiPaginas} onAbrir={setWikiAberta} />
              </>
            );
          })() : (
          <>
          <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-4">WIKI DA CAMPANHA</p>
          {wikiPaginas.length === 0 ? (
            <EstadoVazio
              titulo="Nenhuma página revelada ainda"
              texto="Quando o mestre revelar páginas da Wiki, elas aparecem aqui."
            />
          ) : (
            <div className="flex flex-col gap-1">
              {wikiPaginas.map(p => (
                <button key={p.id} onClick={() => setWikiAberta(p.id)}
                  className="text-left border border-[#c8a84b15] bg-[#0f0e0c] px-4 py-3 hover:border-[#c8a84b50] transition-colors"
                  style={{ borderRadius: '2px' }}>
                  <span style={cinzel} className="text-[#e8e0d0] text-sm">{p.titulo}</span>
                  <span className="text-[#8a7e68] text-xs ml-2">{p.categoria}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )}
    <CreditoSRD />
    </div>
  );
}
