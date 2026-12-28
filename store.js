// Armazenamento. No link do claude.ai usa o banco e os anexos do próprio link;
// aberto como arquivo ou em outro servidor, guarda no navegador (IndexedDB).
const Store = (() => {
  const puro = o => JSON.parse(JSON.stringify(o));
  async function nuvem() {
    const [db, assets, downloads, user] = await Promise.all(['db', 'assets', 'downloads', 'user'].map(n => claude.use(n).catch(() => null)));
    if (!db) throw Error('Não foi possível abrir os dados. Entre com a conta Claude que tem acesso a este link e recarregue a página.');
    if (user && (await user.canEdit()) === false) throw Error('Seu acesso a este link não permite ver os contratos. Peça ao responsável para mudar seu acesso para Editor.');
    const fila = {}; // uma gravação por vez por documento, sempre com o último conteúdo
    const gravar = (path, o) => {
      const f = fila[path] ||= { prox: null, em: null }; f.prox = puro(o);
      return f.em ||= (async () => { try { while (f.prox) { const x = f.prox; f.prox = null; try { await db.doc(path).set(x); } catch (e) { if (e.code !== 'unavailable') throw e; await new Promise(r => setTimeout(r, 900)); await db.doc(path).set(f.prox || x); } } } finally { f.em = null; f.prox = null; } })();
    };
    return {
      local: false, anexos: !!assets, baixa: !!downloads,
      cfg: (cb, err) => db.doc('config/municipio').onSnapshot(s => cb(s.exists ? puro(s.data()) : null, s.metadata.fromCache), err),
      lista: (cb, err) => db.collection('contratos').limit(1000).onSnapshot(s => cb(s.docs.map(x => ({ ...puro(x.data()), id: x.id })), s.metadata.fromCache), err),
      buscar: async () => (await db.collection('contratos').limit(1000).get()).docs.map(x => ({ ...puro(x.data()), id: x.id })),
      salvarCfg: c => gravar('config/municipio', c),
      salvar: (id, d) => gravar('contratos/' + id, d),
      excluir: id => db.doc('contratos/' + id).delete(),
      enviar: async b => (await assets.upload(b)).id,
      ler: async id => { const r = await fetch('/_blob/' + id); if (!r.ok) throw Error('Anexo não encontrado'); return r.blob(); },
      apagar: id => assets ? assets.delete(id) : null,
      baixar: (filename, data) => downloads.save({ filename, data })
    };
  }
  async function navegador() {
    const bd = await new Promise((ok, no) => { const r = indexedDB.open('contratos-sardoa', 1); r.onupgradeneeded = () => ['cfg', 'contratos', 'arquivos'].forEach(s => r.result.createObjectStore(s)); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const op = (s, m, ...a) => new Promise((ok, no) => { const r = bd.transaction(s, 'readwrite').objectStore(s)[m](...a); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const buscar = async () => { const [v, k] = [await op('contratos', 'getAll'), await op('contratos', 'getAllKeys')]; return v.map((x, i) => ({ ...x, id: k[i] })); };
    let ouvinte = () => {};
    const avisar = async () => ouvinte(await buscar(), false);
    return {
      local: true, anexos: true, baixa: true, buscar,
      cfg: async cb => cb(await op('cfg', 'get', 'm') || null, false),
      lista: cb => { ouvinte = cb; avisar(); },
      salvarCfg: c => op('cfg', 'put', puro(c), 'm'),
      salvar: async (id, d) => { await op('contratos', 'put', puro(d), id); avisar(); },
      excluir: async id => { await op('contratos', 'delete', id); avisar(); },
      enviar: async b => { const id = crypto.randomUUID(); await op('arquivos', 'put', b, id); return id; },
      ler: id => op('arquivos', 'get', id), apagar: id => op('arquivos', 'delete', id),
      baixar: async (nome, b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3e4); }
    };
  }
  return { abrir: () => window.claude?.use ? nuvem() : navegador() };
})();
