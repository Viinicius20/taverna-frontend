import { useEffect, useState } from 'react';
import api from '../services/api';

const CLASSES = [
  ['barbarian', 'Bárbaro'], ['bard', 'Bardo'], ['cleric', 'Clérigo'],
  ['druid', 'Druida'], ['fighter', 'Guerreiro'], ['monk', 'Monge'],
  ['paladin', 'Paladino'], ['ranger', 'Patrulheiro'], ['rogue', 'Ladino'],
  ['sorcerer', 'Feiticeiro'], ['warlock', 'Bruxo'], ['wizard', 'Mago'],
];

const campo = 'rounded-sm border border-[#c8a84b30] bg-[#0f0e0c] px-2 py-1 text-sm text-[#e8e0d8]';
const botao = 'rounded-sm border border-[#c8a84b40] px-3 py-1 text-xs text-[#e1c77c] disabled:opacity-40';
const linhaVazia = () => ({ nivel: 3, nome: '', descricao: '' });

export default function SubclasseHomebrew({ edicao, onMudou }) {
  const [lista, setLista] = useState([]);
  const [nome, setNome] = useState('');
  const [classe, setClasse] = useState('fighter');
  const [habilidades, setHabilidades] = useState([linhaVazia()]);
  const [mensagem, setMensagem] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let ativo = true;
    api.get('/subclasses-homebrew')
      .then(({ data }) => { if (ativo) setLista(data.data); })
      .catch(() => { if (ativo) setMensagem('Não foi possível carregar suas subclasses.'); });
    return () => { ativo = false; };
  }, []);

  const mudar = (indice, parte) => setHabilidades(atual =>
    atual.map((item, i) => (i === indice ? { ...item, ...parte } : item)));

  const valido = nome.trim().length >= 2 &&
    habilidades.every(h => h.nome.trim().length >= 2 && h.nivel >= 1 && h.nivel <= 20);

  async function salvar() {
    setSalvando(true);
    setMensagem('');
    try {
      const { data } = await api.post('/subclasses-homebrew', {
        nome: nome.trim(), classe, edicao, habilidades,
      });
      setLista(atual => [...atual, data.data]);
      setNome('');
      setHabilidades([linhaVazia()]);
      setMensagem('Subclasse salva.');
      onMudou();
    } catch {
      setMensagem('Não foi possível salvar a subclasse.');
    } finally {
      setSalvando(false);
    }
  }

  async function apagar(id) {
    try {
      await api.delete(`/subclasses-homebrew/${id}`);
      setLista(atual => atual.filter(item => item.id !== id));
      onMudou();
    } catch {
      setMensagem('Não foi possível apagar a subclasse.');
    }
  }

  return (
    <details className="rounded-sm border border-[#c8a84b25] p-3 text-sm">
      <summary className="cursor-pointer text-[#e1c77c]">Subclasses homebrew</summary>
      <div className="mt-3 space-y-2">
        {lista.map(item => (
          <div key={item.id} className="flex items-center justify-between gap-2">
            <span>{item.nome} · {item.edicao}</span>
            <button type="button" className={botao} onClick={() => apagar(item.id)}>Apagar</button>
          </div>
        ))}

        <div className="flex flex-wrap gap-2 border-t border-[#c8a84b20] pt-2">
          <input aria-label="Nome da subclasse" placeholder="Nome da subclasse" maxLength={60}
            className={campo} value={nome} onChange={e => setNome(e.target.value)} />
          <select aria-label="Classe base" className={campo} value={classe}
            onChange={e => setClasse(e.target.value)}>
            {CLASSES.map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
          </select>
        </div>

        {habilidades.map((h, i) => (
          <div key={i} className="flex flex-wrap gap-2">
            <input type="number" min={1} max={20} aria-label="Nível" className={`${campo} w-16`}
              value={h.nivel} onChange={e => mudar(i, { nivel: Number(e.target.value) })} />
            <input aria-label="Nome da habilidade" placeholder="Habilidade" maxLength={60}
              className={`${campo} flex-1`} value={h.nome}
              onChange={e => mudar(i, { nome: e.target.value })} />
            <textarea aria-label="Descrição" placeholder="Descrição" maxLength={1000} rows={2}
              className={`${campo} w-full`} value={h.descricao}
              onChange={e => mudar(i, { descricao: e.target.value })} />
          </div>
        ))}

        <div className="flex flex-wrap gap-2">
          <button type="button" className={botao} disabled={habilidades.length >= 20}
            onClick={() => setHabilidades(atual => [...atual, linhaVazia()])}>+ Habilidade</button>
          <button type="button" className={botao} disabled={habilidades.length === 1}
            onClick={() => setHabilidades(atual => atual.slice(0, -1))}>Remover última</button>
          <button type="button" className={botao} disabled={!valido || salvando}
            onClick={salvar}>Salvar ({edicao})</button>
        </div>
        {mensagem && <p role="status" className="text-xs text-[#b5a78e]">{mensagem}</p>}
      </div>
    </details>
  );
}