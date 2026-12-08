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