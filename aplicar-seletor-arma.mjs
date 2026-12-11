// Acrescenta o seletor "Tipo da arma" ao cadastro de ataques em src/pages/Ficha.jsx.
// Uso (na raiz do frontend):  node aplicar-seletor-arma.mjs
// Se qualquer trecho não for encontrado, nada é gravado.
import { readFileSync, writeFileSync } from 'node:fs';

const caminho = 'src/pages/Ficha.jsx';
const original = readFileSync(caminho, 'utf8');
const crlf = original.includes('\r\n');
let texto = original.replace(/\r\n/g, '\n');

if (texto.includes('ARMAS_PARA_SELECAO')) {
  console.log('Já aplicado: Ficha.jsx já usa ARMAS_PARA_SELECAO. Nada a fazer.');
  process.exit(0);
}

function falhar(motivo) {
  console.error(`Nada foi alterado. ${motivo}`);
  process.exit(1);
}

// 1) import depois do primeiro import (inclusive se ele ocupar várias linhas)
const importacao = /^import[\s\S]*?from\s+['"][^'"]+['"];?[ \t]*\n/m.exec(texto);
if (!importacao) falhar('Não achei nenhuma linha de import em Ficha.jsx.');
const fimDoImport = importacao.index + importacao[0].length;
texto = `${texto.slice(0, fimDoImport)}import { ARMAS_PARA_SELECAO } from '../utils/maestriaArmas';\n${texto.slice(fimDoImport)}`;

// 2 e 3) estado inicial e limpeza do formulário
const campos = "nome: '', bonus: '', dano: '', tipo: '', alcanceTipo: ''";
const inicial = `useState({ ${campos} })`;
const limpeza = `setNovoAtaque({ ${campos} })`;
for (const [rotulo, trecho] of [['estado inicial', inicial], ['limpeza do formulário', limpeza]]) {
  const quantidade = texto.split(trecho).length - 1;
  if (quantidade !== 1) falhar(`Esperava 1 ocorrência de "${rotulo}" e achei ${quantidade}.`);
}
texto = texto
  .replace(inicial, inicial.replace("alcanceTipo: '' }", "alcanceTipo: '', arma: '' }"))
  .replace(limpeza, limpeza.replace("alcanceTipo: '' }", "alcanceTipo: '', arma: '' }"));

// 4) o seletor, antes do bloco do botão "adicionar"
const ancora = /(<\/label>\s*\n)([ \t]*)(<div className="flex gap-2">\s*\n\s*<button onClick=\{adicionarAtaque\})/;
const achou = ancora.exec(texto);
if (!achou) falhar('Não achei o ponto de inserção (o <div className="flex gap-2"> do botão adicionarAtaque).');

const i = achou[2];
const seletor = [
  `${i}<label className="flex items-center gap-2 text-xs text-[#b5a78e]">`,
  `${i}  Tipo da arma`,
  `${i}  <select`,
  `${i}    value={novoAtaque.arma}`,
  `${i}    onChange={e => setNovoAtaque(prev => ({ ...prev, arma: e.target.value }))}`,
  `${i}    className="border border-[#c8a84b20] bg-[#161410] px-2 py-1"`,
  `${i}  >`,
  `${i}    <option value="">Não informado</option>`,
  `${i}    {ARMAS_PARA_SELECAO.map(arma => (`,
  `${i}      <option key={arma.id} value={arma.id}>{arma.rotulo}</option>`,
  `${i}    ))}`,
  `${i}  </select>`,
  `${i}</label>`,
  '',
].join('\n');

texto = texto.replace(ancora, `$1${seletor}$2$3`);

writeFileSync(caminho, crlf ? texto.replace(/\n/g, '\r\n') : texto, 'utf8');
console.log('Pronto: import, estado, limpeza e seletor "Tipo da arma" aplicados em src/pages/Ficha.jsx.');
