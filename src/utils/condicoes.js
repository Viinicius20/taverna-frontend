    {/* Condições */}
    <div className="mt-6">
      <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px] mb-3">CONDIÇÕES</p>
      <div className="flex flex-wrap gap-2">
        {[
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
          { label: 'Agarrado', cor: '#8a6020' },
          { label: 'Contido', cor: '#8a6020' },
          { label: 'Exaustão', cor: '#786550' },
        ].map(({ label, cor }) => {
          const ativo = (ficha.condicoes || []).includes(label);
          return (
            <button key={label}
              onClick={() => {
                const atual = ficha.condicoes || [];
                const novo = ativo ? atual.filter(c => c !== label) : [...atual, label];
                setFicha(prev => ({ ...prev, condicoes: novo }));
              }}
              className="px-3 py-1 text-xs border transition-all"
              style={{ ...cinzel, borderRadius: '2px', borderColor: ativo ? cor : '#c8a84b15', backgroundColor: ativo ? `${cor}25` : 'transparent', color: ativo ? cor : '#4a4030' }}>
              {label}
            </button>
          );
        })}
      </div>
    </div>