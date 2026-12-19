import { useState, useEffect, useCallback, useRef } from 'react';
import api from '../services/api';

const CHAVE_COMBATE = id => `taverna-combate:${id}`;
const VALIDADE_COMBATE_MS = 12 * 60 * 60 * 1000;

function lerCombateSalvo(campanhaId) {
  try {
    const bruto = localStorage.getItem(CHAVE_COMBATE(campanhaId));
    if (!bruto) return null;
    const salvo = JSON.parse(bruto);
    if (!Array.isArray(salvo?.combatentes)) return null;
    if (Date.now() - salvo.salvoEm > VALIDADE_COMBATE_MS) return null;
    return salvo;
  } catch {
    return null;
  }
}

export default function useCombate({ atalhos = true, campanhaId } = {}) {
  const [combatentes, setCombatentes] = useState(() => lerCombateSalvo(campanhaId)?.combatentes ?? []);
  const [turnoAtual, setTurnoAtual] = useState(() => lerCombateSalvo(campanhaId)?.turnoAtual ?? 0);
  const [combateAtivo, setCombateAtivo] = useState(() => lerCombateSalvo(campanhaId)?.combateAtivo ?? false);
  const historico = useRef([]);
  const anteriorRef = useRef(combatentes);
  const ignorarProxima = useRef(false);
  const ultimaMudanca = useRef(0);
  const [podeDesfazer, setPodeDesfazer] = useState(false);

  useEffect(() => {
    if (anteriorRef.current === combatentes) return;
    if (ignorarProxima.current) {
      ignorarProxima.current = false;
    } else {
      const agora = Date.now();
      if (agora - ultimaMudanca.current > 800) {
        historico.current = [...historico.current.slice(-9), anteriorRef.current];
        setPodeDesfazer(true);
      }
      ultimaMudanca.current = agora;
    }
    anteriorRef.current = combatentes;
  }, [combatentes]);

  useEffect(() => {
  if (!campanhaId) return;
    try {
      if (combatentes.length === 0 && !combateAtivo) {
        localStorage.removeItem(CHAVE_COMBATE(campanhaId));
      } else {
        localStorage.setItem(CHAVE_COMBATE(campanhaId), JSON.stringify({
          combatentes, turnoAtual, combateAtivo, salvoEm: Date.now(),
        }));
      }
    } catch {
      // armazenamento bloqueado ou cheio: o combate segue funcionando sem salvar
    }
  }, [campanhaId, combatentes, turnoAtual, combateAtivo]);

  const proximoTurno = useCallback(() => {
    if (!combatentes.length) { setTurnoAtual(0); return; }
    const idx = Math.min(turnoAtual, combatentes.length - 1);
    const quem = combatentes[idx];
    const duracoes = quem?.duracoes || {};

    if (Object.keys(duracoes).length > 0) {
      const vencidas = Object.keys(duracoes).filter(k => duracoes[k] <= 1);
      const novas = {};
      Object.entries(duracoes).forEach(([k, v]) => { if (v > 1) novas[k] = v - 1; });
      setCombatentes(prev => prev.map(c => c.id !== quem.id ? c : {
        ...c,
        condicoes: (c.condicoes || []).filter(x => !vencidas.includes(x)),
        duracoes: novas,
      }));
      if (vencidas.length) alert(`${vencidas.join(', ')} acabou em ${quem.nome}.`);
    }
    setTurnoAtual((idx + 1) % combatentes.length);
  }, [combatentes, turnoAtual]);

  const adicionarMonstros = useCallback(({ nome, hp, qtd = 1, dex = null }) => {
    const novos = Array.from({ length: qtd }, (_, i) => ({
      id: crypto.randomUUID(),
      nome: qtd > 1 ? `${nome} ${i + 1}` : nome,
      tipo: 'monstro',
      hpMax: Number(hp),
      hpAtual: Number(hp),
      iniciativa: dex == null
        ? 0
        : Math.floor(Math.random() * 20) + 1 + Math.floor((dex - 10) / 2),
    }));
    setCombatentes(prev => [...prev, ...novos]);
  }, []);

  const desfazer = useCallback(() => {
    const anterior = historico.current[historico.current.length - 1];
    if (!anterior) return;
    historico.current = historico.current.slice(0, -1);
    setPodeDesfazer(historico.current.length > 0);
    ignorarProxima.current = true;
    setCombatentes(anterior);
    setTurnoAtual(t => Math.max(0, Math.min(t, anterior.length - 1)));
  }, []);

  function adicionarPersonagem(npc) {
    const d = npc.data || {};
    const hp = d.combat?.hp_max || d.combat?.hp;
    if (!hp) alert(`Erro: ${npc.name} não tem HP na ficha, entrou com 10.`);
    const hpFinal = hp || 10;
    setCombatentes(prev => {
      if (prev.some(c => c.id === npc.id)) return prev;
      return [...prev, {
        id: npc.id,
        nome: npc.name,
        tipo: npc.user_id ? 'jogador' : 'npc',
        hpMax: hpFinal,
        hpAtual: hpFinal,
        iniciativa: d.combat?.initiative || 0,
        avatar_url: npc.avatar_url || null,
      }];
    });
  }

  function ordenarIniciativa() {
    setCombatentes(prev => [...prev].sort((a, b) => b.iniciativa - a.iniciativa));
    setTurnoAtual(0);
  }

  function atualizarCombatente(id, campo, valor) {
    setCombatentes(prev => prev.map(c => (c.id === id ? { ...c, [campo]: valor } : c)));
  }

  function removerCombatente(id) {
    const idx = combatentes.findIndex(c => c.id === id);
    if (idx === -1) return;
    const restantes = combatentes.length - 1;
    setCombatentes(prev => prev.filter(c => c.id !== id));
    setTurnoAtual(t => (idx < t ? t - 1 : Math.min(t, Math.max(restantes - 1, 0))));
  }

  function toggleCondicao(combatenteId, condicao, turnos = null) {
    setCombatentes(prev => prev.map(c => {
      if (c.id !== combatenteId) return c;
      const atual = c.condicoes || [];
      const duracoes = { ...(c.duracoes || {}) };
      if (atual.includes(condicao)) {
        delete duracoes[condicao];
        return { ...c, condicoes: atual.filter(x => x !== condicao), duracoes };
      }
      if (turnos) duracoes[condicao] = turnos;
      return { ...c, condicoes: [...atual, condicao], duracoes };
    }));
  }

  useEffect(() => {
    if (!atalhos) return;

    function onKeyDown(e) {
      const el = document.activeElement;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return;

      if (e.key === 'Enter' && combateAtivo) {
        e.preventDefault();
        proximoTurno();
      }
      if (e.code === 'Space' && combatentes.length > 0) {
        e.preventDefault();
        if (combateAtivo) proximoTurno();
        else setCombateAtivo(true);
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [atalhos, combateAtivo, combatentes.length, proximoTurno]);

  useEffect(() => {
    if (!campanhaId) return;
    const t = setTimeout(() => {
      api.put(`/combat/${campanhaId}`, {
        combatentes,
        turno_atual: turnoAtual,
        combate_ativo: combateAtivo,
      }).catch(() => {});
    }, 600);
    return () => clearTimeout(t);
  }, [campanhaId, combatentes, turnoAtual, combateAtivo]);

  function resetarCombate({ confirmar = true } = {}) {
    if (confirmar && !window.confirm('Resetar o combate?')) return;
    historico.current = [];
    setPodeDesfazer(false);
    ignorarProxima.current = true;
    setCombatentes([]);
    setTurnoAtual(0);
    setCombateAtivo(false);
  }

  return {
    combatentes, setCombatentes,
    turnoAtual, setTurnoAtual,
    combateAtivo, setCombateAtivo,
    proximoTurno, adicionarPersonagem, ordenarIniciativa,
    atualizarCombatente, removerCombatente, resetarCombate, toggleCondicao,
    adicionarMonstros, desfazer, podeDesfazer,
  };
}