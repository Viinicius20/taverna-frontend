import { useRef, useState } from 'react';
import { cinzel } from '../estilos';

const A = { x: 50, y: 8 };
const B = { x: 6, y: 84 };
const C = { x: 94, y: 84 }; 
const DEN = (B.y - C.y) * (A.x - C.x) + (C.x - B.x) * (A.y - C.y);

const PADRAO = { intensidade: 50, humor: 50, volume: 70, m: 0.34, l: 0.33, g: 0.33 };

function pesos(x, y) {
  let m = ((B.y - C.y) * (x - C.x) + (C.x - B.x) * (y - C.y)) / DEN;
  let l = ((C.y - A.y) * (x - C.x) + (A.x - C.x) * (y - C.y)) / DEN;
  let g = 1 - m - l;
  [m, l, g] = [m, l, g].map(p => Math.max(0, p));
  const soma = m + l + g || 1;
  return { m: m / soma, l: l / soma, g: g / soma };
}

function ponto({ m, l, g }) {
  return { x: m * A.x + l * B.x + g * C.x, y: m * A.y + l * B.y + g * C.y };
}

export function resumoMix(mix) {
  if (!mix) return '';
  const humor = mix.humor < 35 ? 'Dark' : mix.humor > 65 ? 'Bright' : 'Neutral';
  return `${humor} · intensidade ${mix.intensidade} · volume ${mix.volume}`;
}

export default function MixSom({ titulo, valor, onSalvar }) {
  const ref = useRef({ ...PADRAO, ...(valor || {}) });
  const [v, setV] = useState(ref.current);
  const arrastando = useRef(false);

  function mudar(parcial) {
    ref.current = { ...ref.current, ...parcial };
    setV(ref.current);
  }
  const salvar = () => onSalvar(ref.current);

  function moverPonto(e) {
    const r = e.currentTarget.getBoundingClientRect();
    mudar(pesos(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 92));
  }

  const p = ponto(v);
  const pct = n => Math.round(n * 100);

  const barra = (rotulo, chave, min, max) => (
    <label className="block text-xs text-[#b5a78e]">
      <div className="flex justify-between"><span>{rotulo}</span><span>{v[chave]}</span></div>
      <input type="range" min={0} max={100} value={v[chave]}
        onChange={e => mudar({ [chave]: Number(e.target.value) })}
        onPointerUp={salvar} onKeyUp={salvar}
        className="w-full accent-[#c8a84b]" />
      <div className="flex justify-between text-[10px] text-[#8a7e68]"><span>{min}</span><span>{max}</span></div>
    </label>
  );

  return (
    <div className="space-y-3 rounded-sm border border-[#c8a84b25] bg-[#0f0e0c] p-3">
      <p style={cinzel} className="text-xs tracking-[2px] text-[#c8a84b]">{titulo}</p>
      {barra('Intensidade', 'intensidade', 'Baixa', 'Alta')}
      {barra('Humor', 'humor', 'Dark', 'Bright')}
      {barra('Volume', 'volume', 'Min', 'Max')}

      <svg viewBox="0 0 100 92" aria-label="Mistura de música, ambiência local e global"
        className="mx-auto w-full max-w-[220px] touch-none select-none"
        onPointerDown={e => { arrastando.current = true; e.currentTarget.setPointerCapture(e.pointerId); moverPonto(e); }}
        onPointerMove={e => arrastando.current && moverPonto(e)}
        onPointerUp={() => { if (arrastando.current) { arrastando.current = false; salvar(); } }}
        onPointerCancel={() => { arrastando.current = false; }}>
        <polygon points={`${A.x},${A.y} ${B.x},${B.y} ${C.x},${C.y}`}
          fill="#161410" stroke="#c8a84b60" strokeWidth="0.8" />
        <text x={A.x} y="5" textAnchor="middle" fontSize="5" fill="#b5a78e">Música</text>
        <text x={B.x} y="91" textAnchor="start" fontSize="5" fill="#b5a78e">Local</text>
        <text x={C.x} y="91" textAnchor="end" fontSize="5" fill="#b5a78e">Global</text>
        <circle cx={p.x} cy={p.y} r="3.5" fill="#c8a84b" />
      </svg>
      <p className="text-center text-xs text-[#8a7e68]">
        Música {pct(v.m)}% · Local {pct(v.l)}% · Global {pct(v.g)}%
      </p>
    </div>
  );
}