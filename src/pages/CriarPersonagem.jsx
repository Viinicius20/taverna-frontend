import { cinzel, crimson } from '../estilos';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';


export default function CriarPersonagem() {
  const navigate = useNavigate();
  const [aba, setAba] = useState('ia'); 
  const [step, setStep] = useState('form'); 
  const [descricao, setDescricao] = useState('');
  const [sistema, setSistema] = useState('D&D 5e');
  const [edicaoDnd, setEdicaoDnd] = useState('2014');
  const [ficha, setFicha] = useState(null);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [pdfFile, setPdfFile] = useState(null);
  const [pdfNome, setPdfNome] = useState('');
  const [novaClasse, setNovaClasse] = useState('');
  const [novoLevel, setNovoLevel] = useState(1);
  const [savedId, setSavedId] = useState(null);
  const [gerando, setGerando] = useState(false);

  async function gerarPersonagem() {
    if (gerando || !descricao.trim()) return;  
    setGerando(true);
    setStep('gerando');
    try {
        const res = await api.post('/create-character', {
        description: descricao,
        system: sistema,
        campaign_context: '',
        salvar: false,
        ...(sistema === 'D&D 5e' && { ruleset: edicaoDnd }),
      });
      setFicha(res.data.data);
      setSavedId(res.data.saved_id ?? null);
      setDescricao('');
      setStep('ficha');
    } catch {
      setErro('Erro ao gerar personagem.');
      setStep('form');
    } finally {
      setGerando(false);
    }
  }

  async function salvarPersonagem() {
    if (salvando) return;
    setSalvando(true);
    try {
      if (savedId) {
        await api.put(`/characters/${savedId}`, { name: ficha.name, data: ficha });
      } else {
        await api.post('/characters/from-draft', {
          name: ficha.name, data: ficha, system: sistema,
        });
      }
      navigate('/personagens');
    } catch {
      setErro('Erro ao salvar.');
    }
    setSalvando(false);
  }

  useEffect(() => {
    if (step !== 'ficha' || savedId) return;
    const avisar = e => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [step, savedId]);

  function selecionarPdf(e) {
    const file = e.target.files[0];
    if (!file) return;
    setPdfFile(file);
    setPdfNome(file.name);
  }

  async function importarPdf() {
    if (!pdfFile) return;
    setStep('gerando');
    setErro('');
    try {
      const formData = new FormData();
      formData.append('file', pdfFile);
      const res = await api.post(`/upload-pdf?system=${encodeURIComponent(sistema)}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setFicha(res.data.data);
      setSavedId(res.data.saved_id);
      setStep('ficha');
    } catch {
      setErro('Erro ao importar PDF. Verifique se o arquivo é uma ficha de RPG válida.');
      setStep('form');
    }
  }

  // ========== FUNÇÕES DE MULTICLASSING ==========
  function adicionarClasse() {
    if (!novaClasse.trim()) return;
    setFicha(prev => ({
      ...prev,
      classes: [
        ...(prev.classes || []),
        { name: novaClasse, level: novoLevel }
      ]
    }));
    setNovaClasse('');
    setNovoLevel(1);
  }

  function removerClasse(index) {
    setFicha(prev => ({
      ...prev,
      classes: prev.classes.filter((_, i) => i !== index)
    }));
  }

  function editarClasse(index, campo, valor) {
    setFicha(prev => ({
      ...prev,
      classes: prev.classes.map((c, i) => 
        i === index ? { ...c, [campo]: valor } : c
      )
    }));
  }

  function calcularTotalLevel() {
    return (ficha?.classes || []).reduce((sum, c) => sum + (c.level || 1), 0);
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

  function resetar() {
    setStep('form');
    setFicha(null);
    setErro('');
    setPdfFile(null);
    setPdfNome('');
  }

  function descartarFicha() {
    if (!window.confirm('Descartar esta ficha sem salvar?')) return;
    setFicha(null);
    setSavedId(null);
    setStep('form');
  }

  const attrLabel = { str: 'FOR', dex: 'DES', con: 'CON', int: 'INT', wis: 'SAB', cha: 'CAR' };
  const sistemas = ['D&D 5e', 'Tormenta20', 'Pathfinder 2e', 'Call of Cthulhu', 'Outro'];

  return (
    <div className="min-h-screen bg-[#0f0e0c] text-[#e8e0d0] page-fade" style={crimson}>

      {/* NAV */}
      <nav className="flex items-center justify-between px-8 py-4 border-b border-[#c8a84b20]">
        <span style={cinzel} className="text-[#c8a84b] text-lg tracking-widest font-bold cursor-pointer"
          onClick={() => navigate('/')}>
          ⚔ TAVERNA
        </span>
        <button onClick={() => navigate('/')}
          className="text-[#9a8e78] text-sm hover:text-[#c8a84b] transition-colors" style={cinzel}>
          ← Voltar
        </button>
      </nav>

      <div className="max-w-3xl mx-auto px-8 py-12">

        <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[4px] mb-2 70">CRIAÇÃO DE PERSONAGEM</p>
        <h1 style={cinzel} className="text-3xl text-[#f0e8d8] font-bold mb-2">Novo Personagem</h1>
        <p className="text-[#7a7060] mb-8 font-light">Crie do zero com IA ou importe uma ficha em PDF.</p>

        {/* ABAS */}
        {step === 'form' && (
          <div className="flex gap-px mb-8 border border-[#c8a84b20] w-fit">
            {[{ id: 'ia', label: '✦ Criar com IA' }, { id: 'pdf', label: '◈ Importar PDF' }].map(({ id, label }) => (
              <button key={id} onClick={() => { setAba(id); setErro(''); }}
                className="px-6 py-3 text-sm tracking-widest transition-colors"
                style={{ ...cinzel, background: aba === id ? '#c8a84b' : '#161410', color: aba === id ? '#0f0e0c' : '#6a6050' }}>
                {label}
              </button>
            ))}
          </div>
        )}

        {/* FORM */}
        {step === 'form' && (
          <div className="flex flex-col gap-6">

            <div>
              <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] block mb-2">SISTEMA</label>
              <select value={sistema} onChange={e => setSistema(e.target.value)}
                className="bg-[#161410] border border-[#c8a84b30] text-[#e8e0d0] px-4 py-3 w-full focus:outline-none focus:border-[#c8a84b60]"
                style={{ ...cinzel, fontSize: '0.85rem', borderRadius: '2px' }}>
                {sistemas.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>

            {sistema === 'D&D 5e' && (
              <label className="block text-sm text-[#b5a78e]">
                Edição de D&D
                <select
                  value={edicaoDnd}
                  onChange={e => setEdicaoDnd(e.target.value)}
                  className="mt-1 block w-full rounded-sm border border-[#c8a84b40] bg-[#161410] px-3 py-2"
                >
                  <option value="2014">5e · 2014</option>
                  <option value="2024">5e · 2024</option>
                </select>
              </label>
            )}

            {aba === 'ia' && (
              <>
                <div>
                  <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] block mb-2">DESCRIÇÃO DO PERSONAGEM</label>
                  <textarea value={descricao} onChange={e => setDescricao(e.target.value)}
                    placeholder="Ex: guerreiro lvl 5 meio elfo que tem o background assombrado e é da família Silva, prefere combate defensivo e carrega um escudo de família..." aria-label="Ex: guerreiro lvl 5 meio elfo que tem o background assombrado e é da família Silva, prefere combate defensivo e carrega um escudo de família..."
                    rows={5}
                    className="bg-[#161410] border border-[#c8a84b30] text-[#e8e0d0] px-4 py-3 w-full focus:outline-none focus:border-[#c8a84b60] resize-none placeholder-[#3a3528]"
                    style={{ fontSize: '1rem', borderRadius: '2px', lineHeight: '1.7' }} />
                  <p className="text-[#3a3528] text-xs mt-2" style={cinzel}>Quanto mais detalhes, melhor a ficha gerada.</p>
                </div>
                {erro && <p className="text-red-400 text-sm">{erro}</p>}
                <button onClick={gerarPersonagem} disabled={!descricao.trim()}
                  className="bg-[#c8a84b] text-[#0f0e0c] px-8 py-3 text-sm tracking-widest font-bold hover:bg-[#e0c060] transition-colors disabled:opacity-30 disabled:cursor-not-allowed self-start btn-shimmer"
                  style={{ ...cinzel, borderRadius: '2px' }}>
                  Gerar com IA →
                </button>
              </>
            )}

            {aba === 'pdf' && (
              <>
                <div>
                  <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] block mb-2">ARQUIVO PDF</label>
                  <label className="flex flex-col items-center justify-center border border-dashed border-[#c8a84b30] bg-[#161410] py-12 cursor-pointer hover:border-[#c8a84b60] hover:bg-[#1c1a16] transition-all"
                    style={{ borderRadius: '2px' }}>
                    <input type="file" accept=".pdf" onChange={selecionarPdf} className="hidden" />
                    <span className="text-3xl mb-3">◈</span>
                    {pdfNome ? (
                      <>
                        <p style={cinzel} className="text-[#c8a84b] text-sm tracking-widest mb-1">{pdfNome}</p>
                        <p className="text-[#8a7e68] text-xs">Clique para trocar o arquivo</p>
                      </>
                    ) : (
                      <>
                        <p style={cinzel} className="text-[#9a8e78] text-sm tracking-widest mb-1">Clique para selecionar o PDF</p>
                        <p className="text-[#3a3528] text-xs">D&D Beyond, Tormenta, Pathfinder e outros</p>
                      </>
                    )}
                  </label>
                </div>

                {pdfNome && (
                  <div className="border border-[#c8a84b15] bg-[#c8a84b05] px-4 py-3">
                    <p className="text-[#9a8e78] text-sm font-light">
                      ✦ A IA vai ler o PDF e extrair todos os dados da ficha automaticamente.
                    </p>
                  </div>
                )}

                {erro && <p className="text-red-400 text-sm">{erro}</p>}

                <button onClick={importarPdf} disabled={!pdfFile}
                  className="bg-[#c8a84b] text-[#0f0e0c] px-8 py-3 text-sm tracking-widest font-bold hover:bg-[#e0c060] transition-colors disabled:opacity-30 disabled:cursor-not-allowed self-start"
                  style={{ ...cinzel, borderRadius: '2px' }}>
                  Importar PDF →
                </button>
              </>
            )}
          </div>
        )}

        {/* GERANDO */}
        {step === 'gerando' && (
          <div className="flex flex-col items-center justify-center py-24 gap-6">
            <div className="w-12 h-12 border border-[#c8a84b40] border-t-[#c8a84b] rounded-full animate-spin" />
            <p style={cinzel} className="text-[#c8a84b] text-sm tracking-widest">
              {aba === 'pdf' ? 'LENDO O PDF...' : 'GERANDO PERSONAGEM...'}
            </p>
            <p className="text-[#3a3528] text-sm font-light">
              {aba === 'pdf' ? 'A IA está extraindo os dados da ficha' : 'A IA está criando sua ficha completa'}
            </p>
          </div>
        )}

        {/* FICHA */}
        {step === 'ficha' && ficha && (
          <div className="flex flex-col gap-8">

            <div className="flex flex-wrap items-center justify-between gap-2 border border-[#c8a84b20] bg-[#c8a84b08] px-4 py-3">
              <p className="text-[#8a7840] text-sm font-light">
                ✦ {aba === 'pdf' ? 'Ficha importada!' : 'Ficha gerada!'} Edite qualquer campo abaixo antes de salvar.
                {!savedId && ' Ela só será guardada quando você clicar em Salvar.'}
              </p>
              {!savedId && (
                <button type="button" onClick={descartarFicha}
                  className="text-xs text-red-400 hover:underline">
                  Descartar
                </button>
              )}
            </div>

            {/* Infos básicas */}
            <div className="border border-[#c8a84b20] bg-[#161410]">
              <div className="px-6 py-4 border-b border-[#c8a84b15]">
                <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">INFORMAÇÕES BÁSICAS</p>
              </div>
              <div className="p-6 grid grid-cols-2 gap-4">
                {[
                  { label: 'NOME', campo: 'name' },
                  { label: 'RAÇA', campo: 'race' },
                  { label: 'ANTECEDENTE', campo: 'background' },
                  { label: 'ALINHAMENTO', campo: 'alignment' },
                ].map(({ label, campo }) => (
                  <div key={campo}>
                    <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">{label}</label>
                    <input value={ficha[campo] || ''} onChange={e => editarCampo(campo, e.target.value)}
                      className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full focus:outline-none focus:border-[#c8a84b50] text-sm"
                      style={{ borderRadius: '2px' }} />
                  </div>
                ))}
                <div>
                  <label style={cinzel} className="text-[#c8a84b] text-xs tracking-[2px] block mb-1">NÍVEL</label>
                  <input type="number" min={1} max={20} value={ficha.level || 1}
                    onChange={e => editarCampo('level', Number(e.target.value))}
                    className="bg-[#0f0e0c] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 w-full focus:outline-none focus:border-[#c8a84b50] text-sm"
                    style={{ borderRadius: '2px' }} />
                </div>
              </div>
            </div>
            
            {/* CLASSES MÚLTIPLAS */}
            <div className="border border-[#c8a84b20] bg-[#161410]">
              <div className="px-6 py-4 border-b border-[#c8a84b15]">
                <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">CLASSES ({calcularTotalLevel()} total)</p>
              </div>
              <div className="p-6 flex flex-col gap-3">
                {/* Lista de classes */}
                {(ficha.classes || []).map((cls, idx) => (
                  <div key={idx} className="flex gap-2 items-center bg-[#0f0e0c] p-3 border border-[#c8a84b20]">
                    <input 
                      value={cls.name} 
                      onChange={e => editarClasse(idx, 'name', e.target.value)}
                      className="flex-1 bg-[#161410] border border-[#c8a84b20] text-[#e8e0d0] px-2 py-1 text-sm focus:outline-none focus:border-[#c8a84b50]"
                      style={{ borderRadius: '2px' }}
                      placeholder="Nome da classe" aria-label="Nome da classe"
                    />
                    <div className="flex items-center gap-1">
                      <label className="text-[#9a8e78] text-xs">Lvl:</label>
                      <input 
                        type="number" 
                        min={1} 
                        max={20}
                        value={cls.level || 1}
                        onChange={e => editarClasse(idx, 'level', Number(e.target.value))}
                        className="w-16 bg-[#161410] border border-[#c8a84b20] text-[#e8e0d0] px-2 py-1 text-center text-sm focus:outline-none focus:border-[#c8a84b50]"
                        style={{ borderRadius: '2px' }}
                      />
                    </div>
                    {ficha.classes.length > 1 && (
                      <button 
                        onClick={() => removerClasse(idx)}
                        className="text-red-400 hover:text-red-300 text-sm px-2"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}

                {/* Adicionar nova classe */}
                <div className="flex gap-2 items-end pt-2 border-t border-[#c8a84b15]">
                  <input 
                    value={novaClasse}
                    onChange={e => setNovaClasse(e.target.value)}
                    placeholder="Nova classe" aria-label="Nova classe"
                    className="flex-1 bg-[#161410] border border-[#c8a84b20] text-[#e8e0d0] px-3 py-2 text-sm focus:outline-none focus:border-[#c8a84b50]"
                    style={{ borderRadius: '2px' }}
                  />
                  <input 
                    type="number" 
                    min={1} 
                    max={20}
                    value={novoLevel}
                    onChange={e => setNovoLevel(Number(e.target.value))}
                    className="w-16 bg-[#161410] border border-[#c8a84b20] text-[#e8e0d0] px-2 py-2 text-center text-sm focus:outline-none focus:border-[#c8a84b50]"
                    style={{ borderRadius: '2px' }}
                  />
                  <button 
                    onClick={adicionarClasse}
                    disabled={!novaClasse.trim()}
                    className="bg-[#c8a84b] text-[#0f0e0c] px-4 py-2 text-sm font-bold hover:bg-[#e0c060] transition-colors disabled:opacity-30"
                    style={{ ...cinzel, borderRadius: '2px' }}
                  >
                    + Classe
                  </button>
                </div>
              </div>
            </div>

            {/* Atributos */}
            {ficha.attributes && (
              <div className="border border-[#c8a84b20] bg-[#161410]">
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

            {/* Perícias */}
            {ficha.skills && Object.keys(ficha.skills).length > 0 && (
              <div className="border border-[#c8a84b20] bg-[#161410]">
                <div className="px-6 py-4 border-b border-[#c8a84b15]">
                  <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">PERÍCIAS</p>
                </div>
                <div className="p-6 grid grid-cols-2 gap-2">
                  {Object.entries(ficha.skills).map(([skill, val]) => (
                    <div key={skill} className="flex items-center justify-between py-1 border-b border-[#c8a84b08]">
                      <span className="text-[#8a8070] text-sm capitalize">{skill}</span>
                      <span style={cinzel} className="text-[#c8a84b] text-sm">{val >= 0 ? '+' : ''}{val}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Features */}
            {ficha.features && ficha.features.length > 0 && (
              <div className="border border-[#c8a84b20] bg-[#161410]">
                <div className="px-6 py-4 border-b border-[#c8a84b15]">
                  <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">HABILIDADES & FEATURES</p>
                </div>
                <div className="p-6 flex flex-wrap gap-2">
                  {ficha.features.map((f, i) => (
                    <span key={i} className="border border-[#c8a84b25] bg-[#c8a84b08] text-[#c8a84b] px-3 py-1 text-xs"
                      style={{ ...cinzel, borderRadius: '2px', letterSpacing: '0.5px' }}>
                      {typeof f === 'string' ? f : (f?.nome ?? f?.name ?? '')}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Inventário */}
            {ficha.inventory && ficha.inventory.length > 0 && (
              <div className="border border-[#c8a84b20] bg-[#161410]">
                <div className="px-6 py-4 border-b border-[#c8a84b15]">
                  <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">INVENTÁRIO</p>
                </div>
                <div className="p-6 flex flex-wrap gap-2">
                  {ficha.inventory.map((item, i) => (
                    <span key={i} className="border border-[#c8a84b15] text-[#9a8e78] px-3 py-1 text-sm"
                      style={{ borderRadius: '2px' }}>
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* História */}
            {ficha.background_story && (
              <div className="border border-[#c8a84b20] bg-[#161410]">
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

            {erro && <p className="text-red-400 text-sm">{erro}</p>}

            <div className="flex gap-4">
              <button onClick={salvarPersonagem} disabled={salvando}
                className="bg-[#c8a84b] text-[#0f0e0c] px-8 py-3 text-sm tracking-widest font-bold hover:bg-[#e0c060] transition-colors disabled:50"
                style={{ ...cinzel, borderRadius: '2px' }}>
                {salvando ? 'Salvando...' : 'Salvar Personagem'}
              </button>
              <button onClick={resetar}
                className="border border-[#c8a84b40] text-[#c8a84b] px-8 py-3 text-sm tracking-widest hover:bg-[#c8a84b10] transition-colors"
                style={{ ...cinzel, borderRadius: '2px' }}>
                {aba === 'pdf' ? 'Importar Outro' : 'Gerar Novamente'}
              </button>
            </div>

          </div>
        )}
      </div>
    </div>
  );
}
