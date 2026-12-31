import { useState } from 'react';
import api from '../services/api';
import { cinzel } from '../estilos';

const NOMES = {
  'Humano': 'Aldric Maren Jovan Sera Edric Lila Torvin Cass Bran Deva',
  'Elfo': 'Aerith Sylvan Elowen Thalion Niriel Caladwen Fenris Aerin Lyara Silvanos',
  'Anão': 'Dolgrin Bofri Thora Grimka Baldur Hilda Torvak Morda Brundar Helga',
  'Halfling': 'Merric Pip Rosie Tobias Calla Bando Nora Filbo Lila Samwell',
  'Gnomo': 'Fizwick Tinkle Zippi Wrendle Cogsworth Nix Bimble Fizzle Sprocket Glim',
  'Meio-Orc': 'Groth Varka Muzgash Ragna Thok Ursa Krug Mira Droga Yeva',
  'Tiefling': 'Xanathos Zariel Melech Riven Kallista Malachar Seraphel Damek Lilith Pyre',
  'Draconato': 'Arjhan Balasar Bharash Ghesh Heskan Kriv Patrin Rhogar Shedinn Torinn',
};

const PARTES = {
  'Local': [
    ['Vila', 'Porto', 'Forte', 'Vale', 'Ponte', 'Torre', 'Refúgio', 'Pântano'],
    ['do Corvo', 'das Cinzas', 'do Carvalho', 'da Lua', 'do Sino', 'das Brumas', 'do Lobo', 'de Ferro'],
  ],
  'Facção': [
    ['Ordem', 'Irmandade', 'Guilda', 'Círculo', 'Mão', 'Liga', 'Companhia', 'Corte'],
    ['do Véu', 'da Chama Fria', 'dos Nove', 'da Moeda Negra', 'do Espinho', 'da Aurora', 'dos Corvos', 'do Silêncio'],
  ],
};

const ROTAS = { 'Local': '/locations/generate', 'Facção': '/factions/generate' };

const sortear = lista => lista[Math.floor(Math.random() * lista.length)];

export default function GeradorNomes({ campanhaId, sistema, onNpcCriado }) {
  const [aberto, setAberto] = useState(false);
  const [tipo, setTipo] = useState('NPC');
  const [raca, setRaca] = useState('Humano');
  const [nome, setNome] = useState('');
  const [detalhe, setDetalhe] = useState('');
  const [status, setStatus] = useState('');
  const [criando, setCriando] = useState(false);

  function gerar() {
    setStatus('');
    setNome(tipo === 'NPC'
      ? sortear(NOMES[raca].split(' '))
      : PARTES[tipo].map(sortear).join(' '));
  }

  async function criar() {
    setCriando(true);
    setStatus('');
    try {
      const description = `${tipo} com o nome exato "${nome}". ${detalhe}`.trim();

      if (tipo === 'NPC') {
        const res = await api.post('/npcs', null, {
            params: { campaign_id: campanhaId, description, system: sistema },
        });
        onNpcCriado({
            id: res.data.id || res.data.saved_id,
            name: res.data.data?.name || nome,
            data: res.data.data,
        });
      } else {
        await api.post(ROTAS[tipo], { campaign_id: campanhaId, description });
      }
      setStatus(`${tipo} criado(a): ${nome}`);
      setNome('');
      setDetalhe('');
    } catch {
      setStatus('Erro ao criar.');
    }
    setCriando(false);
  }

  const campo = 'bg-[#0f0e0c] border border-[#c8a84b30] text-[#e8e0d0] px-2 py-1 text-xs';

  return (
    <div className="fixed bottom-6 right-6 z-50 w-64 border border-[#c8a84b30] bg-[#161410] shadow-lg">
      <button type="button" onClick={() => setAberto(!aberto)} style={cinzel}
        className="w-full px-4 py-3 text-left text-xs tracking-[3px] text-[#c8a84b]">
        GERAR NOME {aberto ? '▼' : '▲'}
      </button>

      {aberto && (
        <div className="space-y-2 border-t border-[#c8a84b15] p-3">
          <div className="flex gap-2">
            <select aria-label="Tipo" value={tipo} disabled={criando} className={campo}
              onChange={e => { setTipo(e.target.value); setNome(''); setStatus(''); }}>
              {['NPC', 'Local', 'Facção'].map(t => <option key={t}>{t}</option>)}
            </select>
            {tipo === 'NPC' && (
              <select aria-label="Raça" value={raca} className={campo}
                onChange={e => setRaca(e.target.value)}>
                {Object.keys(NOMES).map(r => <option key={r}>{r}</option>)}
              </select>
            )}
            <button type="button" onClick={gerar} disabled={criando}
              className="bg-[#c8a84b] px-3 py-1 text-xs font-bold text-[#0f0e0c]">⚄</button>
          </div>

          {nome && <p style={cinzel} className="text-center text-sm text-[#f0e8d8]">{nome}</p>}

          {nome && (
            <>
              <input aria-label="Detalhes" value={detalhe} placeholder="Detalhes (opcional)"
                onChange={e => setDetalhe(e.target.value)} className={`${campo} w-full`} />
              <button type="button" onClick={criar} disabled={criando}
                className={`${campo} w-full disabled:opacity-50`}>
                {criando ? 'Criando…' : `Criar ${tipo}`}
              </button>
            </>
          )}
          {status && <p role="status" className="text-xs text-[#b5a78e]">{status}</p>}
        </div>
      )}
    </div>
  );
}