// Gera o PDF (A4, margens de 2,5 cm, Arial/Helvetica 11, como o modelo) e o dossiê com anexos.
const Pdf = (() => {
  const A4 = [595.28, 841.89], M = 70.9, LARG = A4[0] - 2 * M, F = 11, LH = 14.2;
  const limpo = (s, font) => [...String(s)].map(c => {
    try { font.encodeText(c); return c; } catch { const b = c.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); try { font.encodeText(b); return b; } catch { return '?'; } }
  }).join('');

  // A largura é somada letra a letra: a biblioteca mede com kerning, mas desenha sem ele.
  const medidas = new WeakMap();
  const medir = (f, t, s) => { let m = medidas.get(f); if (!m) medidas.set(f, m = {}); let w = 0; for (const c of t) w += m[c] ??= f.widthOfTextAtSize(c, 1000); return w * s / 1000; };

  async function contrato(d, cfg, { minuta = false } = {}) {
    const { PDFDocument, StandardFonts, rgb, degrees } = PDFLib;
    const doc = await PDFDocument.create();
    const R = await doc.embedFont(StandardFonts.Helvetica), N = await doc.embedFont(StandardFonts.HelveticaBold);
    doc.setTitle(`Contrato Administrativo ${d.numero}/${d.ano}`); doc.setLanguage('pt-BR');
    const preto = rgb(.07, .09, .12), cinza = rgb(.42, .45, .5), azul = rgb(.118, .306, .549);
    let pg, y;
    const nova = () => {
      pg = doc.addPage(A4); y = A4[1] - M;
      if (minuta) pg.drawText('MINUTA', { x: 130, y: 260, size: 110, font: N, color: rgb(.93, .94, .95), rotate: degrees(50) });
    };
    const cabe = (a, base = M) => { if (y - a < base) nova(); };
    // texto com **negrito** -> palavras; cada palavra é uma lista de pedaços com fonte
    const palavras = x => {
      const out = []; let atual = null;
      x.split('**').forEach((ped, i) => { const f = i % 2 ? N : R;
        limpo(ped, f).split(/( )/).forEach(t => { if (t === ' ') atual = null; else if (t) { if (!atual) out.push(atual = []); atual.push({ t, f }); } }); });
      return out;
    };
    const larg = (p, s) => p.reduce((a, q) => a + medir(q.f, q.t, s), 0);
    const quebrar = (ps, w, s, w1 = w) => {
      const esp = R.widthOfTextAtSize(' ', s), ls = [[]]; let u = 0;
      for (const p of ps) { const l = larg(p, s), lim = ls.length === 1 ? w1 : w;
        if (ls.at(-1).length && u + esp + l > lim) { ls.push([p]); u = l; } else { u += (ls.at(-1).length ? esp : 0) + l; ls.at(-1).push(p); } }
      return ls;
    };
    const linha = (l, x, yy, w, s, modo) => {
      let esp = R.widthOfTextAtSize(' ', s); const tot = l.reduce((a, p) => a + larg(p, s), 0);
      if (modo === 'c') x += (w - tot - esp * (l.length - 1)) / 2; else if (modo === 'j' && l.length > 1) esp = (w - tot) / (l.length - 1);
      for (const p of l) { for (const q of p) { pg.drawText(q.t, { x, y: yy, size: s, font: q.f, color: preto }); x += medir(q.f, q.t, s); } x += esp; }
    };
    const par = (x, { modo = 'j', rec = 0, ind = 0, s = F, depois = 8 } = {}) => {
      const w = LARG - rec, ls = quebrar(palavras(x), w, s, w - ind);
      ls.forEach((l, i) => {
        cabe(i === 0 && ls.length > 1 ? 2 * LH : LH);
        y -= LH; const k = i === 0 ? ind : 0;
        linha(l, M + rec + k, y + 3, w - k, s, modo === 'j' && i === ls.length - 1 ? 'e' : modo);
      });
      y -= depois;
    };
    const marca = (x, yy, on, t = 10, cor = preto) => {
      pg.drawRectangle({ x, y: yy, width: t, height: t, borderWidth: .9, borderColor: cor, color: on ? cor : rgb(1, 1, 1) });
      if (on) { const b = { thickness: 1.4, color: rgb(1, 1, 1) }; pg.drawLine({ start: { x: x + t * .2, y: yy + t * .5 }, end: { x: x + t * .42, y: yy + t * .25 }, ...b }); pg.drawLine({ start: { x: x + t * .42, y: yy + t * .25 }, end: { x: x + t * .82, y: yy + t * .76 }, ...b }); }
    };
    const centro = (t, x, w, yy, s, f, cor = preto) => {
      for (const l of quebrar([...limpo(t, f).split(' ')].map(t => [{ t, f }]), w, s)) {
        const tx = l.map(p => p[0].t).join(' '); pg.drawText(tx, { x: x + (w - medir(f, tx, s)) / 2, y: yy, size: s, font: f, color: cor }); yy -= s * 1.3;
      }
      return yy;
    };
    const assinatura = (parte, x, w, topo) => {
      const c = Core.carimbo(parte, d, cfg), r = Core.rotulo(parte, d, cfg); let yy = topo;
      if (c) {
        const nm = quebrar(limpo(c.nome.toLocaleUpperCase('pt-BR'), N).split(' ').map(t => [{ t, f: N }]), w - 34, 8.5);
        const ls = c.l.flatMap(t => quebrar(limpo(t, R).split(' ').map(t => [{ t, f: R }]), w - 34, 7.2));
        const alt = 22 + nm.length * 11 + ls.length * 9.4 + 3;
        pg.drawRectangle({ x, y: yy - alt, width: w, height: alt, borderWidth: .9, borderColor: azul, color: rgb(.965, .977, .992) });
        marca(x + 8, yy - 18, true, 11, azul);
        pg.drawText('ASSINADO ELETRONICAMENTE', { x: x + 26, y: yy - 15.5, size: 7.4, font: N, color: azul });
        let t = yy - 29; const pinta = (l, s, f, a) => { pg.drawText(l.map(p => p[0].t).join(' '), { x: x + 26, y: t, size: s, font: f, color: preto }); t -= a; };
        nm.forEach(l => pinta(l, 8.5, N, 11)); ls.forEach(l => pinta(l, 7.2, R, 9.4));
        yy -= alt + 14;
      } else { yy -= 50; pg.drawLine({ start: { x, y: yy }, end: { x: x + w, y: yy }, thickness: .8, color: preto }); yy -= 12; }
      yy = centro(r.nome, x, w, yy, 9.5, N); if (r.l) yy = centro(r.l, x, w, yy, 9.5, R);
      return centro(r.papel, x, w, yy, 9.5, N);
    };
    nova();
    for (const b of Core.contrato(d, cfg)) {
      if (b.t === 'title') { par(b.x, { modo: 'c', s: 12, depois: 14 }); }
      else if (b.t === 'h') { y -= 4; cabe(LH * 4); par(b.x, { modo: 'c', depois: 6 }); }
      else if (b.t === 'c') { if (b.bloco) { cabe(b.bloco === 2 ? 215 : 150, 52); y -= 14; } par(b.x, { modo: 'c', depois: b.bloco ? 16 : 10 }); }
      else if (b.t === 'li') { cabe(LH); pg.drawText(b.m, { x: M + 18, y: y - LH + 3, size: F, font: R, color: preto }); par(b.x, { rec: 36, depois: b.m === 'b)' ? 8 : 1 }); }
      else if (b.t === 'check') { cabe(LH * 3); marca(M + 2, y - LH + 2, b.on); par(b.x, { rec: 22, depois: 9 }); }
      else if (b.t === 'page') nova();
      else if (b.t === 'sig') {
        const w = 212, topo = y;
        y = b.partes.length === 2 ? Math.min(...b.partes.map((p, i) => assinatura(p, i ? A4[0] - M - w : M, w, topo))) : assinatura(b.partes[0], (A4[0] - w) / 2, w, topo);
        y -= 12;
      } else if (b.t === 'test') {
        cabe(80); y -= 46;
        b.nomes.forEach((n, i) => { const w = 212, x = i ? A4[0] - M - w : M; pg.drawLine({ start: { x, y }, end: { x: x + w, y }, thickness: .8, color: preto }); let yy = y - 12; if (n) yy = centro(n.toLocaleUpperCase('pt-BR'), x, w, yy, 9.5, R); centro(`${i + 1}ª TESTEMUNHA`, x, w, yy, 9.5, N); });
        y -= 40;
      } else par(b.x, { ind: b.ind ? 48 : 0 });
    }
    const pgs = doc.getPages();
    pgs.forEach((p, i) => {
      const t = `Contrato Administrativo nº ${d.numero || '____'}/${d.ano}` + (d.emitido ? `  |  Registro ${d.emitido.codigo}` : '') + `  |  Página ${i + 1} de ${pgs.length}`;
      p.drawText(t, { x: (A4[0] - R.widthOfTextAtSize(t, 7.5)) / 2, y: 34, size: 7.5, font: R, color: cinza });
    });
    return doc;
  }

  // Contrato + todos os anexos em um único PDF. `ler(id)` devolve o Blob do anexo.
  async function dossie(d, cfg, ler, aviso = () => {}) {
    const { PDFDocument, StandardFonts, rgb } = PDFLib;
    const doc = await contrato(d, cfg), N = await doc.embedFont(StandardFonts.HelveticaBold), falhas = [], ja = new Set();
    const lista = Core.documentos(d).filter(x => d.docs[x.k]?.length), total = lista.reduce((a, x) => a + d.docs[x.k].length, 0); let n = 0;
    for (const x of lista) for (const f of d.docs[x.k]) {
      aviso(++n, total);
      if (ja.has(f.id)) continue; ja.add(f.id); // arquivo único que serve a vários documentos entra uma vez
      const tarja = p => { const { width, height } = p.getSize(), t = limpo(x.t, N); p.drawRectangle({ x: 0, y: height - 22, width, height: 22, color: rgb(.92, .95, 1) }); p.drawText(t, { x: 14, y: height - 15, size: 9, font: N, color: rgb(.118, .306, .549) }); };
      try {
        const buf = await (await ler(f.id)).arrayBuffer();
        if (f.type === 'application/pdf') { const o = await PDFDocument.load(buf); for (const p of await doc.copyPages(o, o.getPageIndices())) { doc.addPage(p); } }
        else { const im = f.type === 'image/png' ? await doc.embedPng(buf) : await doc.embedJpg(buf), p = doc.addPage(A4), e = Math.min((A4[0] - 48) / im.width, (A4[1] - 80) / im.height, 1.5), w = im.width * e, h = im.height * e; p.drawImage(im, { x: (A4[0] - w) / 2, y: (A4[1] - 22 - h) / 2, width: w, height: h }); tarja(p); }
      } catch (e) { console.error(e); falhas.push(x.t); }
    }
    return { doc, falhas };
  }
  const blob = async doc => new Blob([await doc.save()], { type: 'application/pdf' });
  return { contrato, dossie, blob };
})();
