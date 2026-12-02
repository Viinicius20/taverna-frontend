import { cinzel, crimson } from '../estilos';
import { getCampanhaId } from '../utils/campanha';
import { confirmar } from '../utils/notificar';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import Dados from '../components/Dados';
import { createPortal } from 'react-dom';
import PainelReputacao from "../components/PainelReputacao";
import RolagemRapida from "../components/RolagemRapida";
import { MODELOS } from '../utils/modelos';
import usePolling from '../utils/usePolling';
import { notificar } from '../utils/notificar';
import MesaFeed from '../components/MesaFeed'
import UploadFotoNpc from "../components/UploadFotoNpc";
import FalaNpcModal from "../components/FalaNpcModal";
import CombatenteCard from '../components/combate/CombatenteCard';
import useCombate from '../hooks/useCombate';
import { limparMarkdown } from '../utils/texto';
import ControlesCombate from '../components/combate/ControlesCombate';
import AdicionarMonstro from '../components/combate/AdicionarMonstro';
import AdicionarPersonagens from '../components/combate/AdicionarPersonagens';
import ModalCondicoes from '../components/combate/ModalCondicoes';
import SessaoMestre from '../components/sessao/SessaoMestre';
import CampoLocal from '../components/CampoLocal';
import AbasCartao from '../components/AbasCartao';
import { focarRegistro, registrarUsoDoGancho } from '../utils/ganchosSessaoZero';
import EncontroEditor from '../components/EncontroEditor';
import MecanicaNpc from '../components/MecanicaNpc';
import { normalizarRaridade, ROTULO_RARIDADE } from '../utils/raridade';

const CAMPANHA_ID = getCampanhaId();
const attrLabel = { str: 'FOR', dex: 'DES', con: 'CON', int: 'INT', wis: 'SAB', cha: 'CAR' };
const NIVEIS_SEGREDO = ['🔒 Trancado', '👁️ Pista', '❓ Suspeita', '💡 Descoberta parcial', '🔓 Verdade'];

function RevisarReliquia({ itemId }) {
  const [dados, setDados] = useState(null);
  const [mensagem, setMensagem] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const url = `/magic-items/${itemId}/reliquia`;

  async function carregar() {
    setOcupado(true);
    setMensagem('');
    try {
      const res = await api.get(url);
      setDados(res.data.data);
      if (!res.data.data) setMensagem('Este item não está catalogado como relíquia.');
    } catch {
      setMensagem('Não foi possível carregar a relíquia.');
    } finally {
      setOcupado(false);
    }
  }

  async function salvar() {
    setOcupado(true);
    setMensagem('');
    try {
      const res = await api.patch(url, {
        historia_revelada: dados.historia_revelada,
        registro_revelado: dados.registro_revelado,
        propriedades_reveladas: dados.propriedades_reveladas,
        boatos_aprovados: dados.boatos_aprovados,
      });
      setDados(res.data.data);
      setMensagem('Revisão salva.');
    } catch {
      setMensagem('Não foi possível salvar a revisão.');
    } finally {
      setOcupado(false);
    }
  }

  const alterar = (campo, valor) => setDados(atual => ({ ...atual, [campo]: valor }));
  const botao = 'rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#e1c77c] hover:bg-[#c8a84b15] disabled:opacity-40';

  return (
    <section className="mt-4 border-t border-[#c8a84b20] pt-4 text-sm">
      {!dados ? (
        <button type="button" className={botao} disabled={ocupado} onClick={carregar}>
          Revisar relíquia
        </button>
      ) : (
        <fieldset disabled={ocupado} className="space-y-3">
          <label className="block">
            <input type="checkbox" checked={dados.historia_revelada}
              onChange={e => alterar('historia_revelada', e.target.checked)} />
            {' '}Revelar história
          </label>
          <p>{dados.historia}</p>

          {dados.ultimo_registro && (
            <label className="block">
              <input type="checkbox" checked={dados.registro_revelado}
                onChange={e => alterar('registro_revelado', e.target.checked)} />
              {' '}Revelar último registro · {dados.ultimo_registro}
            </label>
          )}

          {dados.propriedades.map((texto, i) => (
            <label key={i} className="block">
              <input type="checkbox" checked={dados.propriedades_reveladas.includes(i)}
                onChange={e => alterar(
                  'propriedades_reveladas',
                  e.target.checked
                    ? [...dados.propriedades_reveladas, i]
                    : dados.propriedades_reveladas.filter(indice => indice !== i)
                )} />
              {' '}{texto}
            </label>
          ))}

          <ul className="space-y-1 border-t border-[#c8a84b20] pt-3">
            {dados.boatos.map((boato, i) => (
              <li key={i}>
                <strong>{boato.falso ? 'Falso' : 'Verdadeiro'}</strong> · {boato.texto}
              </li>
            ))}
          </ul>

          <label className="block">
            <input type="checkbox" checked={dados.boatos_aprovados}
              onChange={e => alterar('boatos_aprovados', e.target.checked)} />
            {' '}Liberar boatos no sorteio quando a relíquia for revelada ao grupo
          </label>
          <button type="button" className={botao} onClick={salvar}>Salvar revisão</button>
        </fieldset>
      )}
      {mensagem && <p role="status" className="mt-2 text-xs text-[#b5a78e]">{mensagem}</p>}
    </section>
  );
}

export default function Mestre() {
  const navigate = useNavigate();
  const [npcs, setNpcs] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState('');
  const [npcExpandido, setNpcExpandido] = useState(null);
  const [abasNpc, setAbasNpc] = useState({});
  const [mostrarForm, setMostrarForm] = useState(false);
  const [abaForm, setAbaForm] = useState('ia');
  const [descNpc, setDescNpc] = useState('');
  const [sistema, setSistema] = useState('D&D 5e');
  const [pdfFile, setPdfFile] = useState(null);
  const [pdfNome, setPdfNome] = useState('');
  const sistemas = ['D&D 5e', 'Tormenta20', 'Pathfinder 2e', 'Call of Cthulhu', 'Outro'];
  const [notasLocais, setNotasLocais] = useState({});
  const [attrsLocais, setAttrsLocais] = useState({});
  const [novoMonstro, setNovoMonstro] = useState({ nome: '', hp: '', qtd: 1 });
  const [loot, setLoot] = useState(null);
  const [saque, setSaque] = useState(null);
  const [enviandoSaque, setEnviandoSaque] = useState(false);
  const [erroSaque, setErroSaque] = useState('');
  const [avisoSaque, setAvisoSaque] = useState('');
  const geradorLootRef = useRef(null);
  const [gerandoLoot, setGerandoLoot] = useState(false);
  const [lootConfig, setLootConfig] = useState({ nivel_medio: 5, quantidade_mundanos: 4, quantidade_magicos: 1, contexto: '' });
  const [personagens, setPersonagens] = useState([]);
  const [magicItems, setMagicItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [filtroRaridade, setFiltroRaridade] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('');
  const [novoItemNome, setNovoItemNome] = useState('');
  const [criandoItem, setCriandoItem] = useState(false);
  const [itemDetalhes, setItemDetalhes] = useState(null);
  const [novoItemRaridade, setNovoItemRaridade] = useState('');
  const [novoItemReliquia, setNovoItemReliquia] = useState(false);
  const [rulesQuery, setRulesQuery] = useState('');
  const [rulesResult, setRulesResult] = useState(null);
  const [buscandoRegra, setBuscandoRegra] = useState(false);
  const [rulesSistema, setRulesSistema] = useState('D&D 5e');
  const [countdownAtivo, setCountdownAtivo] = useState(false);
  const [countdownFim, setCountdownFim] = useState(null);
  const [countdownDuracao, setCountdownDuracao] = useState(60);
  const [countdownDisplay, setCountdownDisplay] = useState('');
  const [sessoes, setSessoes] = useState([]);
  const [novaSessao, setNovaSessao] = useState({ title: '', summary: '', session_number: 1 });
  const [salvandoSessao, setSalvandoSessao] = useState(false);
  const [sessaoExpandida, setSessaoExpandida] = useState(null);
  const [nomeGerado, setNomeGerado] = useState('');
  const [racaNome, setRacaNome] = useState('Humano');
  const [novoItemIdentificado, setNovoItemIdentificado] = useState(true);
  const [novoItemNomeMisterioso, setNovoItemNomeMisterioso] = useState('');
  const [encounter, setEncounter] = useState(null);
  const [encontrosSalvos, setEncontrosSalvos] = useState([]);
  const [locaisEncontro, setLocaisEncontro] = useState([]);
  const [erroEncontro, setErroEncontro] = useState('');
  const [abrindoEncontro, setAbrindoEncontro] = useState(false);
  const [chaveEditorEncontro, setChaveEditorEncontro] = useState(0);
  const [gerandoEncounter, setGerandoEncounter] = useState(false);
  const [mensagemSecreta, setMensagemSecreta] = useState('');
  const [personagemDestino, setPersonagemDestino] = useState('');
  const [enviandoMensagem, setEnviandoMensagem] = useState(false);
  const [modalSkillNpc, setModalSkillNpc] = useState(null);
  const [modalFalaNpc, setModalFalaNpc] = useState(null);
  const [descricaoSkillNpc, setDescricaoSkillNpc] = useState(null);
  const [carregandoSkillNpc, setCarregandoSkillNpc] = useState(false);
  const [novoItemContexto, setNovoItemContexto] = useState('');
  const [nomeAberto, setNomeAberto] = useState(false);
  const [modalEntregarItem, setModalEntregarItem] = useState(null);
  const [nomeItemEntregar, setNomeItemEntregar] = useState('');
  const [entregandoItem, setEntregandoItem] = useState(false);
  const [abaEntregarItem, setAbaEntregarItem] = useState('digitar'); 
  const [jogadorOrigem, setJogadorOrigem] = useState(null);
  const [itemSelecionado, setItemSelecionado] = useState(null);
  const [sugestoesMonstro, setSugestoesMonstro] = useState([]);
  const [modalGerarArte, setModalGerarArte] = useState(null); 
  const [descricaoArteCustom, setDescricaoArteCustom] = useState('');
  const [gerandoArte, setGerandoArte] = useState(false);
  const [imagemVisualizando, setImagemVisualizando] = useState(null);
  const [deletandoArte, setDeletandoArte] = useState(false);
  const [modalCondicoes, setModalCondicoes] = useState(null); 
  const [modalRevelarSegredo, setModalRevelarSegredo] = useState(null);
  const [novaMemoria, setNovaMemoria] = useState({});
  const [sugestaoNpc, setSugestaoNpc] = useState({});
  const [gerandoSugestao, setGerandoSugestao] = useState(null);
  const [presagios, setPresagios] = useState([]);
  const [novoPresagio, setNovoPresagio] = useState('');
  const [adicionandoPresagio, setAdicionandoPresagio] = useState(false);
  const [drawerAberto, setDrawerAberto] = useState(false);
  const [profecias, setProfecias] = useState([]);
  const [novaProfeciaTexto, setNovaProfeciaTexto] = useState('');
  const [novaProfeciaCondicao, setNovaProfeciaCondicao] = useState('');
  const [adicionandoProfecia, setAdicionandoProfecia] = useState(false);
  const [changelogNaoLido, setChangelogNaoLido] = useState([]);
  const [caixaMundoMudou, setCaixaMundoMudou] = useState(false);
  const [stagesSegredo, setStagesSegredo] = useState(null);
  const [gerandoStages, setGerandoStages] = useState(false);
  const [encounterConfig, setEncounterConfig] = useState({ bioma: 'Floresta', nivel: 5, contexto: '', usar_mundo: true });
  const [consequencias, setConsequencias] = useState([]);
  const [consequenciasProntas, setConsequenciasProntas] = useState([]);
  const [novaConsequencia, setNovaConsequencia] = useState({ gatilho: '', consequencia: '', condicao_tipo: 'manual', condicao_valor: '' });
  const [gerandoConsequencia, setGerandoConsequencia] = useState(false);
  const [criandoConsequencia, setCriandoConsequencia] = useState(false);
  const [flagsDisponiveis, setFlagsDisponiveis] = useState([]);
  const [fatosMundo, setFatosMundo] = useState([]);
  const [novoFato, setNovoFato] = useState({ texto: '', todos_jogadores: false, personagens_que_sabem: [], npcs_que_sabem: [] });
  const [criandoFato, setCriandoFato] = useState(false);
  const [perspectivaFiltro, setPerspectivaFiltro] = useState('todos'); 
  const [params, setParams] = useSearchParams();
  const { state, hash } = useLocation();
  const ganchoNpc = params.get('aba') === 'npcs' ? state?.gancho : undefined;
  const [ganchoNpcEmUso, setGanchoNpcEmUso] = useState(false);
  const processado = useRef(false);
  const [aba, setAba] = useState(params.get('aba') || 'painel');
  const [opcoesEse, setOpcoesEse] = useState([]);
  const [gerandoEse, setGerandoEse] = useState(false);
  const changelogsJaMostrados = useRef(new Set());
  const [abaVozes, setAbaVozes] = useState('sussurros');
  

  const combate = useCombate({
  atalhos: aba === 'painel' || aba === 'sessao',
  campanhaId: CAMPANHA_ID,
});
const {
  combatentes, turnoAtual, combateAtivo, setCombateAtivo,
  proximoTurno, adicionarPersonagem, ordenarIniciativa,
  atualizarCombatente, removerCombatente, resetarCombate,
  toggleCondicao, adicionarMonstros,
} = combate;

  
useEffect(() => {
  api.get(`/fatos-mundo/${CAMPANHA_ID}`).then(res => setFatosMundo(res.data.data || [])).catch(() => setFatosMundo([]));
}, []);

useEffect(() => {
  const abaUrl = params.get('aba');
  if (abaUrl) setAba(abaUrl);
}, [params]);

useEffect(() => {
  setGanchoNpcEmUso(Boolean(ganchoNpc));

  if (ganchoNpc) {
    setDescNpc('');
    setErro('');
    setAbaForm('ia');
    setMostrarForm(true);
  }

  if (params.get('aba') === 'npcs' && hash.startsWith('#npc-')) {
    setNpcExpandido(hash.slice(5));
  }
}, [params, ganchoNpc, hash]);

useEffect(() => {
  const t = setTimeout(() => {
    api.put(`/combat/${CAMPANHA_ID}`, {
      combatentes,
      turno_atual: turnoAtual,
      combate_ativo: combateAtivo,
    }).catch(() => {});
  }, 600);
  return () => clearTimeout(t);
}, [combatentes, turnoAtual, combateAtivo]);

useEffect(() => {
  api.get(`/consequencias/${CAMPANHA_ID}`).then(res => setConsequencias(res.data.data || [])).catch(() => setConsequencias([]));
  api.get(`/consequencias/prontas/${CAMPANHA_ID}`).then(res => setConsequenciasProntas(res.data.data || [])).catch(() => setConsequenciasProntas([]));
  api.get(`/flags/${CAMPANHA_ID}`).then(res => setFlagsDisponiveis(res.data.data || [])).catch(() => setFlagsDisponiveis([]));
}, []);

  useEffect(() => {
    buscarNpcs();
    const notas = localStorage.getItem('taverna-notas-npcs');
    if (notas) setNotasLocais(JSON.parse(notas));
    const attrs = localStorage.getItem('taverna-attrs-npcs');
    if (attrs) setAttrsLocais(JSON.parse(attrs));
  }, []);

  async function buscarNpcs() {
    setCarregando(true);
    try {
      const res = await api.get(`/npcs/${CAMPANHA_ID}`);
      setNpcs(res.data.data || []);
    } catch {
      setNpcs([]);
    }
    setCarregando(false);
  }

async function recarregarNpcsSilencioso() {
  try {
    const res = await api.get(`/npcs/${CAMPANHA_ID}`);
    setNpcs(res.data.data || []);
  } catch {}
}

async function apresentarNpc(npcId, valor) {
  if (!valor) return;
  try {
    await api.post(`/npcs/${npcId}/apresentar`,
      valor === 'todos' ? { todos: true } : { character_ids: [valor] });
    alert('NPC apresentado no diário!');
  } catch { alert('Erro ao apresentar NPC.'); }
}

  async function gerarNpc() {
    if (!descNpc.trim()) return;
    setGerando(true);
    setErro('');
    try {
      const res = await api.post('/npcs', null, {
        params: { campaign_id: CAMPANHA_ID, description: descNpc, system: sistema }
      });
      setNpcs(prev => [{
        id: res.data.id || res.data.saved_id,
        name: res.data.data?.name || 'NPC',
        data: res.data.data
      }, ...prev]);
      const id = res.data.id || res.data.saved_id;
      if (ganchoNpcEmUso && ganchoNpc && id) {
        registrarUsoDoGancho(ganchoNpc, `/mestre?aba=npcs#npc-${id}`);
        setGanchoNpcEmUso(false);
      }
      setDescNpc('');
      setMostrarForm(false);
      setNpcExpandido(res.data.id || res.data.saved_id);
    } catch {
      setErro('Erro ao gerar NPC. Verifique se o backend está rodando.');
    }
    setGerando(false);
  }

  const [modalEnviarPresagio, setModalEnviarPresagio] = useState(null);

async function enviarPresagio(presagioId, characterId) {
  try {
    await api.post(`/presagios/${presagioId}/enviar`, { character_id: characterId });
    setModalEnviarPresagio(null);
    alert('Presságio enviado!');
  } catch {
    alert('Erro ao enviar presságio.');
  }
}

  async function importarPdfNpc() {
    if (!pdfFile) return;
    setGerando(true);
    setErro('');
    try {
      const formData = new FormData();
      formData.append('file', pdfFile);

      const res = await api.post(
        `/upload-pdf-npc?system=${encodeURIComponent(sistema)}&campaign_id=${CAMPANHA_ID}`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );

      const novoNpc = {
        id: res.data.saved_id,
        name: res.data.data?.name || 'NPC importado',
        data: res.data.data,
      };

      setNpcs(prev => [novoNpc, ...prev]);
      setPdfFile(null);
      setPdfNome('');
      setMostrarForm(false);
      setNpcExpandido(res.data.saved_id);
    } catch {
      setErro('Erro ao importar PDF. Verifique se é uma ficha de RPG válida.');
    }
    setGerando(false);
  }

  function selecionarPdf(e) {
    const file = e.target.files[0];
    if (!file) return;
    setPdfFile(file);
    setPdfNome(file.name);
  }

  async function deletarNpc(id) {
    if (!(await confirmar('Tem certeza que deseja deletar este NPC? Essa ação não pode ser desfeita.'))) return;
    try {
      await api.delete(`/npcs/${id}`);
      setNpcs(prev => prev.filter(n => n.id !== id));
      if (npcExpandido === id) setNpcExpandido(null);
    } catch {
      setErro('Erro ao deletar NPC.');
    }
  }

  useEffect(() => {
  buscarPersonagens();
}, []);

async function buscarPersonagens() {
  try {
    const res = await api.get(`/characters`);  
    setPersonagens(res.data.data || []);
  } catch {
    setPersonagens([]);
  }
}

useEffect(() => {
  buscarPresagios();
}, []);

async function buscarPresagios() {
  try {
    const res = await api.get('/presagios');
    setPresagios(res.data.data || []);
  } catch {}
}

function encerrarComSaque() {
  if (gerandoLoot || enviandoSaque) return;

  if (saque) {
    geradorLootRef.current?.scrollIntoView({ behavior: 'smooth' });
    setErroSaque('Finalize ou descarte o saque aberto antes de encerrar outro combate.');
    return;
  }

  const inimigos = [...new Set(
    combatentes.filter(c => c.tipo === 'monstro').map(c => c.nome)
  )].join(', ');

  setLoot(null);
  setErroSaque('');
  setAvisoSaque('');
  setSaque({
    id: crypto.randomUUID(),
    origem: inimigos ? `Saque de combate: ${inimigos}`.slice(0, 160) : 'Saque de combate',
    itens: [],
    moedas: {},
    envio: null,
  });
  setLootConfig(prev => ({
    ...prev,
    contexto: inimigos ? `Saque de um encontro com ${inimigos}` : 'Saque de combate',
  }));

  resetarCombate();
  geradorLootRef.current?.scrollIntoView({ behavior: 'smooth' });
}

async function gerarLoot() {
  if (gerandoLoot || saque?.envio) return;
  setGerandoLoot(true);
  setErroSaque('');
  if (!saque) setLoot(null);

  try {
    const res = await api.post('/loot/generate', lootConfig);
    const resultado = res.data.data;

    if (saque) {
      const mundanos = (resultado.mundanos || [])
        .filter(item => typeof item === 'string' && item.trim())
        .map(item => ({ nome: item.trim().slice(0, 80), quantidade: 1, notas: '' }));

      const magicos = (resultado.magicos || [])
        .filter(item => typeof item?.nome === 'string' && item.nome.trim())
        .map(item => ({
          nome: item.nome.trim().slice(0, 80),
          quantidade: 1,
          notas: [item.raridade, item.descricao].filter(Boolean).join(' · ').slice(0, 300),
        }));

      setSaque(prev => prev && ({
        ...prev,
        itens: [...prev.itens, ...mundanos, ...magicos]
          .slice(0, 30)
          .map(item => ({ ...item, id: item.id || crypto.randomUUID() })),
      }));
    } else {
      setLoot(resultado);
    }
  } catch {
    if (saque) setErroSaque('Não foi possível gerar os itens. Você pode incluí-los manualmente.');
    else setErro('Erro ao gerar loot.');
  } finally {
    setGerandoLoot(false);
  }
}

async function enviarSaqueAoTesouro(e) {
  e.preventDefault();
  if (!saque || enviandoSaque || gerandoLoot) return;

  let dados = saque.envio;
  if (!dados) {
    const itens = saque.itens.map(item => ({
      nome: item.nome.trim(),
      quantidade: Number(item.quantidade),
      notas: item.notas.trim() || null,
    }));
    const moedas = Object.fromEntries(
      Object.entries(saque.moedas).map(([chave, valor]) => [chave, Number(valor) || 0])
    );

    if (!saque.origem.trim() || itens.some(item => !item.nome)) {
      setErroSaque('Preencha a origem do saque e o nome dos itens.');
      return;
    }
    if (!itens.length && !Object.values(moedas).some(valor => valor > 0)) {
      setErroSaque('Inclua pelo menos um item ou uma moeda.');
      return;
    }

    dados = { operacao_id: saque.id, origem: saque.origem.trim(), itens, moedas };
    setSaque(prev => ({ ...prev, envio: dados }));
  }

  setEnviandoSaque(true);
  setErroSaque('');

  try {
    await api.post('/tesouro/saque', dados);
    setSaque(null);
    setAvisoSaque('Saque enviado ao Tesouro do Grupo.');
  } catch (e) {
    const status = e.response?.status;
    const detalhe = e.response?.data?.detail;
    if (status === 400 || status === 422) {
      setSaque(prev => ({ ...prev, envio: null }));
      setErroSaque(typeof detalhe === 'string' ? detalhe : 'Confira os campos do saque.');
    } else {
      setErroSaque('Não deu pra confirmar o envio. Tente novamente com o mesmo saque.');
    }
  } finally {
    setEnviandoSaque(false);
  }
}

async function entregarItem(item, personagemId) {
  try {
    const resChar = await api.get(`/characters/${personagemId}`); 
    const char = resChar.data.data;
    const inventarioAtual = char.data?.inventory || [];
    const nomeItem = typeof item === 'string' ? item : `${item.nome} (${item.raridade})`;
    const novoInventario = [...inventarioAtual, nomeItem];
    await api.put(`/characters/${personagemId}`, {
      data: { ...char.data, inventory: novoInventario }
    });
    setPersonagens(prev => prev.map(p => p.id === personagemId
      ? { ...p, data: { ...p.data, inventory: novoInventario } }
      : p
    ));
    alert(`✅ "${nomeItem}" entregue para ${char.name}!`);
  } catch {
    setErro('Erro ao entregar item.');
  }
}

async function entregarItemModal() {
  if (!nomeItemEntregar.trim()) return;
  setEntregandoItem(true);
  try {
    const p = modalEntregarItem.personagem;
    const inventarioAtual = p.data?.inventory || [];
    const novoInventario = [...inventarioAtual, nomeItemEntregar.trim()];

    await api.put(`/characters/${p.id}`, {
      data: { ...p.data, inventory: novoInventario }
    });

    await api.post('/notify/item', {
      character_id: p.id,
      item_nome: nomeItemEntregar.trim()
    });

    setNomeItemEntregar('');
    setModalEntregarItem(null);
    alert(`Item entregue para ${p.name}!`);
  } catch {
    alert('Erro ao entregar item.');
  }
  setEntregandoItem(false);
}

useEffect(() => {
  buscarMagicItems();
}, []);

async function buscarMagicItems() {
  setLoadingItems(true);
  try {
    const res = await api.get('/magic-items');
    setMagicItems(res.data.data || []);
  } catch {
    setMagicItems([]);
  }
  setLoadingItems(false);
}

async function criarItemHomebrew() {
  if (!novoItemNome.trim()) return;
  setCriandoItem(true);
  try {
    const res = await api.post('/magic-items/homebrew', { 
      name: novoItemNome,
      rarity: novoItemRaridade,
      identificado: novoItemIdentificado,
      nome_misterioso: novoItemNomeMisterioso,
      contexto: novoItemContexto,
      reliquia: novoItemRaridade === 'Lendário' && novoItemReliquia,
    });
    setNovoItemContexto('');
    setMagicItems(prev => [res.data.data, ...prev]);
    setNovoItemNome('');
    setNovoItemRaridade('');
    setNovoItemIdentificado(true);
    setNovoItemNomeMisterioso('');
    setNovoItemReliquia(false);
  } catch {
    setErro('Erro ao criar item mágico.');
  }
  setCriandoItem(false);
}

async function entregarItemMagico(item, personagemId) {
  try {
    const resChar = await api.get(`/characters/${personagemId}`);
    const char = resChar.data.data;
    const inventarioAtual = char.data?.inventory || [];
    const novoItem = {
      name: item.identificado ? item.name : (item.nome_misterioso || 'Item Desconhecido'),
      rarity: item.rarity,
      description: item.identificado ? item.description : null,
      mechanics: item.identificado ? item.mechanics : null,
      identificado: item.identificado,
      nome_misterioso: item.nome_misterioso || null,
      is_magic: true
    };
    const novoInventario = [...inventarioAtual, novoItem];
    await api.put(`/characters/${personagemId}`, {
      data: { ...char.data, inventory: novoInventario }
    });
    alert(`✅ "${novoItem.name}" entregue para ${char.name}!`);
  } catch {
    setErro('Erro ao entregar item.');
  }
}

async function buscarRegra() {
  if (!rulesQuery.trim()) return;
  setBuscandoRegra(true);
  setRulesResult(null);
  try {
    const res = await api.post('/rules/search', { query: rulesQuery, system: rulesSistema });
    setRulesResult(res.data.data);
  } catch {
    setErro('Erro ao buscar regra.');
  }
  setBuscandoRegra(false);
}

const filaNotas = useRef({});
const timerNotas = useRef(null);

const enviarNotas = useCallback(async () => {
  const fila = filaNotas.current;
  filaNotas.current = {};

  for (const [npcId, notas] of Object.entries(fila)) {
    try {
      await api.put(`/npc-notas/${CAMPANHA_ID}/${npcId}`, { notas });
    } catch {
      filaNotas.current[npcId] = { ...notas, ...(filaNotas.current[npcId] || {}) };
      notificar('Erro ao salvar as notas do NPC. Tentando de novo.', 'erro');
      clearTimeout(timerNotas.current);
      timerNotas.current = setTimeout(enviarNotas, 5000);
    }
  }
}, []); 

function editarNotaLocal(id, campo, valor) {
  setNotasLocais(prev => {
    const novas = { ...prev, [`${id}_${campo}`]: valor };
    localStorage.setItem('taverna-notas-npcs', JSON.stringify(novas));   
    return novas;
  });
  filaNotas.current[id] = { ...(filaNotas.current[id] || {}), [campo]: valor };
  clearTimeout(timerNotas.current);
  timerNotas.current = setTimeout(enviarNotas, 800);
}

useEffect(() => {
  const achatar = mapa => {
    const plano = {};
    for (const [npcId, campos] of Object.entries(mapa || {})) {
      for (const [campo, valor] of Object.entries(campos || {})) plano[`${npcId}_${campo}`] = valor;
    }
    return plano;
  };

  async function sincronizar() {
    try {
      let res;
      if (localStorage.getItem('taverna-notas-migradas') === '1') {
        res = await api.get(`/npc-notas/${CAMPANHA_ID}`);
      } else {
        const local = JSON.parse(localStorage.getItem('taverna-notas-npcs') || '{}');
        res = await api.post(`/npc-notas/${CAMPANHA_ID}/migrar`, { notas: local });
        localStorage.setItem('taverna-notas-migradas', '1');
      }
      setNotasLocais(prev => ({ ...prev, ...achatar(res.data.data) }));
    } catch { /* sem servidor: segue com as notas do navegador */ }
  }
  sincronizar();
}, []);

useEffect(() => {
  const salvarAoSair = () => {
    if (Object.keys(filaNotas.current).length) enviarNotas();
  };

  window.addEventListener('pagehide', salvarAoSair);

  return () => {
    window.removeEventListener('pagehide', salvarAoSair);
    salvarAoSair();
  };
}, [enviarNotas]);

  function getNota(id, campo, fallback = '') {
    return notasLocais[`${id}_${campo}`] ?? fallback;
  }

  function editarAttrLocal(npcId, attr, valor) {
    const novos = { ...attrsLocais, [`${npcId}_${attr}`]: Number(valor) };
    setAttrsLocais(novos);
    localStorage.setItem('taverna-attrs-npcs', JSON.stringify(novos));
  }

  function getAttr(npcId, attr, fallback) {
    return attrsLocais[`${npcId}_${attr}`] !== undefined ? attrsLocais[`${npcId}_${attr}`] : fallback;
  }

function adicionarMonstro() {
  if (!novoMonstro.nome.trim() || !novoMonstro.hp) return;
  adicionarMonstros({
    nome: novoMonstro.nome.trim(),
    hp: novoMonstro.hp,
    qtd: novoMonstro.qtd,
  });
  setNovoMonstro({ nome: '', hp: '', qtd: 1 });
}

useEffect(() => {
  if (!countdownAtivo || !countdownFim) return;
  const interval = setInterval(() => {
    const agora = new Date();
    const fim = new Date(countdownFim);
    const diff = Math.max(0, Math.floor((fim - agora) / 1000));
    const min = Math.floor(diff / 60);
    const seg = diff % 60;
    setCountdownDisplay(`${min}:${seg.toString().padStart(2, '0')}`);
    if (diff === 0) {
      setCountdownAtivo(false);
      clearInterval(interval);
    }
  }, 1000);
  return () => clearInterval(interval);
}, [countdownAtivo, countdownFim]);

async function ativarCountdown() {
  try {
    await api.post(`/session-state/${CAMPANHA_ID}/countdown?active=true&duration=${countdownDuracao}`);
    const fim = new Date(Date.now() + countdownDuracao * 1000).toISOString();
    setCountdownFim(fim);
    setCountdownAtivo(true);
  } catch {
    setErro('Erro ao ativar countdown.');
  }
}

async function pararCountdown() {
  try {
    await api.post(`/session-state/${CAMPANHA_ID}/countdown?active=false`);
    setCountdownAtivo(false);
    setCountdownFim(null);
    setCountdownDisplay('');
  } catch {
    setErro('Erro ao parar countdown.');
  }
}

useEffect(() => {
  buscarSessoes();
}, []);

async function buscarSessoes() {
  try {
    const res = await api.get(`/sessions/${CAMPANHA_ID}`);
    setSessoes(res.data.data || []);
  } catch {
    setSessoes([]);
  }
}

async function criarSessao() {
  if (!novaSessao.title.trim()) return;
  setSalvandoSessao(true);
  try {
    const res = await api.post('/sessions', { ...novaSessao, campaign_id: CAMPANHA_ID });
    setSessoes(prev => [res.data.data, ...prev]);
    setNovaSessao({ title: '', summary: '', session_number: novaSessao.session_number + 1 });
  } catch {
    setErro('Erro ao salvar sessão.');
  }
  setSalvandoSessao(false);
}

async function deletarSessao(id) {
  if (!(await confirmar('Deletar esta sessão?'))) return;
  try {
    await api.delete(`/sessions/${id}`);
    setSessoes(prev => prev.filter(s => s.id !== id));
  } catch {
    setErro('Erro ao deletar sessão.');
  }
}

const encontroDaUrl = params.get('encontro');

useEffect(() => {
  let ativo = true;

  Promise.all([
    api.get('/encontros-preparados'),
    api.get(`/locations/${CAMPANHA_ID}`),
  ]).then(([encontros, locais]) => {
    if (!ativo) return;
    setEncontrosSalvos(encontros.data.data || []);
    setLocaisEncontro(locais.data.data || []);
  }).catch(() => {
    if (ativo) setErroEncontro('Não foi possível carregar os encontros e os locais.');
  });

  return () => { ativo = false; };
}, []);

useEffect(() => {
  if (!encontroDaUrl) return;
  let ativo = true;
  setAba('painel');
  setAbrindoEncontro(true);
  setErroEncontro('');

  api.get(`/encontros-preparados/${encontroDaUrl}`)
    .then(res => {
      if (!ativo) return;
      setEncounter(res.data.data);
      setChaveEditorEncontro(chave => chave + 1);
    })
    .catch(() => {
      if (ativo) setErroEncontro('Não foi possível abrir o encontro salvo.');
    })
    .finally(() => {
      if (ativo) setAbrindoEncontro(false);
    });

  return () => { ativo = false; };
}, [encontroDaUrl]);

useEffect(() => {
  if (!encontroDaUrl || !encounter) return;
  document.getElementById('encontros-preparados')?.scrollIntoView({ block: 'start' });
}, [encontroDaUrl, encounter]);

function abrirEditorEncontro(dados) {
  setEncounter(dados);
  setChaveEditorEncontro(chave => chave + 1);
  setErroEncontro('');
}

async function gerarEncounter() {
  if (gerandoEncounter || abrindoEncontro) return;
  setGerandoEncounter(true);
  setErroEncontro('');
  try {
    const res = await api.post('/encounter/generate', encounterConfig);
    abrirEditorEncontro(res.data.data);
  } catch {
    setErroEncontro('Erro ao gerar encontro.');
  } finally {
    setGerandoEncounter(false);
  }
}

async function abrirEncontroSalvo(id) {
  if (!id || abrindoEncontro || gerandoEncounter) return;
  setAbrindoEncontro(true);
  setErroEncontro('');

  try {
    const res = await api.get(`/encontros-preparados/${id}`);
    abrirEditorEncontro(res.data.data);
  } catch {
    setErroEncontro('Não foi possível abrir o encontro salvo.');
  } finally {
    setAbrindoEncontro(false);
  }
}

function atualizarListaEncontros(salvo) {
  const resumo = { id: salvo.id, titulo: salvo.titulo, local_id: salvo.local_id };
  setEncontrosSalvos(prev => [resumo, ...prev.filter(e => e.id !== salvo.id)]);
}

function carregarEncontroNoCombate(dados) {
  if (combateAtivo || combatentes.some(c => c.tipo === 'monstro')) return;

  dados.inimigos.forEach(item => {
    adicionarMonstros({
      nome: item.nome,
      hp: item.hp,
      qtd: item.quantidade,
      dex: item.dex,
    });
  });
  document.getElementById('painel-combate')?.scrollIntoView({ block: 'start' });
}

async function enviarMensagemSecreta() {
  if (!mensagemSecreta.trim() || !personagemDestino) return;
  setEnviandoMensagem(true);
  try {
    await api.post('/secret-messages', {
      campaign_id: CAMPANHA_ID,
      character_id: personagemDestino,
      message: mensagemSecreta
    });
    setMensagemSecreta('');
    setPersonagemDestino('');
    alert('✅ Mensagem enviada!');
  } catch {
    setErro('Erro ao enviar mensagem.');
  }
  setEnviandoMensagem(false);
}

async function abrirSkillNpc(skill, npcData) {
  const skillName = typeof skill === 'string' ? skill : skill?.name;
  const descricaoLocal = typeof skill === 'object' ? skill?.description : null;

  setModalSkillNpc(skillName);
  setDescricaoSkillNpc(null);

  if (descricaoLocal) {
    setDescricaoSkillNpc({ description: descricaoLocal, type: 'ação' });
    setCarregandoSkillNpc(false);
    return;
  }

  setCarregandoSkillNpc(true);
  try {
    const context = `${npcData?.race || ''} ${npcData?.class || ''} nível ${npcData?.level || 1}`;
    const res = await api.get(`/skill-description/${encodeURIComponent(skillName)}`, {
      params: { system: sistema, character_context: context }
    });
    setDescricaoSkillNpc(res.data.data);
  } catch {
    setDescricaoSkillNpc({ error: 'Não foi possível carregar a descrição.' });
  }
  setCarregandoSkillNpc(false);
}
async function confirmarGerarArte() {
  setGerandoArte(true);
  try {
    const res = await api.post('/gerar-arte', {
      tipo: modalGerarArte.tipo,
      id: modalGerarArte.id,
      descricao_customizada: descricaoArteCustom
    });

    if (modalGerarArte.tipo === 'npc') {
      setNpcs(prev => prev.map(n => 
        n.id === modalGerarArte.id 
          ? { ...n, data: { ...n.data, art_url: res.data.art_url } } 
          : n
      ));
    } else {
      setMagicItems(prev => prev.map(i => 
        i.id === modalGerarArte.id 
          ? { ...i, art_url: res.data.art_url } 
          : i
      ));
    }

    setModalGerarArte(null);
    setDescricaoArteCustom('');
  } catch {
    alert('Erro ao gerar arte.');
  }
  setGerandoArte(false);
}

async function deletarArte(tipo, id) {
  if (!(await confirmar('Deletar esta imagem?'))) return;
  setDeletandoArte(true);
  try {
    await api.post('/deletar-arte', { tipo, id });
    if (tipo === 'npc') {
      setNpcs(prev => prev.map(n => n.id === id ? { ...n, data: { ...n.data, art_url: undefined } } : n));
    } else {
      setMagicItems(prev => prev.map(i => i.id === id ? { ...i, art_url: undefined } : i));
    }
    setImagemVisualizando(null);
  } catch {
    alert('Erro ao deletar imagem.');
  }
  setDeletandoArte(false);
}

function gerarNome() {
  const nomes = {
    'Humano': ['Aldric', 'Maren', 'Jovan', 'Sera', 'Edric', 'Lila', 'Torvin', 'Cass', 'Bran', 'Deva'],
    'Elfo': ['Aerith', 'Sylvan', 'Elowen', 'Thalion', 'Niriel', 'Caladwen', 'Fenris', 'Aerin', 'Lyara', 'Silvanos'],
    'Anão': ['Dolgrin', 'Bofri', 'Thora', 'Grimka', 'Baldur', 'Hilda', 'Torvak', 'Morda', 'Brundar', 'Helga'],
    'Halfling': ['Merric', 'Pip', 'Rosie', 'Tobias', 'Calla', 'Bando', 'Nora', 'Filbo', 'Lila', 'Samwell'],
    'Gnomo': ['Fizwick', 'Tinkle', 'Zippi', 'Wrendle', 'Cogsworth', 'Nix', 'Bimble', 'Fizzle', 'Sprocket', 'Glim'],
    'Meio-Orc': ['Groth', 'Varka', 'Muzgash', 'Ragna', 'Thok', 'Ursa', 'Krug', 'Mira', 'Droga', 'Yeva'],
    'Tiefling': ['Xanathos', 'Zariel', 'Melech', 'Riven', 'Kallista', 'Malachar', 'Seraphel', 'Damek', 'Lilith', 'Pyre'],
    'Draconato': ['Arjhan', 'Balasar', 'Bharash', 'Ghesh', 'Heskan', 'Kriv', 'Patrin', 'Rhogar', 'Shedinn', 'Torinn'],
  };
  const lista = nomes[racaNome] || nomes['Humano'];
  const nome = lista[Math.floor(Math.random() * lista.length)];
  setNomeGerado(nome);
}

async function adicionarMemoria(npcId) {
  const evento = novaMemoria[npcId];
  if (!evento?.trim()) return;
  try {
    const res = await api.post('/npcs/memoria', { npc_id: npcId, evento });
    setNpcs(prev => prev.map(n => n.id === npcId ? { ...n, data: { ...n.data, memoria: res.data.data } } : n));
    setNovaMemoria(prev => ({ ...prev, [npcId]: '' }));
  } catch {
    alert('Erro ao adicionar memória.');
  }
}

async function pedirSugestao(npcId) {
  setGerandoSugestao(npcId);
  try {
    const res = await api.post('/npcs/sugerir-acao', {
      npc_id: npcId,
      mood: getNota(npcId, 'mood') || 'neutro',
    });
    setSugestaoNpc(prev => ({ ...prev, [npcId]: res.data.data }));
  } catch {
    alert('Erro ao gerar sugestão.');
  }
  setGerandoSugestao(null);
}

async function removerMemoria(npcId, index) {
  try {
    const res = await api.post('/npcs/memoria/remover', { npc_id: npcId, index });
    setNpcs(prev => prev.map(n => n.id === npcId ? { ...n, data: { ...n.data, memoria: res.data.data } } : n));
  } catch {
    alert('Erro ao remover memória.');
  }
}

usePolling(async () => {
  try {
    const res = await api.get(`/world-changelog/${CAMPANHA_ID}/nao-lido-mestre`);
    const naoLidos = res.data.data || [];
    setChangelogNaoLido(naoLidos);
    const temNovo = naoLidos.some(c => !changelogsJaMostrados.current.has(c.id));
    if (temNovo) {
      naoLidos.forEach(c => changelogsJaMostrados.current.add(c.id));
      setCaixaMundoMudou(true);
    }
  } catch {}
}, 15000);

  async function marcarChangelogLido(id) {
    try {
      await api.post(`/world-changelog/${id}/marcar-lido-mestre`);
      setChangelogNaoLido(prev => prev.filter(c => c.id !== id));
    } catch {}
  }

useEffect(() => {
  if (!modalRevelarSegredo) { setStagesSegredo(null); return; }
  api.get(`/secret-stages/${CAMPANHA_ID}/${modalRevelarSegredo.npc.id}`)
    .then(res => setStagesSegredo(res.data.data))
    .catch(() => setStagesSegredo(null));
}, [modalRevelarSegredo]);

async function gerarStages() {
  const npc = modalRevelarSegredo.npc;
  setGerandoStages(true);
  try {
    const gen = await api.post('/secret-stages/gerar', { npc_name: npc.name, secret: getNota(npc.id, 'secret') });
    const res = await api.post('/secret-stages', { campaign_id: CAMPANHA_ID, npc_id: npc.id, stages: gen.data.data });
    setStagesSegredo(res.data.data);
  } catch { alert('Erro ao gerar estágios.'); }
  setGerandoStages(false);
}

async function avancarSegredo(characterIds) {
  const npc = modalRevelarSegredo.npc;
  try {
    const res = await api.post(`/secret-stages/${stagesSegredo.id}/avancar`, {
      npc_name: npc.name, secret: getNota(npc.id, 'secret')
    });
    for (const cid of characterIds) {
      await api.post('/secret-messages', {
        campaign_id: CAMPANHA_ID, character_id: cid, message: res.data.message
      });
    }
    setStagesSegredo(prev => ({ ...prev, nivel_revelado: res.data.nivel_revelado }));
  } catch { alert('Erro ao revelar.'); }
}

const LISTA_CONDICOES = [
  { label: 'Caído', cor: '#8a2020' },
  { label: 'Envenenado', cor: '#4a8a20' },
  { label: 'Paralisado', cor: '#8a6020' },
  { label: 'Enfeitiçado', cor: '#a86aa8' },
  { label: 'Amedrontado', cor: '#6a4020' },
  { label: 'Atordoado', cor: '#6a8aaa' },
  { label: 'Invisível', cor: '#6a6a6a' },
  { label: 'Surdo', cor: '#4a4030' },
  { label: 'Cego', cor: '#303030' },
  { label: 'Incapacitado', cor: '#8a2050' },
  { label: 'Petrificado', cor: '#607060' },
  { label: 'Inconsciente', cor: '#202020' },
];

const menuItemsMestre = [
  { label: 'Bestiário', rota: '/mestre/bestiario' },
  { label: 'Galeria', rota: '/galeria' },
  { label: 'Campanhas', rota: '/campanhas' },
  { label: 'Facções', rota: '/faccoes' },
  { label: 'Narração', rota: '/mestre/descricao' },
  { label: 'Locais', rota: '/locais' },
  { label: 'Mundo Vivo', rota: '/mundo-vivo' },
  { label: 'Wiki', rota: '/wiki' },
  { label: 'Arquivo Secreto', rota: '/arquivo-mestre' },
  { label: 'Mistérios', rota: '/misterios' },
  { label: 'Vínculos', rota: '/relacoes' },
  { label: 'Sessão zero', rota: '/sessao-zero' },
  { label: 'Modo Sessão', rota: '/mestre?aba=sessao' },
  { label: 'Lendas e Boatos', rota: '/lendas' },
];

const HUMORES = [
  { id: 'neutro', emoji: '😐', label: 'Neutro' },
  { id: 'hostil', emoji: '😠', label: 'Irritado' },
  { id: 'assustado', emoji: '😨', label: 'Assustado' },
  { id: 'amigavel', emoji: '😄', label: 'Animado' },
  { id: 'manipulador', emoji: '😈', label: 'Manipulador' },
  { id: 'triste', emoji: '😢', label: 'Triste' },
  { id: 'curioso', emoji: '🧐', label: 'Curioso' },
];

useEffect(() => {
  buscarProfecias();
}, []);

async function buscarProfecias() {
  try {
    const res = await api.get(`/prophecies/${CAMPANHA_ID}`);
    setProfecias(res.data.data || []);
  } catch {}
}

async function gerarConsequenciaIA() {
  if (!novaConsequencia.gatilho.trim()) return;
  setGerandoConsequencia(true);
  try {
    const res = await api.post('/consequencias/gerar', { gatilho: novaConsequencia.gatilho });
    setNovaConsequencia(prev => ({ ...prev, consequencia: res.data.data }));
  } catch { alert('Erro ao gerar consequência.'); }
  setGerandoConsequencia(false);
}

async function sugerirEse() {
  if (!novaConsequencia.gatilho.trim()) return;
  setGerandoEse(true);
  try {
    const res = await api.post('/consequencias/sugerir', { gatilho: novaConsequencia.gatilho });
    setOpcoesEse(res.data.data || []);
  } catch { alert('Erro ao gerar opções.'); }
  setGerandoEse(false);
}

function escolherEse(texto) {
  setNovaConsequencia(prev => ({ ...prev, consequencia: texto }));
  setOpcoesEse([]);
}

async function criarConsequencia() {
  if (!novaConsequencia.gatilho.trim() || !novaConsequencia.consequencia.trim()) return;
  setCriandoConsequencia(true);
  try {
    const res = await api.post('/consequencias', { campaign_id: CAMPANHA_ID, ...novaConsequencia });
    setConsequencias(prev => [res.data.data, ...prev]);
    setNovaConsequencia({ gatilho: '', consequencia: '', condicao_tipo: 'manual', condicao_valor: '' });
  } catch { alert('Erro ao criar.'); }
  setCriandoConsequencia(false);
}

function aplicarModeloNpc(m) {
  setDescNpc(m.descricao);
  setAbaForm('ia');
  setMostrarForm(true);
}

function aplicarModeloEncontro(m) {
  setEncounterConfig(p => ({ ...p, bioma: m.bioma, contexto: m.contexto }));
}

async function revelarConsequencia(id, paraTodos) {
  try {
    await api.post(`/consequencias/${id}/revelar`, {
      enviar_sussurro: paraTodos,
      personagem_ids: paraTodos ? personagens.map(p => p.id) : [],
    });
    setConsequencias(prev => prev.map(c => c.id === id ? { ...c, status: 'revelada' } : c));
    setConsequenciasProntas(prev => prev.filter(c => c.id !== id));
  } catch { alert('Erro ao revelar.'); }
}

async function deletarConsequencia(id) {
  if (!(await confirmar('Apagar esta consequência?'))) return;
  try {
    await api.delete(`/consequencias/${id}`);
    setConsequencias(prev => prev.filter(c => c.id !== id));
    setConsequenciasProntas(prev => prev.filter(c => c.id !== id));
  } catch { alert('Erro ao apagar.'); }
}

async function criarFatoMundo() {
  if (!novoFato.texto.trim()) return;
  setCriandoFato(true);
  try {
    const res = await api.post('/fatos-mundo', { campaign_id: CAMPANHA_ID, ...novoFato });
    setFatosMundo(prev => [res.data.data, ...prev]);
    setNovoFato({ texto: '', todos_jogadores: false, personagens_que_sabem: [], npcs_que_sabem: [] });
  } catch { alert('Erro ao criar fato.'); }
  setCriandoFato(false);
}

function toggleSabedor(lista, id) {
  return lista.includes(id) ? lista.filter(x => x !== id) : [...lista, id];
}

async function deletarFatoMundo(id) {
  if (!(await confirmar('Apagar este fato?'))) return;
  try {
    await api.delete(`/fatos-mundo/${id}`);
    setFatosMundo(prev => prev.filter(f => f.id !== id));
  } catch { alert('Erro ao apagar.'); }
}

function fatoVisivelNaPerspectiva(f) {
  if (perspectivaFiltro === 'todos') return true;
  if (perspectivaFiltro.startsWith('char:')) {
    const cid = perspectivaFiltro.slice(5);
    return f.todos_jogadores || (f.personagens_que_sabem || []).includes(cid);
  }
  if (perspectivaFiltro.startsWith('npc:')) {
    const nid = perspectivaFiltro.slice(4);
    return (f.npcs_que_sabem || []).includes(nid);
  }
  return true;
}

async function revelarConsequenciaIndividual(id, personagemId) {
  try {
    await api.post(`/consequencias/${id}/revelar`, {
      enviar_sussurro: true,
      personagem_ids: [personagemId],
    });
    setConsequencias(prev => prev.map(c => c.id === id ? { ...c, status: 'revelada' } : c));
    setConsequenciasProntas(prev => prev.filter(c => c.id !== id));
  } catch { alert('Erro ao revelar.'); }
}

useEffect(() => {
  const nome = params.get("addMonster");
  if (!nome) { processado.current = false; return; }
  if (processado.current) return;
  processado.current = true;

  const num = (k, padrao, min, max) =>
    Math.min(max, Math.max(min, Number(params.get(k)) || padrao));

  adicionarMonstros({
    nome,
    hp: num("hp", 1, 1, 9999),
    dex: num("dex", 10, 1, 30),
    qtd: num("qtd", 1, 1, 20),
  });
  setParams({}, { replace: true });
}, [params, setParams, adicionarMonstros]);

  return (
    <div className="min-h-screen bg-[#0f0e0c] text-[#e8e0d0] page-fade" style={crimson}>

      <nav className="flex items-center justify-between px-8 py-4 border-b border-[#c8a84b20]">
  <span style={cinzel} className="text-[#c8a84b] text-lg tracking-widest font-bold cursor-pointer"
    onClick={() => navigate('/')}>⚔ TAVERNA</span>
  <div className="flex gap-4 items-center">
    <button onClick={() => navigate('/')}
      className="text-[#9a8e78] text-sm hover:text-[#c8a84b] transition-colors" style={cinzel}>
      ← Voltar
    </button>
    <button onClick={() => { setMostrarForm(f => !f); setErro(''); }}
      className="bg-[#c8a84b] text-[#0f0e0c] px-5 py-2 text-xs tracking-widest font-bold hover:bg-[#e0c060] transition-colors"
      style={{ ...cinzel, borderRadius: '2px' }}>
      + Novo NPC
    </button>
    <button onClick={() => setDrawerAberto(true)}
      className="text-[#a09880] hover:text-[#c8a84b] transition-colors p-2">
      <div className="flex flex-col gap-1.5">
        <span className="block w-5 h-px bg-current" />
        <span className="block w-5 h-px bg-current" />
        <span className="block w-5 h-px bg-current" />
      </div>
    </button>
  </div>
</nav>

      <div className="max-w-5xl mx-auto px-8 py-12">

        <div className="flex items-start justify-between mb-2">
          <div>
            <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[4px] mb-2 opacity-70">ÁREA RESTRITA</p>
            <h1 style={cinzel} className="text-3xl text-[#f0e8d8] font-bold mb-2">Área do Mestre</h1>
            <p className="text-[#7a7060] font-light">Informações secretas visíveis apenas para você.</p>
          </div>
          <div className="border border-[#c8a84b20] bg-[#c8a84b08] px-4 py-2 text-right">
            <p style={cinzel} className="text-[#c8a84b] text-xs tracking-widest">🔒 PRIVADO</p>
            <p className="text-[#8a7e68] text-xs mt-0.5 font-light">Jogadores não veem esta área</p>
          </div>
        </div>

        <div className="flex gap-1 border-b border-[#c8a84b20] mb-6 overflow-x-auto scroll-tema">
        {[
          { id: 'painel', label: 'Painel' },
          { id: 'npcs', label: `NPCs (${npcs.length})` },
        ].map(a => (
          <button key={a.id} onClick={() => setAba(a.id)}
            style={cinzel}
            className={`px-4 py-3 text-xs tracking-[2px] uppercase whitespace-nowrap border-b-2 transition-colors ${
              aba === a.id ? 'border-[#c8a84b] text-[#c8a84b]' : 'border-transparent text-[#8a7e68] hover:text-[#a09880]'
            }`}>
            {a.label}
          </button>
        ))}
      </div>

        {/* DRAWER */}
        {drawerAberto && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <div className="absolute inset-0 bg-black bg-opacity-60"
              onClick={() => setDrawerAberto(false)} />
            <div className="relative w-72 bg-[#0f0e0c] border-l border-[#c8a84b20] h-full flex flex-col"
              style={{ animation: 'slideIn 0.2s ease' }}>
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#c8a84b20]">
                <span style={cinzel} className="text-[#c8a84b] text-sm tracking-widest">⚔ FERRAMENTAS</span>
                <button onClick={() => setDrawerAberto(false)}
                  className="text-[#8a7e68] hover:text-[#c8a84b] text-xl transition-colors">✕</button>
              </div>

              <div className="flex-1 overflow-y-auto py-4">
                {menuItemsMestre.map(({ label, rota }) => (
                  <button key={label}
                    onClick={() => { navigate(rota); setDrawerAberto(false); }}
                    className="w-full text-left px-6 py-3 text-sm hover:bg-[#161410] transition-colors flex items-center justify-between group"
                    style={cinzel}>
                    <span className="text-[#a09880] group-hover:text-[#c8a84b] transition-colors">
                      {label}
                    </span>
                    <span className="text-[#8a7e68] group-hover:text-[#c8a84b] transition-colors text-xs">→</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* FORM NOVO NPC */}
        {aba === 'npcs' && (
          <>
        {mostrarForm && (
          <div className="border border-[#c8a84b30] bg-[#161410] mb-8">
            <div className="px-6 py-4 border-b border-[#c8a84b15] flex items-center justify-between">
              <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">NOVO NPC</p>
              <button onClick={() => setMostrarForm(false)}
                className="text-[#8a7e68] hover:text-[#c8a84b] text-xl transition-colors">×</button>
            </div>

            <div className="flex gap-px border-b border-[#c8a84b15]">
              {[{ id: 'ia', label: '✦ Gerar com IA' }, { id: 'pdf', label: '◈ Importar PDF' }].map(({ id, label }) => (
                <button key={id} onClick={() => { setAbaForm(id); setErro(''); }}
                  className="px-6 py-3 text-xs tracking-widest transition-colors"
                  style={{ ...cinzel, background: abaForm === id ? '#c8a84b' : 'transparent', color: abaForm === id ? '#0f0e0c' : '#8a7e68' }}>
                  {label}
                </button>
              ))}
            </div>

            <div className="p-6 flex flex-col gap-4">
              <div>
                <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] block mb-2">SISTEMA</label>
                <select value={sistema} onChange={e => setSistema(e.target.value)}
                  className="bg-[#0f0e0c] border border-[#c8a84b30] text-[#e8e0d0] px-4 py-3 w-full focus:outline-none focus:border-[#c8a84b60]"
                  style={{ ...cinzel, fontSize: '0.85rem', borderRadius: '2px' }}>
                  {sistemas.map(s => <option key={s}>{s}</option>)}
                </select>
              </div>

              {abaForm === 'ia' && (
                <>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {MODELOS.npc.map(m => (
                      <button key={m.id} onClick={() => aplicarModeloNpc(m)}
                        className="border border-[#c8a84b30] text-[#c8a84b] px-3 py-1 text-xs hover:bg-[#c8a84b10] transition-colors"
                        style={{ ...cinzel, borderRadius: '2px' }}>
                        {m.emoji} {m.label}
                      </button>
                    ))}
                  </div>
                  <div>
                    <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] block mb-2">DESCRIÇÃO DO NPC</label>
                    <textarea value={descNpc} onChange={e => setDescNpc(e.target.value)}
                      placeholder="Ex: taberneiro anão idoso que esconde um passado como assassino, desconfiado de estranhos..." aria-label="Ex: taberneiro anão idoso que esconde um passado como assassino, desconfiado de estranhos..."
                      rows={3}
                      className="bg-[#0f0e0c] border border-[#c8a84b30] text-[#e8e0d0] px-4 py-3 w-full focus:outline-none focus:border-[#c8a84b60] resize-none placeholder-[#3a3528]"
                      style={{ fontSize: '1rem', borderRadius: '2px', lineHeight: '1.7' }} />
                  </div>
                  {erro && <p className="text-red-400 text-sm">{erro}</p>}
                  <div className="flex gap-3">
                    <button onClick={gerarNpc} disabled={!descNpc.trim() || gerando}
                      className="bg-[#c8a84b] text-[#0f0e0c] px-6 py-2 text-xs tracking-widest font-bold hover:bg-[#e0c060] transition-colors disabled:opacity-30"
                      style={{ ...cinzel, borderRadius: '2px' }}>
                      {gerando ? 'Gerando...' : 'Gerar NPC com IA →'}
                    </button>
                    <button onClick={() => setMostrarForm(false)}
                      className="border border-[#c8a84b30] text-[#9a8e78] px-6 py-2 text-xs tracking-widest hover:border-[#c8a84b60] transition-colors"
                      style={{ ...cinzel, borderRadius: '2px' }}>
                      Cancelar
                    </button>
                  </div>
                </>
              )}

              {abaForm === 'pdf' && (
                <>
                  <div>
                    <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] block mb-2">ARQUIVO PDF</label>
                    <label className="flex flex-col items-center justify-center border border-dashed border-[#c8a84b30] bg-[#0f0e0c] py-10 cursor-pointer hover:border-[#c8a84b60] hover:bg-[#161410] transition-all"
                      style={{ borderRadius: '2px' }}>
                      <input type="file" accept=".pdf" onChange={selecionarPdf} className="hidden" />
                      <span className="text-2xl mb-2" style={{ color: '#c8a84b' }}>◈</span>
                      {pdfNome ? (
                        <>
                          <p style={cinzel} className="text-[#c8a84b] text-sm tracking-widest mb-1">{pdfNome}</p>
                          <p className="text-[#8a7e68] text-xs">Clique para trocar</p>
                        </>
                      ) : (
                        <>
                          <p style={cinzel} className="text-[#9a8e78] text-sm tracking-widest mb-1">Clique para selecionar o PDF</p>
                          <p className="text-[#3a3528] text-xs">Ficha de qualquer sistema</p>
                        </>
                      )}
                    </label>
                  </div>
                  {pdfNome && (
                    <div className="border border-[#c8a84b15] bg-[#c8a84b05] px-4 py-3">
                      <p className="text-[#9a8e78] text-sm font-light">
                        ✦ A IA vai ler a ficha e criar o NPC diretamente — sem criar personagem.
                      </p>
                    </div>
                  )}
                  {erro && <p className="text-red-400 text-sm">{erro}</p>}
                  <div className="flex gap-3">
                    <button onClick={importarPdfNpc} disabled={!pdfFile || gerando}
                      className="bg-[#c8a84b] text-[#0f0e0c] px-6 py-2 text-xs tracking-widest font-bold hover:bg-[#e0c060] transition-colors disabled:opacity-30"
                      style={{ ...cinzel, borderRadius: '2px' }}>
                      {gerando ? 'Importando...' : 'Importar PDF →'}
                    </button>
                    <button onClick={() => setMostrarForm(false)}
                      className="border border-[#c8a84b30] text-[#9a8e78] px-6 py-2 text-xs tracking-widest hover:border-[#c8a84b60] transition-colors"
                      style={{ ...cinzel, borderRadius: '2px' }}>
                      Cancelar
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {carregando && (
          <div className="flex flex-col items-center justify-center py-24 gap-6">
            <div className="w-10 h-10 border border-[#c8a84b40] border-t-[#c8a84b] rounded-full animate-spin" />
            <p style={cinzel} className="text-[#c8a84b] text-sm tracking-widest">CARREGANDO...</p>
          </div>
        )}

        {gerando && (
          <div className="flex items-center gap-4 border border-[#c8a84b15] bg-[#161410] px-6 py-4 mb-6">
            <div className="w-5 h-5 border border-[#c8a84b40] border-t-[#c8a84b] rounded-full animate-spin flex-shrink-0" />
            <p style={cinzel} className="text-[#c8a84b] text-xs tracking-widest">
              {abaForm === 'pdf' ? 'LENDO O PDF...' : 'FORJANDO O NPC...'}
            </p>
          </div>
        )}

        {!carregando && npcs.length === 0 && !mostrarForm && (
          <div className="flex flex-col items-center justify-center py-20 gap-4 border border-[#c8a84b15] bg-[#161410]">
            <span className="text-4xl opacity-20">◈</span>
            <p style={cinzel} className="text-[#8a7e68] text-sm tracking-widest">NENHUM NPC AINDA</p>
            <button onClick={() => setMostrarForm(true)}
              className="bg-[#c8a84b] text-[#0f0e0c] px-6 py-2 text-xs tracking-widest font-bold hover:bg-[#e0c060] transition-colors mt-2"
              style={{ ...cinzel, borderRadius: '2px' }}>
              Gerar Primeiro NPC
            </button>
          </div>
        )}

        {!carregando && npcs.length > 0 && (
          <div className="flex flex-col gap-px bg-[#c8a84b15] border border-[#c8a84b15]">
            {npcs.map(npc => {
              const d = npc.data || {};
              const expandido = npcExpandido === npc.id;
              const abaNpc = abasNpc[npc.id] || 'perfil';
              const attrs = d.attributes || {};

              return (
                <div
                  key={npc.id}
                  id={`npc-${npc.id}`}
                  ref={focarRegistro}
                  className="bg-[#161410]"
                >
                  <div className="p-6 flex items-start justify-between gap-4 cursor-pointer hover:bg-[#1c1a16] transition-colors"
                    onClick={() => setNpcExpandido(expandido ? null : npc.id)}>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1 flex-wrap">
                        <h2 style={cinzel} className="text-[#f0e8d8] text-lg font-semibold">{d.name || npc.name}</h2>
                        {d.race && <span className="text-[#8a7e68] text-xs" style={cinzel}>{d.race}</span>}
                        {getNota(npc.id, 'mood') && getNota(npc.id, 'mood') !== 'neutro' && (
                          <span title="Estado emocional">{HUMORES.find(h => h.id === getNota(npc.id, 'mood'))?.emoji}</span>
                        )}
                        {d.level && <span className="text-[#8a7e68] text-xs" style={cinzel}>Nível {d.level}</span>}
                      </div>
                      <p className="text-[#9a8e78] text-sm">
                        {[d.occupation || d.class, d.alignment].filter(Boolean).join(' · ')}
                      </p>
                      {getNota(npc.id, 'secret') && !expandido && (
                        <p className="text-[#8a7e68] text-xs mt-1 font-light">🔒 Segredo registrado</p>
                      )}
                    </div>
                    <span style={cinzel} className="text-[#8a7e68] text-lg">{expandido ? '∧' : '∨'}</span>
                  </div>
                  

                  {expandido && (
                    <div className="border-t border-[#c8a84b10] px-6 pb-6 flex flex-col gap-6 pt-6">
                      <div className="flex gap-2 border-b border-[#c8a84b20] pb-3">
                        {[
                          ['perfil', 'Perfil'],
                          ['mecanica', 'Mecânica'],
                        ].map(([id, rotulo]) => (
                          <button
                            key={id}
                            type="button"
                            aria-pressed={abaNpc === id}
                            onClick={() => setAbasNpc(prev => ({ ...prev, [npc.id]: id }))}
                            style={cinzel}
                            className={`rounded-sm border px-4 py-2 text-xs ${
                              abaNpc === id
                                ? 'border-[#c8a84b] bg-[#c8a84b] text-[#0f0e0c]'
                                : 'border-[#c8a84b30] text-[#c8a84b] hover:bg-[#c8a84b10]'
                            }`}
                          >
                            {rotulo}
                          </button>
                        ))}
                    </div>

                      {abaNpc === 'perfil' && d.art_url && (
                        <img
                          src={d.art_url}
                          alt={`Retrato de ${d.name || npc.name}`}
                          className="aspect-[3/4] w-full max-w-[15rem] self-center
                                    rounded-sm border border-[#c8a84b25] bg-[#0f0e0c] object-contain"
                        />
                      )}
                
                    {abaNpc === 'mecanica' && (
                    <>
                    {/* STATS DE COMBATE */}
                      {d.combat && (
                        <div className="border border-[#c8a84b15] bg-[#c8a84b05] p-4">
                          <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-4">STATS DE COMBATE</p>
                          
                          {/* HP */}
                          <div className="flex gap-6 mb-4 pb-4 border-b border-[#c8a84b10]">
                            <div className="flex-1">
                              <label style={cinzel} className="text-[#c8a84b] text-xs tracking-widest block mb-1">HP ATUAL</label>
                              <input type="number" min={0} value={getAttr(npc.id, 'combat_hp', d.combat.hp || 0)}
                                onChange={e => editarAttrLocal(npc.id, 'combat_hp', e.target.value)}
                                onClick={e => e.stopPropagation()}
                                className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#c8a84b] text-center text-lg w-full py-2 focus:outline-none focus:border-[#c8a84b50]"
                                style={{ borderRadius: '2px' }} />
                            </div>
                            <div className="flex-1">
                              <label style={cinzel} className="text-[#c8a84b] text-xs tracking-widest block mb-1">HP MÁXIMO</label>
                              <input type="number" min={1} value={getAttr(npc.id, 'combat_hp_max', d.combat.hp_max || 0)}
                                onChange={e => editarAttrLocal(npc.id, 'combat_hp_max', e.target.value)}
                                onClick={e => e.stopPropagation()}
                                className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#c8a84b] text-center text-lg w-full py-2 focus:outline-none focus:border-[#c8a84b50]"
                                style={{ borderRadius: '2px' }} />
                            </div>
                          </div>

                          {/* CA, Iniciativa, Velocidade */}
                          <div className="grid grid-cols-3 gap-3 mb-4">
                            {[
                              { label: 'CA', attr: 'combat_ac', val: d.combat.ac },
                              { label: 'INICIATIVA', attr: 'combat_initiative', val: d.combat.initiative },
                              { label: 'VELOCIDADE', attr: 'combat_speed', val: d.combat.speed },
                            ].map(({ label, attr, val }) => (
                              <div key={attr}>
                                <label style={cinzel} className="text-[#c8a84b] text-xs tracking-widest block mb-1">{label}</label>
                                <input type="number" value={getAttr(npc.id, attr, val || 0)}
                                  onChange={e => editarAttrLocal(npc.id, attr, e.target.value)}
                                  onClick={e => e.stopPropagation()}
                                  className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#c8a84b] text-center text-lg w-full py-2 focus:outline-none focus:border-[#c8a84b50]"
                                  style={{ borderRadius: '2px' }} />
                              </div>
                            ))}
                          </div>

                          {/* Bônus Prof, Perc Passiva, Dado de Vida */}
                          <div className="grid grid-cols-3 gap-3">
                            {[
                              { label: 'BÔNUS PROF.', attr: 'combat_proficiency_bonus', val: d.combat.proficiency_bonus },
                              { label: 'PERC. PASSIVA', attr: 'combat_passive_perception', val: d.combat.passive_perception },
                              { label: 'DADO DE VIDA', attr: 'combat_hit_dice', val: d.combat.hit_dice, tipo: 'text' },
                            ].map(({ label, attr, val, tipo }) => (
                              <div key={attr}>
                                <label style={cinzel} className="text-[#c8a84b] text-xs tracking-widest block mb-1">{label}</label>
                                <input type={tipo || "number"} value={getAttr(npc.id, attr, val || 0)}
                                  onChange={e => editarAttrLocal(npc.id, attr, e.target.value)}
                                  onClick={e => e.stopPropagation()}
                                  className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#c8a84b] text-center text-lg w-full py-2 focus:outline-none focus:border-[#c8a84b50]"
                                  style={{ borderRadius: '2px' }} />
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* SPELLCASTING */}
                      {d.spellcasting && (
                        <div className="border border-[#c8a84b15] bg-[#c8a84b05] p-4">
                          <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-4">LANÇAMENTO DE FEITIÇOS</p>
                          
                          <div className="grid grid-cols-2 gap-3 mb-4 pb-4 border-b border-[#c8a84b10]">
                            <div>
                              <label style={cinzel} className="text-[#c8a84b] text-xs tracking-widest block mb-1">HABILIDADE</label>
                              <select value={getNota(npc.id, 'spellcasting_ability', d.spellcasting.ability || 'int')}
                                onChange={e => editarNotaLocal(npc.id, 'spellcasting_ability', e.target.value)}
                                onClick={e => e.stopPropagation()}
                                className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-2 py-1 w-full focus:outline-none focus:border-[#c8a84b50] text-xs"
                                style={{ borderRadius: '2px' }}>
                                {Object.entries(attrLabel).map(([key, val]) => (
                                  <option key={key} value={key}>{val}</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label style={cinzel} className="text-[#c8a84b] text-xs tracking-widest block mb-1">DC</label>
                              <input type="number" value={getNota(npc.id, 'spellcasting_dc', d.spellcasting.dc || 0)}
                                onChange={e => editarNotaLocal(npc.id, 'spellcasting_dc', e.target.value)}
                                onClick={e => e.stopPropagation()}
                                className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#c8a84b] text-center text-lg w-full py-1 focus:outline-none focus:border-[#c8a84b50]"
                                style={{ borderRadius: '2px' }} />
                            </div>
                          </div>

                          {d.spellcasting.spells && d.spellcasting.spells.length > 0 ? (
                            <div className="space-y-2">  
                              {d.spellcasting.spells.map((spell, idx) => (
                                <div key={idx} className="bg-[#0f0e0c] border border-[#c8a84b10] p-2 flex items-center gap-2 text-xs">
                                  <span className="flex-1 text-[#9a8e78]">{spell.name || 'Sem nome'}</span>
                                  <span style={cinzel} className="text-[#8a7e68] text-xs">N{spell.level || 0}</span>
                                  <span style={cinzel} className="text-[#8a7e68] text-xs">{spell.slots_used || 0}/{spell.slots || 0}</span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-[#8a7e68] text-xs text-center py-2">Sem feitiços</p>
                          )}
                        </div>
                      )}
                      
                      {/* ATRIBUTOS EDITÁVEIS */}
                      {Object.keys(attrs).length > 0 && (
                        <div>
                          <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-3">ATRIBUTOS</p>
                          <div className="grid grid-cols-6 gap-3">
                            {Object.entries(attrs).map(([attr, val]) => {
                              const valor = getAttr(npc.id, attr, val);
                              return (
                                <div key={attr} className="flex flex-col items-center gap-1">
                                  <label style={cinzel} className="text-[#c8a84b] text-xs tracking-widest">
                                    {attrLabel[attr] || attr.toUpperCase()}
                                  </label>
                                  <input type="number" min={1} max={30} value={valor}
                                    onChange={e => editarAttrLocal(npc.id, attr, e.target.value)}
                                    onClick={e => e.stopPropagation()}
                                    className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#c8a84b] text-center text-lg w-full py-2 focus:outline-none focus:border-[#c8a84b50]"
                                    style={{ borderRadius: '2px' }} />
                                  <span style={cinzel} className="text-[#8a7e68] text-xs">
                                    {Math.floor((valor - 10) / 2) >= 0 ? '+' : ''}{Math.floor((valor - 10) / 2)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                          <MecanicaNpc
                          npc={npc}
                          getNota={getNota}
                          editarNotaLocal={editarNotaLocal}
                          getAttr={getAttr}
                        />
                      </>
                    )}

                    {abaNpc === 'perfil' && (
                      <>
                      {[
                        { label: 'PERSONALIDADE', campo: 'personality' },
                        { label: 'MOTIVAÇÃO', campo: 'motivation' },
                        { label: 'APARÊNCIA', campo: 'appearance' },
                      ].map(({ label, campo }) => d[campo] ? (
                        <div key={campo}>
                          <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-1">{label}</p>
                          <p className="text-[#9a8e78] text-sm leading-relaxed font-light">{d[campo]}</p>
                        </div>
                      ) : null)}

                      {/* CAMPOS EDITÁVEIS DO MESTRE */}
                      {[
                        { label: '🔒 SEGREDO', campo: 'secret', placeholder: 'O que este NPC esconde dos aventureiros...', cor: '#b07050', rows: 3 },
                        { label: 'NOTAS DO MESTRE', campo: 'notes', placeholder: 'Anotações privadas sobre este NPC...', cor: '#b07050', rows: 4 },
                      ].map(({ label, campo, placeholder, cor, rows }) => (
                        <div key={campo}>
                          <label style={{ ...cinzel, color: cor }} className="text-xs tracking-[2px] block mb-2">{label}</label>
                          <textarea
                            value={getNota(npc.id, campo)}
                            onChange={e => editarNotaLocal(npc.id, campo, e.target.value)}
                            onClick={e => e.stopPropagation()}
                            placeholder={placeholder}
                            rows={rows}
                            className="bg-[#0f0e0c] text-[#a09880] px-4 py-3 w-full focus:outline-none placeholder-[#2a2520] text-sm"
                            style={{ borderRadius: '2px', lineHeight: '1.7', border: 'none', borderLeft: '2px solid rgba(180,80,40,0.3)', resize: 'vertical' }} />
                        </div>
                      ))}

                      {/* LOCAL ATUAL */}
                      <div onClick={e => e.stopPropagation()}>
                        <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">📍 LOCAL ATUAL</label>
                        <CampoLocal
                          value={getNota(npc.id, 'location')}
                          onChange={valor => editarNotaLocal(npc.id, 'location', valor)} />
                      </div>

                      {/* HUMOR */}
                      <div>
                        <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-2">ESTADO EMOCIONAL</p>
                        <div className="flex flex-wrap gap-2">
                          {HUMORES.map(h => {
                            const ativo = (getNota(npc.id, 'mood') || 'neutro') === h.id;
                            return (
                              <button key={h.id}
                                onClick={e => { e.stopPropagation(); editarNotaLocal(npc.id, 'mood', h.id); }}
                                className={`px-3 py-1 text-xs border transition-colors ${
                                  ativo ? 'border-[#c8a84b] text-[#c8a84b] bg-[#c8a84b10]' : 'border-[#c8a84b20] text-[#9a8e78] hover:border-[#c8a84b50]'
                                }`}
                                style={{ ...cinzel, borderRadius: '2px' }}>
                                {h.emoji} {h.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-2">RELAÇÃO COM OS JOGADORES</p>
                        <PainelReputacao tipo="npc" id={npc.id} pontos={npc.relation_score || 0} onMudou={recarregarNpcsSilencioso} />
                      </div>~

                      <div>
                        <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-2">📖 APRESENTAR NO DIÁRIO</p>
                        <select defaultValue="" onClick={e => e.stopPropagation()}
                          onChange={e => { apresentarNpc(npc.id, e.target.value); e.target.value = ''; }}
                          className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 text-sm w-full focus:outline-none focus:border-[#c8a84b50]"
                          style={{ borderRadius: '2px' }}>
                          <option value="" disabled>Escolher...</option>
                          <option value="todos">Todos os jogadores</option>
                          {personagens.map(p => <option key={p.id} value={p.id}>{p.data?.name || p.name}</option>)}
                        </select>
                      </div>

                      {/* MEMÓRIA DO NPC */}
                      <div>
                        <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-2">🧠 MEMÓRIA</p>
                        <div className="flex flex-col gap-2 mb-3">
                          {(d.memoria || []).length === 0 ? (
                          <p className="text-[#8a7e68] text-xs">Nenhum evento registrado ainda.</p>
                        ) : (
                          d.memoria.map((m, i) => (
                            <div key={i} className="border border-[#c8a84b10] bg-[#0f0e0c] px-3 py-2 flex items-center justify-between gap-2">
                              <p className="text-[#9a8e78] text-xs flex-1">{m.evento}</p>
                              <button onClick={e => { e.stopPropagation(); removerMemoria(npc.id, i); }}
                                className="text-red-600 hover:text-red-600 text-xs transition-colors flex-shrink-0">×</button>
                            </div>
                          ))
                        )}
                        </div>
                        <div className="flex gap-2">
                          <input
                            value={novaMemoria[npc.id] || ''}
                            onChange={e => setNovaMemoria(prev => ({ ...prev, [npc.id]: e.target.value }))}
                            onClick={e => e.stopPropagation()}
                            placeholder="Ex: jogadores mentiram sobre o preço..." aria-label="Ex: jogadores mentiram sobre o preço..."
                            className="flex-1 bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 text-sm focus:outline-none focus:border-[#c8a84b50]"
                            style={{ borderRadius: '2px' }} />
                          <button onClick={e => { e.stopPropagation(); adicionarMemoria(npc.id); }}
                            className="border border-[#c8a84b30] text-[#c8a84b] px-3 py-1 text-xs hover:bg-[#c8a84b10] transition-colors"
                            style={{ ...cinzel, borderRadius: '2px' }}>
                            + Add
                          </button>
                        </div>
                        <button onClick={e => { e.stopPropagation(); pedirSugestao(npc.id); }}
                          disabled={gerandoSugestao === npc.id}
                          className="mt-3 w-full border border-[#a86aa840] text-[#a86aa8] py-2 text-xs tracking-widest hover:bg-[#a86aa810] transition-colors disabled:opacity-50"
                          style={{ ...cinzel, borderRadius: '2px' }}>
                          {gerandoSugestao === npc.id ? 'Pensando...' : '💭 Sugerir Reação'}
                        </button>
                        {sugestaoNpc[npc.id] && (
                          <div className="mt-3 border border-[#a86aa830] bg-[#a86aa808] p-3">
                            <p className="text-[#e8e0d0] text-sm italic">{sugestaoNpc[npc.id]}</p>
                          </div>
                        )}
                      </div>

                      {d.inventory && d.inventory.length > 0 && (
                        <div>
                          <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-3">INVENTÁRIO</p>
                          <div className="flex flex-wrap gap-2">
                            {d.inventory.map((item, i) => (
                              <span key={i} className="border border-[#c8a84b15] text-[#9a8e78] px-2 py-0.5 text-xs"
                                style={{ borderRadius: '2px' }}>{item}</span>
                            ))}
                          </div>
                        </div>
                      )}

                      {d.features.map((f, i) => {
                        const nome = typeof f === 'string' ? f : f?.name;
                        return (
                          <button key={i}
                            onClick={e => {
                              e.stopPropagation();
                              abrirSkillNpc(f, d);
                            }}
                            className="border border-[#c8a84b20] text-[#9a8e78] px-2 py-0.5 text-xs hover:border-[#c8a84b50] hover:text-[#c8a84b] transition-colors"
                            style={{ borderRadius: '2px' }}>
                            {nome} ↗
                          </button>
                        );
                      })}

                      {d.background_story && (
                        <div>
                          <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-2">HISTÓRIA</p>
                          <p className="text-[#5a5040] text-sm leading-relaxed font-light">{d.background_story}</p>
                        </div>
                      )}

                      <div className="flex justify-end gap-3 pt-2 border-t border-[#c8a84b10]">
                        <UploadFotoNpc npcId={npc.id}
                          onEnviado={url => setNpcs(prev => prev.map(n =>
                            n.id === npc.id ? { ...n, data: { ...n.data, art_url: url } } : n))} />
                        <button onClick={e => { e.stopPropagation(); setModalFalaNpc(npc); }}
                          className="text-[#c8a84b] hover:text-[#e0c060] text-xs border border-[#c8a84b30] hover:border-[#c8a84b60] px-4 py-1.5 transition-colors"
                          style={{ ...cinzel, borderRadius: '2px', letterSpacing: '1px' }}>
                          💬 Enviar fala
                        </button>
                        {d.art_url ? (
                          <button onClick={e => { e.stopPropagation(); setImagemVisualizando({ url: d.art_url, tipo: 'npc', id: npc.id }); }}
                            className="text-[#c8a84b] hover:text-[#e0c060] text-xs border border-[#c8a84b30] hover:border-[#c8a84b60] px-4 py-1.5 transition-colors"
                            style={{ ...cinzel, borderRadius: '2px', letterSpacing: '1px' }}>
                            🖼 Ver Imagem
                          </button>
                        ) : (
                          <button onClick={e => { e.stopPropagation(); setModalGerarArte({ tipo: 'npc', id: npc.id }); }}
                            className="text-[#c8a84b] hover:text-[#e0c060] text-xs border border-[#c8a84b30] hover:border-[#c8a84b60] px-4 py-1.5 transition-colors"
                            style={{ ...cinzel, borderRadius: '2px', letterSpacing: '1px' }}>
                            🎨 Gerar Arte
                          </button>
                        )}
                        {getNota(npc.id, 'secret') && (
                        <button
                          onClick={e => {
                            e.stopPropagation();
                            setModalRevelarSegredo({ npc });
                          }}
                          className="text-[#b07050] hover:text-[#c8a84b] text-xs border border-[#b07050] hover:border-[#c8a84b] px-4 py-1.5 transition-colors"
                          style={{ ...cinzel, borderRadius: '2px', letterSpacing: '1px' }}>
                          🔓 Revelar Segredo
                        </button>
                      )}
                        <button onClick={() => deletarNpc(npc.id)}
                          className="text-red-600 hover:text-red-600 text-xs border border-red-600 hover:border-red-600 px-4 py-1.5 transition-colors"
                          style={{ ...cinzel, borderRadius: '2px', letterSpacing: '1px' }}>
                          Deletar NPC
                        </button>
                      </div>
                      </>
                    )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {modalRevelarSegredo && (
  <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 px-4"
    onClick={() => setModalRevelarSegredo(null)}>
    <div className="bg-[#161410] border border-[#b07050] max-w-md w-full p-6"
      style={{ borderRadius: '2px' }}
      onClick={e => e.stopPropagation()}>
      <div className="flex justify-between items-start mb-4">
        <p style={cinzel} className="text-[#b07050] text-sm font-bold">
          🔓 Revelar Segredo de {modalRevelarSegredo.npc.name}
        </p>
        <button onClick={() => setModalRevelarSegredo(null)}
          className="text-[#8a7e68] hover:text-[#c8a84b] text-xl">✕</button>
      </div>

      <p className="text-[#9a8e78] text-sm italic mb-4 border border-[#b07050] bg-[#0f0e0c] p-3"
        style={{ borderRadius: '2px' }}>
        "{getNota(modalRevelarSegredo.npc.id, 'secret')}"
      </p>

      {!stagesSegredo && (
        <button onClick={gerarStages} disabled={gerandoStages}
          className="w-full border border-[#a86aa850] text-[#a86aa8] px-4 py-2 text-xs mb-4 hover:bg-[#a86aa810] transition-colors disabled:opacity-30"
          style={{ ...cinzel, borderRadius: '2px' }}>
          {gerandoStages ? 'Gerando...' : '✨ Criar revelação gradual com IA'}
        </button>
      )}

      {stagesSegredo && (
        <>
          <div className="flex flex-col gap-1 mb-4">
            {NIVEIS_SEGREDO.map((label, i) => (
              <p key={i} style={cinzel}
                className={`text-xs ${i <= stagesSegredo.nivel_revelado ? 'text-[#c8a84b]' : 'text-[#8a7e68]'}`}>
                {label}{i === stagesSegredo.nivel_revelado ? '  ← atual' : ''}
              </p>
            ))}
          </div>

          {stagesSegredo.nivel_revelado >= 4 ? (
            <p className="text-[#4a8a4a] text-sm text-center py-2">Segredo totalmente revelado.</p>
          ) : (
            <>
              <p style={cinzel} className="text-[#8a7e68] text-xs tracking-[2px] mb-2">
                PRÓXIMO: {NIVEIS_SEGREDO[stagesSegredo.nivel_revelado + 1]}
              </p>
              <p className="text-[#9a8e78] text-sm italic mb-3 border border-[#b07050] bg-[#0f0e0c] p-3"
                style={{ borderRadius: '2px' }}>
                "{stagesSegredo.nivel_revelado + 1 === 4
                  ? getNota(modalRevelarSegredo.npc.id, 'secret')
                  : stagesSegredo.stages[stagesSegredo.nivel_revelado]}"
              </p>
              <div className="flex flex-col gap-2 mb-4 max-h-48 overflow-y-auto">
                <button onClick={() => avancarSegredo(personagens.map(p => p.id))}
                  className="border border-[#c8a84b30] text-[#c8a84b] px-4 py-2 text-sm text-left hover:bg-[#c8a84b10] transition-colors"
                  style={{ ...cinzel, borderRadius: '2px' }}>
                  👥 Todos os jogadores
                </button>
                {personagens.map(p => (
                  <button key={p.id} onClick={() => avancarSegredo([p.id])}
                    className="border border-[#c8a84b20] text-[#e8e0d0] px-4 py-2 text-sm text-left hover:bg-[#c8a84b08] transition-colors"
                    style={{ borderRadius: '2px' }}>
                    {p.data?.name || p.name}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {!stagesSegredo && (
        <>
          <p style={cinzel} className="text-[#8a7e68] text-xs tracking-[2px] mb-3">REVELAR PARA:</p>

          <div className="flex flex-col gap-2 mb-4 max-h-48 overflow-y-auto">
            {/* Todos */}
            <button
              onClick={async () => {
                try {
                  const segredo = getNota(modalRevelarSegredo.npc.id, 'secret');
                  for (const p of personagens) {
                    await api.post('/secret-messages', {
                      campaign_id: CAMPANHA_ID,
                      character_id: p.id,
                      message: `🔓 Segredo revelado sobre ${modalRevelarSegredo.npc.name}: ${segredo}`
                    });
                  }
                  setModalRevelarSegredo(null);
                  alert('Segredo revelado para todos!');
                } catch { alert('Erro ao revelar.'); }
              }}
              className="border border-[#c8a84b30] text-[#c8a84b] px-4 py-2 text-sm text-left hover:bg-[#c8a84b10] transition-colors"
              style={{ ...cinzel, borderRadius: '2px' }}>
              👥 Todos os jogadores
            </button>

            {/* Individual */}
            {personagens.map(p => (
              <button key={p.id}
                onClick={async () => {
                  try {
                    const segredo = getNota(modalRevelarSegredo.npc.id, 'secret');
                    await api.post('/secret-messages', {
                      campaign_id: CAMPANHA_ID,
                      character_id: p.id,
                      message: `🔓 Segredo revelado sobre ${modalRevelarSegredo.npc.name}: ${segredo}`
                    });
                    setModalRevelarSegredo(null);
                    alert(`Segredo revelado para ${p.data?.name || p.name}!`);
                  } catch { alert('Erro ao revelar.'); }
                }}
                className="border border-[#c8a84b20] text-[#e8e0d0] px-4 py-2 text-sm text-left hover:bg-[#c8a84b08] transition-colors"
                style={{ borderRadius: '2px' }}>
                {p.data?.name || p.name}
                <span className="text-[#8a7e68] text-xs ml-2">{p.data?.race} · Nível {p.data?.level}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  </div>
)}
</>
)}

{aba !== 'sessao' && (
  <>

    <div style={{ display: aba === 'painel' ? 'block' : 'none' }}>
        <>
        <RolagemRapida />
        <MesaFeed />

        {/* PAINEL DE COMBATE */}
        {aba === 'painel' && (
        <>
        <div>
          <div id="painel-combate">
          <ControlesCombate
            temCombatentes={combatentes.length > 0}
            combateAtivo={combateAtivo}
            onOrdenar={ordenarIniciativa}
            onIniciar={() => setCombateAtivo(true)}
            onProximo={proximoTurno}
            onResetar={resetarCombate}
            onEncerrar={encerrarComSaque}
          />
        </div>

          <AdicionarMonstro
            novoMonstro={novoMonstro}
            setNovoMonstro={setNovoMonstro}
            sugestoes={sugestoesMonstro}
            setSugestoes={setSugestoesMonstro}
            onAdicionar={adicionarMonstro}
          />

          <AdicionarPersonagens
            npcs={npcs}
            personagens={personagens}
            idsEmCombate={new Set(combatentes.map(c => c.id))}
            onAdicionar={adicionarPersonagem}
            onVerFicha={p => window.open(`/personagens/${p.id}`, '_blank')}
            onEntregarItem={p => setModalEntregarItem({ personagem: p })}
          />

          {/* Lista de combatentes */}
          {combatentes.length === 0 ? (
            <p className="text-[#8a7e68] text-sm text-center py-8">Nenhum combatente adicionado.</p>
          ) : (
            <div className="space-y-2">
              {combatentes.map((c, idx) => (
              <CombatenteCard
                key={c.id}
                c={c}
                isAtivo={combateAtivo && idx === turnoAtual}
                onAtualizar={atualizarCombatente}
                onRemover={removerCombatente}
                onCondicoes={setModalCondicoes}
              />
              ))}
            </div>
          )}

          {combateAtivo && combatentes.length > 0 && (
            <p style={cinzel} className="text-[#c8a84b60] text-xs tracking-widest text-center mt-4">
              TURNO DO: {combatentes[turnoAtual]?.nome}
            </p>
          )}
        </div>
        </>
        )}



{/* GERADOR DE LOOT */}
<div ref={geradorLootRef} className="mt-12">
  <div className="w-16 h-px bg-[#c8a84b30] mb-8" />
  <p style={cinzel} className="text-[#b07050] text-xs tracking-[4px] mb-2 opacity-70">FERRAMENTAS</p>
  <h2 style={cinzel} className="text-xl text-[#f0e8d8] font-semibold mb-6">Gerador de Loot</h2>

  {/* Config */}
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
    <div>
      <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">NÍVEL MÉDIO</label>
      <input type="number" min={1} max={20} value={lootConfig.nivel_medio}
        onChange={e => setLootConfig(p => ({ ...p, nivel_medio: Number(e.target.value) }))}
        className="bg-[#161410] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full text-sm focus:outline-none focus:border-[#c8a84b50]"
        style={{ borderRadius: '2px' }} />
    </div>
    <div>
      <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">ITENS MUNDANOS</label>
      <input type="number" min={0} max={10} value={lootConfig.quantidade_mundanos}
        onChange={e => setLootConfig(p => ({ ...p, quantidade_mundanos: Number(e.target.value) }))}
        className="bg-[#161410] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full text-sm focus:outline-none focus:border-[#c8a84b50]"
        style={{ borderRadius: '2px' }} />
    </div>
    <div>
      <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">ITENS MÁGICOS</label>
      <input type="number" min={0} max={5} value={lootConfig.quantidade_magicos}
        onChange={e => setLootConfig(p => ({ ...p, quantidade_magicos: Number(e.target.value) }))}
        className="bg-[#161410] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full text-sm focus:outline-none focus:border-[#c8a84b50]"
        style={{ borderRadius: '2px' }} />
    </div>
    <div>
      <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">CONTEXTO</label>
      <input value={lootConfig.contexto}
        onChange={e => setLootConfig(p => ({ ...p, contexto: e.target.value }))}
        placeholder="Ex: covil de orcs, dragão jovem..." aria-label="Ex: covil de orcs, dragão jovem..."
        className="bg-[#161410] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full text-sm focus:outline-none focus:border-[#c8a84b50] placeholder-[#3a3020]"
        style={{ borderRadius: '2px' }} />
    </div>
  </div>

  <button onClick={gerarLoot} disabled={gerandoLoot || Boolean(saque?.envio)}
    className="bg-[#c8a84b] text-[#0f0e0c] px-6 py-2 text-xs font-bold hover:bg-[#e0c060] transition-colors disabled:opacity-50 mb-6"
    style={{ ...cinzel, borderRadius: '2px' }}>
    {gerandoLoot ? '⟳ GERANDO...' : '⚄ GERAR LOOT'}
  </button>

  {erroSaque && <p role="alert" className="mb-3 text-sm text-red-400">{erroSaque}</p>}

  {avisoSaque && (
    <p role="status" className="mb-3 text-sm text-[#c8a84b]">
      {avisoSaque}{' '}
      <button type="button" onClick={() => navigate('/tesouro')} className="underline">
        Abrir Tesouro
      </button>
    </p>
  )}

  {saque && (
    <form
      onSubmit={enviarSaqueAoTesouro}
      className="mb-6 space-y-4 border border-[#c8a84b30] bg-[#161410] p-4"
    >
      <h3 style={cinzel} className="text-sm text-[#c8a84b]">Revisar saque do combate</h3>

      <fieldset disabled={Boolean(saque.envio) || gerandoLoot} className="space-y-3">
        <label className="block text-sm">
          Origem no histórico
          <input
            required
            value={saque.origem}
            maxLength={160}
            onChange={e => setSaque({ ...saque, origem: e.target.value })}
            className="mt-1 w-full border border-[#c8a84b20] bg-[#0f0e0c] px-2 py-1"
          />
        </label>

        {saque.itens.map(item => (
          <div key={item.id} className="grid gap-2 sm:grid-cols-[1fr_5rem_auto]">
            <input
              required
              value={item.nome}
              maxLength={80}
              aria-label="Nome do item"
              placeholder="Nome do item"
              onChange={e => setSaque(prev => ({
                ...prev,
                itens: prev.itens.map(i => i.id === item.id ? { ...i, nome: e.target.value } : i),
              }))}
              className="border border-[#c8a84b20] bg-[#0f0e0c] px-2 py-1"
            />
            <input
              required type="number" min={1} max={9999} step={1}
              aria-label={`Quantidade de ${item.nome || 'item'}`}
              value={item.quantidade}
              onChange={e => setSaque(prev => ({
                ...prev,
                itens: prev.itens.map(i => i.id === item.id ? { ...i, quantidade: e.target.value } : i),
              }))}
              className="border border-[#c8a84b20] bg-[#0f0e0c] px-2 py-1"
            />
            <button
              type="button"
              onClick={() => setSaque(prev => ({
                ...prev, itens: prev.itens.filter(i => i.id !== item.id),
              }))}
              className="text-xs text-red-400 hover:underline"
            >
              Remover
            </button>
            <input
              value={item.notas}
              maxLength={300}
              aria-label={`Notas de ${item.nome || 'item'}`}
              placeholder="Notas (opcional)"
              onChange={e => setSaque(prev => ({
                ...prev,
                itens: prev.itens.map(i => i.id === item.id ? { ...i, notas: e.target.value } : i),
              }))}
              className="border border-[#c8a84b20] bg-[#0f0e0c] px-2 py-1 text-sm sm:col-span-3"
            />
          </div>
        ))}

        <button
          type="button"
          disabled={saque.itens.length >= 30}
          onClick={() => {
            const item = { id: crypto.randomUUID(), nome: '', quantidade: 1, notas: '' };
            setSaque(prev => ({ ...prev, itens: [...prev.itens, item] }));
          }}
          className="text-xs text-[#c8a84b] underline disabled:opacity-40"
        >
          + Incluir item
        </button>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {[
            ['cobre', 'PC'], ['prata', 'PP'], ['electro', 'PE'],
            ['ouro', 'PO'], ['platina', 'Platina'],
          ].map(([chave, rotulo]) => (
            <label key={chave} className="text-xs text-[#9a8e78]">
              {rotulo}
              <input
                type="number" min={0} max={1000000} step={1}
                value={saque.moedas[chave] ?? ''}
                placeholder="0"
                onChange={e => setSaque(prev => ({
                  ...prev, moedas: { ...prev.moedas, [chave]: e.target.value },
                }))}
                className="mt-1 block w-full border border-[#c8a84b20] bg-[#0f0e0c] px-2 py-1"
              />
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={enviandoSaque || gerandoLoot}
          className="rounded-sm bg-[#c8a84b] px-4 py-2 text-xs font-bold text-[#0f0e0c] disabled:opacity-50"
        >
          {enviandoSaque ? 'Enviando…' : saque.envio ? 'Tentar envio novamente' : 'Enviar ao Tesouro'}
        </button>
        {!saque.envio && (
          <button
            type="button"
            disabled={gerandoLoot}
            onClick={() => { setSaque(null); setErroSaque(''); }}
            className="text-xs text-[#9a8e78] hover:underline"
          >
            Descartar saque
          </button>
        )}
      </div>
    </form>
  )}

  {/* Resultado */}
  {loot && (
    <div className="space-y-6">

      {/* Mundanos */}
      {loot.mundanos?.length > 0 && (
        <div className="border border-[#c8a84b15] bg-[#161410] p-4">
          <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-3">ITENS MUNDANOS</p>
          <div className="space-y-2">
            {loot.mundanos.map((item, i) => (
              <div key={i} className="flex items-center justify-between gap-3">
                <span className="text-[#a09880] text-sm">{item}</span>
                <select onChange={e => e.target.value && entregarItem(item, e.target.value)}
                  defaultValue=""
                  className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#9a8e78] px-2 py-1 text-xs focus:outline-none focus:border-[#c8a84b50]"
                  style={{ borderRadius: '2px' }}>
                  <option value="">Entregar para...</option>
                  {personagens.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mágicos */}
      {loot.magicos?.length > 0 && (
        <div className="border border-[#c8a84b30] bg-[#161410] p-4">
          <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-3">✦ ITENS MÁGICOS</p>
          <div className="space-y-4">
            {loot.magicos.map((item, i) => {
              const rarCor = {
                'Comum': '#a09880', 'Incomum': '#4a8a4a', 'Raro': '#4a6aaa',
                'Muito Raro': '#8a4aaa', 'Lendário': '#c8a84b'
              }[item.raridade] || '#c8a84b';
              return (
                <div key={i} className="border border-[#c8a84b20] bg-[#0f0e0c] p-4">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div>
                      <p style={cinzel} className="text-[#f0e8d8] text-sm font-semibold">{item.nome}</p>
                      <span style={{ ...cinzel, color: rarCor, borderColor: `${rarCor}40` }}
                        className="text-xs border px-2 py-0.5 mt-1 inline-block"
                        style2={{ borderRadius: '2px' }}>
                        {item.raridade}
                      </span>
                    </div>
                    <select onChange={e => e.target.value && entregarItem(item, e.target.value)}
                      defaultValue=""
                      className="bg-[#161410] border border-[#c8a84b30] text-[#9a8e78] px-2 py-1 text-xs focus:outline-none focus:border-[#c8a84b50]"
                      style={{ borderRadius: '2px' }}>
                      <option value="">Entregar para...</option>
                      {personagens.map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                  <p className="text-[#9a8e78] text-sm font-light leading-relaxed">{item.descricao}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

    </div>
  )}
</div>

{/* ALMANAQUE DE ITENS MÁGICOS */}
<div className="mt-12">
  <div className="w-16 h-px bg-[#c8a84b30] mb-8" />
  <p style={cinzel} className="text-[#b07050] text-xs tracking-[4px] mb-2 opacity-70">BIBLIOTECA</p>
  <h2 style={cinzel} className="text-xl text-[#f0e8d8] font-semibold mb-6">Itens Mágicos</h2>

  {/* Criar homebrew */}
  <div className="flex flex-col sm:flex-row gap-2 mb-6">
  <input value={novoItemNome} onChange={e => setNovoItemNome(e.target.value)}
    placeholder="Nome do item para criar com IA..." aria-label="Nome do item para criar com IA..."
    className="bg-[#161410] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 flex-1 text-sm focus:outline-none focus:border-[#c8a84b50] placeholder-[#3a3020]"
    style={{ borderRadius: '2px' }} />
  <select value={novoItemRaridade} onChange={e => setNovoItemRaridade(e.target.value)}
    className="bg-[#161410] border border-[#c8a84b20] text-[#9a8e78] px-3 py-2 text-xs focus:outline-none focus:border-[#c8a84b50]"
    style={{ borderRadius: '2px' }}>
    <option value="">Raridade (IA decide)</option>
    {['Comum', 'Incomum', 'Raro', 'Muito Raro', 'Lendário'].map(r => (
      <option key={r} value={r}>{r}</option>
    ))}
  </select>
  <div className="flex items-center gap-3 mt-2">
  <button onClick={() => setNovoItemIdentificado(p => !p)}
    className={`px-3 py-1 text-xs border transition-colors ${novoItemIdentificado ? 'border-[#c8a84b30] text-[#8a7e68]' : 'border-[#b07050] text-[#b07050] bg-[#b0705010]'}`}
    style={{ ...cinzel, borderRadius: '2px' }}>
    {novoItemIdentificado ? '✓ IDENTIFICADO' : '? NÃO IDENTIFICADO'}
  </button>
  {!novoItemIdentificado && (
    <input value={novoItemNomeMisterioso}
      onChange={e => setNovoItemNomeMisterioso(e.target.value)}
      placeholder="Nome misterioso (ex: Cajado Estranho)..." aria-label="Nome misterioso (ex: Cajado Estranho)..."
      className="bg-[#161410] border border-[#b0705040] text-[#e8e0d0] px-3 py-1 flex-1 text-sm focus:outline-none placeholder-[#3a3020]"
      style={{ borderRadius: '2px' }} />
  )}
</div>
<textarea value={novoItemContexto} onChange={e => setNovoItemContexto(e.target.value)}
    placeholder="Contexto opcional... Ex: Pertenceu a um paladino caído, feito de escamas de dragão..." aria-label="Contexto opcional... Ex: Pertenceu a um paladino caído, feito de escamas de dragão..."
    rows={2}
    className="bg-[#161410] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full text-sm focus:outline-none focus:border-[#c8a84b50] placeholder-[#3a3020] resize-none"
    style={{ borderRadius: '2px' }} />
  <button onClick={criarItemHomebrew} disabled={criandoItem}
    className="bg-[#c8a84b] text-[#0f0e0c] px-4 py-2 text-xs font-bold hover:bg-[#e0c060] transition-colors disabled:opacity-50"
    style={{ ...cinzel, borderRadius: '2px' }}>
    {criandoItem ? '⟳ CRIANDO...' : '✦ CRIAR COM IA'}
  </button>
</div>

  {/* Filtros */}
  <div className="flex gap-2 mb-4">
    <select value={filtroRaridade} onChange={e => setFiltroRaridade(e.target.value)}
      className="bg-[#161410] border border-[#c8a84b20] text-[#9a8e78] px-3 py-2 text-xs focus:outline-none focus:border-[#c8a84b50]"
      style={{ borderRadius: '2px' }}>
      <option value="">Todas raridades</option>
      {['Comum', 'Incomum', 'Raro', 'Muito Raro', 'Lendário'].map(r => (
        <option key={r} value={r}>{r}</option>
      ))}
    </select>
    <select value={filtroTipo} onChange={e => setFiltroTipo(e.target.value)}
      className="bg-[#161410] border border-[#c8a84b20] text-[#9a8e78] px-3 py-2 text-xs focus:outline-none focus:border-[#c8a84b50]"
      style={{ borderRadius: '2px' }}>
      <option value="">Todos tipos</option>
      {['Arma', 'Armadura', 'Poção', 'Anel', 'Varinha', 'Maravilha', 'Outro'].map(t => (
        <option key={t} value={t}>{t}</option>
      ))}
    </select>
  </div>

  {novoItemRaridade === 'Lendário' && (
  <label className="flex items-center gap-2 text-sm text-[#e1c77c]">
    <input
      type="checkbox"
      checked={novoItemReliquia}
      onChange={e => setNovoItemReliquia(e.target.checked)}
      className="accent-[#c8a84b]"
    />
    Catalogar como relíquia
  </label>
)}


  {/* Lista */}
  {loadingItems ? (
    <div className="flex items-center gap-3 justify-center py-8">
      <div className="w-6 h-6 border border-[#c8a84b40] border-t-[#c8a84b] rounded-full animate-spin" />
      <p style={cinzel} className="text-[#8a7e68] text-xs tracking-widest">CARREGANDO...</p>
    </div>
  ) : (
    (() => {
      const lista = magicItems
        .filter(i => !filtroRaridade || i.rarity === filtroRaridade)
        .filter(i => !filtroTipo || i.type === filtroTipo);
      const sel = lista.find(i => i.id === itemDetalhes?.id) || null;

      async function revelarItem(item) {
        try {
          await api.patch(`/magic-items/${item.id}/revelar`);
          for (const p of personagens) {
            const res = await api.get(`/characters/${p.id}`);
            const char = res.data.data;
            const inv = char.data?.inventory || [];
            const temItem = inv.some(i => typeof i === 'object' && i.name === item.name);
            if (temItem) {
              const novoInv = inv.map(i =>
                typeof i === 'object' && i.name === item.name
                  ? { ...i, identificado: true, description: item.description, mechanics: item.mechanics }
                  : i
              );
              await api.put(`/characters/${p.id}`, { data: { ...char.data, inventory: novoInv } });
            }
          }
          setMagicItems(prev => prev.map(i => i.id === item.id ? { ...i, identificado: true } : i));
        } catch {
          alert('Erro ao revelar.');
        }
      }
      
            const detalhesItem = sel && (
            <div
              id={`detalhes-item-${sel.id}`}
              className="border-t border-[#c8a84b25] bg-[#161410] p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <p style={cinzel} className="text-[#f0e8d8] text-base font-semibold">{sel.name}</p>
                <button onClick={() => setItemDetalhes(null)} aria-label="Fechar detalhes"
                  className="text-[#8a7e68] hover:text-[#c8a84b] text-lg leading-none">×</button>
              </div>

              {!sel.identificado && (
                <p style={cinzel} className="text-[#b07050] text-xs tracking-[2px]">
                  ? NÃO IDENTIFICADO PELO JOGADOR
                </p>
              )}

              {sel.art_url && (
                <img
                  src={sel.art_url}
                  alt={sel.name}
                  loading="lazy"
                  className="max-h-64 w-full max-w-sm rounded-sm border border-[#c8a84b20]
                            bg-[#0f0e0c] object-contain"
                />
              )}

              {sel.description && (
                <p className="text-[#9a8e78] text-sm font-light leading-relaxed">{limparMarkdown(sel.description)}</p>
              )}

              {sel.mechanics && (
                <div className="bg-[#0f0e0c] border border-[#c8a84b10] px-3 py-2">
                  <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-1">MECÂNICA</p>
                  <p className="text-[#9a8e78] text-sm leading-relaxed">{limparMarkdown(sel.mechanics)}</p>
                </div>
              )}

              {sel.rarity === 'Lendário' && (
                <RevisarReliquia key={sel.id} itemId={sel.id} />
              )}

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#c8a84b10]">
                <select onChange={e => e.target.value && entregarItemMagico(sel, e.target.value)}
                  defaultValue=""
                  className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#9a8e78] px-2 py-1 text-xs focus:outline-none"
                  style={{ borderRadius: '2px' }}>
                  <option value="">Entregar...</option>
                  {personagens.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>

                {!sel.identificado && (
                  <button onClick={() => revelarItem(sel)}
                    className="text-xs border border-[#b07050] text-[#b07050] px-2 py-1 hover:bg-[#b0705020] transition-colors"
                    style={{ ...cinzel, borderRadius: '2px' }}>
                    REVELAR
                  </button>
                )}

                {sel.art_url ? (
                  <button onClick={() => setImagemVisualizando({ url: sel.art_url, tipo: 'item', id: sel.id })}
                    className="text-xs border border-[#c8a84b30] text-[#c8a84b] px-3 py-1 hover:bg-[#c8a84b10] transition-colors"
                    style={{ ...cinzel, borderRadius: '2px' }}>
                    🖼 Ver Imagem
                  </button>
                ) : (
                  <button onClick={() => setModalGerarArte({ tipo: 'item', id: sel.id })}
                    className="text-xs border border-[#c8a84b30] text-[#c8a84b] px-3 py-1 hover:bg-[#c8a84b10] transition-colors"
                    style={{ ...cinzel, borderRadius: '2px' }}>
                    🎨 Gerar Arte
                  </button>
                )}

                <button onClick={async () => {
                  if (!window.confirm('Tem certeza que deseja deletar este item?')) return;
                  await api.delete(`/magic-items/${sel.id}`);
                  setMagicItems(prev => prev.filter(i => i.id !== sel.id));
                  setItemDetalhes(null);
                }}
                  className="text-xs border border-red-600 text-red-600 px-2 py-1 hover:bg-red-600 hover:text-white transition-colors ml-auto"
                  style={{ ...cinzel, borderRadius: '2px' }}>
                  🗑 DELETAR ITEM
                </button>
              </div>
          </div>
);

      return (
        <>
          {lista.length === 0 && (
            <p className="text-[#8a7e68] text-sm text-center py-8">Nenhum item encontrado.</p>
          )}

          <div className="space-y-1.5">
            {lista.map(item => {
              const aberto = sel?.id === item.id;
              const raridade = normalizarRaridade(item.rarity);
              const cor = `var(--raridade-${raridade})`;

              return (
                <div
                  key={item.id}
                  className={`rounded-sm border bg-[#161410] ${
                    aberto ? 'border-[#c8a84b60]' : 'border-[#c8a84b20]'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={aberto}
                    aria-controls={aberto ? `detalhes-item-${item.id}` : undefined}
                    onClick={() => setItemDetalhes(aberto ? null : item)}
                    className="flex w-full items-center gap-3 px-3 py-2 text-left
                              hover:bg-[#c8a84b10] focus-visible:outline
                              focus-visible:outline-2 focus-visible:outline-[#c8a84b]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-sm text-[#e8e0d0]">
                        {item.name}
                      </span>
                      {item.type && <span className="text-xs text-[#b5a78e]">{item.type}</span>}
                    </span>

                    <span className="shrink-0 text-xs" style={{ color: cor }}>
                      {ROTULO_RARIDADE[raridade]}
                    </span>

                    <span aria-hidden="true" className="shrink-0 text-[#c8a84b]">
                      {aberto ? '−' : '+'}
                    </span>
                  </button>

                  {aberto && detalhesItem}
                </div>
              );
            })}
          </div>
        </>
      );
    })()
  )}
</div>

{/* RESUMO DE REGRAS */}
<div className="mt-12">
  <div className="w-16 h-px bg-[#c8a84b30] mb-8" />
  <p style={cinzel} className="text-[#b07050] text-xs tracking-[4px] mb-2 opacity-70">CONSULTA RÁPIDA</p>
  <h2 style={cinzel} className="text-xl text-[#f0e8d8] font-semibold mb-6">Resumo de Regras</h2>

  <div className="flex flex-col sm:flex-row gap-2 mb-6">
    <select value={rulesSistema} onChange={e => setRulesSistema(e.target.value)}
      className="bg-[#161410] border border-[#c8a84b20] text-[#9a8e78] px-3 py-2 text-xs focus:outline-none focus:border-[#c8a84b50]"
      style={{ borderRadius: '2px' }}>
      {sistemas.map(s => <option key={s} value={s}>{s}</option>)}
    </select>
    <input value={rulesQuery} onChange={e => setRulesQuery(e.target.value)}
      onKeyDown={e => e.key === 'Enter' && buscarRegra()}
      placeholder='Ex: "Caído", "Envenenado", "Grapple", "Ação de Espreita"...'
      className="bg-[#161410] border border-[#c8a84b20] text-[#9a8e78] px-3 py-2 flex-1 text-sm focus:outline-none focus:border-[#c8a84b50] placeholder-[#3a3020]"
      style={{ borderRadius: '2px' }} />
    <button onClick={buscarRegra} disabled={buscandoRegra}
      className="bg-[#c8a84b] text-[#0f0e0c] px-5 py-2 text-xs font-bold hover:bg-[#e0c060] transition-colors disabled:opacity-50"
      style={{ ...cinzel, borderRadius: '2px' }}>
      {buscandoRegra ? '⟳ BUSCANDO...' : '⚲ BUSCAR'}
    </button>
  </div>

  {buscandoRegra && (
    <div className="flex flex-col sm:flex-row gap-2 mb-6">
      <div className="w-6 h-6 border border-[#c8a84b40] border-t-[#c8a84b] rounded-full animate-spin" />
      <p style={cinzel} className="text-[#8a7e68] text-xs tracking-widest">CONSULTANDO...</p>
    </div>
  )}

  {rulesResult && !buscandoRegra && (
    <div className="border border-[#c8a84b20] bg-[#161410] p-6 space-y-4">
      <div>
        <h3 style={cinzel} className="text-[#f0e8d8] text-lg font-semibold">{rulesResult.titulo}</h3>
        <p className="text-[#c8a84b] text-sm mt-1 font-light">{rulesResult.resumo}</p>
      </div>
      <div className="border-t border-[#c8a84b10] pt-4">
        <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-2">REGRA COMPLETA</p>
        <p className="text-[#a09880] text-sm leading-relaxed font-light">{rulesResult.detalhes}</p>
      </div>
      {rulesResult.fonte && (
        <div className="border-t border-[#c8a84b10] pt-3">
          <p style={cinzel} className="text-[#8a7e68] text-xs">📖 {rulesResult.fonte}</p>
        </div>
      )}
    </div>
  )}
</div>

{/* RELÓGIO DE PRESSÃO */}
<div className="mt-12">
  <div className="w-16 h-px bg-[#c8a84b30] mb-8" />
  <p style={cinzel} className="text-[#b07050] text-xs tracking-[4px] mb-2 opacity-70">TENSÃO</p>
  <h2 style={cinzel} className="text-xl text-[#f0e8d8] font-semibold mb-6">Relógio de Pressão</h2>

  <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center mb-6">
    <div>
      <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">DURAÇÃO (segundos)</label>
      <input type="number" min={10} max={600} value={countdownDuracao}
        onChange={e => setCountdownDuracao(Number(e.target.value))}
        disabled={countdownAtivo}
        className="bg-[#161410] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-32 text-sm text-center focus:outline-none focus:border-[#c8a84b50] disabled:opacity-50"
        style={{ borderRadius: '2px' }} />
    </div>
    <div className="flex gap-2 mt-4 sm:mt-0 sm:self-end">
      {!countdownAtivo ? (
        <button onClick={ativarCountdown}
          className="bg-[#8a2020] text-[#f0e8d8] px-5 py-2 text-xs font-bold hover:bg-[#aa3030] transition-colors"
          style={{ ...cinzel, borderRadius: '2px' }}>
          ⏱ INICIAR
        </button>
      ) : (
        <button onClick={pararCountdown}
          className="border border-red-600 text-red-600 px-5 py-2 text-xs font-bold hover:border-red-600 hover:text-red-600 transition-colors"
          style={{ ...cinzel, borderRadius: '2px' }}>
          ✕ PARAR
        </button>
      )}
    </div>
  </div>

  {countdownAtivo && countdownDisplay && (
    <div className="border border-red-900 bg-[#1a0808] p-8 text-center"
      style={{ borderRadius: '2px' }}>
      <p style={cinzel} className="text-red-600 text-xs tracking-[4px] mb-2">TEMPO RESTANTE</p>
      <p style={cinzel} className="text-red-500 text-6xl font-bold tracking-widest">
        {countdownDisplay}
      </p>
    </div>
  )}
</div>

{/* HISTÓRICO DE SESSÕES */}
<div className="mt-12">
  <div className="w-16 h-px bg-[#c8a84b30] mb-8" />
  <p style={cinzel} className="text-[#b07050] text-xs tracking-[4px] mb-2 opacity-70">CRÔNICAS</p>
  <h2 style={cinzel} className="text-xl text-[#f0e8d8] font-semibold mb-6">Histórico de Sessões</h2>

  {/* Nova sessão */}
  <div className="border border-[#c8a84b20] bg-[#161410] p-6 mb-6">
    <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-4">REGISTRAR SESSÃO</p>
    <div className="flex gap-2 mb-3">
      <input type="number" value={novaSessao.session_number}
        onChange={e => setNovaSessao(p => ({ ...p, session_number: Number(e.target.value) }))}
        className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#c8a84b] px-3 py-2 w-20 text-sm text-center focus:outline-none focus:border-[#c8a84b50]"
        style={{ borderRadius: '2px' }}
        placeholder="Nº" aria-label="Nº" />
      <input value={novaSessao.title}
        onChange={e => setNovaSessao(p => ({ ...p, title: e.target.value }))}
        placeholder="Título da sessão..." aria-label="Título da sessão..."
        className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 flex-1 text-sm focus:outline-none focus:border-[#c8a84b50] placeholder-[#3a3020]"
        style={{ borderRadius: '2px' }} />
    </div>
    <textarea value={novaSessao.summary}
      onChange={e => setNovaSessao(p => ({ ...p, summary: e.target.value }))}
      placeholder="Resumo do que aconteceu na sessão..." aria-label="Resumo do que aconteceu na sessão..."
      rows={4}
      className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full text-sm focus:outline-none focus:border-[#c8a84b50] placeholder-[#3a3020] resize-none mb-3"
      style={{ borderRadius: '2px' }} />
    <button onClick={criarSessao} disabled={salvandoSessao}
      className="bg-[#c8a84b] text-[#0f0e0c] px-5 py-2 text-xs font-bold hover:bg-[#e0c060] transition-colors disabled:opacity-50"
      style={{ ...cinzel, borderRadius: '2px' }}>
      {salvandoSessao ? '⟳ SALVANDO...' : '✦ SALVAR SESSÃO'}
    </button>
  </div>

  {/* Lista de sessões */}
  {sessoes.length === 0 ? (
    <p className="text-[#8a7e68] text-sm text-center py-8">Nenhuma sessão registrada.</p>
  ) : (
    <div className="space-y-2">
      {sessoes.map(s => (
        <div key={s.id} className="border border-[#c8a84b15] bg-[#161410]"
          style={{ borderRadius: '2px' }}>
          <div className="px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-[#1c1a16] transition-colors"
            onClick={() => setSessaoExpandida(sessaoExpandida === s.id ? null : s.id)}>
            <div className="flex items-center gap-3">
              <span style={cinzel} className="text-[#c8a84b] text-xs opacity-60">#{s.session_number}</span>
              <span style={cinzel} className="text-[#e8e0d0] text-sm">{s.title}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[#8a7e68] text-xs">
                {new Date(s.created_at).toLocaleDateString('pt-BR')}
              </span>
              <button onClick={e => { e.stopPropagation(); deletarSessao(s.id); }}
                className="text-red-600 hover:text-red-600 text-sm transition-colors">×</button>
              <span className="text-[#8a7e68] text-xs">{sessaoExpandida === s.id ? '▲' : '▼'}</span>
            </div>
          </div>
          {sessaoExpandida === s.id && s.summary && (
            <div className="px-4 pb-4 border-t border-[#c8a84b10] pt-3">
              <p className="text-[#8a8070] text-sm leading-relaxed font-light">{s.summary}</p>
            </div>
          )}
        </div>
      ))}
    </div>
  )}
</div>


{/* CALCULADORA DE XP 
<div className="mt-12">
  <div className="w-16 h-px bg-[#c8a84b30] mb-8" />
  <p style={cinzel} className="text-[#b07050] text-xs tracking-[4px] mb-2 opacity-70">RECOMPENSAS</p>
  <h2 style={cinzel} className="text-xl text-[#f0e8d8] font-semibold mb-6">Calculadora de XP</h2>

  <div className="border border-[#c8a84b20] bg-[#161410] p-6 mb-4">
    <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-4">MONSTROS DERROTADOS</p>
    <div className="space-y-2 mb-4">
      {monstros.map((m, idx) => (
        <div key={idx} className="flex gap-2">
          <input value={m.nome}
            onChange={e => {
              const novos = [...monstros];
              novos[idx].nome = e.target.value;
              setMonstros(novos);
            }}
            placeholder="Nome do monstro..." aria-label="Nome do monstro..."
            className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 flex-1 text-sm focus:outline-none focus:border-[#c8a84b50] placeholder-[#3a3020]"
            style={{ borderRadius: '2px' }} />
          <input type="number" min={0} value={m.xp}
            onChange={e => {
              const novos = [...monstros];
              novos[idx].xp = e.target.value;
              setMonstros(novos);
            }}
            placeholder="XP" aria-label="XP"
            className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#c8a84b] px-3 py-2 w-24 text-sm text-center focus:outline-none focus:border-[#c8a84b50]"
            style={{ borderRadius: '2px' }} />
          <button onClick={() => setMonstros(prev => prev.filter((_, i) => i !== idx))}
            className="text-red-600 hover:text-red-600 text-sm transition-colors px-2">×</button>
        </div>
      ))}
    </div>
    <button onClick={() => setMonstros(prev => [...prev, { nome: '', xp: 0 }])}
      className="border border-[#c8a84b30] text-[#c8a84b] px-3 py-1 text-xs hover:bg-[#c8a84b10] transition-colors mb-4"
      style={{ ...cinzel, borderRadius: '2px' }}>
      + MONSTRO
    </button>

    <div className="flex gap-2">
      <button onClick={calcularXp}
        className="bg-[#c8a84b] text-[#0f0e0c] px-5 py-2 text-xs font-bold hover:bg-[#e0c060] transition-colors"
        style={{ ...cinzel, borderRadius: '2px' }}>
        ⚔ CALCULAR
      </button>
    </div>
  </div>

  {xpCalculado && (
    <div className="border border-[#c8a84b30] bg-[#161410] p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-1">RESULTADO</p>
          <p className="text-[#8a8070] text-sm">Total: <span className="text-[#e8e0d0]">{xpCalculado.total} XP</span> ÷ {personagens.length} personagens</p>
        </div>
        <p style={cinzel} className="text-[#c8a84b] text-3xl font-bold">{xpCalculado.porPersonagem} XP</p>
      </div>
      <button onClick={distribuirXp}
        className="bg-[#b07050] text-[#f0e8d8] px-5 py-2 text-xs font-bold hover:bg-[#c08060] transition-colors w-full"
        style={{ ...cinzel, borderRadius: '2px' }}>
        ✦ DISTRIBUIR PARA TODOS OS PERSONAGENS
      </button>
    </div>
  )}
</div>
*/} 

      {/* ENCONTROS */}
      <div id="encontros-preparados" className="mt-12">
        <div className="w-16 h-px bg-[#c8a84b30] mb-8" />
        <p style={cinzel} className="text-[#b07050] text-xs tracking-[4px] mb-2 opacity-70">
          IMPROVISO
        </p>
        <h2 style={cinzel} className="text-xl text-[#f0e8d8] font-semibold mb-6">
          Encontros
        </h2>

        <div className="flex flex-col sm:flex-row gap-2 mb-4">
          <div className="flex flex-wrap gap-2 mb-3">
            {MODELOS.encontro.map(m => (
              <button key={m.id} onClick={() => aplicarModeloEncontro(m)}
                className="border border-[#c8a84b30] text-[#c8a84b] px-3 py-1 text-xs hover:bg-[#c8a84b10] transition-colors"
                style={{ ...cinzel, borderRadius: '2px' }}>
                {m.emoji} {m.label}
              </button>
            ))}
          </div>
          <select value={encounterConfig.bioma} onChange={e => setEncounterConfig(p => ({ ...p, bioma: e.target.value }))}
            className="bg-[#161410] border border-[#c8a84b20] text-[#9a8e78] px-3 py-2 text-xs focus:outline-none focus:border-[#c8a84b50]"
            style={{ borderRadius: '2px' }}>
            {['Floresta', 'Masmorra', 'Cidade', 'Deserto', 'Montanha', 'Pântano', 'Costa', 'Planície', 'Subterrâneo'].map(b => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
          <input type="number" min={1} max={20} value={encounterConfig.nivel}
            onChange={e => setEncounterConfig(p => ({ ...p, nivel: Number(e.target.value) }))}
            className="bg-[#161410] border border-[#c8a84b20] text-[#c8a84b] px-3 py-2 w-20 text-sm text-center focus:outline-none focus:border-[#c8a84b50]"
            style={{ borderRadius: '2px' }} />
          <input value={encounterConfig.contexto} onChange={e => setEncounterConfig(p => ({ ...p, contexto: e.target.value }))}
            placeholder="Contexto extra (opcional)..." aria-label="Contexto extra (opcional)..."
            className="bg-[#161410] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 flex-1 text-sm focus:outline-none focus:border-[#c8a84b50] placeholder-[#3a3020]"
            style={{ borderRadius: '2px' }} />
          <button onClick={gerarEncounter} disabled={gerandoEncounter || abrindoEncontro}
            className="bg-[#c8a84b] text-[#0f0e0c] px-5 py-2 text-xs font-bold hover:bg-[#e0c060] transition-colors disabled:opacity-50"
            style={{ ...cinzel, borderRadius: '2px' }}>
            {gerandoEncounter ? '⟳ GERANDO...' : '⚔ GERAR'}
          </button>
        </div>

        <label className="flex items-center gap-2 mb-4 text-[#9a8e78] text-xs cursor-pointer">
            <input type="checkbox" checked={encounterConfig.usar_mundo}
              onChange={e => setEncounterConfig(p => ({ ...p, usar_mundo: e.target.checked }))} />
            <span style={cinzel} className="tracking-widest">USAR ESTADO DO MUNDO</span>
          </label>

          <div className="mb-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={gerandoEncounter || abrindoEncontro}
              onClick={() => abrirEditorEncontro({ titulo: '', inimigos: [] })}
              className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#c8a84b]"
            >
              + Encontro do zero
            </button>

            <select
              value=""
              disabled={gerandoEncounter || abrindoEncontro || encontrosSalvos.length === 0}
              onChange={e => abrirEncontroSalvo(e.target.value)}
              aria-label="Abrir encontro salvo"
              className="rounded-sm border border-[#c8a84b25] bg-[#161410] px-3 py-2 text-sm"
            >
              <option value="">Abrir encontro salvo…</option>
              {encontrosSalvos.map(e => (
                <option key={e.id} value={e.id}>{e.titulo}</option>
              ))}
            </select>
          </div>

          {erroEncontro && <p role="alert" className="mb-3 text-sm text-red-400">{erroEncontro}</p>}

          {encounter && !abrindoEncontro && (
            <EncontroEditor
              key={chaveEditorEncontro}
              inicial={encounter}
              locais={locaisEncontro}
              onSalvo={atualizarListaEncontros}
              onCombate={carregarEncontroNoCombate}
              podeCarregar={!combateAtivo && !combatentes.some(c => c.tipo === 'monstro')}
            />
          )}
        </div>

{/* VOZES NA CABEÇA */}
<div className="mt-12">
  <div className="w-16 h-px bg-[#c8a84b30] mb-8" />
  <p style={cinzel} className="text-[#b07050] text-xs tracking-[4px] mb-2 opacity-70">SUSSURROS</p>
  <h2 style={cinzel} className="text-xl text-[#f0e8d8] font-semibold mb-6">Vozes na Cabeça</h2>

  <AbasCartao ativa={abaVozes} onMudar={setAbaVozes} abas={[
    { id: 'sussurros', rotulo: 'Sussurrar', icone: '🔮' },
    { id: 'pressagios', rotulo: 'Presságios', icone: '🌒', contador: presagios.filter(p => !p.cumprido).length },
    { id: 'profecias', rotulo: 'Profecias', icone: '📜', contador: profecias.filter(p => p.status !== 'cumprida').length },
  ]}>

    {abaVozes === 'sussurros' && (
      <div className="p-6">
        <div className="flex flex-col gap-3">
          <select value={personagemDestino} onChange={e => setPersonagemDestino(e.target.value)}
            className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#9a8e78] px-3 py-2 text-sm focus:outline-none focus:border-[#c8a84b50]"
            style={{ borderRadius: '2px' }}>
            <option value="">Selecionar personagem...</option>
            {personagens.map(p => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <textarea value={mensagemSecreta} onChange={e => setMensagemSecreta(e.target.value)}
            placeholder="Ex: Você percebe que o Paladino está com a bolsa aberta..." aria-label="Mensagem secreta"
            rows={3}
            className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 text-sm focus:outline-none focus:border-[#c8a84b50] placeholder-[#3a3020] resize-none"
            style={{ borderRadius: '2px' }} />
          <button onClick={enviarMensagemSecreta} disabled={enviandoMensagem || !personagemDestino || !mensagemSecreta.trim()}
            className="bg-[#a86aa8] text-[#f0e8d8] px-5 py-2 text-xs font-bold hover:bg-[#aa60aa] transition-colors disabled:opacity-50"
            style={{ ...cinzel, borderRadius: '2px' }}>
            {enviandoMensagem ? '⟳ ENVIANDO...' : '🔮 SUSSURRAR'}
          </button>
        </div>
      </div>
    )}

    {abaVozes === 'pressagios' && (
      <div>
        <div className="px-6 py-4 border-b border-[#c8a84b15] flex items-center justify-between">
          <div>
            <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">PRESSÁGIOS</p>
            <p className="text-[#8a7e68] text-xs mt-1">Sinais do destino — revelados quando o tempo chegar</p>
          </div>
          <button onClick={() => setAdicionandoPresagio(!adicionandoPresagio)}
            className="border border-[#c8a84b30] text-[#c8a84b] px-3 py-1 text-xs hover:bg-[#c8a84b10] transition-colors"
            style={{ ...cinzel, borderRadius: '2px' }}>
            + Adicionar
          </button>
        </div>

        {adicionandoPresagio && (
          <div className="px-6 py-4 border-b border-[#c8a84b15]">
            <textarea
              value={novoPresagio}
              onChange={e => setNovoPresagio(e.target.value)}
              placeholder="Ex: Uma coruja branca pousou no ombro do ferreiro na noite anterior à batalha..." aria-label="Novo presságio"
              rows={3}
              className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-4 py-3 w-full focus:outline-none focus:border-[#c8a84b50] resize-none mb-3 text-sm"
              style={{ borderRadius: '2px' }} />
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  if (!novoPresagio.trim()) return;
                  try {
                    const res = await api.post('/presagios', { texto: novoPresagio.trim() });
                    setPresagios(prev => [res.data.data, ...prev]);
                    setNovoPresagio('');
                    setAdicionandoPresagio(false);
                  } catch { alert('Erro ao adicionar presságio.'); }
                }}
                className="bg-[#c8a84b] text-[#0f0e0c] px-4 py-2 text-xs font-bold hover:bg-[#e0c060] transition-colors btn-shimmer"
                style={{ ...cinzel, borderRadius: '2px' }}>
                Salvar
              </button>
              <button onClick={() => { setAdicionandoPresagio(false); setNovoPresagio(''); }}
                className="border border-[#c8a84b20] text-[#8a7e68] px-4 py-2 text-xs hover:text-[#c8a84b] transition-colors"
                style={{ ...cinzel, borderRadius: '2px' }}>
                Cancelar
              </button>
            </div>
          </div>
        )}

        <div className="divide-y divide-[#c8a84b10]">
          {presagios.length === 0 ? (
            <p className="px-6 py-6 text-[#8a7e68] text-sm text-center" style={cinzel}>
              Nenhum presságio registrado.
            </p>
          ) : (
            presagios.map(p => (
              <div key={p.id} className={`px-6 py-4 flex items-start gap-4 ${p.cumprido ? 'opacity-40' : ''}`}>
                <span className="text-lg mt-0.5">{p.cumprido ? '✓' : '🔮'}</span>
                <p className="flex-1 text-[#a09880] text-sm leading-relaxed italic">"{p.texto}"</p>
                <div className="flex gap-2 flex-shrink-0">
                  {!p.cumprido && (
                    <button
                      onClick={async () => {
                        try {
                          await api.patch(`/presagios/${p.id}/cumprir`);
                          setPresagios(prev => prev.map(x => x.id === p.id ? { ...x, cumprido: true } : x));
                        } catch { alert('Erro ao cumprir presságio.'); }
                      }}
                      className="text-[#4a8a4a] border border-[#4a8a4a30] px-2 py-1 text-xs hover:border-[#4a8a4a] transition-colors"
                      style={{ ...cinzel, borderRadius: '2px' }}
                      title="Marcar como cumprido">
                      ✓
                    </button>
                  )}
                  <button
                    onClick={async () => {
                      if (!window.confirm('Deletar este presságio?')) return;
                      try {
                        await api.delete(`/presagios/${p.id}`);
                        setPresagios(prev => prev.filter(x => x.id !== p.id));
                      } catch { alert('Erro ao deletar.'); }
                    }}
                    className="text-red-600 border border-red-600 border-opacity-30 px-2 py-1 text-xs hover:border-red-600 hover:text-red-600 transition-colors"
                    style={{ borderRadius: '2px' }}>
                    ×
                  </button>
                  <button onClick={() => setModalEnviarPresagio(p.id)}
                    className="text-[#6a8aaa] border border-[#6a8aaa30] px-2 py-1 text-xs hover:border-[#6a8aaa] transition-colors"
                    style={{ ...cinzel, borderRadius: '2px' }}
                    title="Enviar aos jogadores">
                    📨
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    )}

    {abaVozes === 'profecias' && (
      <div>
        <div className="px-6 py-4 border-b border-[#c8a84b15] flex items-center justify-between">
          <div>
            <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">PROFECIAS</p>
            <p className="text-[#8a7e68] text-xs mt-1">Condições que, uma vez cumpridas, revelam seu significado</p>
          </div>
          <button onClick={() => setAdicionandoProfecia(!adicionandoProfecia)}
            className="border border-[#c8a84b30] text-[#c8a84b] px-3 py-1 text-xs hover:bg-[#c8a84b10] transition-colors"
            style={{ ...cinzel, borderRadius: '2px' }}>
            + Adicionar
          </button>
        </div>

        {adicionandoProfecia && (
          <div className="px-6 py-4 border-b border-[#c8a84b15] flex flex-col gap-3">
            <textarea value={novaProfeciaTexto} onChange={e => setNovaProfeciaTexto(e.target.value)}
              placeholder='Ex: "Quando o portador do Ápice derramar sangue no templo..."' aria-label="Texto da profecia"
              rows={2}
              className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-4 py-3 w-full focus:outline-none focus:border-[#c8a84b50] resize-none text-sm"
              style={{ borderRadius: '2px' }} />
            <input value={novaProfeciaCondicao} onChange={e => setNovaProfeciaCondicao(e.target.value)}
              placeholder="Condição de cumprimento (só você vê, ex: Grypsi sangra no altar de Kemet-Shur)" aria-label="Condição de cumprimento"
              className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-4 py-2 w-full focus:outline-none focus:border-[#c8a84b50] text-sm"
              style={{ borderRadius: '2px' }} />
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  if (!novaProfeciaTexto.trim() || !novaProfeciaCondicao.trim()) return;
                  try {
                    const res = await api.post('/prophecies', {
                      campaign_id: CAMPANHA_ID,
                      texto: novaProfeciaTexto.trim(),
                      condicao: novaProfeciaCondicao.trim()
                    });
                    setProfecias(prev => [res.data.data, ...prev]);
                    setNovaProfeciaTexto('');
                    setNovaProfeciaCondicao('');
                    setAdicionandoProfecia(false);
                  } catch { alert('Erro ao adicionar profecia.'); }
                }}
                className="bg-[#c8a84b] text-[#0f0e0c] px-4 py-2 text-xs font-bold hover:bg-[#e0c060] transition-colors"
                style={{ ...cinzel, borderRadius: '2px' }}>
                Salvar
              </button>
              <button onClick={() => { setAdicionandoProfecia(false); setNovaProfeciaTexto(''); setNovaProfeciaCondicao(''); }}
                className="border border-[#c8a84b20] text-[#8a7e68] px-4 py-2 text-xs hover:text-[#c8a84b] transition-colors"
                style={{ ...cinzel, borderRadius: '2px' }}>
                Cancelar
              </button>
            </div>
          </div>
        )}

        <div className="divide-y divide-[#c8a84b10]">
          {profecias.length === 0 ? (
            <p className="px-6 py-6 text-[#8a7e68] text-sm text-center" style={cinzel}>
              Nenhuma profecia registrada.
            </p>
          ) : (
            profecias.map(p => {
              const STATUS_COR = { pendente: '#a86aa8', parcial: '#8a7020', cumprida: '#4a8a4a' };
              return (
                <div key={p.id} className="px-6 py-4">
                  <div className="flex items-start justify-between gap-4">
                    <p className="flex-1 text-[#a09880] text-sm leading-relaxed italic">"{p.texto}"</p>
                    <button
                      onClick={async () => {
                        if (!window.confirm('Deletar esta profecia?')) return;
                        try {
                          await api.delete(`/prophecies/${p.id}`);
                          setProfecias(prev => prev.filter(x => x.id !== p.id));
                        } catch { alert('Erro ao deletar.'); }
                      }}
                      className="text-red-600 border border-red-600 border-opacity-30 px-2 py-1 text-xs hover:border-red-600 hover:text-red-600 transition-colors flex-shrink-0"
                      style={{ borderRadius: '2px' }}>
                      ×
                    </button>
                  </div>
                  <div className="flex items-center gap-2 mt-3">
                    {['pendente', 'parcial', 'cumprida'].map(status => (
                      <button key={status}
                        onClick={async () => {
                          try {
                            await api.patch(`/prophecies/${p.id}`, { status });
                            setProfecias(prev => prev.map(x => x.id === p.id ? { ...x, status } : x));
                          } catch { alert('Erro ao atualizar.'); }
                        }}
                        className="px-2 py-1 text-xs border transition-all"
                        style={{
                          borderRadius: '2px', ...cinzel,
                          borderColor: p.status === status ? STATUS_COR[status] : '#c8a84b15',
                          backgroundColor: p.status === status ? `${STATUS_COR[status]}20` : 'transparent',
                          color: p.status === status ? STATUS_COR[status] : '#4a4030',
                        }}>
                        {status.toUpperCase()}
                      </button>
                    ))}
                    <span className="text-[#8a7e68] text-xs ml-2" title="Só você vê">🔒 {p.condicao}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    )}
  </AbasCartao>
</div>

      {/* MODAL ENVIAR PRESSÁGIO */}
      {modalEnviarPresagio && createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 px-4"
          onClick={() => setModalEnviarPresagio(null)}>
          <div className="modal-anim bg-[#161410] border border-[#c8a84b30] max-w-sm w-full p-6" style={{ borderRadius: '2px' }}
            onClick={e => e.stopPropagation()}>
            <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-4">ENVIAR PRESSÁGIO</p>
            <button onClick={() => enviarPresagio(modalEnviarPresagio, null)}
              className="w-full border border-[#c8a84b30] text-[#c8a84b] py-2 text-xs mb-2 hover:bg-[#c8a84b10] transition-colors"
              style={{ ...cinzel, borderRadius: '2px' }}>
              Enviar a Todos
            </button>
            {personagens.map(p => (
              <button key={p.id} onClick={() => enviarPresagio(modalEnviarPresagio, p.id)}
                className="w-full border border-[#c8a84b15] text-[#9a8e78] py-2 text-xs mb-2 hover:border-[#c8a84b40] hover:text-[#c8a84b] transition-colors"
                style={{ ...cinzel, borderRadius: '2px' }}>
                {p.name}
              </button>
            ))}
          </div>
        </div>,
        document.body
      )}

      {/* GERADOR DE NOMES — fixo */}
      <div className="fixed bottom-6 right-6 z-50">
        <div className="bg-[#161410] border border-[#c8a84b30] shadow-lg" style={{ borderRadius: '2px' }}>
          
          {/* Header clicável */}
          <button
            onClick={() => setNomeAberto(prev => !prev)}
            className="flex items-center justify-between gap-4 px-4 py-3 w-full hover:bg-[#c8a84b08] transition-colors">
            <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">GERAR NOME</p>
            <span className="text-[#8a7e68] text-xs transition-transform"
              style={{ transform: nomeAberto ? 'rotate(180deg)' : 'rotate(0deg)' }}>▲</span>
          </button>

          {/* Conteúdo colapsável */}
          {nomeAberto && (
            <div className="px-4 pb-4 border-t border-[#c8a84b15]">
              <div className="flex gap-2 mb-2 mt-3">
                <select value={racaNome} onChange={e => setRacaNome(e.target.value)}
                  className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#8a7e68] px-2 py-1 text-xs focus:outline-none"
                  style={{ borderRadius: '2px' }}>
                  {['Humano','Elfo','Anão','Halfling','Gnomo','Meio-Orc','Tiefling','Draconato'].map(r => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
                <button onClick={gerarNome}
                  className="bg-[#c8a84b] text-[#0f0e0c] px-3 py-1 text-xs font-bold hover:bg-[#e0c060] transition-colors"
                  style={{ ...cinzel, borderRadius: '2px' }}>
                  ⚄
                </button>
              </div>
              {nomeGerado && (
                <p style={cinzel} className="text-[#f0e8d8] text-sm text-center tracking-widest">{nomeGerado}</p>
              )}
            </div>
          )}
        </div>
      </div>

      {modalFalaNpc && (
        <FalaNpcModal npc={modalFalaNpc} personagens={personagens}
          campanhaId={CAMPANHA_ID} onClose={() => setModalFalaNpc(null)} />
      )}

      {/* MODAL HABILIDADE NPC */}
      {modalSkillNpc && createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 px-4"
          onClick={() => { setModalSkillNpc(null); setDescricaoSkillNpc(null); }}>
          <div className="bg-[#161410] border border-[#c8a84b30] max-w-lg w-full max-h-[80vh] overflow-y-auto"
            style={{ borderRadius: '2px' }}
            onClick={e => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-[#c8a84b15] flex items-center justify-between">
              <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">HABILIDADE</p>
              <button onClick={() => { setModalSkillNpc(null); setDescricaoSkillNpc(null); }}
                className="text-[#8a7e68] hover:text-[#c8a84b] text-xl transition-colors">×</button>
            </div>
            <div className="px-6 py-6">
              {carregandoSkillNpc && (
                <div className="flex flex-col items-center py-10 gap-4">
                  <div className="w-8 h-8 border border-[#c8a84b40] border-t-[#c8a84b] rounded-full animate-spin" />
                  <p style={cinzel} className="text-[#8a7e68] text-xs tracking-widest">CONSULTANDO A IA...</p>
                </div>
              )}
              {!carregandoSkillNpc && descricaoSkillNpc && !descricaoSkillNpc.error && (
                <div className="flex flex-col gap-5">
                  <h2 style={cinzel} className="text-[#f0e8d8] text-xl font-semibold">{descricaoSkillNpc.name || modalSkillNpc}</h2>
                  {descricaoSkillNpc.description && (
                    <div>
                      <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-2">DESCRIÇÃO</p>
                      <p className="text-[#a09880] text-base leading-relaxed font-light">{descricaoSkillNpc.description}</p>
                    </div>
                  )}
                  {descricaoSkillNpc.mechanics && (
                    <div className="border border-[#c8a84b15] bg-[#0f0e0c] px-4 py-4">
                      <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-2">EM JOGO</p>
                      <p className="text-[#8a8070] text-sm leading-relaxed font-light">{descricaoSkillNpc.mechanics}</p>
                    </div>
                  )}
                </div>
              )}
              {!carregandoSkillNpc && descricaoSkillNpc?.error && (
                <p className="text-red-400 text-sm text-center py-8">{descricaoSkillNpc.error}</p>
              )}
            </div>
            <div className="px-6 pb-6">
              <button onClick={() => { setModalSkillNpc(null); setDescricaoSkillNpc(null); }}
                className="border border-[#c8a84b30] text-[#9a8e78] px-6 py-2 text-xs tracking-widest hover:border-[#c8a84b60] hover:text-[#c8a84b] transition-colors w-full"
                style={{ ...cinzel, borderRadius: '2px' }}>
                Fechar
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {modalEntregarItem && (
  <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 px-4"
    onClick={() => { setModalEntregarItem(null); setAbaEntregarItem('digitar'); setJogadorOrigem(null); setItemSelecionado(null); }}>
    <div className="bg-[#161410] border border-[#c8a84b30] max-w-md w-full p-6"
      style={{ borderRadius: '2px' }}
      onClick={e => e.stopPropagation()}>
      
      <div className="flex justify-between items-start mb-4">
        <p style={cinzel} className="text-[#c8a84b] text-sm font-bold">
          📦 Entregar Item para {modalEntregarItem.personagem.name}
        </p>
        <button onClick={() => { setModalEntregarItem(null); setAbaEntregarItem('digitar'); setJogadorOrigem(null); setItemSelecionado(null); }}
          className="text-[#8a7e68] hover:text-[#c8a84b] text-xl">✕</button>
      </div>

      {/* Abas */}
      <div className="flex gap-px mb-4 border-b border-[#c8a84b15]">
        <button onClick={() => setAbaEntregarItem('digitar')}
          className="px-4 py-2 text-xs transition-colors"
          style={{ ...cinzel, borderBottom: abaEntregarItem === 'digitar' ? '2px solid #c8a84b' : '2px solid transparent', color: abaEntregarItem === 'digitar' ? '#c8a84b' : '#8a7e68' }}>
          Digitar Item
        </button>
        <button onClick={() => setAbaEntregarItem('inventario')}
          className="px-4 py-2 text-xs transition-colors"
          style={{ ...cinzel, borderBottom: abaEntregarItem === 'inventario' ? '2px solid #c8a84b' : '2px solid transparent', color: abaEntregarItem === 'inventario' ? '#c8a84b' : '#8a7e68' }}>
          Do Inventário
        </button>
      </div>

      {/* Aba digitar */}
      {abaEntregarItem === 'digitar' && (
        <>
          <input
            value={nomeItemEntregar}
            onChange={e => setNomeItemEntregar(e.target.value)}
            placeholder="Nome do item..." aria-label="Nome do item..."
            className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-4 py-2 w-full text-sm focus:outline-none focus:border-[#c8a84b50] mb-4"
            style={{ borderRadius: '2px' }}
            onKeyDown={e => e.key === 'Enter' && entregarItemModal()}
          />
          <button onClick={entregarItemModal}
            disabled={entregandoItem || !nomeItemEntregar.trim()}
            className="bg-[#c8a84b] text-[#0f0e0c] px-6 py-2 text-xs font-bold w-full hover:bg-[#e0c060] transition-colors disabled:opacity-50"
            style={{ ...cinzel, borderRadius: '2px' }}>
            {entregandoItem ? '⟳ ENTREGANDO...' : '✦ ENTREGAR'}
          </button>
        </>
      )}

      
      {/* Aba inventário */}
      {abaEntregarItem === 'inventario' && (
        <>
          {/* Seleciona jogador de origem */}
          {!jogadorOrigem ? (
            <>
              <p style={cinzel} className="text-[#8a7e68] text-xs tracking-[2px] mb-2">TIRAR DE QUAL JOGADOR:</p>
              <div className="flex flex-col gap-2 max-h-48 overflow-y-auto">
                {personagens
                  .filter(p => p.id !== modalEntregarItem.personagem.id)
                  .map(p => (
                    <button key={p.id}
                      onClick={() => setJogadorOrigem(p)}
                      className="border border-[#c8a84b20] text-[#e8e0d0] px-4 py-2 text-sm text-left hover:border-[#c8a84b50] hover:bg-[#c8a84b08] transition-colors"
                      style={{ borderRadius: '2px' }}>
                      {p.data?.name || p.name}
                    </button>
                  ))}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 mb-3">
                <button onClick={() => { setJogadorOrigem(null); setItemSelecionado(null); }}
                  className="text-[#8a7e68] hover:text-[#c8a84b] text-xs">← Voltar</button>
                <p style={cinzel} className="text-[#c8a84b] text-xs">
                  Inventário de {jogadorOrigem.data?.name || jogadorOrigem.name}
                </p>
              </div>
              <div className="flex flex-col gap-2 max-h-48 overflow-y-auto mb-4">
                {(jogadorOrigem.data?.inventory || []).map((item, i) => {
                  const nome = typeof item === 'object' ? item.name : item;
                  return (
                    <button key={i}
                      onClick={() => setItemSelecionado({ item, index: i })}
                      className="border px-4 py-2 text-sm text-left transition-colors"
                      style={{
                        borderRadius: '2px',
                        borderColor: itemSelecionado?.index === i ? '#c8a84b' : '#c8a84b20',
                        backgroundColor: itemSelecionado?.index === i ? '#c8a84b15' : 'transparent',
                        color: itemSelecionado?.index === i ? '#c8a84b' : '#e8e0d0',
                      }}>
                      {nome}
                    </button>
                  );
                })}
              </div>
              {itemSelecionado && (
                <button
                  onClick={async () => {
                    setEntregandoItem(true);
                    try {
                      const destinatario = modalEntregarItem.personagem;
                      const item = itemSelecionado.item;
                      const nome = typeof item === 'object' ? item.name : item;

                      const invDest = [...(destinatario.data?.inventory || []), item];
                      await api.put(`/characters/${destinatario.id}`, {
                        data: { ...destinatario.data, inventory: invDest }
                      });

                      const invOrigem = (jogadorOrigem.data?.inventory || []).filter((_, i) => i !== itemSelecionado.index);
                      await api.put(`/characters/${jogadorOrigem.id}`, {
                        data: { ...jogadorOrigem.data, inventory: invOrigem }
                      });

                      await api.post('/notify/item', {
                        character_id: destinatario.id,
                        item_nome: nome
                      });

                      setModalEntregarItem(null);
                      setJogadorOrigem(null);
                      setItemSelecionado(null);
                      setAbaEntregarItem('digitar');
                      alert(`Item transferido com sucesso!`);
                    } catch {
                      alert('Erro ao transferir item.');
                    }
                    setEntregandoItem(false);
                  }}
                  disabled={entregandoItem}
                  className="bg-[#c8a84b] text-[#0f0e0c] px-6 py-2 text-xs font-bold w-full hover:bg-[#e0c060] transition-colors disabled:opacity-50"
                  style={{ ...cinzel, borderRadius: '2px' }}>
                  {entregandoItem ? '⟳ TRANSFERINDO...' : '✦ TRANSFERIR'}
                </button>
              )}
            </>
          )}
        </>
      )}
    </div>
  </div>
)}

{/* Gerar imagens */}
      {modalGerarArte && createPortal(
  <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 px-4"
    onClick={() => setModalGerarArte(null)}>
    <div className="modal-anim bg-[#161410] border border-[#c8a84b30] max-w-md w-full"
      style={{ borderRadius: '2px' }}
      onClick={e => e.stopPropagation()}>
      <div className="px-6 py-4 border-b border-[#c8a84b15]">
        <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">GERAR ARTE</p>
      </div>
      <div className="px-6 py-6 flex flex-col gap-4">
        <div className="border border-[#c8a84b15] bg-[#0f0e0c] px-4 py-3">
          <p className="text-[#9a8e78] text-xs font-light">
            ✦ Deixe em branco pra usar os dados já salvos, ou escreva sua própria descrição pra ter mais controle.
          </p>
        </div>
        <textarea
          value={descricaoArteCustom}
          onChange={e => setDescricaoArteCustom(e.target.value)}
          placeholder="ex: um velho anão de barba prateada, cicatriz no olho esquerdo, armadura enferrujada..." aria-label="ex: um velho anão de barba prateada, cicatriz no olho esquerdo, armadura enferrujada..."
          rows={4}
          className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#9a8e78] px-3 py-2 w-full focus:outline-none focus:border-[#c8a84b50] text-sm resize-none"
          style={{ borderRadius: '2px' }} />
        <button onClick={confirmarGerarArte}
          disabled={gerandoArte}
          className="bg-[#c8a84b] text-[#0f0e0c] px-4 py-2 text-xs tracking-widest font-bold hover:bg-[#e0c060] transition-colors disabled:opacity-30"
          style={{ ...cinzel, borderRadius: '2px' }}>
          {gerandoArte ? 'Gerando...' : '🎨 Gerar Arte →'}
        </button>
      </div>
    </div>
  </div>,
  document.body
)}

{imagemVisualizando && createPortal(
  <div className="fixed inset-0 bg-black bg-opacity-90 flex flex-col items-center justify-center z-50 px-4 gap-4"
    onClick={() => setImagemVisualizando(null)}>
    <img src={imagemVisualizando.url} alt="arte gerada" className="max-w-full max-h-[70vh] object-contain"
      style={{ borderRadius: '2px' }}
      onClick={e => e.stopPropagation()} />
    <div className="flex gap-3" onClick={e => e.stopPropagation()}>
      <button onClick={() => {
        setModalGerarArte({ tipo: imagemVisualizando.tipo, id: imagemVisualizando.id });
        setImagemVisualizando(null);
      }}
        className="border border-[#c8a84b40] text-[#c8a84b] px-5 py-2 text-xs tracking-widest hover:bg-[#c8a84b10] transition-colors"
        style={{ ...cinzel, borderRadius: '2px' }}>
        ↻ Refazer
      </button>
      <button onClick={() => deletarArte(imagemVisualizando.tipo, imagemVisualizando.id)}
        disabled={deletandoArte}
        className="border border-red-600 text-red-600 px-5 py-2 text-xs tracking-widest hover:bg-red-600 hover:text-white transition-colors disabled:opacity-50"
        style={{ ...cinzel, borderRadius: '2px' }}>
        {deletandoArte ? 'Deletando...' : '🗑 Deletar'}
      </button>
      <button onClick={() => setImagemVisualizando(null)}
        className="border border-[#c8a84b20] text-[#8a7e68] px-5 py-2 text-xs tracking-widest hover:border-[#c8a84b40] transition-colors"
        style={{ ...cinzel, borderRadius: '2px' }}>
        Fechar
      </button>
    </div>
  </div>,
  document.body
)}

    </>
  </div>
</>
)}

{aba === 'sessao' && (
  <SessaoMestre combate={combate} onCondicoes={setModalCondicoes} personagens={personagens} />
)}

<ModalCondicoes
  combatente={combatentes.find(c => c.id === modalCondicoes)}
  lista={LISTA_CONDICOES}
  onToggle={cond => toggleCondicao(modalCondicoes, cond)}
  onFechar={() => setModalCondicoes(null)}
/>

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

{aba === 'painel' && (
<>
<div className="mt-12">
  <p style={cinzel} className="text-[#6a8aaa] text-xs tracking-[4px] mb-2 opacity-70">GANCHOS DE LONGO PRAZO</p>
  <h2 style={cinzel} className="text-xl text-[#c8a84b] font-semibold mb-6">🧩 Consequências Ocultas</h2>

  {consequenciasProntas.length > 0 && (
    <div className="mb-6">
      <p style={cinzel} className="text-[#b07050] text-xs tracking-[2px] mb-2">⚡ PRONTAS PARA REVELAR</p>
      <div className="flex flex-col gap-2">
        {consequenciasProntas.map(c => (
          <div key={c.id} className="border border-[#b07050] bg-[#b0705010] p-4" style={{ borderRadius: '2px' }}>
            <p className="text-[#8a7e68] text-xs italic mb-1">Gatilho: {c.gatilho}</p>
            <p className="text-[#e8e0d0] text-sm mb-3">{c.consequencia}</p>
            <div className="flex gap-2">
              <button onClick={() => revelarConsequencia(c.id, true)}
                className="flex-1 border border-[#4a8a4a50] text-[#4a8a4a] px-3 py-1 text-xs hover:bg-[#4a8a4a10]"
                style={{ ...cinzel, borderRadius: '2px' }}>
                REVELAR PARA TODOS
              </button>
              <button onClick={() => revelarConsequencia(c.id, false)}
                className="flex-1 border border-[#c8a84b30] text-[#c8a84b] px-3 py-1 text-xs hover:bg-[#c8a84b10]"
                style={{ ...cinzel, borderRadius: '2px' }}>
                SÓ REGISTRAR NO LOG
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )}

  <div className="border border-[#c8a84b20] bg-[#161410] p-6 mb-6 flex flex-col gap-3">
    <input value={novaConsequencia.gatilho}
      onChange={e => setNovaConsequencia(p => ({ ...p, gatilho: e.target.value }))}
      placeholder="O que os jogadores fizeram? (ex: mataram o Capitão)" aria-label="O que os jogadores fizeram? (ex: mataram o Capitão)"
      className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 text-sm focus:outline-none focus:border-[#c8a84b50]"
      style={{ borderRadius: '2px' }} />

    <div className="flex gap-2">
  <textarea value={novaConsequencia.consequencia}
    onChange={e => setNovaConsequencia(p => ({ ...p, consequencia: e.target.value }))}
    placeholder="Qual a consequência oculta?" aria-label="Qual a consequência oculta?"
    rows={2}
    className="flex-1 bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 text-sm focus:outline-none focus:border-[#c8a84b50]"
    style={{ borderRadius: '2px' }} />
  <div className="flex flex-col gap-2">
    <button onClick={gerarConsequenciaIA} disabled={!novaConsequencia.gatilho.trim() || gerandoConsequencia}
      className="border border-[#a86aa850] text-[#a86aa8] px-3 py-1 text-xs hover:bg-[#a86aa810] disabled:opacity-30"
      style={{ ...cinzel, borderRadius: '2px' }}>
      {gerandoConsequencia ? '...' : '✨ IA'}
    </button>
    <button onClick={sugerirEse} disabled={!novaConsequencia.gatilho.trim() || gerandoEse}
      className="border border-[#c8a84b50] text-[#c8a84b] px-3 py-1 text-xs hover:bg-[#c8a84b10] disabled:opacity-30"
      style={{ ...cinzel, borderRadius: '2px' }}>
      {gerandoEse ? '...' : '🔮 E se?'}
    </button>
  </div>
</div>

{opcoesEse.length > 0 && (
  <div className="flex flex-col gap-2">
    <p style={cinzel} className="text-[#8a7e68] text-xs tracking-[2px]">ESCOLHA UMA CONSEQUÊNCIA</p>
    {opcoesEse.map((o, i) => (
      <button key={i} onClick={() => escolherEse(o)}
        className="text-left border border-[#c8a84b20] bg-[#0f0e0c] text-[#a09880] px-3 py-2 text-sm hover:border-[#c8a84b60] hover:text-[#e8e0d0] transition-colors"
        style={{ borderRadius: '2px' }}>
        <span className="mr-2">{['👥', '🔮', '🎒'][i]}</span>{o}
      </button>
    ))}
    <button onClick={() => setOpcoesEse([])}
      className="text-[#8a7e68] hover:text-[#c8a84b] text-xs self-end transition-colors">
      Descartar opções
    </button>
  </div>
)}

    <div className="flex gap-2">
      <select value={novaConsequencia.condicao_tipo}
        onChange={e => setNovaConsequencia(p => ({ ...p, condicao_tipo: e.target.value, condicao_valor: '' }))}
        className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 text-sm focus:outline-none"
        style={{ borderRadius: '2px' }}>
        <option value="manual">Revelar manualmente</option>
        <option value="sessao">Revelar a partir da sessão nº</option>
        <option value="flag">Revelar quando flag ativar</option>
      </select>
      {novaConsequencia.condicao_tipo === 'sessao' && (
        <input type="number" min="1" value={novaConsequencia.condicao_valor}
          onChange={e => setNovaConsequencia(p => ({ ...p, condicao_valor: e.target.value }))}
          placeholder="Nº da sessão" aria-label="Nº da sessão"
          className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 text-sm w-32 focus:outline-none"
          style={{ borderRadius: '2px' }} />
      )}
      {novaConsequencia.condicao_tipo === 'flag' && (
        <select value={novaConsequencia.condicao_valor}
          onChange={e => setNovaConsequencia(p => ({ ...p, condicao_valor: e.target.value }))}
          className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 text-sm flex-1 focus:outline-none"
          style={{ borderRadius: '2px' }}>
          <option value="">Selecione a flag</option>
          {flagsDisponiveis.map(f => <option key={f.id} value={f.key}>{f.key}</option>)}
        </select>
      )}
    </div>

    <button onClick={criarConsequencia} disabled={criandoConsequencia}
      className="bg-[#6a8aaa] text-[#0f0e0c] px-5 py-2 text-xs tracking-widest font-bold hover:bg-[#7a9aaa] disabled:opacity-30"
      style={{ ...cinzel, borderRadius: '2px' }}>
      {criandoConsequencia ? 'Salvando...' : '+ Registrar Consequência'}
    </button>
  </div>

  <div className="flex flex-col gap-2">
    {consequencias.map(c => (
      <div key={c.id} className={`border p-4 flex items-start justify-between ${c.status === 'oculta' ? 'border-[#c8a84b15] bg-[#161410]' : 'border-[#4a8a4a20] bg-[#161410]'}`}
        style={{ borderRadius: '2px' }}>
        <div>
          <p className="text-[#8a7e68] text-xs italic mb-1">{c.gatilho}</p>
          <p className="text-sm" style={{ color: c.status === 'oculta' ? '#6a6050' : '#e8e0d0' }}>
            {c.status === 'oculta' ? '🔒 Oculta' : `🔓 ${c.consequencia}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {c.status === 'oculta' && (
  <div className="flex items-center gap-2">
    <select onChange={e => {
      const v = e.target.value;
      if (v === 'todos') revelarConsequencia(c.id, true);
      else if (v === 'log') revelarConsequencia(c.id, false);
      else if (v) revelarConsequenciaIndividual(c.id, v);
      e.target.value = '';
    }} defaultValue=""
      className="bg-[#0f0e0c] border border-[#c8a84b30] text-[#c8a84b] text-xs px-2 py-1 focus:outline-none"
      style={{ borderRadius: '2px' }}>
      <option value="" disabled>Revelar...</option>
      <option value="todos">Para todos</option>
      <option value="log">Só no log</option>
      {personagens.map(p => (
        <option key={p.id} value={p.id}>Para {p.data?.name || p.name}</option>
      ))}
    </select>
  </div>
)}
          <button onClick={() => deletarConsequencia(c.id)}
            className="text-red-600 hover:text-red-600 text-xs">×</button>
        </div>
      </div>
    ))}
  </div>
</div>

<div className="mt-12">
  <p style={cinzel} className="text-[#6a8aaa] text-xs tracking-[4px] mb-2 opacity-70">PERSPECTIVAS DO MUNDO</p>
  <h2 style={cinzel} className="text-xl text-[#c8a84b] font-semibold mb-6">🧠 Memória Individual</h2>

  <div className="border border-[#c8a84b20] bg-[#161410] p-6 mb-6 flex flex-col gap-3">
    <textarea value={novoFato.texto}
      onChange={e => setNovoFato(p => ({ ...p, texto: e.target.value }))}
      placeholder="Qual é o fato? (ex: O Sábio possui ligação com a Estigma)" aria-label="Qual é o fato? (ex: O Sábio possui ligação com a Estigma)"
      rows={2}
      className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 text-sm focus:outline-none focus:border-[#c8a84b50]"
      style={{ borderRadius: '2px' }} />

    <label className="flex items-center gap-2 text-[#9a8e78] text-xs cursor-pointer">
      <input type="checkbox" checked={novoFato.todos_jogadores}
        onChange={e => setNovoFato(p => ({ ...p, todos_jogadores: e.target.checked }))} />
      <span style={cinzel} className="tracking-widest">TODOS OS JOGADORES SABEM</span>
    </label>

    {!novoFato.todos_jogadores && (
      <div>
        <p style={cinzel} className="text-[#9a8e78] text-xs tracking-[2px] mb-2">PERSONAGENS QUE SABEM</p>
        <div className="flex flex-wrap gap-2">
          {personagens.map(p => (
            <button key={p.id} type="button"
              onClick={() => setNovoFato(prev => ({ ...prev, personagens_que_sabem: toggleSabedor(prev.personagens_que_sabem, p.id) }))}
              className={`border px-3 py-1 text-xs transition-colors ${
                novoFato.personagens_que_sabem.includes(p.id) ? 'border-[#c8a84b] text-[#c8a84b] bg-[#c8a84b10]' : 'border-[#c8a84b20] text-[#8a7e68]'
              }`}
              style={{ borderRadius: '2px' }}>
              {p.data?.name || p.name}
            </button>
          ))}
        </div>
      </div>
    )}

    <div>
      <p style={cinzel} className="text-[#8a7e68] text-xs tracking-[2px] mb-2">NPCS QUE SABEM</p>
      <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
        {npcs.map(n => (
          <button key={n.id} type="button"
            onClick={() => setNovoFato(prev => ({ ...prev, npcs_que_sabem: toggleSabedor(prev.npcs_que_sabem, n.id) }))}
            className={`border px-3 py-1 text-xs transition-colors ${
              novoFato.npcs_que_sabem.includes(n.id) ? 'border-[#a86aa8] text-[#a86aa8] bg-[#a86aa810]' : 'border-[#c8a84b20] text-[#9a8e78]'
            }`}
            style={{ borderRadius: '2px' }}>
            {n.name}
          </button>
        ))}
      </div>
    </div>

    <button onClick={criarFatoMundo} disabled={!novoFato.texto.trim() || criandoFato}
      className="bg-[#6a8aaa] text-[#0f0e0c] px-5 py-2 text-xs tracking-widest font-bold hover:bg-[#7a9aaa] transition-colors disabled:opacity-30"
      style={{ ...cinzel, borderRadius: '2px' }}>
      {criandoFato ? 'Salvando...' : '+ Registrar Fato'}
    </button>
  </div>

  <div className="flex items-center gap-2 mb-4">
    <span style={cinzel} className="text-[#8a7e68] text-xs tracking-[2px]">VER PELA PERSPECTIVA DE:</span>
    <select value={perspectivaFiltro} onChange={e => setPerspectivaFiltro(e.target.value)}
      className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-1 text-xs focus:outline-none"
      style={{ borderRadius: '2px' }}>
      <option value="todos">Todos os fatos (visão do mestre)</option>
      <optgroup label="Personagens">
        {personagens.map(p => <option key={p.id} value={`char:${p.id}`}>{p.data?.name || p.name}</option>)}
      </optgroup>
      <optgroup label="NPCs">
        {npcs.map(n => <option key={n.id} value={`npc:${n.id}`}>{n.name}</option>)}
      </optgroup>
    </select>
  </div>

  <div className="flex flex-col gap-2">
    {fatosMundo.filter(fatoVisivelNaPerspectiva).length === 0 ? (
      <p className="text-[#8a7e68] text-sm text-center py-6">
        {perspectivaFiltro === 'todos' ? 'Nenhum fato registrado.' : 'Ninguém aqui sabe de nada ainda.'}
      </p>
    ) : (
      fatosMundo.filter(fatoVisivelNaPerspectiva).map(f => (
        <div key={f.id} className="border border-[#c8a84b15] bg-[#161410] p-4 flex items-start justify-between" style={{ borderRadius: '2px' }}>
          <div>
            <p className="text-[#e8e0d0] text-sm mb-1">{f.texto}</p>
            <p className="text-[#8a7e68] text-xs">
              {f.todos_jogadores && 'Todos os jogadores'}
              {!f.todos_jogadores && f.personagens_que_sabem?.length > 0 &&
                `Personagens: ${f.personagens_que_sabem.map(id => personagens.find(p => p.id === id)?.data?.name || personagens.find(p => p.id === id)?.name || '?').join(', ')}`}
              {f.npcs_que_sabem?.length > 0 &&
                `${f.personagens_que_sabem?.length > 0 || f.todos_jogadores ? ' · ' : ''}NPCs: ${f.npcs_que_sabem.map(id => npcs.find(n => n.id === id)?.name || '?').join(', ')}`}
              {!f.todos_jogadores && f.personagens_que_sabem?.length === 0 && f.npcs_que_sabem?.length === 0 && 'Só o Mestre sabe'}
            </p>
          </div>
          <button onClick={() => deletarFatoMundo(f.id)}
            className="text-red-600 hover:text-red-600 text-xs">×</button>
        </div>
      ))
    )}
  </div>
</div>

      {/* DADOS SECRETOS */}
      {aba === 'painel' && (
        <div className="mt-12">
          <div className="w-16 h-px bg-[#c8a84b30] mb-8" />
          <p style={cinzel} className="text-[#b07050] text-xs tracking-[4px] mb-2 opacity-70">EXCLUSIVO DO MESTRE</p>
          <h2 style={cinzel} className="text-xl text-[#f0e8d8] font-semibold mb-2">Rolagens Secretas</h2>
          <p className="text-[#7a7060] mb-6 font-light text-sm">Resultados visíveis apenas para você.</p>
          <Dados secreto={true} />
        </div>
      )}
      </>
    )}
  </div>
</div>
);
}
