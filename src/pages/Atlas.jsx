import { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { cinzel, crimson } from '../estilos';
import { getCampanhaId } from '../utils/campanha';
import { confirmar } from '../utils/notificar';
import { useUser } from '../context/UserContext';
import LogoTaverna from '../components/LogoTaverna';
import BotaoRevelar from '../components/BotaoRevelar';
import SeletorGaleria from '../components/SeletorGaleria';

const radius = { borderRadius: '2px' };
const btn = 'text-xs border px-3 py-1 transition-colors disabled:opacity-40';
const LARG = 100;
const ALT = 56.25;        
const INCLINACAO = 35;
const PROF = 1.6;         
const CAMADAS = 8;

const AMBIENTES = {
  floresta: {
    label: 'Floresta', emoji: '🌲',
    r: '0.80 0.68 0.42 0.20', g: '0.66 0.62 0.52 0.38', b: '0.42 0.30 0.20 0.14',
    freq: 0.3, oitavas: 4, relevo: 5, espessura: 1,
    lado: '#a8834a', base: '#2e2312', borda: '#c8a84b',
  },
  deserto: {
    label: 'Deserto', emoji: '🏜️',
    r: '0.97 0.91 0.80 0.68', g: '0.87 0.75 0.61 0.46', b: '0.64 0.47 0.33 0.22',
    freq: 0.16, oitavas: 4, relevo: 4, espessura: 1,
    lado: '#c79a55', base: '#5a4220', borda: '#e0b860',
  },
  neve: {
    label: 'Neve', emoji: '❄️',
    r: '0.98 0.90 0.78 0.64', g: '0.99 0.94 0.87 0.77', b: '1 0.98 0.95 0.90',
    freq: 0.22, oitavas: 4, relevo: 5, espessura: 1,
    lado: '#b8c8d8', base: '#4a5a6a', borda: '#dff1ff',
  },
  fogo: {
    label: 'Fogo', emoji: '🔥',
    r: '0.16 0.38 0.82 1', g: '0.10 0.12 0.30 0.62', b: '0.10 0.08 0.08 0.10',
    freq: 0.25, oitavas: 5, relevo: 6, espessura: 1.2,
    lado: '#3a2218', base: '#150c08', borda: '#ff7a3c',
  },
  pantano: {
    label: 'Pântano', emoji: '🐊',
    r: '0.34 0.26 0.19 0.12', g: '0.42 0.37 0.30 0.22', b: '0.24 0.17 0.12 0.10',
    freq: 0.35, oitavas: 4, relevo: 3, espessura: 0.7,
    lado: '#4c4a2c', base: '#1c1a0e', borda: '#8aa05a',
  },
  montanha: {
    label: 'Montanha', emoji: '⛰️',
    r: '0.84 0.62 0.44 0.28', g: '0.82 0.60 0.43 0.27', b: '0.80 0.60 0.44 0.30',
    freq: 0.4, oitavas: 5, relevo: 9, espessura: 1.8,
    lado: '#7a7468', base: '#26231e', borda: '#c9c2b2',
  },
  oceano: {
    label: 'Oceano', emoji: '🌊',
    r: '0.12 0.14 0.18 0.24', g: '0.32 0.40 0.50 0.62', b: '0.52 0.60 0.70 0.82',
    freq: 0.08, oitavas: 3, relevo: 1.5, espessura: 0.25,
    lado: '#1d4a66', base: '#0b2233', borda: '#6fb7d6',
  },
};

const ambienteDe = chave => AMBIENTES[chave] || AMBIENTES.floresta;

const CAMPOS_LOCAL = [
  { chave: 'region_info', label: 'REGIÃO' },
  { chave: 'commerce', label: 'COMÉRCIO' },
  { chave: 'monsters', label: 'MONSTROS/PERIGOS' },
  { chave: 'quests', label: 'IDEIAS DE QUEST' },
  { chave: 'boss', label: 'AMEAÇA PRINCIPAL' },
];
const CHAVES_LOCAL = ['description', ...CAMPOS_LOCAL.map(c => c.chave), 'language', 'avg_level', 'faction_id'];
const formDe = l => Object.fromEntries(CHAVES_LOCAL.map(k => [k, l?.[k] ?? '']));
const campo = 'bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full text-sm focus:outline-none focus:border-[#c8a84b50] placeholder-[#3a3020] resize-y';

function sorteador(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function formaDe(g) {
  const rnd = sorteador(g.semente || 1);
  const n = 36;
  const amps = [0.22 * rnd() + 0.08, 0.16 * rnd() + 0.05, 0.1 * rnd() + 0.03, 0.06 * rnd() + 0.02];
  const fases = amps.map(() => rnd() * Math.PI * 2);
  const esticar = 0.85 + rnd() * 0.5;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    let rr = 1;
    amps.forEach((am, k) => { rr += am * Math.sin((k + 2) * a + fases[k]); });
    rr += (rnd() - 0.5) * 0.07;
    pts.push([g.cx + Math.cos(a) * g.raio * rr * esticar, g.cy + Math.sin(a) * g.raio * rr * 0.8]);
  }
  return pts;
}

function geometria(g) {
  const pts = formaDe(g);
  const xs = pts.map(p => p[0]);
  const ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  return {
    p: pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' '),
    x0, y0, w: Math.max(...xs) - x0, h: Math.max(...ys) - y0,
  };
}

function dentro([x, y], poly) {
  let d = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d;
  }
  return d;
}

function FiltroTerreno({ id, semente, ambiente }) {
  const a = ambienteDe(ambiente);
  return (
    <filter id={id} x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency={a.freq} numOctaves={a.oitavas} seed={(semente || 1) % 997} result="ruido" />
      <feColorMatrix in="ruido" type="matrix" result="cinza"
        values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1" />
      <feComponentTransfer in="cinza" result="contraste">
        <feFuncR type="linear" slope="2.6" intercept="-0.8" />
        <feFuncG type="linear" slope="2.6" intercept="-0.8" />
        <feFuncB type="linear" slope="2.6" intercept="-0.8" />
      </feComponentTransfer>
      <feComponentTransfer in="contraste" result="cor">
        <feFuncR type="table" tableValues={a.r} />
        <feFuncG type="table" tableValues={a.g} />
        <feFuncB type="table" tableValues={a.b} />
      </feComponentTransfer>
      <feColorMatrix in="contraste" type="matrix" result="altura"
        values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" />
      <feDiffuseLighting in="altura" surfaceScale={a.relevo} diffuseConstant="1.4" lightingColor="#ffffff" result="luz">
        <feDistantLight azimuth="225" elevation="55" />
      </feDiffuseLighting>
      <feBlend in="cor" in2="luz" mode="multiply" />
    </filter>
  );
}

function ModalCadeia({ titulo, filhos, onConfirmar, onFechar }) {
  const chave = f => `${f.tipo}:${f.entidade_id}`;
  const [marcados, setMarcados] = useState(() => new Set(filhos.map(chave)));
  const alternar = f => setMarcados(s => {
    const n = new Set(s); n.has(chave(f)) ? n.delete(chave(f)) : n.add(chave(f)); return n;
  });
  const tipoLabel = filhos[0]?.tipo === 'npc' ? 'NPCs' : 'locais';
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={onFechar}>
      <div className="bg-[#161410] border border-[#c8a84b30] p-5 w-full max-w-md space-y-3"
           style={radius} onClick={e => e.stopPropagation()}>
        <p style={cinzel} className="text-[#f0e8d8] text-lg">Revelar junto?</p>
        <p className="text-[#8a7e68] text-xs">
          Estes {tipoLabel} de <span className="text-[#c8a84b]">{titulo}</span> ainda estão ocultos:
        </p>
        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
          {filhos.map(f => (
            <label key={chave(f)} className="flex items-center gap-2 text-sm text-[#9a8e78] cursor-pointer">
              <input type="checkbox" checked={marcados.has(chave(f))} onChange={() => alternar(f)} />
              <span>{f.nome}</span>
              {f.subtitulo && <span className="text-[#6a6050] text-xs">· {f.subtitulo}</span>}
            </label>
          ))}
        </div>
        <div className="flex gap-2 justify-start pt-2">
          <button onClick={onFechar} className={`${btn} border-[#c8a84b20] text-[#9a8e78]`}
                  style={{ ...cinzel, ...radius }}>Agora não</button>
          <button onClick={() => onConfirmar(filhos.filter(f => marcados.has(chave(f))))}
                  disabled={marcados.size === 0}
                  className={`${btn} border-[#c8a84b] text-[#c8a84b] hover:bg-[#c8a84b10]`}
                  style={{ ...cinzel, ...radius }}>Revelar selecionados</button>
        </div>
      </div>
    </div>
  );
}

function SecaoPin({ titulo, inicialmenteAberta = false, children }) {
  return (
    <details
      open={inicialmenteAberta}
      className="group mt-3 rounded-sm border border-[#c8a84b25] bg-[#0f0e0c]"
    >
      <summary
        style={cinzel}
        className="flex cursor-pointer list-none items-center justify-between gap-2
                   px-3 py-2.5 text-xs text-[#e1c77c] hover:bg-[#c8a84b10]
                   focus-visible:outline focus-visible:outline-2
                   focus-visible:outline-[#c8a84b] [&::-webkit-details-marker]:hidden"
      >
        {titulo}
        <span aria-hidden="true" className="text-[#b5a78e] transition-transform group-open:rotate-90">
          ›
        </span>
      </summary>
      <div className="space-y-2 border-t border-[#c8a84b15] px-3 py-3">
        {children}
      </div>
    </details>
  );
}

export default function Atlas() {
  const navigate = useNavigate();
  const campanha = getCampanhaId();
  const { user } = useUser();
  const isMestre = user?.role === 'mestre';

  const [regioes, setRegioes] = useState([]);
  const [pins, setPins] = useState([]);
  const [descobertas, setDescobertas] = useState([]);
  const [carregado, setCarregado] = useState(false);
  const [inclinado, setInclinado] = useState(
    () => window.matchMedia('(min-width: 640px)').matches
  );
  const [hoverId, setHoverId] = useState(null);
  const [regiaoAberta, setRegiaoAberta] = useState(null);
  const [localAberto, setLocalAberto] = useState(null);
  const [movendo, setMovendo] = useState(null);      
  const [editando, setEditando] = useState(null);     
  const [escolhendo, setEscolhendo] = useState(null); 
  const [nomeEdit, setNomeEdit] = useState('');
  const [descEdit, setDescEdit] = useState('');
  const [gerando, setGerando] = useState(false);
  const [galeria, setGaleria] = useState(false);
  const arrasto = useRef(null);
  const [locaisFull, setLocaisFull] = useState(null);   
  const [faccoes, setFaccoes] = useState([]);
  const [faccaoAberta, setFaccaoAberta] = useState(null); 
  const [form, setForm] = useState(null);              
  const [salvandoLocal, setSalvandoLocal] = useState(false);
  const [localGrupo, setLocalGrupo] = useState(null);
  const [cadeia, setCadeia] = useState(null);
  const [zoom, setZoom] = useState(1);
  const mudarZoom = d => setZoom(z => Math.min(3, Math.max(1, +(z + d).toFixed(2))));
  const [npcsDoAtlas, setNpcsDoAtlas] = useState([]);
  const [lendasDoAtlas, setLendasDoAtlas] = useState([]);
  const [salvandoVinculo, setSalvandoVinculo] = useState(false);
  const [erroVinculo, setErroVinculo] = useState('');
  const [encontrosDoPin, setEncontrosDoPin] = useState([]);
  const [atlasParams] = useSearchParams();
  const localDoLink = atlasParams.get('local');
  const ultimoLocalDoLink = useRef(null);

  useEffect(() => {
    if (!isMestre) return;
    api.get(`/locations/${campanha}`).then(r => setLocaisFull(r.data.data || [])).catch(() => setLocaisFull([]));
  }, [campanha, isMestre]);

  function carregarDescobertas() {
    if (!isMestre) return;
    api.get(`/descobertas?campaign_id=${campanha}`)
      .then(r => setDescobertas(r.data.data || []))
      .catch(() => {});
  }

const carregarAtlas = useCallback(async () => {
  const rota = isMestre ? `/atlas-mestre/${campanha}` : `/atlas/${campanha}`;
  const res = await api.get(rota);
  const dados = res.data.data;
  setPins(dados.pins || []);
  setRegioes(dados.regioes || []);
  setFaccoes(dados.faccoes || []);
}, [campanha, isMestre]);

const carregarListasDoPin = useCallback(async () => {
  const [npcs, lendas] = await Promise.all([
    api.get(`/npcs/${campanha}`),
    api.get('/lendas'),
  ]);
  setNpcsDoAtlas(npcs.data.data || []);
  setLendasDoAtlas(lendas.data.data || []);
}, [campanha]);

useEffect(() => {
  if (!user) return;

  carregarAtlas()
    .catch(() => {})
    .finally(() => setCarregado(true));

  if (isMestre) {
    carregarDescobertas();
    carregarListasDoPin().catch(() => setErroVinculo('Não foi possível carregar NPCs e lendas.'));
  }
  // carregarDescobertas já usa a campanha atual.
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [user, isMestre, carregarAtlas, carregarListasDoPin]);

async function alterarVinculoDoPin(rota, dados) {
  if (salvandoVinculo) return;
  setSalvandoVinculo(true);
  setErroVinculo('');

  try {
    await api.patch(rota, dados);
    await Promise.all([carregarAtlas(), carregarListasDoPin()]);
  } catch (e) {
    const detalhe = e.response?.data?.detail;
    setErroVinculo(typeof detalhe === 'string' ? detalhe : 'Não foi possível atualizar o pin.');
  } finally {
    setSalvandoVinculo(false);
  }
}
  
  useEffect(() => {
  api.get(`/campanha-local/${campanha}`)          
    .then(r => setLocalGrupo(r.data?.data || null))
    .catch(() => {});
}, [campanha]);

useEffect(() => {
  const aoTeclar = e => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;  // não fecha enquanto digita
    if (e.key === 'Escape') { setRegiaoAberta(null); setLocalAberto(null); }
  };
  window.addEventListener('keydown', aoTeclar);
  return () => window.removeEventListener('keydown', aoTeclar);
}, []);

async function definirGrupo(id) {
  const novo = localGrupo === id ? null : id;
  try {
    await api.patch(`/campanha-local/${campanha}`, { local_id: novo });
    setLocalGrupo(novo);
  } catch (e) {
    alert(e.response?.data?.detail || 'Não foi possível mover o grupo.');
  }
}

  const descDe = (tipo, id) =>
    descobertas.find(d => d.tipo === tipo && String(d.entidade_id) === String(id) && !d.personagem_id);

  function cancelarModos() {
    arrasto.current = null;
    setMovendo(null);
    setEditando(null);
    setEscolhendo(null);
  }

  function abrirCadeia(tipo, ent) {
  const filhos = tipo === 'regiao'
    ? pins.filter(p => p.regiao_id === ent.id && !descDe('local', p.id))
        .map(p => ({ tipo: 'local', entidade_id: p.id, nome: p.nome, subtitulo: p.subtitulo }))
    : (ent.npcs || []).filter(n => !descDe('npc', n.id))
        .map(n => ({ tipo: 'npc', entidade_id: n.id, nome: n.nome, subtitulo: n.ocupacao }));
  if (filhos.length) setCadeia({ titulo: ent.nome, filhos });
}

async function confirmarCadeia(itens) {
  await api.post(`/descobertas-cadeia/${campanha}`, {
    itens: itens.map(({ tipo, entidade_id }) => ({ tipo, entidade_id })),
  });
  await carregarDescobertas();
  setCadeia(null);
}

  // ---------- terras ----------

  function ajustarLocal(id, campos) {
    setRegioes(rs => rs.map(g => (g.id === id ? { ...g, ...campos } : g)));
  }

  async function salvarCampos(id, campos) {
    try { await api.patch(`/regioes/${id}`, campos); }
    catch { alert('Erro ao salvar.'); }
  }

  async function criarTerra() {
    const nome = window.prompt('Nome da nova terra:');
    if (!nome?.trim()) return;
    const raio = +(5 + Math.random() * 8).toFixed(1);
    let cx = LARG / 2;
    let cy = ALT / 2;
    for (let t = 0; t < 60; t++) {  
      const x = raio * 1.6 + Math.random() * (LARG - raio * 3.2);
      const y = raio * 1.2 + Math.random() * (ALT - raio * 2.4);
      if (regioes.every(g => g.cx == null || Math.hypot(g.cx - x, g.cy - y) > (g.raio + raio) * 1.5)) {
        cx = x; cy = y; break;
      }
    }
    try {
      const res = await api.post('/regioes', {
        campaign_id: campanha, nome: nome.trim(),
        cx: +cx.toFixed(2), cy: +cy.toFixed(2), raio,
        semente: Math.floor(Math.random() * 1000000),
        ambiente: 'floresta',
      });
      const nova = { ambiente: 'floresta', ...res.data.data, descoberta: true, descricao: '', subtitulo: '' };
      setRegioes(rs => [...rs, nova]);
      abrirRegiao(nova);
    } catch { alert('Erro ao criar a terra.'); }
  }

  function abrirRegiao(g) {
    setRegiaoAberta(g.id);
    setLocalAberto(null);
    setNomeEdit(g.nome || '');
    setDescEdit(g.descricao || '');
    setFaccaoAberta(null);
  }

  function abrirLocal(id) {
    setLocalAberto(id);
    setRegiaoAberta(null);
    setFaccaoAberta(null);
  }

  async function salvarNome() {
    const nome = nomeEdit.trim();
    if (!nome) return;
    ajustarLocal(regiaoAberta, { nome });
    await salvarCampos(regiaoAberta, { nome });
  }

  async function salvarDescricao() {
    ajustarLocal(regiaoAberta, { descricao: descEdit });
    await salvarCampos(regiaoAberta, { descricao: descEdit });
  }

  async function embaralhar() {
    const semente = Math.floor(Math.random() * 1000000);
    ajustarLocal(regiaoAberta, { semente });
    await salvarCampos(regiaoAberta, { semente });
  }

  async function trocarAmbiente(ambiente) {
    ajustarLocal(regiaoAberta, { ambiente });
    await salvarCampos(regiaoAberta, { ambiente });
  }

  async function vincularLocal(regiaoId, localId) {
    if (!regiaoId || !localId) return;
    const l = pins.find(p => p.id === localId);
    ajustarLocal(regiaoId, { local_id: localId, descricao: l?.descricao || '', subtitulo: l?.subtitulo || '' });
    await salvarCampos(regiaoId, { local_id: localId });
  }

  async function escolherFoto(url) {
    ajustarLocal(regiaoAberta, { imagem_url: url });
    await salvarCampos(regiaoAberta, { imagem_url: url });
    setGaleria(false);
  }

  async function removerFoto() {
    ajustarLocal(regiaoAberta, { imagem_url: null });
    await salvarCampos(regiaoAberta, { imagem_url: '' });
  }

  async function apagarRegiao(id) {
    if (!(await confirmar('Apagar esta terra? Os locais continuam existindo.'))) return;
    try {
      await api.delete(`/regioes/${id}`);
      setRegioes(rs => rs.filter(g => g.id !== id));
      setPins(ps => ps.map(p => (p.regiao_id === id ? { ...p, regiao_id: null } : p)));
      setRegiaoAberta(null);
    } catch { alert('Erro ao apagar a terra.'); }
  }

  async function gerarComIA() {
    const contexto = window.prompt('Contexto opcional (clima, cultura, tom):');
    if (contexto === null) return;
    setGerando(true);
    try {
      const res = await api.post(`/regioes/${regiaoAberta}/gerar`, { contexto });
      setDescEdit(res.data.descricao);
      ajustarLocal(regiaoAberta, { descricao: res.data.descricao });
      setPins(ps => [...ps, ...res.data.cidades.map(c => ({
        id: c.id, nome: c.name, subtitulo: 'Cidade', descricao: c.description,
        x: null, y: null, regiao_id: regiaoAberta,
      }))]);
    } catch { alert('Erro ao gerar com IA.'); }
    setGerando(false);
  }

  // ---------- locais (pins) ----------

  async function salvarLocalDaTerra() {
    if (!localDaTerra || !form) return;
    setSalvandoLocal(true);
    const campos = { ...form, faction_id: form.faction_id || null };
    try {
      await api.patch(`/locations/${localDaTerra.id}`, campos);
      setLocaisFull(ls => ls.map(l => (l.id === localDaTerra.id ? { ...l, ...campos } : l)));
      setPins(ps => ps.map(p => (p.id === localDaTerra.id ? { ...p, descricao: form.description } : p)));
      ajustarLocal(regiao.id, { descricao: form.description });
    } catch { alert('Erro ao salvar as alterações.'); }
    setSalvandoLocal(false);
  }

  async function vincularRegiaoAoLocal(localId, regiaoId) {
    if (!regiaoId) return;
    try {
      await api.patch(`/locations/${localId}`, { regiao_id: regiaoId });
      setPins(ps => ps.map(p => (p.id === localId ? { ...p, regiao_id: regiaoId } : p)));
    } catch { alert('Erro ao vincular o local.'); }
  }

  // ---------- cliques e arrasto no mapa ----------

  function pontoNoMundo(e) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * 100;    
    const py = ((e.clientY - r.top) / r.height) * 100;   
    return { px, py, x: px, y: (py / 100) * ALT };       
  }

function fecharPainel() {
  setRegiaoAberta(null);
  setLocalAberto(null);
  setEditando(null);
  setMovendo(null);
  setEscolhendo(null);
}

  function iniciarArrasto(e) {
    if (!movendo) return;
    const t = regioes.find(g => g.id === movendo);
    if (!t) return;
    const { x, y } = pontoNoMundo(e);
    const sobreATerra = dentro([x, y], formaDe(t));
    arrasto.current = {
      id: t.id, cx0: t.cx, cy0: t.cy,
      ox: sobreATerra ? t.cx - x : 0,      
      oy: sobreATerra ? t.cy - y : 0,      
      pins0: pins.filter(p => p.regiao_id === t.id && p.x != null).map(p => ({ id: p.id, x: p.x, y: p.y })),
      moveu: false, cx: t.cx, cy: t.cy,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    moverArrasto(e);
  }

  function moverArrasto(e) {
    const a = arrasto.current;
    if (!a) return;
    const { x, y } = pontoNoMundo(e);
    const cx = +Math.min(LARG - 1, Math.max(1, x + a.ox)).toFixed(2);
    const cy = +Math.min(ALT - 1, Math.max(1, y + a.oy)).toFixed(2);
    a.moveu = true; a.cx = cx; a.cy = cy;
    const dx = cx - a.cx0;
    const dy = ((cy - a.cy0) / ALT) * 100;
    ajustarLocal(a.id, { cx, cy });
    setPins(ps => ps.map(p => {
      const o = a.pins0.find(q => q.id === p.id);
      return o ? { ...p, x: +(o.x + dx).toFixed(2), y: +(o.y + dy).toFixed(2) } : p;
    }));
  }

  async function soltarArrasto() {
    const a = arrasto.current;
    arrasto.current = null;
    if (!a) return;
    setMovendo(null);
    if (!a.moveu) return;
    const dx = a.cx - a.cx0;
    const dy = ((a.cy - a.cy0) / ALT) * 100;
    await salvarCampos(a.id, { cx: a.cx, cy: a.cy });
    await Promise.all(a.pins0.map(o =>
      api.patch(`/locations/${o.id}`, {
        pin_x: +(o.x + dx).toFixed(2), pin_y: +(o.y + dy).toFixed(2),
      }).catch(() => {})
    ));
  }

  async function aoClicarNoMundo(e) {
    if (!editando) return;
    const { px, py, x: sx, y: sy } = pontoNoMundo(e);
    const id = editando;
    const alvo = [...ordem].reverse().find(g => dentro([sx, sy], formaDe(g)));  
    const campos = { pin_x: +px.toFixed(2), pin_y: +py.toFixed(2) };
    if (alvo) campos.regiao_id = alvo.id;
    try {
      await api.patch(`/locations/${id}`, campos);
      setPins(ps => ps.map(l => (l.id === id
        ? { ...l, x: campos.pin_x, y: campos.pin_y, ...(alvo ? { regiao_id: alvo.id } : {}) }
        : l)));
      setLocalAberto(id);
      setRegiaoAberta(null);
      setEditando(null);
    } catch { alert('Erro ao salvar a posição.'); return; }

    if (alvo && !alvo.local_id) {
      const l = pins.find(p => p.id === id);
      if (await confirmar(`Usar "${l?.nome}" como descrição da terra "${alvo.nome}"?`)) {
        await vincularLocal(alvo.id, id);
      }
    }
  }

  function ajustarFaccao(id, campos) {
  setFaccoes(fs => fs.map(f => (f.id === id ? { ...f, ...campos } : f)));
}

async function adicionarPresenca(faccaoId) {
  if (!faccaoId || !regiao) return;
  try {
    await api.post('/faccoes-atlas/presenca', { faccao_id: String(faccaoId), regiao_id: regiao.id });
    const f = faccoes.find(x => x.id === faccaoId);
    ajustarFaccao(faccaoId, { regioes: [...(f?.regioes || []), regiao.id] });
  } catch { alert('Erro ao adicionar a facção.'); }
}

async function removerPresenca(faccaoId) {
  try {
    await api.delete(`/faccoes-atlas/presenca/${regiao.id}/${faccaoId}`);
    const f = faccoes.find(x => x.id === faccaoId);
    ajustarFaccao(faccaoId, { regioes: (f?.regioes || []).filter(r => r !== regiao.id) });
  } catch { alert('Erro ao remover a facção.'); }
}

  // ---------- derivados ----------

  const terras = regioes.filter(g => g.cx != null);
  const noMapa = pins.filter(p => p.x != null && p.y != null);
  const semPosicao = pins.filter(p => p.x == null || p.y == null);


  const local = pins.find(p => p.id === localAberto);
  const localIdEncontros = local?.id;

  useEffect(() => {
    if (!isMestre || !localIdEncontros) return;
    let ativo = true;

    api.get('/encontros-preparados', { params: { local_id: localIdEncontros } })
      .then(res => {
        if (ativo) setEncontrosDoPin(res.data.data || []);
      })
      .catch(() => {
        if (ativo) setEncontrosDoPin([]);
      });

    return () => { ativo = false; };
  }, [isMestre, localIdEncontros]);

  const pinDoLinkExiste = pins.some(pin => pin.id === localDoLink);

useEffect(() => {
  if (!localDoLink) {
    ultimoLocalDoLink.current = null;
    return;
  }
  if (!pinDoLinkExiste || ultimoLocalDoLink.current === localDoLink) return;

  ultimoLocalDoLink.current = localDoLink;
  setLocalAberto(localDoLink);
  setRegiaoAberta(null);
  setFaccaoAberta(null);
}, [localDoLink, pinDoLinkExiste]);

  const regiao = regioes.find(g => g.id === regiaoAberta);
  const faccao = faccoes.find(f => f.id === faccaoAberta);
  const faccoesDaTerra = regiao ? faccoes.filter(f => f.regioes?.includes(regiao.id)) : [];
  const faccoesLivres = regiao ? faccoes.filter(f => !f.regioes?.includes(regiao.id)) : [];
  const COR_ESTADO = { aliada: '#4a8a4a', neutra: '#8a8070', hostil: '#c84b4b' };
  const localDaTerra = regiao?.local_id ? locaisFull?.find(l => l.id === regiao.local_id) : null;
  const mudou = !!(form && localDaTerra && CHAVES_LOCAL.some(k => (form[k] ?? '') !== (localDaTerra[k] ?? '')));
  const modoClique = !!(movendo || editando);
  const emModo = !!(movendo || editando || escolhendo);
  const tilt = inclinado && !modoClique;
  const painelAberto = !!(regiao || local);
  const prioridade = g => (regiaoAberta === g.id ? 2 : hoverId === g.id ? 1 : 0);
  const ordem = [...terras].sort((a, b) => prioridade(a) - prioridade(b) || a.cy - b.cy);
  const aviso = movendo ? 'ARRASTE A TERRA PARA O NOVO LUGAR'
    : editando ? 'CLIQUE NO MAPA PARA POSICIONAR'
    : escolhendo ? 'CLIQUE NO 📍 QUE DESCREVE ESTA TERRA' : null;

  useEffect(() => {
    setForm(localDaTerra ? formDe(localDaTerra) : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localDaTerra?.id, locaisFull]);

  return (
    <div className="min-h-screen bg-[#0f0e0c] text-[#e8e0d0] page-fade" style={crimson}>
      <nav className="flex items-center justify-between px-6 py-4 border-b border-[#c8a84b20]">
        <LogoTaverna />
        <button onClick={() => navigate(-1)} style={cinzel}
          className="text-[#9a8e78] text-sm hover:text-[#c8a84b] transition-colors">← Voltar</button>
      </nav>

      <div className="max-w-7xl mx-auto px-4 py-8">
        <p style={cinzel} className="text-[#b07050] text-xs tracking-[4px] mb-2 opacity-70">O IMPÉRIO</p>
        <h1 style={cinzel} className="text-2xl text-[#f0e8d8] font-semibold mb-6">Atlas</h1>

        <div className="flex flex-wrap gap-2 mb-4">
          {isMestre && (
            <button onClick={criarTerra}
              className={`${btn} border-[#c8a84b30] text-[#c8a84b] hover:bg-[#c8a84b10]`}
              style={{ ...cinzel, ...radius }}>
              ＋ Nova terra
            </button>
          )}
          {terras.length > 0 && (
            <button onClick={() => setInclinado(v => !v)}
              className={`${btn} ${inclinado ? 'border-[#c8a84b] text-[#c8a84b]' : 'border-[#c8a84b30] text-[#9a8e78]'}`}
              style={{ ...cinzel, ...radius }}>
              🧊 {inclinado ? 'Mapa plano' : 'Inclinar mapa'}
            </button>
          )}
          {terras.length > 0 && (
            <div className="flex gap-1">
              <button onClick={() => mudarZoom(-0.5)} disabled={zoom <= 1}
                className={`${btn} border-[#c8a84b30] text-[#c8a84b]`} style={{ ...cinzel, ...radius }}>－</button>
              <button onClick={() => setZoom(1)}
                className={`${btn} border-[#c8a84b30] text-[#9a8e78]`} style={{ ...cinzel, ...radius }}>
                🔍 {Math.round(zoom * 100)}%
              </button>
              <button onClick={() => mudarZoom(0.5)} disabled={zoom >= 3}
                className={`${btn} border-[#c8a84b30] text-[#c8a84b]`} style={{ ...cinzel, ...radius }}>＋</button>
            </div>
          )}
          {emModo && (
            <button onClick={cancelarModos}
              className={`${btn} border-red-600 text-red-600`} style={{ ...cinzel, ...radius }}>
              ✕ Cancelar
            </button>
          )}
        </div>

          <div
            className={painelAberto
              ? `grid items-start gap-4 ${
                  local
                    ? 'lg:grid-cols-[minmax(0,1fr)_minmax(24rem,34%)]'
                    : 'lg:grid-cols-[minmax(0,1fr)_380px]'
                }`
              : ''}
          >
          {/* ---------- mapa ---------- */}
          <div className="min-w-0">
            {carregado && terras.length === 0 && (
              <p className="text-[#8a7e68] text-sm text-center py-12">
                {isMestre ? 'Nenhuma terra ainda. Clique em "Nova terra".' : 'O mundo ainda é um mistério.'}
              </p>
            )}

            {terras.length > 0 && (
                <div className="overflow-auto" style={{ maxHeight: '80vh' }}>
                  <div
                    className="w-[max(var(--atlas-largura),var(--atlas-largura-mobile))] sm:w-[var(--atlas-largura)]"
                    style={{
                      '--atlas-largura': `${zoom * 100}%`,
                      '--atlas-largura-mobile': `${zoom * 640}px`,
                      perspective: '1400px',
                      padding: tilt ? '2rem 0 3rem' : 0,
                      transition: 'padding 0.6s ease',
                    }}
                  >
                <div className="relative w-full border border-[#c8a84b30]"
                  style={{
                    ...radius,
                    aspectRatio: '16 / 9',
                    background: 'radial-gradient(ellipse at 50% 40%, #12262c 0%, #0b161a 70%, #080d10 100%)',
                    cursor: movendo ? 'grab' : editando ? 'crosshair' : 'default',
                    touchAction: movendo ? 'none' : 'auto',
                    transformStyle: 'preserve-3d',
                    transform: tilt ? `rotateX(${INCLINACAO}deg)` : 'none',
                    transformOrigin: '50% 100%',
                    transition: 'transform 0.6s ease, box-shadow 0.6s ease',
                    boxShadow: tilt ? '0 50px 60px -20px rgba(0,0,0,0.8)' : 'none',
                  }}
                  onClick={aoClicarNoMundo}
                  onPointerDown={iniciarArrasto}
                  onPointerMove={moverArrasto}
                  onPointerUp={soltarArrasto}
                  onPointerCancel={soltarArrasto}>

                  <svg viewBox={`0 0 ${LARG} ${ALT}`} className="absolute inset-0 w-full h-full"
                    style={{ pointerEvents: modoClique ? 'none' : 'auto' }}>
                    <defs>
                      {ordem.filter(g => isMestre || g.descoberta).map(g => (
                        <FiltroTerreno key={g.id} id={`terra-${g.id}`} semente={g.semente} ambiente={g.ambiente} />
                      ))}
                    </defs>

                    {ordem.map(g => {
                      const { p, x0, y0, w, h } = geometria(g);
                      const amb = ambienteDe(g.ambiente);
                      const prof = PROF * amb.espessura;
                      const oculta = isMestre ? !descDe('regiao', g.id) : !g.descoberta;
                      const escura = oculta && !isMestre;          
                      const clicavel = isMestre || g.descoberta;
                      const aberta = regiaoAberta === g.id;
                      const lift = aberta ? 1.4 : hoverId === g.id && clicavel ? 0.7 : 0;

                      return (
                        <g key={g.id}>
                          {/* lados da terra: camadas empilhadas, a base fica fixa e o topo sobe */}
                          {Array.from({ length: CAMADAS + 1 }, (_, i) => (
                            <polygon key={i} points={p}
                              style={{
                                fill: i === CAMADAS ? (escura ? '#0b0906' : amb.base) : (escura ? '#1d1810' : amb.lado),
                                transform: `translateY(${-lift + (i * (prof + lift)) / CAMADAS}px)`,
                                transition: 'transform 0.25s ease',
                                pointerEvents: 'none',
                              }} />
                          ))}

                          {/* topo da terra */}
                          <g style={{ transform: `translateY(${-lift}px)`, transition: 'transform 0.25s ease' }}>
                            <clipPath id={`clip-${g.id}`}><polygon points={p} /></clipPath>
                            <g clipPath={`url(#clip-${g.id})`}>
                              {escura
                                ? <rect x={x0} y={y0} width={w} height={h} fill="#1b1710" />
                                : <rect x={x0} y={y0} width={w} height={h} filter={`url(#terra-${g.id})`} />}
                            </g>
                            <polygon points={p} vectorEffect="non-scaling-stroke"
                              onClick={clicavel ? e => { e.stopPropagation(); abrirRegiao(g); } : undefined}
                              onMouseEnter={clicavel ? () => setHoverId(g.id) : undefined}
                              onMouseLeave={clicavel ? () => setHoverId(null) : undefined}
                              style={{
                                cursor: clicavel ? 'pointer' : 'default',
                                fill: oculta
                                  ? (isMestre ? 'rgba(8,10,12,0.45)' : 'rgba(8,10,12,0.78)')
                                  : aberta ? 'rgba(200,168,75,0.18)' : hoverId === g.id ? 'rgba(200,168,75,0.10)' : 'rgba(0,0,0,0)',
                                stroke: oculta ? 'rgba(200,168,75,0.25)' : amb.borda,
                                strokeWidth: aberta ? 2 : 1,
                                strokeDasharray: oculta && isMestre ? '2 1.5' : 'none',
                                pointerEvents: modoClique || !clicavel ? 'none' : 'all',
                              }} />
                            {g.nome && (!oculta || isMestre) && (
                              <text x={g.cx} y={g.cy} textAnchor="middle" dominantBaseline="middle"
                                style={{ fontFamily: "'Cinzel', serif", fontSize: 2.2, fill: '#f0e8d8',
                                         stroke: '#0f0e0c', strokeWidth: 0.5, paintOrder: 'stroke',
                                         pointerEvents: 'none', opacity: oculta ? 0.6 : 1 }}>
                                {g.nome}
                              </text>
                            )}
                          </g>
                        </g>
                      );
                    })}
                  </svg>

                  {/* anel do grupo: no chão do mapa, abaixo dos pins */}
                  {noMapa.filter(p => p.id === localGrupo).map(p => (
                    <div key={`anel-${p.id}`} className="absolute pointer-events-none"
                      style={{ left: `${p.x}%`, top: `${p.y}%`, width: '9%', aspectRatio: '1',
                              transform: 'translate(-50%, -50%)' }}>
                      <span className="absolute inset-0 rounded-full animate-ping"
                        style={{ border: '3px solid #f0d060', opacity: 0.6 }} />
                      <span className="absolute inset-0 rounded-full animate-pulse"
                        style={{
                          border: '4px solid #f0d060',
                          background: 'radial-gradient(circle, rgba(240,208,96,0.35) 0%, rgba(240,208,96,0.05) 70%)',
                          boxShadow: '0 0 14px #f0d060, inset 0 0 12px #f0d06088',
                        }} />
                    </div>
                  ))}

                  {/* pins dos locais: em pé mesmo com o mapa inclinado */}
                  {noMapa.map(p => (
                    <button key={p.id}
                      title={p.npcs?.length ? `${p.nome}: ${p.npcs.map(n => n.nome).join(', ')}` : p.nome}
                      onClick={e => {
                        e.stopPropagation();
                        if (escolhendo) { vincularLocal(escolhendo, p.id); setEscolhendo(null); return; }
                        if (!modoClique) abrirLocal(p.id);
                      }}
                      className="absolute text-2xl leading-none"
                                            style={{
                        left: `${p.x}%`, top: `${p.y}%`,
                        transform: `translate(-50%, -100%) rotateX(${tilt ? -INCLINACAO : 0}deg)`,
                        transformOrigin: '50% 100%',
                        transition: movendo ? 'none' : 'transform 0.6s ease',
                        filter: localAberto === p.id ? 'drop-shadow(0 0 6px #c8a84b)' : 'drop-shadow(0 1px 2px #000)',
                      }}>
                      {localGrupo === p.id && (
                        <>
                          <span aria-hidden
                            className="absolute left-1/2 bottom-0 -translate-x-1/2 translate-y-1/2 w-7 h-7 pointer-events-none">
                            <span className="absolute inset-0 rounded-full border-2 border-[#c8a84b] opacity-80" />
                            <span className="absolute inset-0 rounded-full border-2 border-[#c8a84b] animate-ping" />
                          </span>
                          <span style={cinzel} aria-hidden
                            className="absolute left-1/2 -top-3 -translate-x-1/2 whitespace-nowrap text-[10px] tracking-[2px] text-[#c8a84b] pointer-events-none">
                            GRUPO
                          </span>
                        </>
                      )}
                      📍
                      {p.tem_lenda_pendente && (
                        <span
                          title="Lenda por descobrir"
                          className="pointer-events-none absolute -right-2 -top-1 flex h-5 w-5
                                    items-center justify-center rounded-full border border-[#c8a84b]
                                    bg-[#161410] text-xs font-bold text-[#c8a84b]"
                        >
                          ?
                        </span>
                      )}
                    </button>
                  ))}

                  {aviso && (
                    <p style={cinzel}
                      className="absolute top-2 left-1/2 -translate-x-1/2 bg-[#0f0e0c] border border-[#c8a84b] text-[#c8a84b] text-xs px-3 py-1 pointer-events-none whitespace-nowrap">
                      {aviso}
                    </p>
                  )}
                </div>
              </div>
            </div>
            )}
          </div>

          {/* ---------- painel lateral ---------- */}
          {painelAberto && (
            <aside className="min-w-0 space-y-3 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto lg:pr-2">
              <div className="flex justify-end lg:sticky lg:top-0 lg:z-10 lg:bg-[#0f0e0c] lg:py-2">
                <button onClick={fecharPainel} aria-label="Fechar painel"
                  className={`${btn} border-[#c8a84b30] text-[#9a8e78] hover:text-[#c8a84b]`}
                  style={{ ...cinzel, ...radius }}>
                  ✕ Fechar
                </button>
              </div>
              {/* card da terra */}
              {regiao && (
                <div className="border border-[#c8a84b30] bg-[#161410] p-4 space-y-4" style={radius}>
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <p style={cinzel} className="text-[#f0e8d8] text-lg">{regiao.nome}</p>
                      {regiao.subtitulo && <p className="text-[#8a7e68] text-xs mt-1">{regiao.subtitulo}</p>}
                      <p className="text-[#6a6050] text-xs mt-1">
                        {ambienteDe(regiao.ambiente).emoji} {ambienteDe(regiao.ambiente).label}
                      </p>
                    </div>
                    {isMestre && (
                      <div className="flex gap-2 items-center flex-wrap">
                        <BotaoRevelar tipo="regiao" entidadeId={regiao.id} campanhaId={campanha}
                          descoberta={descDe('regiao', regiao.id)}
                          onMudou={() => {
                            const eraOculta = !descDe('regiao', regiao.id);   
                            carregarDescobertas();
                            if (eraOculta) abrirCadeia('regiao', regiao);
                        }} />
                        <button onClick={gerarComIA} disabled={gerando}
                          className={`${btn} border-[#a86aa850] text-[#a86aa8]`} style={{ ...cinzel, ...radius }}>
                          {gerando ? '⟳ Gerando...' : '✨ Gerar com IA'}
                        </button>
                        <button onClick={() => apagarRegiao(regiao.id)}
                          className={`${btn} border-red-600 text-red-600`} style={{ ...cinzel, ...radius }}>🗑</button>
                      </div>
                    )}
                  </div>

                  {regiao.imagem_url && (
                    <img src={regiao.imagem_url} alt={regiao.nome}
                      className="w-full aspect-video object-cover border border-[#c8a84b20]" style={radius} />
                  )}

                  {regiao.local_id && isMestre && form ? (
                    <div className="space-y-3">
                      <div>
                        <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-1">DESCRIÇÃO</p>
                        <textarea value={form.description} rows={5} aria-label="Descrição"
                          onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                          className={campo} style={radius} />
                      </div>
                      {CAMPOS_LOCAL.map(({ chave, label }) => (
                        <div key={chave}>
                          <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-1">{label}</p>
                          <textarea value={form[chave]} rows={chave === 'quests' ? 6 : 4} aria-label={label}
                            onChange={e => setForm(f => ({ ...f, [chave]: e.target.value }))}
                            className={campo} style={radius} />
                        </div>
                      ))}
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-1">IDIOMA</p>
                          <input value={form.language} aria-label="Idioma"
                            onChange={e => setForm(f => ({ ...f, language: e.target.value }))}
                            className={campo} style={radius} />
                        </div>
                        <div>
                          <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-1">NÍVEL MÉDIO</p>
                          <input value={form.avg_level} aria-label="Nível médio"
                            onChange={e => setForm(f => ({ ...f, avg_level: e.target.value }))}
                            className={campo} style={radius} />
                        </div>
                      </div>
                      <div>
                        <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-1">FACÇÃO CONTROLADORA</p>
                        <select value={form.faction_id} aria-label="Facção controladora"
                          onChange={e => setForm(f => ({ ...f, faction_id: e.target.value }))}
                          className={campo} style={radius}>
                          <option value="">Nenhuma</option>
                          {faccoes.map(f => (
                            <option key={f.id} value={f.id} style={{ background: '#0f0e0c', color: '#e8e0d0' }}>
                              {f.nome || f.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-center gap-3 sticky bottom-0 bg-[#161410] py-2">
                        <button onClick={salvarLocalDaTerra} disabled={!mudou || salvandoLocal}
                          className={`${btn} border-[#c8a84b] text-[#c8a84b] hover:bg-[#c8a84b10]`}
                          style={{ ...cinzel, ...radius }}>
                          {salvandoLocal ? 'Salvando...' : 'Salvar alterações'}
                        </button>
                        {mudou && <span className="text-[#8a7e68] text-xs">Alterações não salvas</span>}
                      </div>
                    </div>
                  ) : regiao.local_id ? (
                    <div>
                      <p className="text-[#9a8e78] text-sm leading-relaxed font-light max-h-44 overflow-y-auto pr-1">{regiao.descricao}</p>
                      {isMestre && <p className="text-[#6a6050] text-xs mt-2">
                        {locaisFull === null ? 'Carregando informações do local...' : 'Não achei o local ligado a esta terra.'}
                      </p>}
                      {!isMestre && [
                        ['REGIÃO', regiao.info?.regiao],
                        ['COMÉRCIO', regiao.info?.comercio],
                        ['IDIOMA', regiao.info?.idioma],
                      ].filter(([, v]) => v).map(([label, v]) => (
                        <div key={label} className="mt-3">
                          <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-1">{label}</p>
                          <p className="text-[#9a8e78] text-sm leading-relaxed font-light">{v}</p>
                        </div>
                      ))}
                    </div>
                  ) : isMestre ? (
                    <div>
                      <textarea value={descEdit} onChange={e => setDescEdit(e.target.value)} rows={4}
                        placeholder="Descreva a terra ou ligue um local abaixo..." aria-label="Descrição da terra"
                        className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full text-sm focus:outline-none focus:border-[#c8a84b50] placeholder-[#3a3020] resize-none"
                        style={radius} />
                      <button onClick={salvarDescricao} disabled={descEdit === (regiao.descricao || '')}
                        className={`${btn} mt-2 border-[#c8a84b30] text-[#c8a84b]`} style={{ ...cinzel, ...radius }}>
                        Salvar descrição
                      </button>
                    </div>
                  ) : (
                    regiao.descricao && <p className="text-[#9a8e78] text-sm leading-relaxed font-light max-h-44 overflow-y-auto pr-1">{regiao.descricao}</p>
                  )}

                  {isMestre && (
                    <div className="border-t border-[#c8a84b10] pt-3 space-y-3">
                      <p style={cinzel} className="text-[#8a7e68] text-xs tracking-[2px]">AJUSTES DA TERRA</p>

                      <div className="flex flex-wrap items-center gap-2">
                        <label style={cinzel} className="text-[#8a7e68] text-xs tracking-[2px] w-full">AMBIENTE</label>
                        {Object.entries(AMBIENTES).map(([chave, a]) => (
                          <button key={chave} onClick={() => trocarAmbiente(chave)} title={a.label}
                            className={`${btn} ${(regiao.ambiente || 'floresta') === chave
                              ? 'border-[#c8a84b] text-[#c8a84b] bg-[#c8a84b10]'
                              : 'border-[#c8a84b20] text-[#9a8e78] hover:text-[#c8a84b]'}`}
                            style={{ ...cinzel, ...radius }}>
                            {a.emoji} {a.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex gap-2 flex-wrap">
                        <button onClick={() => setGaleria(true)}
                          className={`${btn} border-[#c8a84b30] text-[#c8a84b]`} style={{ ...cinzel, ...radius }}>
                          🖼 {regiao.imagem_url ? 'Trocar foto' : 'Foto da Galeria'}
                        </button>
                        {regiao.imagem_url && (
                          <button onClick={removerFoto}
                            className={`${btn} border-[#c8a84b20] text-[#9a8e78]`} style={{ ...cinzel, ...radius }}>
                            Remover foto
                          </button>
                        )}
                      </div>

                      <div className="flex gap-2">
                        <input value={nomeEdit} onChange={e => setNomeEdit(e.target.value)} aria-label="Nome da terra"
                          className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-1 flex-1 min-w-0 text-sm focus:outline-none focus:border-[#c8a84b50]"
                          style={radius} />
                        <button onClick={salvarNome} disabled={!nomeEdit.trim() || nomeEdit.trim() === regiao.nome}
                          className={`${btn} border-[#c8a84b30] text-[#c8a84b]`} style={{ ...cinzel, ...radius }}>
                          Salvar nome
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <label style={cinzel} className="text-[#8a7e68] text-xs tracking-[2px]">TAMANHO</label>
                        <input type="range" min="3" max="22" step="0.5" value={regiao.raio || 8}
                          onChange={e => ajustarLocal(regiao.id, { raio: Number(e.target.value) })}
                          onPointerUp={e => salvarCampos(regiao.id, { raio: Number(e.target.value) })}
                          onKeyUp={e => salvarCampos(regiao.id, { raio: Number(e.target.value) })}
                          aria-label="Tamanho da terra" />
                        <button onClick={() => { setMovendo(regiao.id); setEditando(null); setEscolhendo(null); }}
                          className={`${btn} border-[#c8a84b30] text-[#c8a84b]`} style={{ ...cinzel, ...radius }}>↔ Mover</button>
                        <button onClick={embaralhar}
                          className={`${btn} border-[#c8a84b30] text-[#c8a84b]`} style={{ ...cinzel, ...radius }}>🎲 Nova forma</button>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <label style={cinzel} className="text-[#8a7e68] text-xs tracking-[2px] w-full">LOCAL QUE DESCREVE ESTA TERRA</label>
                        <select value={regiao.local_id || ''} onChange={e => vincularLocal(regiao.id, e.target.value)}
                          className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#9a8e78] px-2 py-1 text-xs focus:outline-none min-w-0 flex-1"
                          style={radius}>
                          <option value="">— escolher —</option>
                          {pins.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
                        </select>
                        <button onClick={() => { setEscolhendo(regiao.id); setMovendo(null); setEditando(null); }}
                          className={`${btn} border-[#c8a84b30] text-[#c8a84b]`} style={{ ...cinzel, ...radius }}>
                          📍 Escolher no mapa
                        </button>
                      </div>
                    </div>
                  )}

                </div>
              )}

              {(faccoesDaTerra.length > 0 || (isMestre && faccoesLivres.length > 0)) && (
                <div>
                  <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-2">FACÇÕES PRESENTES</p>
                  <div className="flex flex-wrap gap-2 items-center">
                    {faccoesDaTerra.map(f => (
                      <span key={f.id} className="inline-flex items-center gap-1">
                        <button onClick={() => setFaccaoAberta(f.id)}
                          className={`${btn} border-[#c8a84b20] text-[#9a8e78] hover:text-[#c8a84b]`}
                          style={{ ...cinzel, ...radius, borderColor: faccaoAberta === f.id ? '#c8a84b' : undefined }}>
                          ⚑ {f.nome}
                        </button>
                        {isMestre && (
                          <button onClick={() => removerPresenca(f.id)} title="Tirar desta terra"
                            className="text-[#8a7e68] hover:text-red-600 text-xs">×</button>
                        )}
                      </span>
                    ))}
                    {isMestre && faccoesLivres.length > 0 && (
                      <select value="" onChange={e => adicionarPresenca(e.target.value)} aria-label="Adicionar facção"
                        className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#9a8e78] px-2 py-1 text-xs focus:outline-none" style={radius}>
                        <option value="">＋ facção...</option>
                        {faccoesLivres.map(f => <option key={f.id} value={f.id}>{f.nome}</option>)}
                      </select>
                    )}
                  </div>
                </div>
              )}

              {/* card do local */}
              {local && (
                <div className="border border-[#c8a84b30] bg-[#161410] p-4" style={radius}>
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <p style={cinzel} className="text-[#f0e8d8] text-lg">{local.nome}</p>
                      <p className="text-[#b5a78e] text-xs mt-1">
                        {[local.subtitulo, regioes.find(g => g.id === local.regiao_id)?.nome].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    {isMestre && (
                      <div className="flex flex-col gap-3">
                        <BotaoRevelar
                          tipo="local"
                          entidadeId={local.id}
                          campanhaId={campanha}
                          descoberta={descDe('local', local.id)}
                          onMudou={carregarDescobertas}
                        />
                        <button onClick={() => { setEditando(local.id); setMovendo(null); setEscolhendo(null); }}
                          className={`${btn} border-[#c8a84b30] text-[#c8a84b] hover:bg-[#c8a84b10]`}
                          style={{ ...cinzel, ...radius }}>📍 Posicionar</button>
                          <button onClick={() => definirGrupo(local.id)}
                            className={`${btn} border-[#c8a84b30] text-[#c8a84b] hover:bg-[#c8a84b10]`}
                            style={{ ...cinzel, ...radius }}>
                            {localGrupo === local.id ? '🧭 Grupo está aqui ✓' : '🧭 Grupo está aqui'}
                          </button>
                      </div>
                    )}
                  </div>
                  {local.descricao && (
                    <SecaoPin titulo="Descrição">
                      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#c2b59f]">
                        {local.descricao}
                      </p>
                    </SecaoPin>
                  )}

                  {!!local.mudancas?.length && (
                    <section className="mt-3 space-y-2 border-l-2 border-[#c8a84b60] bg-[#c8a84b08] p-3">
                      <h3 style={cinzel} className="text-xs tracking-[2px] text-[#c8a84b]">
                        MUDANÇAS NO LOCAL
                      </h3>
                      {local.mudancas.map(mudanca => (
                        <div key={mudanca.id}>
                          <p className="text-sm text-[#e8e0d0]">{mudanca.mudanca_titulo}</p>
                          <p className="whitespace-pre-wrap break-words text-sm text-[#9a8e78]">
                            {mudanca.mudanca_texto}
                          </p>
                        </div>
                      ))}
                    </section>
                  )}

                  {local.faccao_id && faccoes.find(f => f.id === local.faccao_id) && (
                    <p className="text-[#8a7e68] text-xs mt-2">
                      Controlado por{' '}
                      <button onClick={() => setFaccaoAberta(local.faccao_id)} className="text-[#c8a84b] hover:underline">
                        ⚑ {faccoes.find(f => f.id === local.faccao_id).nome}
                      </button>
                    </p>
                  )}

                  {isMestre && erroVinculo && (
                    <p role="alert" className="mt-3 text-xs text-red-400">{erroVinculo}</p>
                  )}

                  {(isMestre || local.npcs?.length > 0) && (
                    <section className="mt-3 space-y-2 border-t border-[#c8a84b10] pt-3">
                      <h3 style={cinzel} className="text-xs tracking-[2px] text-[#8a7e68]">
                        NPCs do local
                      </h3>

                      {isMestre && (
                        <select
                          value=""
                          aria-label="Adicionar NPC ao local"
                          disabled={salvandoVinculo}
                          onChange={e => {
                            const npcId = e.target.value;
                            if (npcId) alterarVinculoDoPin(`/atlas/npcs/${npcId}/local`, { local_id: local.id });
                          }}
                          className="w-full border border-[#c8a84b20] bg-[#0f0e0c] px-2 py-2 text-sm"
                        >
                          <option value="">＋ Adicionar NPC ao local</option>
                          {npcsDoAtlas
                            .filter(npc => !(local.npcs || []).some(n => n.id === npc.id))
                            .map(npc => (
                              <option key={npc.id} value={npc.id}>
                                {npc.data?.name || npc.name}
                              </option>
                            ))}
                        </select>
                      )}

                      {(local.npcs || []).map(npc => (
                        <div key={npc.id} className="flex flex-wrap items-center justify-between gap-2">
                          <Link
                            to={`/wiki?tipo=npc&id=${encodeURIComponent(npc.id)}`}
                            className="text-sm text-[#c8a84b] hover:underline"
                          >
                            {npc.nome}
                          </Link>

                          {isMestre && (
                            <div className="flex flex-wrap gap-2">
                              <BotaoRevelar
                                tipo="npc"
                                entidadeId={npc.id}
                                campanhaId={campanha}
                                descoberta={descDe('npc', npc.id)}
                                onMudou={carregarDescobertas}
                              />
                              <button
                                type="button"
                                disabled={salvandoVinculo}
                                className="text-xs text-[#c18078] hover:underline"
                                onClick={() => alterarVinculoDoPin(`/atlas/npcs/${npc.id}/local`, { local_id: null })}
                              >
                                Desvincular
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </section>
                  )}

                  {(isMestre || local.tem_lenda_pendente || local.lendas?.length > 0) && (
                    <section className="mt-3 space-y-2 border-t border-[#c8a84b10] pt-3">
                      <h3 style={cinzel} className="text-xs tracking-[2px] text-[#8a7e68]">
                        Lendas do local
                      </h3>

                      {isMestre && encontrosDoPin.some(e => e.local_id === local.id) && (
                        <section className="mt-3 space-y-2 border-t border-[#c8a84b10] pt-3">
                          <h3 style={cinzel} className="text-xs tracking-[2px] text-[#8a7e68]">
                            Encontros preparados
                          </h3>
                          {encontrosDoPin.filter(e => e.local_id === local.id).map(encontro => (
                            <Link
                              key={encontro.id}
                              to={`/mestre?aba=painel&encontro=${encodeURIComponent(encontro.id)}`}
                              className="block text-sm text-[#c8a84b] hover:underline"
                            >
                              {encontro.titulo}
                            </Link>
                          ))}
                        </section>
                      )}

                      {isMestre ? (
                        <select
                          value=""
                          aria-label="Adicionar lenda ao local"
                          disabled={salvandoVinculo}
                          onChange={e => {
                            const lendaId = e.target.value;
                            if (lendaId) alterarVinculoDoPin(`/atlas/lendas/${lendaId}/local`, { local_id: local.id });
                          }}
                          className="w-full border border-[#c8a84b20] bg-[#0f0e0c] px-2 py-2 text-sm"
                        >
                          <option value="">＋ Adicionar lenda ao local</option>
                          {lendasDoAtlas.filter(lenda => !lenda.local_id).map(lenda => (
                            <option key={lenda.id} value={lenda.id}>{lenda.titulo}</option>
                          ))}
                        </select>
                      ) : local.tem_lenda_pendente && (
                        <p className="text-sm text-[#c8a84b]">Há uma lenda por descobrir aqui.</p>
                      )}

                      {(local.lendas || []).map(lenda => (
                        <div key={lenda.id} className="space-y-1">
                          <p className="text-sm text-[#e8e0d0]">
                            {lenda.titulo}{isMestre && !lenda.ativa ? ' · Inativa' : ''}
                          </p>

                          {!isMestre && lenda.versao_popular && (
                            <p className="text-sm text-[#9a8e78]">{lenda.versao_popular}</p>
                          )}

                          {isMestre && (
                            <div className="flex flex-wrap gap-3 text-xs">
                              <button
                                type="button"
                                disabled={salvandoVinculo}
                                className="text-[#c8a84b] hover:underline"
                                onClick={() => alterarVinculoDoPin(`/atlas/lendas/${lenda.id}/descoberta`, {
                                  descoberta: !lenda.descoberta,
                                })}
                              >
                                {lenda.descoberta ? '✓ Descoberta · desfazer' : 'Marcar como descoberta'}
                              </button>
                              <button
                                type="button"
                                disabled={salvandoVinculo}
                                className="text-[#c18078] hover:underline"
                                onClick={() => alterarVinculoDoPin(`/atlas/lendas/${lenda.id}/local`, { local_id: null })}
                              >
                                Desvincular
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </section>
                  )}

                  {isMestre && terras.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-[#c8a84b10]">
                      <label style={cinzel} className="text-[#8a7e68] text-xs tracking-[2px] mr-2">TERRA</label>
                      <select value={local.regiao_id || ''} onChange={e => vincularRegiaoAoLocal(local.id, e.target.value)}
                        className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#9a8e78] px-2 py-1 text-xs focus:outline-none"
                        style={radius}>
                        <option value="">— escolher —</option>
                        {terras.map(g => <option key={g.id} value={g.id}>{g.nome}</option>)}
                      </select>
                    </div>
                  )}
                </div>
              )}
            </aside>
          )}
        </div>

        {faccao && (
          <div className="mt-4 border border-[#c8a84b30] bg-[#161410] p-4 space-y-3" style={radius}>
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <p style={cinzel} className="text-[#f0e8d8] text-lg">⚑ {faccao.nome}</p>
                <p className="text-xs mt-1">
                  <span className="text-[#8a7e68]">{faccao.tipo}</span>
                  {faccao.tipo && ' · '}
                  <span style={{ color: COR_ESTADO[faccao.estado] || '#8a8070' }}>
                    grupo: {faccao.estado}
                  </span>
                </p>
              </div>
              {isMestre && (
                <BotaoRevelar tipo="faccao" entidadeId={faccao.id} campanhaId={campanha}
                  descoberta={descDe('faccao', faccao.id)} onMudou={carregarDescobertas} />
              )}
            </div>

            {faccao.publico && <p className="text-[#9a8e78] text-sm leading-relaxed font-light">{faccao.publico}</p>}

            {faccao.segredos?.length > 0 && (
              <div>
                <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] mb-2">
                  {isMestre ? '🔒 SEGREDOS' : 'O QUE O GRUPO DESCOBRIU'}
                </p>
                <div className="space-y-2">
                  {faccao.segredos.map(s => (
                    <div key={s.id} className="border border-[#c8a84b15] bg-[#0f0e0c] px-3 py-2"
                      style={{ ...radius, opacity: s.liberado ? 1 : 0.6 }}>
                      <p className="text-[#9a8e78] text-sm">{s.texto}</p>
                      {isMestre && (
                        <div className="flex items-center justify-between gap-2 mt-2">
                          <span className="text-[#8a7e68] text-xs">
                            {s.liberado ? 'liberado' : `libera ao ser ${s.libera_em}`}
                          </span>
                          {!s.liberado && (
                            <BotaoRevelar tipo="segredo" entidadeId={s.id} campanhaId={campanha}
                              descoberta={descDe('segredo', s.id)} onMudou={carregarDescobertas} />
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* locais sem posição (mestre) */}
        {isMestre && terras.length > 0 && semPosicao.length > 0 && (
          <div className="mt-6">
            <p style={cinzel} className="text-[#8a7e68] text-xs tracking-[2px] mb-2">LOCAIS SEM POSIÇÃO NO MAPA</p>
            <div className="flex flex-wrap gap-2">
              {semPosicao.map(p => (
                <button key={p.id} onClick={() => { setEditando(p.id); setMovendo(null); setEscolhendo(null); }}
                  className={`${btn} ${editando === p.id ? 'border-[#c8a84b] text-[#c8a84b]' : 'border-[#c8a84b20] text-[#9a8e78]'}`}
                  style={{ ...cinzel, ...radius }}>
                  📍 {p.nome}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {cadeia && <ModalCadeia {...cadeia} onConfirmar={confirmarCadeia} onFechar={() => setCadeia(null)} />}

      {galeria && (
        <SeletorGaleria campanhaId={campanha} soMapasInicial={false}
          onEscolher={escolherFoto} onFechar={() => setGaleria(false)} />
      )}
    </div>
  );
}