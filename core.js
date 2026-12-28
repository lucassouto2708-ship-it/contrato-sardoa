// Regras puras: validações, extenso, documentos exigidos e texto do contrato.
const Core = (() => {
  const digitos = s => String(s ?? '').replace(/\D/g, '');
  const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim();

  // ---------- documentos com dígito verificador ----------
  function cpfValido(v) {
    const c = digitos(v);
    if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
    for (const n of [9, 10]) {
      let s = 0;
      for (let i = 0; i < n; i++) s += +c[i] * (n + 1 - i);
      if ((s * 10) % 11 % 10 !== +c[n]) return false;
    }
    return true;
  }
  function modulo11(c, pesos) {
    const r = pesos.reduce((s, p, i) => s + p * +c[i], 0) % 11;
    return r < 2 ? 0 : 11 - r;
  }
  function cnpjValido(v) {
    const c = digitos(v), p = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
    return modulo11(c, p) === +c[12] && modulo11(c, [6, ...p]) === +c[13];
  }
  function pisValido(v) {
    const c = digitos(v);
    return c.length === 11 && !/^(\d)\1+$/.test(c) && modulo11(c, [3, 2, 9, 8, 7, 6, 5, 4, 3, 2]) === +c[10];
  }

  // ---------- máscaras ----------
  const mascara = {
    cpf: v => digitos(v).slice(0, 11).replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/(\d{3})(\d{1,2})$/, (m, a, b, o) => o >= 8 ? a + '-' + b : m),
    cnpj: v => { const d = digitos(v).slice(0, 14); let r = ''; for (let i = 0; i < d.length; i++) r += ({ 2: '.', 5: '.', 8: '/', 12: '-' }[i] || '') + d[i]; return r; },
    pis: v => { const d = digitos(v).slice(0, 11); let r = ''; for (let i = 0; i < d.length; i++) r += ({ 3: '.', 8: '.', 10: '-' }[i] || '') + d[i]; return r; },
    titulo: v => digitos(v).slice(0, 12).replace(/(\d{4})(?=\d)/g, '$1 '),
    num: v => digitos(v),
    dinheiro: v => { const d = digitos(v).replace(/^0+/, '').slice(0, 11); return d ? (+d / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : ''; }
  };
  const valor = s => +digitos(s) / 100;

  // ---------- extenso ----------
  const U = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
  const DZ = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
  const CT = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
  function ate999(n, fem) {
    if (n === 100) return 'cem';
    const p = [], c = Math.floor(n / 100), r = n % 100;
    if (c) p.push(fem && c > 1 ? CT[c].replace(/os$/, 'as') : CT[c]);
    const u = x => fem && x === 1 ? 'uma' : fem && x === 2 ? 'duas' : U[x];
    if (r) { if (r < 20) p.push(u(r)); else { p.push(DZ[Math.floor(r / 10)]); if (r % 10) p.push(u(r % 10)); } }
    return p.join(' e ');
  }
  function extenso(n, fem) {
    n = Math.floor(n);
    if (!n) return 'zero';
    const g = [[Math.floor(n / 1e6), 'milhão', 'milhões'], [Math.floor(n / 1e3) % 1e3, 'mil', 'mil'], [n % 1e3]];
    const p = [];
    if (g[0][0]) p.push(ate999(g[0][0]) + ' ' + g[0][g[0][0] > 1 ? 2 : 1]);
    if (g[1][0]) p.push(g[1][0] === 1 ? 'mil' : ate999(g[1][0], fem) + ' mil');
    const r = g[2][0];
    if (r) { const t = ate999(r, fem); return p.length ? p.join(', ') + (r < 100 || r % 100 === 0 ? ' e ' : ' ') + t : t; }
    return p.join(p.length > 1 && (g[1][0] < 100 || g[1][0] % 100 === 0) ? ' e ' : ', ');
  }
  function reaisExtenso(v) {
    const c = Math.round(v * 100), r = Math.floor(c / 100), k = c % 100, p = [];
    if (r) p.push(extenso(r) + (r % 1e6 === 0 ? ' de' : '') + (r === 1 ? ' real' : ' reais'));
    if (k) p.push(extenso(k) + (k === 1 ? ' centavo' : ' centavos'));
    return p.join(' e ') || 'zero reais';
  }

  // ---------- datas (sempre AAAA-MM-DD, sem fuso) ----------
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const iso = (a, m, d) => `${String(a).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const dataBR = s => s ? s.split('-').reverse().join('/') : '';
  function dataExtenso(s) { if (!s) return ''; const [a, m, d] = s.split('-').map(Number); return `${d === 1 ? '1º' : String(d).padStart(2, '0')} de ${MESES[m - 1]} de ${a}`; }
  function termino(inicio, meses) {
    if (!inicio || !+meses) return '';
    const [a, m, d] = inicio.split('-').map(Number), t = a * 12 + (m - 1) + +meses, aa = Math.floor(t / 12), mm = t % 12;
    const ult = new Date(Date.UTC(aa, mm + 1, 0)).getUTCDate();
    const x = d > ult ? new Date(Date.UTC(aa, mm, ult)) : new Date(Date.UTC(aa, mm, d - 1));
    return iso(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate());
  }
  function idade(nasc, ref = hoje()) {
    if (!nasc) return null;
    const [a, m, d] = nasc.split('-').map(Number), [ra, rm, rd] = ref.split('-').map(Number);
    return ra - a - (rm < m || (rm === m && rd < d) ? 1 : 0);
  }
  const quando = isoTs => { const f = o => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', ...o }).format(new Date(isoTs)); return `${f({ day: '2-digit', month: '2-digit', year: 'numeric' })} às ${f({ hour: '2-digit', minute: '2-digit', second: '2-digit' })}`; };

  // ---------- motorista ----------
  const MODS = {
    escolar: { nome: 'Transporte escolar', curso: 'cete', cats: 'DE' },
    coletivo: { nome: 'Transporte coletivo de passageiros', curso: 'cetcp', cats: 'DE' },
    emergencia: { nome: 'Transporte de veículos de emergência (ambulância)', curso: 'cetve', cats: 'BCDE' },
    geral: { nome: 'Motorista de veículos em geral', curso: null, cats: 'BCDE' }
  };
  const CURSOS = {
    cete: { sigla: 'CETE', nome: 'Curso Especializado de Transporte Escolar', cats: 'categoria D ou E' },
    cetcp: { sigla: 'CETCP', nome: 'Curso Especializado de Transporte Coletivo de Passageiros', cats: 'categoria D ou E' },
    cetve: { sigla: 'CETVE', nome: 'Curso Especializado de Transporte de Veículos de Emergência', cats: 'categoria B, C, D ou E' }
  };
  const modsAtivas = d => d.tipo === 'motorista' ? Object.keys(MODS).filter(k => d.mods[k]) : [];
  const cursosExigidos = d => modsAtivas(d).map(k => MODS[k].curso).filter(Boolean);
  const dirige = d => d.tipo === 'motorista' || d.tipo === 'operador';
  const funcaoCompleta = d => {
    const m = modsAtivas(d).filter(k => k !== 'geral').map(k => ({ escolar: 'transporte escolar', coletivo: 'transporte coletivo de passageiros', emergencia: 'veículos de emergência' })[k]);
    return d.funcao.trim() + (m.length ? ' – ' + m.join(', ').replace(/, ([^,]*)$/, ' e $1') : '');
  };

  // ---------- documentos exigidos (lista em verde) ----------
  function documentos(d) {
    const L = [
      ['titulo', 'Título de Eleitor'],
      ['quitacao', 'Comprovante de quitação com a Justiça Eleitoral'],
      ['cpf', 'CPF'],
      ['pis', 'PIS/PASEP'],
      ['rg', 'Documento de Identidade (RG)'],
      ['certidao', 'Certidão de Nascimento ou de Casamento'],
      ['escolaridade', 'Comprovante de escolaridade exigida para o cargo', 'Emitido por instituição oficial ou reconhecida pelo MEC'],
      ['laudo', 'Laudo médico favorável, sem restrições', 'Fornecido pelo serviço médico oficial'],
      ['endereco', 'Comprovante de endereço']
    ].map(([k, t, sub]) => ({ k, t, sub }));
    if (dirige(d)) L.push({ k: 'cnh', t: 'Carteira de Motorista (CNH)', sub: 'Com a observação EAR visível' });
    for (const c of cursosExigidos(d)) L.push({ k: c, t: `Certificado ${CURSOS[c].sigla}`, sub: CURSOS[c].nome });
    if (d.temDep === 'sim') for (const p of d.deps) {
      const n = p.nome.trim() || 'dependente', i = idade(p.nasc);
      L.push({ k: `dep-${p.id}-cpf`, t: `CPF de ${n}` });
      if (p.par !== 'filho' || i === null) continue;
      if (i < 14) L.push({ k: `dep-${p.id}-cert`, t: `Certidão de Nascimento de ${n}`, sub: 'Filho menor de 14 anos' });
      if (i <= 5) L.push({ k: `dep-${p.id}-vac`, t: `Cartão de vacina de ${n}`, sub: 'Filho de 0 a 5 anos' });
      if (i >= 6 && i <= 14) L.push({ k: `dep-${p.id}-freq`, t: `Frequência escolar de ${n}`, sub: 'Filho de 6 a 14 anos' });
    }
    return L;
  }

  // Sugere o documento pelo nome do arquivo; na dúvida devolve ''.
  const PISTAS = [['quitacao', /QUITACAO|JUSTICA ELEITORAL/], ['titulo', /TITULO|ELEITOR/], ['cete', /\bCETE\b/], ['cetcp', /\bCETCP\b/], ['cetve', /\bCETVE\b/], ['cnh', /\bCNH\b|HABILITACAO/], ['cpf', /\bCPF\b/], ['pis', /\b(PIS|PASEP|NIS)\b/], ['rg', /\bRG\b|IDENTIDADE/], ['laudo', /LAUDO|ATESTADO|\bASO\b/], ['endereco', /ENDERECO|RESIDENCIA|CEMIG|COPASA/], ['escolaridade', /ESCOLARIDADE|DIPLOMA|HISTORICO/], ['certidao', /CERTIDAO|NASCIMENTO|CASAMENTO/]];
  function palpite(nome, d) {
    const n = norm(nome), ps = n.split(' ');
    if (d.temDep === 'sim' && d.deps.some(x => { const p = norm(x.nome).split(' ')[0]; return p.length > 1 && ps.includes(p); })) return '';
    const achados = PISTAS.filter(([k, r]) => r.test(n) && documentos(d).some(x => x.k === k));
    return achados.length ? achados[0][0] : '';
  }

  // ---------- município e secretários ----------
  // Comarca de cada município atendido (tabela fornecida pelo escritório).
  const MUNICIPIOS = [
    { nome: 'Sardoá', comarca: 'Virginópolis' },
    { nome: 'Santa Efigênia de Minas', apelidos: ['Santa Efigênia'], comarca: 'Virginópolis' },
    { nome: 'Alpercata', comarca: 'Governador Valadares' },
    { nome: 'Coroaci', comarca: 'Peçanha' }
  ];
  const municipio = n => MUNICIPIOS.find(m => [m.nome, ...(m.apelidos || [])].some(x => norm(x) === norm(n)));
  const pasta = s => String(s ?? '').replace(/^\s*secretaria (municipal )?(de |da |do )?/i, '').trim();
  const secVazio = (id, p = '') => ({ id, pasta: p, trat: 'm', nome: '', ato: '', autorizadoEm: '' });
  // Completa o cadastro salvo, inclusive o do formato antigo (um só signatário).
  function lerCfg(c) {
    const r = { ...cfgVazia(), ...c }, m = municipio(r.municipio);
    if (m) { r.municipio = m.nome; if (!r.comarca || norm(r.comarca) === norm(m.comarca)) r.comarca = m.comarca; }
    if (c.assNome && !c.secs) {
      const p = (/municipal d[aeo]s? (.+)/i.exec(c.assCargo || '') || [])[1] || '', s = { ...secVazio('anterior', p), trat: /^secretária /i.test(c.assCargo || '') ? 'f' : 'm', nome: c.assNome, ato: c.assAto || '', autorizadoEm: c.autorizadoEm || '' };
      r.secs = [...r.secs.filter(x => norm(x.pasta) !== norm(p)), s];
    }
    for (const k of ['assNome', 'assCargo', 'assAto', 'autorizadoEm']) delete r[k];
    return r;
  }
  const secretario = (cfg, p) => p && (cfg.secs || []).find(s => s.nome.trim() && norm(s.pasta) === norm(pasta(p)));
  const cargoDe = s => `${s.trat === 'f' ? 'Secretária' : 'Secretário'} Municipal de ${s.pasta.trim()}`;
  // Quem assina: o secretário da secretaria vinculante. O contrato emitido guarda a sua própria cópia (sem `secs`).
  function signatario(d, cfg) {
    if (!cfg.secs) return cfg;
    const s = secretario(cfg, d.secretaria);
    return s ? { assNome: s.nome, assTrat: s.trat, assCargo: cargoDe(s), assAto: s.ato.trim(), autorizadoEm: s.autorizadoEm } : { assNome: '', assTrat: '', assCargo: 'Secretário(a) Municipal', assAto: '', autorizadoEm: '' };
  }
  function cfgEmissao(d, cfg) { const { secs, ...r } = cfg; return { ...r, ...signatario(d, cfg), modelo: 2 }; }

  // ---------- modelos vazios ----------
  const cfgVazia = () => ({ municipio: '', cnpj: '', sede: '', bairro: '', uf: 'MG', prefTrat: 'm', prefNome: '', prefCivil: 'casado', comarca: '', ano: '2027', secs: [secVazio('educacao', 'Educação'), secVazio('saude', 'Saúde')] });
  const contratoVazio = cfg => ({
    numero: '', ano: cfg.ano || '2027', data: hoje(), nome: '', cpf: '', nasc: '', rg: '', pis: '', titulo: '',
    receitaNome: '', receitaSit: '', lTipo: 'Rua', log: '', num: '', bairro: '', cidade: cfg.municipio || '', uf: cfg.uf || 'MG',
    banco: '', agencia: '', contaTipo: 'Conta Corrente', conta: '', titular: '',
    tipo: 'comum', funcao: '', mods: { escolar: false, coletivo: false, emergencia: false, geral: false }, cnh: '', cnhCat: '', cnhVal: '',
    jornada: '40', secretaria: '', local: '', inicio: '', meses: '12', fim: '', salario: '', exercicio: cfg.ano || '2027', comarca: cfg.comarca || '',
    decl: { cargo: '', oCargo: '', oOrgao: '', oJornada: '', ear: false, cete: false, cetcp: false, cetve: false },
    temDep: '', deps: [], docs: {}, test1: '', test2: '',
    ass: { modo: 'eletronica', nome: '', em: '', chave: '' }, status: 'rascunho', emitido: null, criado: new Date().toISOString(), mod: ''
  });

  // ---------- pendências ----------
  function pendenciasCfg(c) {
    const p = [], r = (k, m) => { if (!String(c[k] || '').trim()) p.push([k, m]); };
    r('municipio', 'Informe o nome do município');
    if (!cnpjValido(c.cnpj)) p.push(['cnpj', c.cnpj ? 'CNPJ inválido' : 'Informe o CNPJ']);
    r('sede', 'Informe o endereço da sede'); r('bairro', 'Informe o bairro'); r('prefNome', 'Informe o nome do(a) prefeito(a)');
    r('comarca', 'Informe a comarca');
    const s = (c.secs || []).filter(x => x.nome.trim());
    if (!s.length) p.push(['secs', 'Informe o nome de pelo menos um secretário']);
    for (const x of s) if (!x.pasta.trim()) p.push(['sec.' + x.id, 'Informe a secretaria']); else if (s.some(y => y !== x && norm(y.pasta) === norm(x.pasta))) p.push(['sec.' + x.id, 'Esta secretaria está repetida']); else if (!x.ato.trim()) p.push(['sec.' + x.id, 'Informe a portaria que delega os poderes ao secretário']);
    return p;
  }
  function pendencias(d, cfg, id, todos = []) {
    const p = [], add = (sec, f, msg) => p.push({ sec, f, msg }), r = (sec, f, msg) => { if (!String(d[f] || '').trim()) add(sec, f, msg); };
    if (pendenciasCfg(cfg).length) add('assinatura', 'cfg', 'Complete os dados do município em Configurações');
    if (!+d.numero) add('identificacao', 'numero', 'Informe o número do contrato');
    else if (todos.some(o => o.id !== id && +o.numero === +d.numero && o.ano === d.ano)) add('identificacao', 'numero', `Já existe o contrato ${d.numero}/${d.ano}`);
    if (!/^20\d\d$/.test(d.ano)) add('identificacao', 'ano', 'Informe o ano com 4 dígitos');
    r('identificacao', 'data', 'Informe a data do contrato');

    if (norm(d.nome).split(' ').length < 2) add('contratado', 'nome', 'Informe o nome completo');
    if (!cpfValido(d.cpf)) add('contratado', 'cpf', d.cpf ? 'CPF inválido: confira os números digitados' : 'Informe o CPF');
    const i = idade(d.nasc);
    if (i === null) add('contratado', 'nasc', 'Informe a data de nascimento');
    else if (i < 18 || i > 110) add('contratado', 'nasc', 'Confira a data: a pessoa precisa ter 18 anos ou mais');
    r('contratado', 'rg', 'Informe a identidade'); 
    if (!pisValido(d.pis)) add('contratado', 'pis', d.pis ? 'PIS/PASEP inválido: confira os números' : 'Informe o PIS/PASEP');
    if (digitos(d.titulo).length !== 12) add('contratado', 'titulo', 'Informe os 12 números do título');
    if (!d.receitaNome.trim()) add('contratado', 'receitaNome', 'Consulte o CPF e informe o nome que consta na Receita');
    else if (norm(d.receitaNome) !== norm(d.nome)) add('contratado', 'receitaNome', 'O nome do contrato é diferente do nome na Receita');
    if (!d.receitaSit) add('contratado', 'receitaSit', 'Informe a situação do CPF');
    else if (!['Regular', 'Pendente de regularização'].includes(d.receitaSit)) add('contratado', 'receitaSit', `CPF com situação "${d.receitaSit}"`);
    r('contratado', 'log', 'Informe o endereço'); r('contratado', 'num', 'Informe o número ou s/nº'); r('contratado', 'bairro', 'Informe o bairro'); r('contratado', 'cidade', 'Informe a cidade');
    r('contratado', 'banco', 'Informe o banco'); r('contratado', 'agencia', 'Informe a agência'); r('contratado', 'conta', 'Informe o número da conta'); r('contratado', 'titular', 'Informe o titular da conta');

    r('funcao', 'funcao', 'Informe a função');
    if (d.tipo === 'motorista' && !modsAtivas(d).length) add('funcao', 'mods', 'Marque o tipo de transporte');
    if (dirige(d)) {
      if (digitos(d.cnh).length !== 11) add('funcao', 'cnh', 'Informe os 11 números do registro da CNH');
      if (!d.cnhCat) add('funcao', 'cnhCat', 'Informe a categoria');
      else for (const m of modsAtivas(d)) if (![...d.cnhCat].some(c => MODS[m].cats.includes(c))) { add('funcao', 'cnhCat', `${MODS[m].nome} exige categoria ${[...MODS[m].cats].join(', ').replace(/, (.)$/, ' ou $1')}`); break; }
      if (!d.cnhVal) add('funcao', 'cnhVal', 'Informe a validade'); else if (d.cnhVal < hoje()) add('funcao', 'cnhVal', 'CNH vencida');
    }
    if (!(+d.jornada >= 1 && +d.jornada <= 44)) add('funcao', 'jornada', 'Informe de 1 a 44 horas');
    if (!d.secretaria.trim()) add('funcao', 'secretaria', 'Informe a secretaria vinculante'); else if (!secretario(cfg, d.secretaria)) add('funcao', 'secretaria', `Cadastre quem responde pela secretaria ${pasta(d.secretaria)} na aba Município`); r('funcao', 'local', 'Informe o local de serviço'); r('funcao', 'inicio', 'Informe o início');
    if (!(+d.meses >= 1)) add('funcao', 'meses', 'Informe os meses');
    if (!d.fim) add('funcao', 'fim', 'Informe o término'); else if (d.inicio && d.fim <= d.inicio) add('funcao', 'fim', 'O término precisa ser depois do início');
    if (!valor(d.salario)) add('funcao', 'salario', 'Informe a remuneração');
    if (!/^20\d\d$/.test(d.exercicio)) add('funcao', 'exercicio', 'Informe o exercício'); r('funcao', 'comarca', 'Informe a comarca');

    if (!d.decl.cargo) add('declaracoes', 'decl.cargo', 'Marque a declaração sobre outro cargo público');
    if (d.decl.cargo === 'licita') for (const [k, m] of [['oCargo', 'Informe o cargo já ocupado'], ['oOrgao', 'Informe o órgão'], ['oJornada', 'Informe a jornada']]) if (!d.decl[k].trim()) add('declaracoes', 'decl.' + k, m);
    if (dirige(d) && !d.decl.ear) add('declaracoes', 'decl.ear', 'A declaração EAR é obrigatória para esta função');
    for (const c of cursosExigidos(d)) if (!d.decl[c]) add('declaracoes', 'decl.' + c, `O curso ${CURSOS[c].sigla} é obrigatório para este transporte`);

    if (!d.temDep) add('dependentes', 'temDep', 'Informe se há filhos ou dependentes');
    if (d.temDep === 'sim') {
      if (!d.deps.length) add('dependentes', 'temDep', 'Adicione os dependentes');
      d.deps.forEach((x, n) => { if (!x.nome.trim() || !x.nasc || x.nasc > hoje()) add('dependentes', 'dep.' + x.id, `Complete nome e nascimento do dependente ${n + 1}`); });
    }
    for (const x of documentos(d)) if (!d.docs[x.k]?.length) add('documentos', 'doc.' + x.k, `Anexe: ${x.t}`);
    if (d.ass.modo === 'eletronica') {
      if (norm(d.ass.nome) !== norm(d.nome) || !d.ass.nome.trim()) add('assinatura', 'ass.nome', 'O nome de quem assina deve ser o do(a) contratado(a)');
      if (!d.ass.em) add('assinatura', 'ass.em', 'Confirme a assinatura do(a) contratado(a)');
    }
    return p;
  }

  // ---------- texto do contrato ----------
  // Marcação interna: **negrito**. Asteriscos digitados são retirados.
  const L = (v, n = 14) => String(v ?? '').replace(/\*/g, '').replace(/\s+/g, ' ').trim() || '_'.repeat(n);
  const mai = s => s.toLocaleUpperCase('pt-BR');
  function contrato(d, cfg) {
    const B = [], h = t => B.push({ t: 'h', x: `**${t}**` }), p = x => B.push({ t: 'p', x }), fem = cfg.prefTrat === 'f';
    const masc = ['Sítio', 'Povoado', 'Distrito', 'Beco', 'Córrego'].includes(d.lTipo);
    const jor = +d.jornada, mes = +d.meses, sal = valor(d.salario);
    // O secretário contrata em nome do município, com poderes delegados pelo prefeito.
    // Contratos emitidos no modelo anterior (sem `modelo`) mantêm a abertura original.
    const qualif = `${L(cfg.prefNome)}, ${fem ? 'brasileira' : 'brasileiro'}, ${L(cfg.prefCivil)}, residente e ${fem ? 'domiciliada' : 'domiciliado'} na cidade do referido Município`, sg = signatario(d, cfg);
    const [seu, sr] = { m: ['seu', 'Sr.'], f: ['sua', 'Sra.'] }[sg.assTrat] || ['seu(sua)', 'Sr(a).'];
    const repr = cfg.secs || cfg.modelo >= 2
      ? `${seu} **${L(sg.assCargo)}**, ${sr} **${mai(L(sg.assNome, 30))}**, no uso dos poderes que lhe foram delegados ${fem ? 'pela Prefeita Municipal, Sra.' : 'pelo Prefeito Municipal, Sr.'} ${qualif}, conforme ${L(sg.assAto, 20)}`
      : `${fem ? 'sua Prefeita Sra.' : 'seu Prefeito Sr.'} ${qualif}`;
    // Contratos emitidos antes dos dados bancários continuam com o texto original.
    const conta = d.status !== 'emitido' || d.banco ? `, dados bancários: ${L(d.banco)}, Agência nº ${L(d.agencia, 6)}, ${L(d.contaTipo)} nº ${L(d.conta, 10)}, titular ${L(d.titular, 24)}` : '';
    B.push({ t: 'title', x: `**CONTRATO ADMINISTRATIVO Nº ${L(d.numero, 4)}/${L(d.ano, 4)}.**` });
    B.push({ t: 'p', ind: true, x:
      `**O MUNICÍPIO DE ${mai(L(cfg.municipio))}**, entidade de direito público, inscrito no CNPJ sob nº ${L(cfg.cnpj)}, com sede à ${L(cfg.sede)}, ${L(cfg.bairro)}, de ${L(cfg.municipio)}/${L(cfg.uf, 2)}, neste ato representado por ${repr}, na condição de **CONTRATANTE**, e, na condição de **CONTRATADO(A)**, senhor(a) **${mai(L(d.nome, 30))}**, brasileiro(a), portador(a) do CPF nº **${L(d.cpf)}**, residente e domiciliado(a) ${masc ? 'no' : 'na'} ${L(d.lTipo)} ${L(d.log)}, ${/^\d/.test(d.num.trim()) || !d.num.trim() ? 'nº ' : ''}${L(d.num, 5)} – Bairro ${L(d.bairro)} – ${L(d.cidade)}/${L(d.uf, 2)}, Carteira de Identidade: ${L(d.rg)}, PIS/PASEP: ${L(d.pis)}, Título de Eleitor: ${L(d.titulo)}, data de nascimento: ${dataBR(d.nasc) || '___/___/_____'}${dirige(d) ? `, CNH: ${L(d.cnh)}, categoria ${L(d.cnhCat, 3)}` : ''}${conta}, mediante as cláusulas e condições que seguem:` });
    h('DO OBJETIVO DO CONTRATO');
    p(`**CLÁUSULA PRIMEIRA –** O presente Contrato Administrativo é celebrado de acordo com o excepcional interesse público. O CONTRATADO se obriga a desempenhar para a CONTRATANTE, as atividades pertinentes na função de **${mai(L(funcaoCompleta(d), 20))}**, com jornada de trabalho de ${jor || '__'} (${jor ? extenso(jor, true) : '_________'}) ${jor === 1 ? 'hora semanal' : 'horas semanais'}, junto à **Secretaria Municipal de ${L(pasta(d.secretaria), 20)}**, à qual se vincula o local de serviço: **${L(d.local, 24)}**.`);
    p('**CLÁUSULA SEGUNDA –** O(A) **CONTRATADO(A)** obriga-se:');
    B.push({ t: 'li', m: 'a)', x: 'Manter sempre a qualidade na prestação dos serviços;' }, { t: 'li', m: 'b)', x: 'Dar ciência ao seu chefe de qualquer irregularidade dentro do setor que presta seus serviços.' });
    h('DA DURAÇÃO DO CONTRATO');
    p(`**CLÁUSULA TERCEIRA –** O prazo de vigência do presente contrato é de ${mes || '__'} (${mes ? extenso(mes) : '_________'}) ${mes === 1 ? 'mês' : 'meses'}, a iniciar-se no dia ${dataExtenso(d.inicio) || '__ de __________ de ____'}, com término no dia ${dataExtenso(d.fim) || '__ de __________ de ____'}.`);
    h('DA REMUNERAÇÃO');
    p(`**CLÁUSULA QUARTA –** O(A) CONTRATADO(A) receberá pelos serviços prestados, a importância mensal de **R$ ${L(d.salario, 8)} (${sal ? reaisExtenso(sal) : '____________________'})**, reajustados no mesmo índice e data dos reajustes dos Servidores.`);
    h('DA DOTAÇÃO ORÇAMENTÁRIA');
    p(`**CLÁUSULA QUINTA –** As despesas provenientes do presente contrato, correrão por conta da dotação orçamentária consignada no orçamento do Município para o exercício de ${L(d.exercicio, 4)}.`);
    h('DOS DEVERES E DAS OBRIGAÇÕES DO CONTRATO');
    p('**CLÁUSULA SEXTA –** O CONTRATADO, durante o prazo de vigência prevista na Cláusula Terceira, está sujeito aos mesmos deveres, obrigações e proibições dos Servidores Municipais, aplicando-se, no que couber, as regras do processo disciplinar.');
    h('DAS PENALIDADES');
    p('**CLÁUSULA SÉTIMA –** O CONTRATADO fica sujeito às penalidades disciplinares do Estatuto do Servidor Público Municipal.');
    h('DAS ALTERAÇÕES E DA RESCISÃO');
    p('**CLÁUSULA OITAVA –** A CONTRATANTE poderá, unilateralmente, alterar as condições ajustadas, mediante Aditivo ou rescindir, a qualquer tempo, o presente contrato, de acordo com a conveniência e o interesse público, hipótese em que não haverá qualquer acordo ou indenização, respeitadas as parcelas ajustadas e vencidas.');
    h('DO FORO');
    p(`**CLÁUSULA NONA –** Fica eleito o foro da Comarca de ${L(d.comarca)}/${L(cfg.uf, 2)}, para dirimir dúvidas e pendências jurídicas provenientes deste contrato.`);
    h('DO CONSENTIMENTO');
    p('**CLÁUSULA DÉCIMA –** E por estarem, as partes, justas e contratadas, assinam o presente contrato, em duas vias de igual teor e forma, juntamente com duas testemunhas.');
    B.push({ t: 'c', x: '**Registre-se, Publique-se e Cumpra-se.**' });
    B.push({ t: 'c', x: `${L(cfg.municipio)}/${L(cfg.uf, 2)}, ${dataExtenso(d.data) || '____ de ____________ de 20__'}.`, bloco: 2 });
    B.push({ t: 'sig', partes: ['mun', 'con'] }, { t: 'test', nomes: [d.test1, d.test2].map(n => n.trim().replace(/\*/g, '')) });

    // Anexo: declarações marcadas no formulário
    B.push({ t: 'page' }, { t: 'title', x: '**ANEXO ÚNICO – DECLARAÇÕES DO(A) CONTRATADO(A)**' }, { t: 'c', x: `Contrato Administrativo nº ${L(d.numero, 4)}/${L(d.ano, 4)}` });
    p(`Eu, **${mai(L(d.nome, 30))}**, portador(a) do CPF nº ${L(d.cpf)}, contratado(a) pelo Município de ${L(cfg.municipio)}/${L(cfg.uf, 2)} para a função de ${L(funcaoCompleta(d), 20)}, declaro, sob as penas da lei:`);
    h('ACUMULAÇÃO DE CARGOS PÚBLICOS');
    const dc = textos(d);
    B.push({ t: 'check', on: d.decl.cargo === 'nao', x: dc.nao });
    if (d.decl.cargo === 'licita') B.push({ t: 'check', on: true, x: dc.licita });
    p(dc.ciencia);
    if (dirige(d)) {
      h('HABILITAÇÃO E CURSOS ESPECIALIZADOS');
      B.push({ t: 'check', on: d.decl.ear, x: dc.ear });
      for (const c of cursosExigidos(d)) B.push({ t: 'check', on: d.decl[c], x: dc[c] });
    }
    B.push({ t: 'c', x: `${L(cfg.municipio)}/${L(cfg.uf, 2)}, ${dataExtenso(d.data) || '____ de ____________ de 20__'}.`, bloco: 1 }, { t: 'sig', partes: ['con'] });
    for (const b of B) if (b.x) b.x = b.x.replace(/(§|[nN]º|R\$) (?=\S)/g, '$1\u00a0'); // não separa "nº 10" na quebra de linha
    return B;
  }
  function textos(d) {
    const curso = (k, art) => `**${CURSOS[k].sigla} – ${CURSOS[k].nome}:** possuo o curso concluído e dentro da validade, exigido para a condução de ${art}, nos termos do art. 145, inciso IV, do Código de Trânsito Brasileiro (Lei nº 9.503/1997) e da regulamentação do CONTRAN.`;
    return {
      nao: '**NÃO OCUPO** outro cargo, emprego ou função pública remunerada na Administração Pública direta ou indireta da União, dos Estados, do Distrito Federal ou dos Municípios, incluídas autarquias, fundações, empresas públicas, sociedades de economia mista, suas subsidiárias e as sociedades controladas, direta ou indiretamente, pelo Poder Público, nem recebo proventos de aposentadoria ou de inatividade cuja percepção seja inacumulável com a função ora contratada, para os fins do art. 37, incisos XVI e XVII e § 10, da Constituição Federal.',
      licita: `**OCUPO** outro cargo, emprego ou função pública, em hipótese de acumulação admitida pelo art. 37, inciso XVI, da Constituição Federal, e declaro haver compatibilidade de horários: cargo de ${L(d.decl.oCargo)}, junto a ${L(d.decl.oOrgao)}, com jornada de ${L(d.decl.oJornada, 5)} horas semanais.`,
      ciencia: 'Comprometo-me a comunicar imediatamente ao Município qualquer alteração dessa situação durante a vigência do contrato. Estou ciente de que a declaração falsa pode configurar o crime de falsidade ideológica (art. 299 do Código Penal), sem prejuízo da rescisão do contrato, da devolução de valores recebidos indevidamente e das demais sanções civis e administrativas cabíveis.',
      ear: `**EAR – Exerce Atividade Remunerada:** minha Carteira Nacional de Habilitação nº ${L(d.cnh)}, categoria ${L(d.cnhCat, 3)}, válida até ${dataBR(d.cnhVal) || '___/___/_____'}, contém a observação de que exerço atividade remunerada, nos termos do art. 147, § 5º, do Código de Trânsito Brasileiro (Lei nº 9.503/1997).`,
      cete: curso('cete', 'veículos de transporte escolar'), cetcp: curso('cetcp', 'veículos de transporte coletivo de passageiros'), cetve: curso('cetve', 'veículos de emergência')
    };
  }
  const chaveTexto = (d, cfg) => JSON.stringify(contrato(d, cfg));
  // Impressão curta e síncrona, para saber se o texto mudou depois da assinatura.
  const impressao = s => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
  async function codigo(s) {
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
    return [...h.slice(0, 8)].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase().replace(/(.{4})(?=.)/g, '$1-');
  }
  const cpfOculto = v => { const c = digitos(v); return c.length === 11 ? `***.${c.slice(3, 6)}.${c.slice(6, 9)}-**` : ''; };
  // Carimbos: null = linha em branco para assinar à mão.
  function carimbo(parte, d, cfg) {
    const e = d.emitido; if (parte === 'mun') cfg = signatario(d, cfg);
    if (parte === 'mun') return cfg.autorizadoEm ? { nome: cfg.assNome, l: [cfg.assCargo, cfg.assAto && `Delegação: ${cfg.assAto}`, e ? quando(e.em) + ' (Brasília)' : 'Data e hora da emissão', `Aplicada conforme autorização de ${quando(cfg.autorizadoEm).slice(0, 10)}`, e && `Registro ${e.codigo}`].filter(Boolean) } : null;
    return d.ass.modo === 'eletronica' && d.ass.em ? { nome: d.ass.nome, l: [`CPF ${cpfOculto(d.cpf)}`, quando(d.ass.em) + ' (Brasília)', e && `Registro ${e.codigo}`].filter(Boolean) } : null;
  }
  const rotulo = (parte, d, cfg) => parte === 'mun' ? { nome: mai(L(signatario(d, cfg).assNome, 24)), l: L(signatario(d, cfg).assCargo), papel: 'CONTRATANTE' } : { nome: mai(L(d.nome, 24)), l: '', papel: 'CONTRATADO(A)' };

  return { digitos, norm, cpfValido, cnpjValido, pisValido, mascara, valor, extenso, reaisExtenso, hoje, dataBR, dataExtenso, termino, idade, quando, MODS, CURSOS, modsAtivas, cursosExigidos, dirige, funcaoCompleta, documentos, palpite, municipio, MUNICIPIOS, pasta, secVazio, lerCfg, secretario, cargoDe, cfgEmissao, cfgVazia, contratoVazio, pendenciasCfg, pendencias, contrato, textos, chaveTexto, impressao, codigo, carimbo, rotulo };
})();
if (typeof module !== 'undefined') module.exports = Core;
