import CombatenteCard from '../combate/CombatenteCard';
import RolagemRapida from '../RolagemRapida';
import MesaFeed from '../MesaFeed';
import NotasSessao from '../NotasSessao';
import { cinzel } from '../../estilos';
import GanchosPessoais from '../GanchosPessoais';
import PainelDescobertas from '../PainelDescobertas';
import { useLocation } from 'react-router-dom';
import { PedidosRolagemMestre } from '../PedidosRolagem';
import NesteLocal from '../NesteLocal';

const radius = { borderRadius: '2px' };

export default function SessaoMestre({ combate, onCondicoes, personagens, planejador, onCarregarEncontro, onAdicionarNpc }) {
  const {
    combatentes, turnoAtual, combateAtivo,
    proximoTurno, atualizarCombatente, removerCombatente,
    desfazer, podeDesfazer,
  } = combate;
  const atual = combatentes[turnoAtual];
  const { key, state, hash } = useLocation();

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="lg:col-span-3 empty:hidden">
        <NesteLocal
          onCarregarEncontro={onCarregarEncontro}
          podeCarregar={!combateAtivo && !combatentes.some(c => c.tipo === 'monstro')}
          onAdicionarMonstro={combate.adicionarMonstros}
          onAdicionarNpc={onAdicionarNpc}
          idsEmCombate={new Set(combatentes.map(c => String(c.id)))}
        />
      </div>

      {/* Combate */}
      <div className="lg:col-span-2 space-y-3">
        <div className="flex items-center justify-between border border-[#c8a84b20] bg-[#161410] px-4 py-3"
          style={radius}>
          <div>
            <p style={cinzel} className="text-[#8a7e68] text-xs tracking-[3px]">
              {combateAtivo ? 'TURNO DE' : 'COMBATE'}
            </p>
            <p style={cinzel} className="text-[#c8a84b] text-lg">
              {combateAtivo ? (atual?.nome ?? '—') : 'Não iniciado'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {combatentes.length > 0 && (
              <button
                type="button"
                onClick={desfazer}
                disabled={!podeDesfazer}
                title="Desfazer a última mudança nos combatentes"
                className="border border-[#c8a84b30] px-3 py-3 text-xs text-[#c8a84b]
                           hover:bg-[#c8a84b10] disabled:opacity-30"
                style={{ ...cinzel, ...radius }}
              >
                ↩ DESFAZER
              </button>
            )}
            {combateAtivo && combatentes.length > 0 && (
              <button onClick={proximoTurno}
                className="bg-[#c8a84b] text-[#0f0e0c] px-5 py-3 text-xs font-bold hover:bg-[#e0c060] transition-colors"
                style={{ ...cinzel, ...radius }}>
                PRÓXIMO →
              </button>
            )}
          </div>
        </div>

        {planejador && (
          <details
            key={combateAtivo ? 'em-combate' : 'montando'}
            open={!combateAtivo}
            className="rounded-sm border border-[#c8a84b25] bg-[#161410]"
          >
            <summary style={cinzel}
              className="cursor-pointer px-4 py-3 text-xs tracking-[3px] text-[#c8a84b] hover:bg-[#c8a84b10]">
              MONTAR ENCONTRO
            </summary>
            <div className="border-t border-[#c8a84b20] p-3">{planejador}</div>
          </details>
        )}

        {combatentes.length === 0 ? (
          <p className="text-[#8a7e68] text-sm text-center py-8">
            Adicione combatentes em Montar encontro.
          </p>
        ) : (
          combatentes.map((c, idx) => (
            <CombatenteCard key={c.id} c={c} compacto
              isAtivo={combateAtivo && idx === turnoAtual}
              onAtualizar={atualizarCombatente}
              onRemover={removerCombatente}
              onCondicoes={onCondicoes} />
          ))
        )}
      </div>

      {/* Rolagens e notas */}
      <div className="space-y-4">
        <RolagemRapida />
        <PedidosRolagemMestre personagens={personagens} />
        <MesaFeed />
        <PainelDescobertas />
        <GanchosPessoais personagens={personagens} />
        <NotasSessao key={key} gancho={hash === '#anotacoes' ? state?.gancho : undefined} />
      </div>
    </div>
  );
}