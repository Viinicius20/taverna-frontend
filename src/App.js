import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { UserProvider } from './context/UserContext'; 
import Home from './pages/Home';
import CriarPersonagem from './pages/CriarPersonagem';
import Personagens from './pages/Personagens';
import Mestre from './pages/Mestre';
import Ficha from './pages/Ficha';
import RolarDados from './pages/RolarDados';
import Quadro from './pages/Quadro';
import Historico from './pages/Historico';
import Login from './pages/Login'; 
import Bestiario from './pages/Bestiario';
import Galeria from './pages/Galeria';
import FichaPublica from './pages/FichaPublica';
import Campanhas from './pages/Campanhas';
import Facoes from './pages/Facoes';
import DescricaoContextual from './pages/DescricaoContextual';
import Locais from './pages/Locais';
import MundoVivo from './pages/MundoVivo';
import ArquivoMestre from './pages/ArquivoMestre';
import Misterios from "./pages/Misterios";
import TV from './pages/TV';
import Wiki from './pages/Wiki';
import Toasts from './components/Toasts';
import { instalarAlertGlobal } from './utils/notificar';
import ConfirmHost from './components/ConfirmHost';
import Relacoes from "./pages/Relacoes";
import SessaoZero from "./pages/SessaoZero";
import LimiteDeErro from './components/LimiteDeErro';
import { useEffect } from 'react';
import CardsTeste from './pages/CardsTeste';
import GuardaBackend from './components/GuardaBackend';
import Tesouro from './pages/Tesouro';
import PerfilPersonagem from './pages/PerfilPersonagem';
import Atlas from './pages/Atlas';
import Lendas from './pages/Lendas';
import Enciclopedia from './pages/Enciclopedia';
import BuscaGlobal from './components/BuscaGlobal';
import Compendio from './pages/Compendio';

instalarAlertGlobal();

function App() {
  useEffect(() => {
    const aoTeclar = e => {
      if (e.key !== 'Escape') return;
      const fundo = [...document.querySelectorAll('.fixed.inset-0')].pop();
      if (fundo) fundo.click();
    };
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, []);

function MestreRota() {
  const { pathname, search, hash, state } = useLocation();
  const params = new URLSearchParams(search);
  const aba = params.get('aba');
  const paraSessao = aba === 'sessao' || aba === 'painel'
    || params.has('addMonster') || params.has('encontro');

  if (pathname === '/mestre' && paraSessao) {
    params.delete('aba');
    const resto = params.toString();
    return <Navigate to={`/sessao${resto ? `?${resto}` : ''}${hash}`} state={state} replace />;
  }
  return <Mestre />;
}

return (
  <UserProvider> {/* ← wrappa tudo */}
    <GuardaBackend>
      <BrowserRouter>
        <Toasts />
          <ConfirmHost />
          <LimiteDeErro>
            <BuscaGlobal />
            <Routes>
              <Route path="/login" element={<Login />} /> {/* ← adiciona */}
              <Route path="/" element={<Home />} />
              <Route path="/personagens" element={<Personagens />} />
              <Route path="/personagens/criar" element={<CriarPersonagem />} />
              <Route element={<MestreRota />}>
                <Route path="/mestre" />
                <Route path="/sessao" />
                <Route path="/preparo" />
              </Route>
              <Route path="/personagens/:id" element={<Ficha />} />
              <Route path="/dados" element={<RolarDados />} />
              <Route path="/quadro" element={<Quadro />} />
              <Route path="/historico" element={<Historico />} />
              <Route path="/mestre/bestiario" element={<Bestiario />} />
              <Route path="/galeria" element={<Galeria />} />
              <Route path="/personagens/:id/publica" element={<FichaPublica />} />
              <Route path="/campanhas" element={<Campanhas />} />
              <Route path="/faccoes" element={<Facoes />} />
              <Route path="/mestre/descricao" element={<DescricaoContextual />} />
              <Route path="/locais" element={<Locais />} />
              <Route path="/mundo-vivo" element={<MundoVivo />} />
              <Route path="/arquivo-mestre" element={<ArquivoMestre />} />
              <Route path="/misterios" element={<Misterios />} />
              <Route path="/tv" element={<TV />} />
              <Route path="/wiki" element={<Wiki />} />
              <Route path="/relacoes" element={<Relacoes />} />
              <Route path="/sessao-zero" element={<SessaoZero />} />
              <Route path="/tesouro" element={<Tesouro />} />
              <Route path="/atlas" element={<Atlas />} />
              <Route path="/personagens/:id/perfil" element={<PerfilPersonagem />} />
              <Route path="/lendas" element={<Lendas />} />
              <Route path="/enciclopedia" element={<Enciclopedia />} />
              <Route path="/compendio" element={<Compendio />} />
              <Route path="*" element={<Navigate to="/" replace />} />
              {process.env.NODE_ENV !== 'production' && <Route path="/erro-teste" element={<Quebra />} />}
              {process.env.NODE_ENV !== 'production' && <Route path="/cards-teste" element={<CardsTeste />} />}
            </Routes>
          </LimiteDeErro>
        </BrowserRouter>
      </GuardaBackend>
    </UserProvider>
  );
}

function Quebra() { throw new Error('Erro de teste'); }

export default App;