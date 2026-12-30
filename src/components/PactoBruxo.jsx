import { useState } from 'react';
import { cinzel } from '../estilos';
import { nivelDeBruxo, progressaoBruxo } from '../utils/bruxo';

const DADIVAS = ['Pacto da Corrente', 'Pacto da Lâmina', 'Pacto do Tomo'];
const botao = 'rounded-sm border border-[#c8a84b40] px-2 py-1 text-xs text-[#e1c77c] hover:bg-[#c8a84b15] disabled:opacity-40';
const campo = 'rounded-sm border border-[#c8a84b30] bg-[#0f0e0c] px-2 py-1 text-sm text-[#e8e0d0]';

const DESCRICOES = {
  'pacto da lâmina': 'Conjura ou vincula uma arma de pacto. Pode usar CAR no ataque e no dano.',
  'agonizing blast': 'Soma o mod. de CAR ao dano do truque escolhido.',
  'thirsting blade': 'Ataque Extra com a arma de pacto.',
  'armor of shadows': 'Conjura Armadura Arcana em si sem gastar espaço (CA 13 + DES, sem armadura).',
  'eldritch smite': 'Uma vez por turno, ao acertar com a arma de pacto, gasta um espaço: 1d8 de força + 1d8 por círculo. Pode derrubar alvo Enorme ou menor.',
};

const SUGESTOES = {
  2014: [
    'Agonizing Blast', 'Armor of Shadows', 'Ascendant Step', 'Beast Speech',
    'Beguiling Influence', 'Bewitching Whispers', 'Book of Ancient Secrets',
    'Chains of Carceri', "Devil's Sight", 'Dreadful Word', 'Eldritch Sight',
    'Eldritch Spear', 'Eyes of the Rune Keeper', 'Fiendish Vigor', 'Gaze of Two Minds',
    'Lifedrinker', 'Mask of Many Faces', 'Master of Myriad Forms', 'Minions of Chaos',
    'Mire the Mind', 'Misty Visions', 'One with Shadows', 'Otherworldly Leap',
    'Repelling Blast', 'Sculptor of Flesh', 'Sign of Ill Omen', 'Thief of Five Fates',
    'Thirsting Blade', 'Visions of Distant Realms', 'Voice of the Chain Master',
    'Whispers of the Grave', 'Witch Sight',
  ],
  2024: [
    'Pacto da Lâmina', 'Pacto da Corrente', 'Pacto do Tomo',
    'Agonizing Blast', 'Armor of Shadows', 'Ascendant Step', "Devil's Sight",
    'Devouring Blade', 'Eldritch Mind', 'Eldritch Smite', 'Eldritch Spear',
    'Fiendish Vigor', 'Gaze of Two Minds', 'Gift of the Depths', 'Gift of the Protectors',
    'Investment of the Chain Master', 'Lessons of the First Ones', 'Lifedrinker',
    'Mask of Many Faces', 'Master of Myriad Forms', 'Misty Visions', 'One with Shadows',
    'Otherworldly Leap', 'Repelling Blast', 'Thirsting Blade', 'Visions of Distant Realms',
    'Whispers of the Grave', 'Witch Sight',
  ],
};

export default function PactoBruxo({ ficha, reservas, onAlterar, onSalvarBruxo, onDescanso }) {
  const [nova, setNova] = useState('');
  const nivel = nivelDeBruxo(ficha);
  const prog = progressaoBruxo(nivel, ficha?.ruleset);
  const [aberta, setAberta] = useState(null);
  const [resultado, setResultado] = useState('');

  if (!prog) return null;

  const pacto = reservas?.pacto || {};
  const total = Number(pacto.total ?? 0);
  const usados = Math.min(Number(pacto.usados ?? 0), total);
  const desajustado = total !== prog.espacos || Number(pacto.circulo) !== prog.circulo;
  const bruxo = ficha?.spellcasting?.bruxo || {};
  const invocacoes = bruxo.invocacoes || [];
  const arcana = bruxo.arcana || {};
  const sugestoes = SUGESTOES[String(ficha?.ruleset) === '2024' ? 2024 : 2014]
    .filter(n => !invocacoes.includes(n));

  const definirUsados = n => onAlterar('pacto', a => ({ ...a, usados: n }));

  const ajustar = () => onAlterar('pacto', a => ({
    ...a,
    total: prog.espacos,
    circulo: prog.circulo,
    usados: Math.min(Number(a?.usados ?? 0), prog.espacos),
  }));

  const descansoLongo = () => {
    definirUsados(0);
    onDescanso('longo');
    onSalvarBruxo(b => ({
      ...b,
      arcana: Object.fromEntries(
        Object.entries(b.arcana || {}).map(([k, v]) => [k, { ...v, usada: false }])
      ),
    }));
  };

  const mudarArcana = (c, parte) => onSalvarBruxo(b => ({
    ...b,
    arcana: { ...(b.arcana || {}), [c]: { ...(b.arcana?.[c] || {}), ...parte } },
  }));

  const adicionarInvocacao = () => {
    const nome = nova.trim();
    if (!nome) return;
    onSalvarBruxo(b => ({ ...b, invocacoes: [...(b.invocacoes || []), nome] }));
    setNova('');
  };

  return (
    <div className="mb-4 space-y-4 border border-[#c8a84b25] bg-[#0f0e0c] p-4" style={{ borderRadius: '2px' }}>
      <p style={cinzel} className="text-xs tracking-[3px] text-[#c8a84b]">PACTO · BRUXO {nivel}</p>

      {desajustado && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#e5a078]">
          <span>
            Pelo nível {nivel}: {prog.espacos} espaço(s) de {prog.circulo}º círculo.
          </span>
          <button type="button" onClick={ajustar} className={botao}>Ajustar pelo nível</button>
        </div>
      )}

      <div>
        <p style={cinzel} className="mb-2 text-xs tracking-[2px] text-[#8a7e68]">ESPAÇOS DE PACTO</p>
        {total === 0 ? (
          <p className="text-xs text-[#9a8e78]">Nenhum espaço configurado.</p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {Array.from({ length: total }, (_, i) => {
              const usado = i < usados;
              return (
                <button key={i} type="button"
                  aria-label={usado ? 'Espaço usado' : 'Espaço livre'}
                  onClick={() => definirUsados(usado ? i : i + 1)}
                  className="h-5 w-5 rounded-full border"
                  style={{ borderColor: '#c8a84b', backgroundColor: usado ? 'transparent' : '#c8a84b' }} />
              );
            })}
            <span className="text-xs text-[#b5a78e]">
              {total - usados} de {total} · {pacto.circulo ?? '—'}º círculo
            </span>
          </div>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={() => { definirUsados(0); onDescanso('curto'); }} className={botao}>Descanso curto</button>
          <button type="button" onClick={descansoLongo} className={botao}>Descanso longo</button>
        </div>
        <p className="mt-1 text-xs text-[#8a7e68]">Os espaços de pacto voltam no descanso curto.</p>
      </div>

      {prog.arcana.length > 0 && (
        <div>
          <p style={cinzel} className="mb-2 text-xs tracking-[2px] text-[#8a7e68]">ARCANA MÍSTICA</p>
          <div className="space-y-2">
            {prog.arcana.map(c => {
              const item = arcana[c] || {};
              return (
                <div key={c} className="flex items-center gap-2">
                  <span style={cinzel} className="w-10 text-xs text-[#8a7e68]">{c}º</span>
                  <input value={item.magia || ''} placeholder="Magia escolhida"
                    onChange={e => mudarArcana(c, { magia: e.target.value })}
                    className={`${campo} flex-1`} />
                  <label className="flex items-center gap-1 text-xs text-[#b5a78e]">
                    <input type="checkbox" checked={!!item.usada}
                      onChange={e => mudarArcana(c, { usada: e.target.checked })} />
                    usada
                  </label>
                </div>
              );
            })}
          </div>
          <p className="mt-1 text-xs text-[#8a7e68]">Uma vez por descanso longo, sem gastar espaço.</p>
        </div>
      )}

      {prog.temDadiva && (
        <label className="flex flex-wrap items-center gap-2 text-xs text-[#b5a78e]">
          Dádiva do Pacto
          <select value={bruxo.dadiva || ''} className={campo}
            onChange={e => onSalvarBruxo(b => ({ ...b, dadiva: e.target.value }))}>
            <option value="">—</option>
            {DADIVAS.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
      )}

      <div>
        <p style={cinzel} className="mb-2 text-xs tracking-[2px] text-[#8a7e68]">
          INVOCAÇÕES MÍSTICAS · {invocacoes.length} de {prog.invocacoesMax}
        </p>
        {invocacoes.length > prog.invocacoesMax && (
          <p className="mb-2 text-xs text-red-400">Acima do limite do nível.</p>
        )}
        <ul className="mb-2 space-y-1">
          {invocacoes.map((nome, i) => (
            <li key={`${nome}-${i}`} className="text-sm text-[#e8e0d0]">
              <div className="flex items-center justify-between gap-2">
                <button type="button" aria-expanded={aberta === i}
                  onClick={() => { setAberta(aberta === i ? null : i); setResultado(''); }}
                  className="text-left hover:text-[#c8a84b]">
                  {nome}
                </button>
                <button type="button" aria-label={`Remover ${nome}`}
                  onClick={() => {
                    setAberta(null);
                    onSalvarBruxo(b => ({
                      ...b, invocacoes: (b.invocacoes || []).filter((_, idx) => idx !== i),
                    }));
                  }}
                  className="text-xs text-red-600">✕</button>
              </div>

              {aberta === i && (
                <div className="mt-1 mb-2 text-xs text-[#b5a78e]">
                  <p>{DESCRICOES[nome.trim().toLowerCase()] ?? 'Sem descrição cadastrada.'}</p>
                  {nome.trim().toLowerCase() === 'eldritch smite' && (
                    <button type="button" className={`${botao} mt-2 disabled:opacity-40`}
                      disabled={usados >= total || !Number(pacto.circulo)}
                      onClick={() => {
                        const qtd = 1 + Number(pacto.circulo);
                        const dados = Array.from({ length: qtd }, () => 1 + Math.floor(Math.random() * 8));
                        definirUsados(usados + 1);
                        setResultado(`${qtd}d8: ${dados.join(' + ')} = ${dados.reduce((s, d) => s + d, 0)} de força`);
                      }}>
                      Usar (gasta 1 espaço)
                    </button>
                  )}
                  {resultado && <p className="mt-1 text-[#e1c77c]">{resultado}</p>}
                </div>
              )}
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <input value={nova} placeholder="Nome da invocação" list="invocacoes-sugestoes"
            onChange={e => setNova(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') adicionarInvocacao(); }}
            className={`${campo} flex-1`} />
          <datalist id="invocacoes-sugestoes">
            {sugestoes.map(n => <option key={n} value={n} />)}
          </datalist>
          <button type="button" onClick={adicionarInvocacao} className={botao}>+ Adicionar</button>
        </div>
      </div>
    </div>
  );
}