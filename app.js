// Telas: lista de contratos, formulário, contrato emitido e dados do município.
{
  const $ = s => document.querySelector(s), tela = $('#tela'), dlg = $('#dlg');
  const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const pega = (o, k) => k.split('.').reduce((a, x) => a?.[x], o);
  const poe = (o, k, v) => { const p = k.split('.'), u = p.pop(); p.reduce((a, x) => a[x], o)[u] = v; };
  const novoId = () => crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  const SEC = [['identificacao', 'Identificação'], ['contratado', 'Contratado(a)'], ['funcao', 'Função e vigência'], ['declaracoes', 'Declarações'], ['dependentes', 'Filhos e dependentes'], ['documentos', 'Documentos'], ['assinatura', 'Assinaturas']];
  const RECEITA = 'https://servicos.receita.fazenda.gov.br/Servicos/CPF/ConsultaSituacao/ConsultaPublica.asp';

  let S, cfg = Core.cfgVazia(), contratos = null, view = '', id = null, D = null, C = null;
  let tocados = new Set(), mostrarTudo = false, filtro = { q: '', ano: '', st: '' }, marcados = new Set(), relogio = 0, sujo = false, enviando = 0, lote = [], ocupado = false;

  // ---------- avisos e diálogos ----------
  let tAviso;
  const aviso = (t, ruim, fixo) => { const a = $('#aviso'); a.textContent = t; a.className = ruim ? 'er' : ''; if (a.showPopover) { if (a.matches(':popover-open')) a.hidePopover(); a.showPopover(); } clearTimeout(tAviso); if (!fixo) tAviso = setTimeout(() => a.textContent = '', ruim ? 9000 : 4500); };
  const abrir = (t, corpo, pe = '', peq) => { $('#dlgT').textContent = t; $('#dlgC').innerHTML = corpo; $('#dlgP').innerHTML = pe; dlg.className = peq ? 'p' : ''; if (!dlg.open) dlg.showModal(); $('#dlgC').scrollTop = 0; };
  let aoConfirmar = null;
  const confirmar = (t, txt, botao, fn, perigo) => { aoConfirmar = fn; abrir(t, `<p>${e(txt)}</p>`, `<button class="bt" data-a="fechar">Cancelar</button><button class="bt ${perigo ? 'perigo' : 'p'}" data-a="confirma">${e(botao)}</button>`, true); };
  const msgErro = x => ({ declined: 'Download cancelado.', rate_limited: 'Aguarde um instante e tente de novo.', quota_exceeded: 'O espaço deste link acabou. Exclua contratos antigos para continuar.', quota_or_state: 'O espaço para anexos acabou. Exclua contratos antigos para continuar.', too_large: 'Arquivo grande demais (máximo de 32 MB).' })[x?.code] || x?.message || 'Algo deu errado. Tente de novo.';

  // ---------- campos ----------
  const obj = () => view === 'municipio' ? C : D;
  function campo(k, rot, { w = 6, tipo = 'text', dica = '', masc = '', op = null, ph = '', lista = '', met = false, modo = '' } = {}) {
    const v = pega(obj(), k) ?? '', i = 'f-' + k.replace(/\./g, '-');
    const c = op ? `<select id="${i}" data-f="${k}">${op.map(o => { const [a, b] = Array.isArray(o) ? o : [o, o]; return `<option value="${e(a)}"${a === v ? ' selected' : ''}>${e(b)}</option>`; }).join('')}</select>`
      : `<input id="${i}" data-f="${k}" type="${tipo}" value="${e(v)}"${masc ? ` data-m="${masc}" inputmode="numeric"` : ''}${ph ? ` placeholder="${e(ph)}"` : ''}${lista ? ` list="${lista}"` : ''}${modo ? ` inputmode="${modo}"` : ''} autocomplete="off">`;
    return `<div class="cp${met ? ' met' : ''}" style="--w:${w}" data-c="${k}"><label for="${i}">${e(rot)}</label>${c}<div class="dica" data-d="${k}">${e(dica)}</div><div class="erro" data-e="${k}"></div></div>`;
  }
  const radio = (k, v, t) => `<label class="op"><input type="radio" id="r-${k.replace('.', '-')}-${v}" name="${k}" data-f="${k}" value="${v}"${pega(D, k) === v ? ' checked' : ''}><span>${e(t)}</span></label>`;
  const caixa = (k, html, on = pega(D, k)) => `<div data-c="${k}"><label class="dec"><input type="checkbox" id="c-${k.replace('.', '-')}" data-f="${k}"${on ? ' checked' : ''}><span>${html}</span></label><div class="erro" data-e="${k}"></div></div>`;
  const forte = x => e(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const PASTAS = ['Educação', 'Saúde', 'Administração', 'Obras', 'Transportes', 'Assistência Social', 'Agricultura', 'Meio Ambiente', 'Cultura', 'Esportes', 'Fazenda'];
  const BANCOS = ['Banco do Brasil', 'Caixa Econômica Federal', 'Itaú', 'Bradesco', 'Santander', 'Sicoob', 'Sicredi', 'Cresol', 'Mercantil do Brasil', 'Nubank', 'Banco Inter'];
  const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');

  // ---------- lista ----------
  const situacao = c => { if (c.status === 'emitido') return ['ok', 'Emitido']; const p = Core.pendencias(c, cfg, c.id, contratos); if (!p.length) return ['', 'Pronto para emitir']; const docs = p.every(x => x.sec === 'documentos'); return ['', docs ? `Falta${p.length > 1 ? 'm' : ''} ${p.length} documento${p.length > 1 ? 's' : ''}` : `${p.length} pendência${p.length > 1 ? 's' : ''}`]; };
  function telaLista() {
    const n = contratos.length, em = contratos.filter(c => c.status === 'emitido').length;
    const anos = [...new Set(contratos.map(c => c.ano))].sort().reverse();
    tela.innerHTML = `<div class="cab"><div><h1>Contratos</h1><p>${n ? `${em} emitido${em === 1 ? '' : 's'}, ${n - em} em preenchimento` : 'Nenhum contrato ainda'}</p></div><button class="bt p" data-a="novo">Novo contrato</button></div>
      ${avisosGerais()}
      <div class="painel">${n ? `<div class="barra"><input class="busca" type="search" id="q" aria-label="Buscar" placeholder="Buscar por nome, CPF, número, função ou registro" value="${e(filtro.q)}">
        <select id="fano" aria-label="Ano"><option value="">Todos os anos</option>${anos.map(a => `<option${a === filtro.ano ? ' selected' : ''}>${e(a)}</option>`).join('')}</select>
        <select id="fst" aria-label="Situação">${[['', 'Todas as situações'], ['emitido', 'Emitidos'], ['rascunho', 'Em preenchimento']].map(([a, b]) => `<option value="${a}"${a === filtro.st ? ' selected' : ''}>${b}</option>`).join('')}</select></div><div id="corpo"></div>`
        : `<div class="vazio"><h2>Comece pelo primeiro contrato</h2><p>${!Core.pendenciasCfg(cfg).length ? 'Preencha os dados, marque as declarações e anexe os documentos. O PDF sai pronto.' : 'Antes, cadastre os dados do município e de quem assina por ele. Isso é feito uma única vez.'}</p>${!Core.pendenciasCfg(cfg).length ? '<button class="bt p" data-a="novo">Novo contrato</button>' : '<a class="bt p" href="#municipio">Cadastrar município</a>'}</div>`}</div>`;
    if (n) linhas();
  }
  const avisosGerais = () => (S.local ? notaBackup() : '') + (contratos.length && Core.pendenciasCfg(cfg).length ? '<div class="nota">Faltam dados do município para emitir contratos. <a class="bt peq" href="#municipio">Completar</a></div>' : '');
  function notaBackup() {
    const { em, alterado } = S.copia, tem = contratos.length || cfg.cnpj, dia = em && Core.quando(em).slice(0, -3), emDia = em && alterado <= em;
    const t = !tem ? 'Os dados ficam só neste navegador. Já tem um backup? Restaure para continuar de onde parou.'
      : !em ? 'Os dados ficam só neste navegador e ainda não há backup.' : emDia ? `Backup em dia, feito em ${dia}.` : `Há alterações depois do último backup, feito em ${dia}.`;
    return `<div class="nota${tem && emDia ? ' ok' : ''}" id="nota-backup"><span>${e(t)}</span><div class="acoes">${tem ? '<button class="bt peq" data-a="backup">Fazer backup</button>' : ''}<label class="bt peq">Restaurar backup<input type="file" id="restaurar" data-restaura></label></div></div>`;
  }
  function visiveis() {
    const q = Core.norm(filtro.q), dg = Core.digitos(filtro.q);
    return contratos.filter(c => (!filtro.ano || c.ano === filtro.ano) && (!filtro.st || c.status === filtro.st) && (!filtro.q.trim()
      || (q && Core.norm([c.nome, c.funcao, c.secretaria, c.local].join(' ')).includes(q)) || (dg && [Core.digitos(c.cpf), c.numero + c.ano, c.numero].some(x => x.includes(dg)))
      || (c.emitido?.codigo || '').includes(filtro.q.trim().toUpperCase())))
      .sort((a, b) => b.ano.localeCompare(a.ano) || +b.numero - +a.numero || b.criado.localeCompare(a.criado));
  }
  function linhas() {
    const v = visiveis(), corpo = $('#corpo'); if (!corpo) return;
    marcados = new Set([...marcados].filter(i => contratos.some(c => c.id === i && c.status === 'emitido')));
    corpo.innerHTML = (marcados.size ? `<div class="lote"><strong>${marcados.size} selecionado${marcados.size > 1 ? 's' : ''}</strong><button class="bt peq" data-a="zip">Baixar contratos (ZIP)</button><button class="bt peq" data-a="zipd">Baixar com documentos (ZIP)</button><button class="bt txt peq" data-a="limpar">Limpar seleção</button></div>` : '')
      + (v.length ? `<table><thead><tr><th style="width:44px"><input type="checkbox" id="todos" aria-label="Selecionar todos os emitidos"${v.some(c => c.status === 'emitido') && v.filter(c => c.status === 'emitido').every(c => marcados.has(c.id)) ? ' checked' : ''}></th><th>Número</th><th>Contratado(a)</th><th>Função e local</th><th>Vigência</th><th>Situação</th><th></th></tr></thead><tbody>${v.map(c => {
        const [k, t] = situacao(c), em = c.status === 'emitido';
        return `<tr class="${marcados.has(c.id) ? 'sel' : ''}"><td class="s"><input type="checkbox" data-sel="${e(c.id)}" aria-label="Selecionar ${e(c.nome || 'contrato')}"${em ? '' : ' disabled'}${marcados.has(c.id) ? ' checked' : ''}></td><td class="n">${e(c.numero || '—')}/${e(c.ano)}</td><td class="pes"><a class="nome" href="#contrato-${e(c.id)}">${e(c.nome || 'Sem nome')}</a><small>${e(c.cpf)}</small></td><td class="fun">${e(c.funcao ? Core.funcaoCompleta(c) : '—')}<small>${e([c.secretaria, c.local].filter(Boolean).join(' · '))}</small></td><td class="vig nw">${c.inicio ? e(Core.dataBR(c.inicio)) : '—'}<small>${c.fim ? 'até ' + e(Core.dataBR(c.fim)) : ''}</small></td><td class="st"><span class="et ${k}">${e(t)}</span></td><td class="a">${em ? `<button class="bt peq" data-a="pdf" data-id="${e(c.id)}">Baixar PDF</button>` : `<a class="bt peq" href="#contrato-${e(c.id)}">Continuar</a>`}</td></tr>`;
      }).join('')}</tbody></table>` : '<div class="vazio"><h2>Nenhum contrato encontrado</h2><p>Mude a busca ou os filtros.</p></div>');
  }

  // ---------- município ----------
  function telaMunicipio() {
    C ||= structuredClone(cfg);
    tela.innerHTML = `<div class="cab"><div><h1>Município</h1><p>Estes dados entram em todos os contratos deste link.</p></div></div>
    <div class="painel"><section class="sec"><h2>Contratante</h2><div class="g">
      ${campo('municipio', 'Nome do município', { w: 5, ph: 'Sem a palavra Município', lista: 'l-mun' })}${campo('uf', 'UF', { w: 2, op: UFS, met: true })}${campo('cnpj', 'CNPJ', { w: 5, masc: 'cnpj', ph: '00.000.000/0000-00' })}
      ${campo('sede', 'Endereço da sede', { w: 8, ph: 'Rua, avenida ou praça, com o número' })}${campo('bairro', 'Bairro', { w: 4, ph: 'Centro' })}
      ${campo('prefTrat', 'Tratamento', { w: 3, op: [['m', 'Prefeito Sr.'], ['f', 'Prefeita Sra.']] })}${campo('prefNome', 'Nome do(a) prefeito(a)', { w: 6 })}${campo('prefCivil', 'Estado civil', { w: 3, op: ['casado', 'casada', 'solteiro', 'solteira', 'divorciado', 'divorciada', 'viúvo', 'viúva'] })}
      ${campo('comarca', 'Comarca do foro', { w: 6, dica: 'Preenchida conforme o município; pode ser alterada em cada contrato' })}${campo('ano', 'Ano sugerido nos contratos', { w: 6, masc: 'num' })}</div></section>
    <section class="sec"><h2>Secretários que assinam</h2><p class="sub">O contrato sai com o secretário da secretaria escolhida em cada contratação: Educação assina os da Educação, Saúde os da Saúde.</p><div class="pilha" data-c="secs"><div id="secs" class="pilha"></div><div class="erro" data-e="secs"></div><button class="bt peq" data-a="maisSec">Adicionar outra secretaria</button></div>
      <datalist id="l-pasta">${PASTAS.map(x => `<option value="${x}">`).join('')}</datalist><datalist id="l-mun">${Core.MUNICIPIOS.map(m => `<option value="${e(m.nome)}">`).join('')}</datalist></section></div>
    <div class="pe"><span class="dica" style="margin:0">Contratos já emitidos não mudam.</span><button class="bt p" data-a="salvarCfg">Salvar dados do município</button></div>`;
    blocoSecs();
  }
  const textoAut = s => s.autorizadoEm ? 'Autorização registrada em ' + Core.quando(s.autorizadoEm) : 'Sem a autorização, o contrato sai com a linha em branco para assinar à mão.';
  function blocoSecs() {
    $('#secs').innerHTML = C.secs.map(s => { const i = k => `id="s-${k}-${e(s.id)}" data-sx="${e(s.id)}" data-k="${k}"`, r = (k, t) => `<label for="s-${k}-${e(s.id)}">${t}</label>`; return `<div class="bloco" data-c="sec.${e(s.id)}"><div class="g">
      <div class="cp" style="--w:4">${r('pasta', 'Secretaria')}<input ${i('pasta')} value="${e(s.pasta)}" list="l-pasta" placeholder="Ex.: Educação" autocomplete="off"></div>
      <div class="cp" style="--w:3">${r('trat', 'Tratamento')}<select ${i('trat')}><option value="m"${s.trat === 'm' ? ' selected' : ''}>Secretário</option><option value="f"${s.trat === 'f' ? ' selected' : ''}>Secretária</option></select></div>
      <div class="cp" style="--w:5">${r('nome', 'Nome de quem assina')}<input ${i('nome')} value="${e(s.nome)}" autocomplete="off"></div>
      <div class="cp" style="--w:12">${r('ato', 'Portaria de delegação')}<input ${i('ato')} value="${e(s.ato)}" placeholder="Ex.: Portaria nº 12/2027" autocomplete="off"><div class="dica">Portaria ou decreto em que o prefeito autoriza o secretário a contratar. Sai na abertura do contrato.</div></div></div>
      <label class="dec" style="margin-top:14px"><input type="checkbox" id="s-aut-${e(s.id)}" data-aut="${e(s.id)}"${s.autorizadoEm ? ' checked' : ''}><span>Confirmo que <b data-quem="${e(s.id)}">${e(s.nome || 'a pessoa indicada acima')}</b> autorizou a aplicação automática da sua assinatura eletrônica nos contratos emitidos por esta plataforma.</span></label>
      <div class="cab" style="margin:10px 0 0"><span class="dica" style="margin:0;flex:1" data-autq="${e(s.id)}">${e(textoAut(s))}</span><button class="bt txt peq" data-a="tiraSec" data-id="${e(s.id)}">Remover secretaria</button></div><div class="erro" data-e="sec.${e(s.id)}"></div></div>`; }).join('');
  }

  // ---------- formulário ----------
  function telaForm() {
    if (D.status === 'emitido') return telaEmitido();
    const achado = Core.secretario(cfg, D.secretaria); if (achado) D.secretaria = achado.pasta;
    const secs = cfg.secs.filter(s => s.nome.trim()).map(s => s.pasta); if (D.secretaria && !achado) secs.push(D.secretaria);
    const ex = k => [...new Set(contratos.map(c => c[k]?.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const dl = (i, base, k) => `<datalist id="${i}">${[...new Set([...ex(k), ...base])].map(x => `<option value="${e(x)}">`).join('')}</datalist>`;
    tela.innerHTML = `<div class="cab"><div><h1 id="tit"></h1></div><div class="acoes"><button class="bt perigo" data-a="excluir">Excluir</button></div></div>
    <div class="form"><nav class="indice" aria-label="Seções do contrato"><ol>${SEC.map(([k, t]) => `<li><a href="#" data-sec="${k}"><span>${t}</span><span class="q" data-q="${k}"></span></a></li>`).join('')}</ol><p class="salvo" id="salvo"></p></nav>
    <div><div class="painel">
    <section class="sec" id="s-identificacao"><h2>Identificação</h2><div class="g">${campo('numero', 'Número do contrato', { w: 4, masc: 'num' })}${campo('ano', 'Ano', { w: 4, masc: 'num', met: true })}${campo('data', 'Data do contrato', { w: 4, tipo: 'date', met: true })}</div></section>
    <section class="sec" id="s-contratado"><h2>Contratado(a)</h2><div class="g">
      ${campo('nome', 'Nome completo', { w: 12 })}${campo('cpf', 'CPF', { w: 4, masc: 'cpf', ph: '000.000.000-00' })}${campo('nasc', 'Data de nascimento', { w: 4, tipo: 'date', met: true })}${campo('rg', 'Carteira de Identidade', { w: 4, ph: 'Número e órgão emissor', met: true })}
      <div class="bloco"><h3>Conferência do CPF na Receita Federal</h3><p class="dica">Abra a consulta, digite o CPF e o nascimento e copie para cá o nome que aparecer. A plataforma compara com o nome do contrato.</p>
        <div class="ops" style="margin-bottom:14px"><a class="bt peq" href="${RECEITA}" target="_blank" rel="noopener noreferrer">Abrir consulta da Receita</a><button class="bt peq" data-a="copiarCpf">Copiar CPF</button></div>
        <div class="g">${campo('receitaNome', 'Nome que consta na Receita', { w: 8 })}${campo('receitaSit', 'Situação cadastral', { w: 4, op: [['', 'Selecione'], 'Regular', 'Pendente de regularização', 'Suspensa', 'Cancelada', 'Nula', 'Titular falecido'] })}</div><div class="res" id="confere"></div></div>
      ${campo('pis', 'PIS/PASEP', { w: 6, masc: 'pis' })}${campo('titulo', 'Título de Eleitor', { w: 6, masc: 'titulo' })}
      ${campo('lTipo', 'Tipo', { w: 3, op: ['Rua', 'Avenida', 'Praça', 'Travessa', 'Alameda', 'Rodovia', 'Estrada', 'Fazenda', 'Sítio', 'Comunidade', 'Povoado', 'Distrito', 'Córrego', 'Beco'] })}${campo('log', 'Endereço', { w: 6 })}${campo('num', 'Número', { w: 3, ph: 'ou s/nº' })}
      ${campo('bairro', 'Bairro', { w: 5 })}${campo('cidade', 'Cidade', { w: 5 })}${campo('uf', 'UF', { w: 2, op: UFS })}
      <div class="bloco"><h3>Conta para pagamento</h3><div class="g" style="margin-top:12px">${campo('banco', 'Banco', { w: 5, lista: 'l-ban' })}${campo('agencia', 'Agência', { w: 3, modo: 'numeric', ph: 'Com o dígito, se houver' })}${campo('contaTipo', 'Tipo de conta', { w: 4, op: ['Conta Corrente', 'Conta Poupança', 'Conta Salário'] })}${campo('conta', 'Número da conta', { w: 5, ph: 'Com o dígito' })}${campo('titular', 'Titular da conta', { w: 7 })}</div>
        <datalist id="l-ban">${BANCOS.map(x => `<option value="${x}">`).join('')}</datalist></div></div></section>
    <section class="sec" id="s-funcao"><h2>Função e vigência</h2><div class="g" style="margin-top:16px">
      <fieldset class="cp" style="--w:12"><legend class="leg">Tipo de função</legend><div class="ops">${radio('tipo', 'comum', 'Função em geral')}${radio('tipo', 'motorista', 'Motorista')}${radio('tipo', 'operador', 'Operador de máquinas')}</div></fieldset>
      <div id="blocoMot" style="grid-column:1/-1;display:contents"></div>
      ${campo('funcao', 'Função', { w: 8, lista: 'l-fun' })}${campo('jornada', 'Horas semanais', { w: 4, masc: 'num' })}
      ${campo('secretaria', 'Secretaria vinculante', { w: 6, op: [['', secs.length ? 'Selecione' : 'Cadastre na aba Município'], ...secs] })}${campo('local', 'Local de serviço', { w: 6, lista: 'l-loc', ph: 'Ex.: escola, posto de saúde, garagem' })}
      ${campo('inicio', 'Início', { w: 4, tipo: 'date', met: true })}${campo('meses', 'Meses', { w: 4, masc: 'num', met: true })}${campo('fim', 'Término', { w: 4, tipo: 'date', dica: 'Calculado; pode ser alterado' })}
      ${campo('salario', 'Remuneração mensal (R$)', { w: 12, masc: 'dinheiro', ph: '0,00' })}
      ${campo('exercicio', 'Exercício da dotação orçamentária', { w: 6, masc: 'num' })}${campo('comarca', 'Comarca do foro', { w: 6 })}</div>
      ${dl('l-fun', ['Professor(a)', 'Auxiliar de Serviços Gerais', 'Técnico(a) de Enfermagem', 'Enfermeiro(a)', 'Agente Administrativo', 'Motorista', 'Operador de Máquinas', 'Vigia'], 'funcao')}${dl('l-loc', [], 'local')}</section>
    <section class="sec" id="s-declaracoes"><h2>Declarações</h2><p class="sub">Saem marcadas no Anexo Único do contrato, assinado pelo(a) contratado(a).</p><div class="pilha" id="decl"></div></section>
    <section class="sec" id="s-dependentes"><h2>Filhos e dependentes</h2><p class="sub">A idade define quais documentos serão exigidos.</p><div data-c="temDep"><div class="ops">${radio('temDep', 'nao', 'Não tem')}${radio('temDep', 'sim', 'Tem filhos ou dependentes')}</div><div class="erro" data-e="temDep"></div></div><div id="deps"></div></section>
    <section class="sec" id="s-documentos"><h2>Documentos</h2><p class="sub">Todos são obrigatórios para emitir. Aceita foto ou PDF, e mais de um arquivo por documento (frente e verso).</p><div id="docs"></div></section>
    <section class="sec" id="s-assinatura"><h2>Assinaturas</h2><div class="duas" id="assin" style="margin-top:16px"></div></section>
    </div><div class="pe"><button class="bt txt" data-a="pend" id="pend"></button><div class="acoes"><button class="bt" data-a="ver">Ver contrato</button><button class="bt p" data-a="emitir">Emitir contrato</button></div></div></div></div>`;
    blocoMotorista(); blocoDecl(); blocoDeps(); blocoDocs(); blocoAssin(); atualizar();
  }
  function blocoMotorista() {
    const b = $('#blocoMot'); if (!Core.dirige(D)) { b.innerHTML = ''; return; }
    b.innerHTML = `<div class="bloco"><div class="g">${D.tipo === 'motorista' ? `<fieldset class="cp" style="--w:12" data-c="mods"><legend class="leg">O que vai conduzir</legend><div class="ops">${Object.entries(Core.MODS).map(([k, m]) => `<label class="op"><input type="checkbox" id="m-${k}" data-mod="${k}"${D.mods[k] ? ' checked' : ''}><span>${e(m.nome)}${m.curso ? `<small class="dica" style="display:block;margin:0">Exige ${Core.CURSOS[m.curso].sigla}, ${Core.CURSOS[m.curso].cats}</small>` : '<small class="dica" style="display:block;margin:0">Sem curso especializado</small>'}</span></label>`).join('')}</div><div class="erro" data-e="mods"></div></fieldset>` : ''}
      ${campo('cnh', 'Número de registro da CNH', { w: 5, masc: 'num' })}${campo('cnhCat', 'Categoria', { w: 3, met: true, op: [['', 'Selecione'], 'A', 'B', 'AB', 'C', 'AC', 'D', 'AD', 'E', 'AE'] })}${campo('cnhVal', 'Validade', { w: 4, tipo: 'date', met: true })}</div></div>`;
  }
  function blocoDecl() {
    const t = Core.textos(D), rad = (v, x) => `<label class="dec"><input type="checkbox" id="c-cargo-${v}" data-cargo="${v}"${D.decl.cargo === v ? ' checked' : ''}><span>${x}</span></label>`;
    $('#decl').innerHTML = `<div data-c="decl.cargo">${rad('nao', forte(t.nao))}${rad('licita', '<b>Ocupa</b> outro cargo público em acumulação permitida pela Constituição (indicar o cargo).')}<div class="erro" data-e="decl.cargo"></div></div>
      ${D.decl.cargo === 'licita' ? `<div class="bloco"><div class="g">${campo('decl.oCargo', 'Cargo já ocupado', { w: 5 })}${campo('decl.oOrgao', 'Órgão', { w: 4 })}${campo('decl.oJornada', 'Horas semanais', { w: 3, masc: 'num' })}</div></div>` : ''}
      ${Core.dirige(D) ? caixa('decl.ear', forte(t.ear)) + Core.cursosExigidos(D).map(c => caixa('decl.' + c, forte(t[c]))).join('') : ''}<p class="dica">${e(t.ciencia)}</p>`;
  }
  function blocoDeps() {
    $('#deps').innerHTML = D.temDep !== 'sim' ? '' : D.deps.map(x => `<div class="dep" data-c="dep.${x.id}"><div><label for="dn-${x.id}">Nome</label><input id="dn-${x.id}" data-dep="${x.id}" data-k="nome" value="${e(x.nome)}" autocomplete="off"></div><div><label for="dd-${x.id}">Nascimento</label><input id="dd-${x.id}" type="date" data-dep="${x.id}" data-k="nasc" value="${e(x.nasc)}"></div><div><label for="dp-${x.id}">Vínculo</label><select id="dp-${x.id}" data-dep="${x.id}" data-k="par"><option value="filho"${x.par === 'filho' ? ' selected' : ''}>Filho(a)</option><option value="outro"${x.par === 'outro' ? ' selected' : ''}>Outro dependente</option></select></div><button class="bt icone" data-a="tiraDep" data-id="${x.id}" aria-label="Remover dependente">✕</button><div class="erro" data-e="dep.${x.id}" style="grid-column:1/-1;margin:0"></div></div>`).join('') + '<button class="bt peq" data-a="maisDep" style="margin-top:14px">Adicionar pessoa</button>';
  }
  function blocoDocs() {
    $('#docs').innerHTML = (S.anexos ? '' : '<div class="nota er">Seu acesso não permite enviar anexos. Peça acesso de Editor.</div>') + (S.anexos ? `<div class="massa"><label class="bt p">Anexar vários de uma vez<input type="file" id="doc-massa" data-massa accept="image/*,application/pdf" multiple></label><p>Selecione todas as fotos e PDFs juntos, ou arraste para cá. Depois é só dizer qual é qual.</p>${lote.length ? `<button class="bt" data-a="verLote">Continuar: ${lote.length} aguardando</button>` : ''}</div>` : '') + Core.documentos(D).map(x => {
      const fs = D.docs[x.k] || [];
      return `<div class="doc" data-c="doc.${x.k}"><span class="sel0${fs.length ? ' on' : ''}" aria-hidden="true">${fs.length ? '✓' : ''}</span><div class="t">${e(x.t)}${x.sub ? `<small>${e(x.sub)}</small>` : ''}</div>${S.anexos ? `<label class="bt peq">${fs.length ? 'Adicionar outro' : 'Anexar foto ou PDF'}<input type="file" id="doc-${x.k}" data-doc="${x.k}" accept="image/*,application/pdf" multiple aria-label="Anexar ${e(x.t)}"></label>` : ''}${fs.length ? `<div class="arqs">${fs.map(f => `<span class="arq"><button data-a="verArq" data-id="${e(f.id)}" data-doc-k="${x.k}">${e(f.name)}</button><button data-a="tiraArq" data-id="${e(f.id)}" data-doc-k="${x.k}" aria-label="Remover ${e(f.name)}">✕</button></span>`).join('')}</div>` : ''}<div class="erro" data-e="doc.${x.k}"></div></div>`;
    }).join('');
  }
  const seloHtml = c => `<div class="selo"><em>Assinado eletronicamente</em><b>${e(c.nome)}</b>${c.l.map(e).join('<br>')}</div>`;
  function blocoAssin() {
    const m = Core.carimbo('mun', D, cfg), c = Core.carimbo('con', D, cfg);
    $('#assin').innerHTML = `<div class="bloco" data-c="cfg"><h3>Município</h3><p class="dica">${m ? 'Aplicada automaticamente ao emitir.' : !Core.secretario(cfg, D.secretaria) ? 'Escolha a secretaria vinculante para definir quem assina.' : 'Sairá a linha em branco para assinar à mão.'}</p>${m ? seloHtml(m) : '<a class="bt peq" href="#municipio">Autorizar assinatura automática</a>'}<div class="erro" data-e="cfg"></div></div>
      <div class="bloco"><h3>Contratado(a)</h3><p class="dica">Escolha como a pessoa vai assinar.</p><div class="ops" style="margin-bottom:14px">${radio('ass.modo', 'eletronica', 'Eletrônica')}${radio('ass.modo', 'mao', 'À mão, no papel')}</div>
      ${D.ass.modo === 'eletronica' ? `${campo('ass.nome', 'Nome de quem assina', { w: 12 })}<div style="height:12px"></div><div data-c="ass.em"><label class="dec"><input type="checkbox" id="c-ass" data-ass${D.ass.em ? ' checked' : ''}><span>O(a) contratado(a) leu o contrato e as declarações, concorda com eles e autorizou neste momento a sua assinatura eletrônica.</span></label><div class="erro" data-e="ass.em"></div></div>${c ? '<div style="height:12px"></div>' + seloHtml(c) : ''}` : ''}</div>
      <div class="bloco"><h3>Testemunhas (opcional)</h3><p class="dica">O nome sai abaixo da linha; elas assinam no papel.</p><div class="g">${campo('test1', '1ª testemunha', { w: 6 })}${campo('test2', '2ª testemunha', { w: 6 })}</div></div>`;
  }

  // Atualiza só textos derivados; nunca recria o campo em que a pessoa está digitando.
  function atualizar() {
    if (view !== 'contrato' || !D || D.status === 'emitido') return;
    const P = Core.pendencias(D, cfg, id, contratos || []), por = {};
    for (const p of P) por[p.f] ||= p.msg;
    $('#tit').textContent = `Contrato ${D.numero || '___'}/${D.ano || '____'}`;
    for (const x of tela.querySelectorAll('[data-e]')) { const k = x.dataset.e, m = (mostrarTudo || tocados.has(k)) && por[k] || ''; if (x.textContent !== m) x.textContent = m; x.closest('[data-c]')?.classList.toggle('ruim', !!m); }
    for (const [k] of SEC) { const n = P.filter(p => p.sec === k).length, q = $(`[data-q="${k}"]`); q.textContent = n || '✓'; q.className = 'q' + (n ? '' : ' ok'); q.title = n ? n + ' pendências' : 'Completo'; }
    const dica = (k, t) => { const x = $(`[data-d="${k}"]`); if (x) x.textContent = t; };
    dica('salario', Core.valor(D.salario) ? Core.reaisExtenso(Core.valor(D.salario)) : '');
    dica('jornada', +D.jornada ? Core.extenso(+D.jornada, true) + (+D.jornada === 1 ? ' hora' : ' horas') : '');
    dica('meses', +D.meses ? Core.extenso(+D.meses) + (+D.meses === 1 ? ' mês' : ' meses') : '');
    const sc = Core.secretario(cfg, D.secretaria); dica('secretaria', sc ? `Assina: ${sc.nome}, ${Core.cargoDe(sc)}` : 'Define qual secretário assina o contrato');
    dica('titular', D.titular.trim() && D.nome.trim() && Core.norm(D.titular) !== Core.norm(D.nome) ? 'Atenção: o titular é diferente do(a) contratado(a)' : '');
    const outro = Core.cpfValido(D.cpf) && (contratos || []).find(c => c.id !== id && c.cpf === D.cpf);
    dica('cpf', outro ? `Este CPF já está no contrato ${outro.numero}/${outro.ano}` : Core.cpfValido(D.cpf) ? 'CPF válido' : '');
    const cf = $('#confere'), ig = D.receitaNome.trim() && Core.norm(D.receitaNome) === Core.norm(D.nome), sitOk = ['Regular', 'Pendente de regularização'].includes(D.receitaSit);
    const [k, t] = !Core.cpfValido(D.cpf) ? ['', 'Digite um CPF válido para conferir.'] : !D.receitaNome.trim() ? ['', 'Aguardando o nome que consta na Receita.'] : !ig ? ['er', 'O nome é diferente do nome digitado no contrato.'] : !D.receitaSit ? ['', 'O nome confere. Informe a situação cadastral.'] : sitOk ? ['ok', `CPF válido e nome igual ao da Receita. Situação: ${D.receitaSit.toLowerCase()}.`] : ['er', `CPF com situação ${D.receitaSit.toLowerCase()}.`];
    cf.className = 'res ' + k; cf.textContent = t;
    const b = $('#pend'); b.textContent = P.length ? `${P.length} pendência${P.length > 1 ? 's' : ''}` : 'Tudo pronto para emitir'; b.disabled = !P.length;
    return P;
  }
  // Se o texto do contrato mudou depois da assinatura, a assinatura cai.
  function conferirAssinatura() {
    if (!D.ass.em) return;
    if (D.ass.chave !== Core.impressao(Core.chaveTexto(D, cfg))) { D.ass.em = ''; D.ass.chave = ''; blocoAssin(); aviso('Os dados mudaram depois da assinatura. Confirme a assinatura do(a) contratado(a) de novo.', true); }
  }
  function mudou() {
    conferirAssinatura(); atualizar(); sujo = true; $('#salvo').textContent = 'Salvando…';
    clearTimeout(relogio); relogio = setTimeout(gravar, 700);
  }
  async function gravar() {
    clearTimeout(relogio); if (!sujo || !D) return; sujo = false; D.mod = new Date().toISOString();
    const quem = id, d = D;
    try { await S.salvar(quem, d); if (id === quem && !sujo && $('#salvo')) $('#salvo').textContent = 'Salvo às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
    catch (x) { if (D === d) sujo = true; if ($('#salvo')) $('#salvo').textContent = 'Não foi salvo'; aviso('Não foi possível salvar. ' + msgErro(x), true); throw x; }
  }

  // ---------- visualização ----------
  function folha(d, c) {
    return `<div class="folha">${Core.contrato(d, c).map(b => {
      const x = b.x && forte(b.x);
      if (b.t === 'title') return `<h3>${x}</h3>`; if (b.t === 'h') return `<h4>${x}</h4>`; if (b.t === 'c') return `<p class="c">${x}</p>`; if (b.t === 'page') return '<hr>';
      if (b.t === 'li') return `<p class="li">${b.m} ${x}</p>`; if (b.t === 'check') return `<p class="ck${b.on ? ' on' : ''}">${x}</p>`;
      if (b.t === 'sig') return `<div class="sigs${b.partes.length < 2 ? ' um' : ''}">${b.partes.map(p => { const s = Core.carimbo(p, d, c), r = Core.rotulo(p, d, c); return `<div class="sg">${s ? seloHtml(s) : ''}<div${s ? '' : ' class="linha"'}><b>${e(r.nome)}</b>${r.l ? '<br>' + e(r.l) : ''}<br><b>${r.papel}</b></div></div>`; }).join('')}</div>`;
      if (b.t === 'test') return `<div class="sigs">${b.nomes.map((n, i) => `<div class="sg"><div class="linha">${n ? e(n.toLocaleUpperCase('pt-BR')) + '<br>' : ''}<b>${i + 1}ª TESTEMUNHA</b></div></div>`).join('')}</div>`;
      return `<p${b.ind ? ' class="ind"' : ''}>${x}</p>`;
    }).join('')}</div>`;
  }
  function telaEmitido() {
    const c = D.emitido.cfg;
    tela.innerHTML = `<div class="cab"><div><h1>Contrato ${e(D.numero)}/${e(D.ano)}</h1><p>${e(D.nome)}</p></div><div class="acoes"><button class="bt" data-a="reabrir">Corrigir</button><button class="bt" data-a="dossie">Contrato com documentos</button><button class="bt p" data-a="pdf" data-id="${e(id)}">Baixar contrato em PDF</button></div></div>
      <div class="nota ok"><span>Emitido em ${e(Core.quando(D.emitido.em))}. Registro ${e(D.emitido.codigo)}.</span><button class="bt peq" data-a="proximo">Próximo contrato, mesma função</button></div>${folha(D, c)}`;
  }

  // ---------- emissão e downloads ----------
  const nomeArq = (d, suf = '') => `Contrato ${d.numero}-${d.ano} - ${Core.norm(d.nome) || 'minuta'}${suf}.pdf`;
  const comTrava = async fn => { if (ocupado) return; ocupado = true; try { await fn(); } catch (x) { console.error(x); aviso(msgErro(x), x?.code !== 'declined'); } finally { ocupado = false; } };
  const salvarArq = async (n, b) => { if (!S.baixa) throw Error('O download não está disponível neste acesso. Abra o link com a sua conta Claude.'); await S.baixar(n, b); aviso('Arquivo gerado: ' + n); };
  async function emitir() {
    if (enviando) return aviso('Aguarde o envio dos anexos terminar.', true);
    let P = Core.pendencias(D, cfg, id, contratos);
    if (P.length) { mostrarTudo = true; atualizar(); return listaPend(P); }
    const todos = await S.buscar(); P = Core.pendencias(D, cfg, id, todos);
    if (P.length) { contratos = todos; mostrarTudo = true; atualizar(); return listaPend(P); }
    const em = new Date().toISOString(), antes = D, c = Core.cfgEmissao(D, cfg);
    const codigo = await Core.codigo(JSON.stringify([Core.contrato(D, c), D.ass, c.assNome, c.assCargo, c.autorizadoEm, em]));
    D = { ...D, status: 'emitido', emitido: { em, codigo, cfg: c } }; sujo = true;
    try { await gravar(); } catch { D = antes; return; }
    telaEmitido(); scrollTo(0, 0); aviso('Contrato emitido.');
  }
  const listaPend = P => abrir('O que falta', `<ul class="pend">${P.map(p => `<li><button data-a="irPara" data-sec="${p.sec}" data-f="${e(p.f)}">${e(p.msg)}<small>${SEC.find(s => s[0] === p.sec)[1]}</small></button></li>`).join('')}</ul>`, '', true);
  async function dossie(d) { const r = await Pdf.dossie(d, d.emitido.cfg, S.ler, (n, t) => aviso(`Juntando documentos: ${n} de ${t}`, false, true)); return r; }
  async function zip(comDocs) {
    const z = new JSZip(), l = contratos.filter(c => marcados.has(c.id)), falhas = [];
    for (const [i, d] of l.entries()) {
      aviso(`Gerando ${i + 1} de ${l.length}`, false, true); let doc;
      if (comDocs) { const r = await Pdf.dossie(d, d.emitido.cfg, S.ler); doc = r.doc; falhas.push(...r.falhas.map(f => `${d.numero}/${d.ano}: ${f}`)); } else doc = await Pdf.contrato(d, d.emitido.cfg);
      z.file(nomeArq(d), await doc.save());
    }
    await salvarArq(`Contratos ${Core.dataBR(Core.hoje()).replace(/\//g, '-')}.zip`, await z.generateAsync({ type: 'blob' }));
    if (falhas.length) aviso('Não foi possível juntar: ' + falhas.join('; '), true);
  }

  // ---------- backup ----------
  const tudoSalvo = async () => { if (enviando) throw Error('Aguarde o envio dos anexos terminar.'); for (let i = 0; sujo && i < 40; i++) await new Promise(r => setTimeout(r, 50)); if (sujo) throw Error('Ainda há dados sendo salvos. Tente de novo em instantes.'); };
  async function fazerBackup() {
    await tudoSalvo(); aviso('Preparando o backup', false, true);
    const em = new Date().toISOString(), l = await S.buscar(), r = await Backup.criar({ cfg, contratos: l, em, ler: S.ler, passo: (n, t) => aviso(`Preparando o backup: ${n} de ${t} documentos`, false, true) });
    const nome = `Backup contratos ${Core.norm(cfg.municipio)} ${Core.quando(em).slice(0, -3).replace(/\//g, '-').replace(' às ', ' ').replace(':', 'h')}.backup`.replace(/  +/g, ' ');
    await S.baixar(nome, r.blob); await S.feitoBackup(em); if (view === 'contratos') telaLista();
    r.faltam ? aviso(`Backup gerado, mas ${r.faltam} documento(s) anexado(s) não foram encontrados neste navegador.`, true) : aviso('Backup gerado. Guarde o arquivo em um pen drive ou no Drive.');
  }
  async function abrirBackup(f) {
    await tudoSalvo(); aviso('Conferindo o backup', false, true);
    const b = await Backup.ler(f, (n, t) => aviso(`Conferindo o backup: ${n} de ${t} documentos`, false, true)).catch(x => { throw x?.name === 'NotReadableError' ? Error('Não foi possível ler o arquivo. Copie o backup para o computador e tente de novo.') : x; }), aqui = await S.buscar();
    const meu = document.documentElement.dataset.municipio || cfg.municipio;
    if (meu && b.municipio && Core.norm(b.municipio) !== Core.norm(meu)) throw Error(`Este backup é de ${b.municipio}, não de ${meu}. Nada foi alterado.`);
    aviso('');
    const no = new Map(b.contratos.map(c => [c.id, c])), perde = aqui.filter(c => !no.has(c.id) || (no.get(c.id).mod || '') < (c.mod || ''));
    const n = q => q === 1 ? '1 contrato' : `${q} contratos`, nome = c => `${c.numero || '—'}/${c.ano} ${c.nome || 'Sem nome'}`;
    aoConfirmar = async () => {
      aviso('Restaurando', false, true); await S.trocarTudo(b.cfg, b.contratos, b.arquivos, b.em);
      cfg = Core.lerCfg(b.cfg || { municipio: meu }); contratos = await S.buscar(); D = C = id = null; marcados.clear(); filtro = { q: '', ano: '', st: '' }; view = 'contratos'; telaLista(); marcaNav(); aviso(`Backup restaurado: ${n(contratos.length)}.`);
    };
    abrir('Restaurar backup', `<p>Backup de ${e(Core.quando(b.em).slice(0, -3))}, com <b>${n(b.contratos.length)}</b> e ${b.arquivos.length} documento${b.arquivos.length === 1 ? '' : 's'}.</p>`
      + (aqui.length || cfg.cnpj ? `<p>Ele <b>substitui</b> tudo o que está neste navegador (${n(aqui.length)} e o cadastro do município).</p>` : '')
      + (perde.length ? `<div class="nota er"><span>${perde.length === 1 ? 'Este contrato daqui será perdido ou voltará' : 'Estes contratos daqui serão perdidos ou voltarão'} a uma versão anterior:<br>${perde.slice(0, 8).map(c => e(nome(c))).join('<br>')}${perde.length > 8 ? `<br>e mais ${perde.length - 8}` : ''}</span></div>` : ''),
      `<button class="bt" data-a="fechar">Cancelar</button>${aqui.length || cfg.cnpj ? '<button class="bt" data-a="backup">Fazer backup do atual</button>' : ''}<button class="bt ${perde.length ? 'perigo' : 'p'}" data-a="confirma">Restaurar</button>`, true);
  }

  // ---------- anexos ----------
  async function preparar(f) {
    if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
      if (f.size > 32 * 1048576) throw Error('PDF grande demais (máximo de 32 MB).');
      let paginas; try { paginas = (await PDFLib.PDFDocument.load(await f.arrayBuffer())).getPageCount(); } catch { throw Error('Este PDF está protegido por senha ou danificado. Envie outro ou uma foto.'); }
      return Object.assign(new Blob([f], { type: 'application/pdf' }), { paginas });
    }
    let bmp; try { bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch { throw Error('Não foi possível ler esta imagem. Envie em JPG, PNG ou PDF.'); }
    const q = Math.min(1, 2200 / Math.max(bmp.width, bmp.height)), cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * q); cv.height = Math.round(bmp.height * q);
    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(bmp, 0, 0, cv.width, cv.height);
    return new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(Error('Não foi possível ler esta imagem.')), 'image/jpeg', .86));
  }
  async function anexar(k, arquivos) {
    const d = D; enviando++;
    for (const [i, f] of arquivos.entries()) {
      try {
        aviso(`Enviando ${f.name}${arquivos.length > 1 ? ` (${i + 1} de ${arquivos.length})` : ''}`, false, true);
        const b = await preparar(f), aid = await S.enviar(b);
        if (D !== d) { await S.apagar(aid); continue; }
        (d.docs[k] ||= []).push({ id: aid, name: f.name, type: b.type, size: b.size }); blocoDocs(); mudou(); aviso('Anexado: ' + f.name);
      } catch (x) { console.error(x); aviso(`${f.name}: ${msgErro(x)}`, true); }
    }
    enviando--;
  }
  // Vários de uma vez: prepara tudo, mostra as miniaturas e envia depois que cada arquivo tem destino.
  const largarLote = () => { lote.forEach(x => x.url && URL.revokeObjectURL(x.url)); lote = []; };
  async function receberLote(arquivos) {
    const d = D, ruins = []; enviando++;
    try {
      for (const [i, f] of arquivos.entries()) {
        aviso(`Lendo ${i + 1} de ${arquivos.length}`, false, true);
        try { const b = await preparar(f); if (D !== d) return aviso(''); lote.push({ id: novoId(), name: f.name, b, url: b.type === 'application/pdf' ? '' : URL.createObjectURL(b), k: Core.palpite(f.name, D) }); }
        catch (x) { ruins.push(`${f.name}: ${msgErro(x)}`); }
      }
    } finally { enviando--; }
    blocoDocs(); if (lote.length) telaLote(); ruins.length ? aviso(ruins.join(' '), true) : aviso('');
  }
  function telaLote() {
    const L = Core.documentos(D), op = x => `<option value="">Que documento é este?</option>${L.map(q => `<option value="${q.k}"${q.k === x.k ? ' selected' : ''}>${D.docs[q.k]?.length ? '✓ ' : ''}${e(q.t)}</option>`).join('')}<option value="*"${x.k === '*' ? ' selected' : ''}>Arquivo único com todos os que faltam</option><option value="-"${x.k === '-' ? ' selected' : ''}>Não usar este arquivo</option>`;
    abrir('Separar os documentos', `<p>Indique o que é cada arquivo. Frente e verso podem ir no mesmo documento. Toque na imagem para ampliar.</p><div class="lt">${lote.map(x => `<div data-lt="${x.id}">${x.url ? `<button class="mini" data-a="zoom" aria-label="Ampliar ${e(x.name)}"><img src="${x.url}" alt=""></button>` : `<div class="mini pdf"><span><b>PDF</b>${x.b.paginas} página${x.b.paginas > 1 ? 's' : ''}</span></div>`}<label><span title="${e(x.name)}">${e(x.name)}</span><select id="lt-${x.id}" data-lk="${x.id}" aria-label="Documento de ${e(x.name)}">${op(x)}</select></label></div>`).join('')}</div>`,
      '<span class="dica" id="ltN"></span><button class="bt" data-a="largarLote">Descartar</button><button class="bt p" data-a="enviarLote" id="ltOk">Anexar</button>');
    contarLote();
  }
  function contarLote() { const n = lote.filter(x => !x.k).length; $('#ltN').textContent = n ? `Falta${n > 1 ? 'm' : ''} indicar ${n} de ${lote.length}` : 'Todos indicados'; $('#ltOk').textContent = `Anexar ${lote.filter(x => x.k !== '-').length || ''}`.trim(); }
  async function enviarLote() {
    const falta = lote.filter(x => !x.k);
    if (falta.length) { falta.forEach(x => $(`[data-lt="${x.id}"]`).classList.add('falta')); $('#lt-' + falta[0].id).focus(); return aviso('Indique o documento de cada arquivo, ou escolha "Não usar este arquivo".', true); }
    const d = D, usar = lote.filter(x => x.k !== '-').sort((a, b) => (a.k === '*') - (b.k === '*')), ruins = []; let n = 0; enviando++; $('#ltOk').disabled = true;
    try {
      for (const x of usar) {
        aviso(`Enviando ${++n} de ${usar.length}`, false, true);
        const alvos = x.k === '*' ? Core.documentos(d).map(q => q.k).filter(k => !d.docs[k]?.length) : [x.k];
        if (!alvos.length) { ruins.push(`${x.name}: não falta nenhum documento.`); continue; }
        try {
          const aid = await S.enviar(x.b); if (D !== d) { await S.apagar(aid); return; }
          for (const k of alvos) (d.docs[k] ||= []).push({ id: aid, name: x.name, type: x.b.type, size: x.b.size }); x.k = '-'; mudou();
        } catch (er) { console.error(er); ruins.push(`${x.name}: ${msgErro(er)}`); }
      }
    } finally { enviando--; }
    lote = lote.filter(x => x.k !== '-' || (x.url && URL.revokeObjectURL(x.url), false)); blocoDocs(); atualizar();
    if (lote.length) telaLote(); else dlg.close();
    ruins.length ? aviso('Não anexado: ' + ruins.join(' '), true) : aviso(`${n} arquivo${n === 1 ? '' : 's'} anexado${n === 1 ? '' : 's'}.`);
  }
  // Um mesmo arquivo pode servir a vários documentos: só apaga quando ninguém mais usa.
  const soltar = aid => Object.values(D.docs).flat().some(f => f.id === aid) ? null : Promise.resolve(S.apagar(aid)).catch(console.error);
  const limparOrfaos = () => { const ok = new Set(Core.documentos(D).map(x => x.k)); for (const k of Object.keys(D.docs)) if (/^dep-/.test(k) && !D.deps.some(x => k.startsWith(`dep-${x.id}-`))) { const fs = D.docs[k]; delete D.docs[k]; fs.forEach(f => soltar(f.id)); } return ok; };

  // ---------- navegação ----------
  const proxNumero = ano => String(Math.max(0, ...contratos.filter(c => c.ano === ano).map(c => +c.numero || 0)) + 1).padStart(3, '0');
  function novo(base) {
    if (Core.pendenciasCfg(cfg).length) { location.hash = 'municipio'; return aviso('Cadastre primeiro os dados do município.'); }
    const d = Core.contratoVazio(cfg);
    if (base) { for (const k of ['ano', 'data', 'tipo', 'funcao', 'jornada', 'secretaria', 'local', 'inicio', 'meses', 'fim', 'salario', 'exercicio', 'comarca', 'test1', 'test2']) d[k] = base[k] ?? d[k]; d.mods = { ...base.mods }; d.ass.modo = base.ass.modo; }
    d.numero = proxNumero(d.ano); largarLote(); D = d; id = novoId(); tocados = new Set(); mostrarTudo = false; sujo = false;
    view = 'contrato'; location.hash = 'contrato-' + id; telaForm(); marcaNav(); scrollTo(0, 0);
  }
  const marcaNav = () => { $('#mun').textContent = cfg.municipio ? `Município de ${cfg.municipio}/${cfg.uf}` : 'Município não configurado'; for (const a of document.querySelectorAll('[data-nav]')) (view === 'municipio' ? 'municipio' : 'contratos') === a.dataset.nav ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); };
  function rota() {
    if (!contratos) return;
    const h = location.hash.slice(1), m = h.match(/^contrato-(\w+)$/);
    if (m && m[1] === id && D && view === 'contrato') return;
    if (sujo) gravar().catch(() => {});
    largarLote(); if (dlg.open) dlg.close();
    if (m) {
      const c = m[1] === id && D ? D : contratos.find(x => x.id === m[1]);
      if (c) { if (c !== D) { const { id: _, ...r } = structuredClone(c); const b = Core.contratoVazio(cfg); D = { ...b, ...r, decl: { ...b.decl, ...r.decl }, ass: { ...b.ass, ...r.ass }, mods: { ...b.mods, ...r.mods } }; id = m[1]; tocados = new Set(); mostrarTudo = false; } view = 'contrato'; marcaNav(); telaForm(); if (D.status !== 'emitido') { conferirAssinatura(); atualizar(); } return scrollTo(0, 0); }
    }
    D = null; id = null; view = h === 'municipio' ? 'municipio' : 'contratos'; if (view !== 'municipio') C = null;
    view === 'municipio' ? telaMunicipio() : telaLista(); marcaNav(); scrollTo(0, 0);
  }

  // ---------- eventos ----------
  tela.addEventListener('input', ev => {
    const t = ev.target;
    if (t.id === 'q') { filtro.q = t.value; return linhas(); }
    if (t.dataset.m) { const fim = t.selectionStart === t.value.length, v = Core.mascara[t.dataset.m](t.value); if (v !== t.value) { t.value = v; if (fim || t.dataset.m === 'dinheiro') t.setSelectionRange(v.length, v.length); } }
    if (t.dataset.dep) { const x = D.deps.find(y => y.id === t.dataset.dep); x[t.dataset.k] = t.value; blocoDocs(); return mudou(); }
    if (t.dataset.sx) {
      const s = C.secs.find(x => x.id === t.dataset.sx); s[t.dataset.k] = t.value; tela.querySelector(`[data-quem="${CSS.escape(s.id)}"]`).textContent = s.nome || 'a pessoa indicada acima';
      if (s.autorizadoEm) { s.autorizadoEm = ''; $('#s-aut-' + CSS.escape(s.id)).checked = false; tela.querySelector(`[data-autq="${CSS.escape(s.id)}"]`).textContent = 'Os dados de quem assina mudaram. Confirme a autorização de novo.'; }
      return;
    }
    const k = t.dataset.f; if (!k || t.type === 'radio' || t.type === 'checkbox') return;
    const era = pega(obj(), k); poe(obj(), k, t.value);
    if (view === 'municipio') {
      const er = $(`[data-e="${k}"]`); if (er.textContent) { er.textContent = Object.fromEntries(Core.pendenciasCfg(C))[k] || ''; er.closest('[data-c]').classList.toggle('ruim', !!er.textContent); }
if (k === 'municipio') { const m = Core.municipio(t.value); if (m) { C.comarca = m.comarca; $('#f-comarca').value = m.comarca; } }
      return;
    }
    if (k === 'nome' && (!D.titular || D.titular === era)) { D.titular = t.value; $('#f-titular').value = t.value; }
    if (k === 'secretaria') blocoAssin();
    if (k === 'cpf' && (D.receitaNome || D.receitaSit)) for (const c of ['receitaNome', 'receitaSit']) { D[c] = ''; $('#f-' + c).value = ''; }
    if (k === 'inicio' || k === 'meses') { const f = Core.termino(D.inicio, D.meses); if (f) { D.fim = f; $('#f-fim').value = f; } }
    if (k === 'ano' && /^20\d\d$/.test(t.value)) { D.exercicio = t.value; $('#f-exercicio').value = t.value; }
    if (['cnh', 'cnhCat', 'cnhVal'].includes(k)) blocoDecl();
    mudou();
  });
  tela.addEventListener('change', ev => {
    const t = ev.target, ds = t.dataset;
    if (t.id === 'fano' || t.id === 'fst') { filtro[t.id === 'fano' ? 'ano' : 'st'] = t.value; return linhas(); }
    if (t.id === 'todos') { visiveis().filter(c => c.status === 'emitido').forEach(c => t.checked ? marcados.add(c.id) : marcados.delete(c.id)); return linhas(); }
    if (ds.sel) { t.checked ? marcados.add(ds.sel) : marcados.delete(ds.sel); return linhas(); }
    if ('aut' in ds) { const s = C.secs.find(x => x.id === ds.aut); if (t.checked && !s.nome.trim()) { t.checked = false; return aviso('Informe antes o nome de quem assina.', true); } s.autorizadoEm = t.checked ? new Date().toISOString() : ''; tela.querySelector(`[data-autq="${CSS.escape(s.id)}"]`).textContent = textoAut(s); return; }
    if ('restaura' in ds) { const f = t.files[0]; t.value = ''; return void (f && comTrava(() => abrirBackup(f))); }
    if ('massa' in ds) { const a = [...t.files]; t.value = ''; return void receberLote(a); }
    if (ds.doc) { const a = [...t.files]; t.value = ''; return void anexar(ds.doc, a); }
    if (ds.mod) { D.mods[ds.mod] = t.checked; if (t.checked) for (const k of Object.keys(D.mods)) if ((ds.mod === 'geral') !== (k === 'geral')) D.mods[k] = false; tocados.add('mods'); blocoMotorista(); $('#m-' + ds.mod).focus(); blocoDecl(); blocoDocs(); return mudou(); }
    if (ds.cargo) { D.decl.cargo = t.checked ? ds.cargo : ''; blocoDecl(); $('#c-cargo-' + ds.cargo).focus(); return mudou(); }
    if ('ass' in ds) {
      if (t.checked && (!D.nome.trim() || Core.norm(D.ass.nome) !== Core.norm(D.nome))) { t.checked = false; tocados.add('ass.nome'); atualizar(); return aviso('Preencha o nome de quem assina, igual ao do(a) contratado(a).', true); }
      const falta = t.checked && Core.pendencias(D, cfg, id, contratos).filter(p => !['documentos', 'assinatura'].includes(p.sec));
      if (falta?.length) { t.checked = false; mostrarTudo = true; atualizar(); aviso('Complete os dados do contrato antes da assinatura.', true); return listaPend(falta); }
      D.ass.em = t.checked ? new Date().toISOString() : ''; D.ass.chave = t.checked ? Core.impressao(Core.chaveTexto(D, cfg)) : ''; blocoAssin(); $('#c-ass').focus(); return mudou();
    }
    const k = ds.f; if (!k || (t.type !== 'radio' && t.type !== 'checkbox')) return;
    poe(D, k, t.type === 'checkbox' ? t.checked : t.value);
    if (k === 'tipo') { if (D.tipo !== 'motorista') Object.keys(D.mods).forEach(m => D.mods[m] = false); if (D.tipo !== 'comum' && !D.funcao) { D.funcao = D.tipo === 'motorista' ? 'Motorista' : 'Operador de Máquinas'; $('#f-funcao').value = D.funcao; } blocoMotorista(); blocoDecl(); blocoDocs(); }
    if (k === 'temDep') { if (D.temDep === 'sim' && !D.deps.length) D.deps.push({ id: novoId(), nome: '', nasc: '', par: 'filho' }); blocoDeps(); blocoDocs(); }
    if (k === 'ass.modo') { if (D.ass.modo === 'mao') { D.ass.em = ''; D.ass.chave = ''; } blocoAssin(); $('#r-ass-modo-' + D.ass.modo).focus(); }
    mudou();
  });
  tela.addEventListener('focusout', ev => { const k = ev.target.dataset?.f; if (k && view === 'contrato' && D?.status !== 'emitido') { if (ev.target.value || tocados.has(k)) tocados.add(k); atualizar(); } });

  const irPara = (sec, f) => { dlg.close(); const alvo = f && tela.querySelector(`[data-c="${CSS.escape(f)}"]`) || $('#s-' + sec); alvo.scrollIntoView({ block: f ? 'center' : 'start' }); alvo.querySelector('input,select,button,a')?.focus({ preventScroll: true }); };
  document.addEventListener('click', ev => {
    const nav = ev.target.closest('.indice a[data-sec]'); if (nav) { ev.preventDefault(); $('#s-' + nav.dataset.sec).scrollIntoView(); return; }
    const b = ev.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, ds = b.dataset;
    if (a === 'fechar') dlg.close();
    else if (a === 'confirma') { dlg.close(); comTrava(aoConfirmar); }
    else if (a === 'backup') comTrava(fazerBackup);
    else if (a === 'verLote') telaLote();
    else if (a === 'zoom') b.parentElement.classList.toggle('zoom');
    else if (a === 'largarLote') { largarLote(); dlg.close(); blocoDocs(); atualizar(); }
    else if (a === 'enviarLote') comTrava(enviarLote);
    else if (a === 'novo') novo();
    else if (a === 'proximo') novo(D);
    else if (a === 'limpar') { marcados.clear(); linhas(); }
    else if (a === 'irPara') irPara(ds.sec, ds.f);
    else if (a === 'pend') { mostrarTudo = true; listaPend(atualizar()); }
    else if (a === 'emitir') comTrava(emitir);
    else if (a === 'ver') abrir('Minuta do contrato', folha(D, cfg), '<button class="bt" data-a="minuta">Baixar minuta em PDF</button><button class="bt p" data-a="fechar">Voltar ao preenchimento</button>');
    else if (a === 'minuta') comTrava(async () => salvarArq(nomeArq(D, ' - MINUTA'), await Pdf.blob(await Pdf.contrato(D, cfg, { minuta: true }))));
    else if (a === 'pdf') comTrava(async () => { const d = ds.id === id && D ? D : contratos.find(c => c.id === ds.id); await salvarArq(nomeArq(d), await Pdf.blob(await Pdf.contrato(d, d.emitido.cfg))); });
    else if (a === 'dossie') comTrava(async () => { const d = D, r = await dossie(d); await salvarArq(nomeArq(d, ' - com documentos'), await Pdf.blob(r.doc)); if (r.falhas.length) aviso('Não foi possível juntar: ' + r.falhas.join(', '), true); });
    else if (a === 'zip' || a === 'zipd') comTrava(() => zip(a === 'zipd'));
    else if (a === 'copiarCpf') navigator.clipboard?.writeText(D.cpf).then(() => aviso('CPF copiado.'), () => aviso('Não foi possível copiar. Selecione o CPF no campo.', true));
    else if (a === 'maisSec') { C.secs.push(Core.secVazio(novoId())); blocoSecs(); $('#s-pasta-' + C.secs.at(-1).id).focus(); }
    else if (a === 'tiraSec') { C.secs = C.secs.filter(s => s.id !== ds.id); blocoSecs(); }
    else if (a === 'maisDep') { D.deps.push({ id: novoId(), nome: '', nasc: '', par: 'filho' }); blocoDeps(); blocoDocs(); mudou(); $('#dn-' + D.deps.at(-1).id).focus(); }
    else if (a === 'tiraDep') { D.deps = D.deps.filter(x => x.id !== ds.id); limparOrfaos(); blocoDeps(); blocoDocs(); mudou(); }
    else if (a === 'tiraArq') { D.docs[ds.docK] = D.docs[ds.docK].filter(f => f.id !== ds.id); if (!D.docs[ds.docK].length) delete D.docs[ds.docK]; blocoDocs(); mudou(); soltar(ds.id); }
    else if (a === 'verArq') comTrava(async () => { const f = D.docs[ds.docK].find(x => x.id === ds.id), bl = await S.ler(f.id); if (f.type === 'application/pdf') return salvarArq(f.name.replace(/(\.pdf)?$/i, '.pdf'), bl); abrir(f.name, '<div class="ver"><img alt=""></div>'); $('#dlgC img').src = URL.createObjectURL(bl); $('#dlgC img').alt = f.name; });
    else if (a === 'excluir') confirmar('Excluir contrato', `O contrato ${D.numero || 'sem número'}/${D.ano} e os documentos anexados serão apagados. Não é possível desfazer.`, 'Excluir contrato', async () => { const d = D, q = id; clearTimeout(relogio); sujo = false; await S.excluir(q); contratos = contratos.filter(c => c.id !== q); D = null; id = null; location.hash = 'contratos'; rota(); for (const f of new Set(Object.values(d.docs).flat().map(x => x.id))) await Promise.resolve(S.apagar(f)).catch(console.error); aviso('Contrato excluído.'); }, true);
    else if (a === 'reabrir') confirmar('Corrigir contrato', 'O contrato volta para preenchimento, o registro atual deixa de valer e a assinatura do(a) contratado(a) precisa ser confirmada de novo. Descarte o PDF já baixado.', 'Corrigir contrato', async () => { const antes = D; D = { ...D, status: 'rascunho', emitido: null, ass: { ...D.ass, em: '', chave: '' } }; sujo = true; try { await gravar(); } catch (x) { D = antes; throw x; } tocados = new Set(); mostrarTudo = false; telaForm(); scrollTo(0, 0); });
    else if (a === 'salvarCfg') comTrava(async () => {
      const P = Core.pendenciasCfg(C), por = Object.fromEntries(P); for (const x of tela.querySelectorAll('[data-e]')) { x.textContent = por[x.dataset.e] || ''; x.closest('[data-c]').classList.toggle('ruim', !!x.textContent); }
      if (P.length) { tela.querySelector('.ruim input')?.focus(); return aviso('Confira os campos indicados.', true); }
      await S.salvarCfg(C); cfg = Core.lerCfg(C); C = null; location.hash = 'contratos'; rota(); aviso('Dados do município salvos.');
    });
  });
  dlg.addEventListener('click', ev => { if (ev.target === dlg && !$('.lt')) dlg.close(); });
  dlg.addEventListener('change', ev => { const x = lote.find(y => y.id === ev.target.dataset.lk); if (x) { x.k = ev.target.value; if (x.k) $(`[data-lt="${x.id}"]`).classList.remove('falta'); contarLote(); } });
  // Arrastar arquivos para a seção Documentos
  const soltos = ev => S?.anexos && view === 'contrato' && D?.status !== 'emitido' && [...ev.dataTransfer.types].includes('Files');
  addEventListener('dragover', ev => { if (soltos(ev)) { ev.preventDefault(); $('#docs')?.classList.toggle('solta', !!ev.target.closest?.('#s-documentos')); } });
  addEventListener('dragleave', ev => { if (!ev.relatedTarget) $('#docs')?.classList.remove('solta'); });
  addEventListener('drop', ev => { if (!soltos(ev)) return; ev.preventDefault(); $('#docs')?.classList.remove('solta'); if (ev.target.closest?.('#s-documentos') && ev.dataTransfer.files.length) receberLote([...ev.dataTransfer.files]); });
  addEventListener('hashchange', rota);
  addEventListener('beforeunload', ev => { if (sujo || enviando) ev.preventDefault(); });

  // ---------- início ----------
  async function iniciar(antes) {
    const guarda = antes?.D || antes?.C ? antes : null;
    window.claude?.hot?.snapshot?.(() => ({ id, D: D && D.status !== 'emitido' ? D : null, C, filtro }));
    const falha = t => tela.innerHTML = `<div class="painel vazio"><h2>Os contratos não puderam ser abertos</h2><p>${e(t)}</p></div>`;
    try { S = await Store.abrir(); } catch (x) { return falha(msgErro(x)); }
    let okCfg = false, vazio = true; const espera = setTimeout(() => { if (vazio) tela.innerHTML = '<p class="espera">Está demorando mais que o normal. Verifique a internet; a tela abre sozinha quando os dados chegarem.</p>'; }, 10000);
    const parar = x => { clearTimeout(espera); vazio ? falha(msgErro(x)) : aviso('A conexão com os dados caiu. Recarregue a página antes de continuar.', true, true); };
    let pend = null;
    const pronto = () => {
      if (!okCfg || !pend) return; const primeira = vazio; vazio = false; clearTimeout(espera); contratos = pend;
      if (primeira) {
        if (guarda) { filtro = guarda.filtro || filtro; if (guarda.C) C = Core.lerCfg(guarda.C); if (guarda.D) { D = { ...Core.contratoVazio(cfg), ...guarda.D }; id = guarda.id; sujo = true; if (location.hash !== '#contrato-' + id) location.hash = 'contrato-' + id; } }
        view = ''; const s = sujo; sujo = false; rota(); if (s) mudou(); return;
      }
      if (view === 'contratos') { const nb = $('#nota-backup'); if (nb && contratos.length) { const x = document.createElement('div'); x.innerHTML = notaBackup(); if (x.textContent !== nb.textContent) nb.replaceWith(x.firstChild); } const q = document.activeElement?.id === 'q'; $('#corpo') && contratos.length ? linhas() : telaLista(); if (q) $('#q')?.focus(); } else atualizar();
    };
    S.cfg((c, cache) => { if (cache && !c) return; const padrao = document.documentElement.dataset.municipio; if (c || padrao) { cfg = Core.lerCfg(c || { municipio: padrao, comarca: Core.municipio(padrao)?.comarca || '' }); } okCfg = true; marcaNav(); if (!vazio && view === 'contrato' && D?.status !== 'emitido') { blocoAssin(); atualizar(); } pronto(); }, parar);
    S.lista((l, cache) => { if (cache) return; pend = l; pronto(); }, parar);
  }
  const hot = window.claude?.hot; hot?.ready ? hot.ready(iniciar) : iniciar(hot?.data);
}
