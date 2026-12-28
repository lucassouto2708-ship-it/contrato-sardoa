// Arquivo de backup: uma linha de cabeçalho, os dados em JSON e, em seguida, os documentos.
// Na leitura, cada documento é conferido e copiado, para a restauração não depender mais do arquivo.
const Backup = (() => {
  const TIPOS = ['application/pdf', 'image/jpeg', 'image/png'], ID = /^[\w-]{1,64}$/;
  const RUIM = 'Este arquivo de backup está incompleto ou danificado. Nada foi alterado.';
  const soma = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()))].map(x => x.toString(16).padStart(2, '0')).join('');
  const refs = l => new Map(l.flatMap(c => Object.values(c.docs || {}).flat()).map(f => [f.id, f]));

  async function criar({ cfg, contratos, em, ler, passo }) {
    const lista = [], partes = [], r = refs(contratos); let faltam = 0, n = 0;
    for (const f of r.values()) {
      passo?.(++n, r.size); const b = await ler(f.id); if (!b) { faltam++; continue; }
      lista.push({ id: f.id, type: b.type || f.type, size: b.size, soma: await soma(b) }); partes.push(b);
    }
    const j = new Blob([JSON.stringify({ municipio: cfg.municipio, em, cfg, contratos, arquivos: lista })]);
    return { blob: new Blob([`CONTRATOS-BACKUP 1 ${j.size} ${await soma(j)}\n`, j, ...partes], { type: 'application/octet-stream' }), faltam };
  }

  async function ler(f, passo) {
    const cab = await f.slice(0, 200).text(), m = /^CONTRATOS-BACKUP (\d+) (\d+) ([0-9a-f]{64})\n/.exec(cab);
    if (!m) throw Error('Este arquivo não é um backup dos contratos. Escolha o arquivo que termina em .backup.');
    if (m[1] !== '1') throw Error('Este backup foi feito por uma versão mais nova do sistema. Recarregue a página e tente de novo.');
    let p = m[0].length; const jb = f.slice(p, p += +m[2]); if (await soma(jb) !== m[3]) throw Error(RUIM);
    const d = JSON.parse(await jb.text());
    if (!Array.isArray(d.contratos) || !Array.isArray(d.arquivos) || isNaN(Date.parse(d.em)) || d.contratos.some(c => !ID.test(c.id)) || [...refs(d.contratos).keys()].some(i => !ID.test(i))) throw Error(RUIM);
    const arquivos = [];
    for (const [i, a] of d.arquivos.entries()) {
      passo?.(i + 1, d.arquivos.length);
      if (!ID.test(a.id) || !TIPOS.includes(a.type) || !(a.size >= 0)) throw Error(RUIM);
      const blob = new Blob([await f.slice(p, p += a.size).arrayBuffer()], { type: a.type }); if (blob.size !== a.size || await soma(blob) !== a.soma) throw Error(RUIM);
      arquivos.push({ id: a.id, blob });
    }
    return { ...d, arquivos };
  }
  return { criar, ler };
})();
