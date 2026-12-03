/* Página de produto da NEWLANY — /p/nome-do-produto?i=ID
   Devolve o index.html do site com as tags Open Graph do produto (foto, nome, preço).
   É isso que faz o WhatsApp mostrar o cartão com foto quando o link é colado na conversa.
   Funciona na Vercel (pasta api/ + rewrite no vercel.json). */
const fs = require('fs');
const path = require('path');

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const slugify = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'relogio';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const preco = (n) => 'R$ ' + Number(n).toFixed(2).replace('.', ',');

async function arquivo(nome, origin) {
  try { return fs.readFileSync(path.join(process.cwd(), nome), 'utf8'); } catch (e) { /* tenta pela rede */ }
  const r = await fetch(origin + '/' + nome);
  if (!r.ok) throw new Error('Arquivo não encontrado: ' + nome);
  return r.text();
}

module.exports = async (req, res) => {
  const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0];
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const origin = `${proto}://${host}`;
  try {
    const q = new URL(req.url, origin).searchParams;
    const id = q.get('i') || '';
    const slug = slugify(decodeURIComponent(q.get('slug') || ''));

    const cfg = await arquivo('config.js', origin);
    const url = /url:\s*"([^"]+)"/.exec(cfg)?.[1];
    const key = /key:\s*"([^"]+)"/.exec(cfg)?.[1];
    if (!url || !key) throw new Error('config.js sem url/key');

    const campos = 'id,nome,marca,descricao,preco,foto_url,estoque';
    const filtro = UUID.test(id) ? `&id=eq.${id}` : '';
    const r = await fetch(`${url}/rest/v1/produtos?select=${campos}&ativo=eq.true${filtro}`, {
      headers: { apikey: key, Authorization: 'Bearer ' + key },
    });
    if (!r.ok) throw new Error('Supabase ' + r.status);
    const lista = await r.json();
    const p = filtro ? lista[0] : lista.find((x) => slugify(x.nome) === slug);

    if (!p) { res.writeHead(302, { Location: '/#catalogo' }); return res.end(); }

    let html = await arquivo('index.html', origin);

    const foto = p.foto_url
      ? (/^https?:\/\//i.test(p.foto_url) ? p.foto_url : `${origin}/${encodeURI(p.foto_url.replace(/^\//, ''))}`)
      : `${origin}/images/logo.jpg`;
    const titulo = p.nome;
    const desc = `${p.preco != null ? preco(p.preco) : (p.marca || 'Relógio')} · NEWLANY RELÓGIOS`;
    const pagina = `${origin}/p/${slugify(p.nome)}?i=${p.id}`;

    const og = [
      `<meta property="og:type" content="product">`,
      `<meta property="og:site_name" content="NEWLANY RELÓGIOS">`,
      `<meta property="og:title" content="${esc(titulo)}">`,
      `<meta property="og:description" content="${esc(desc)}">`,
      `<meta property="og:image" content="${esc(foto)}">`,
      `<meta property="og:image:alt" content="Relógio ${esc(p.nome)}">`,
      `<meta property="og:url" content="${esc(pagina)}">`,
      p.preco != null ? `<meta property="product:price:amount" content="${Number(p.preco).toFixed(2)}">` : '',
      p.preco != null ? `<meta property="product:price:currency" content="BRL">` : '',
      `<meta name="twitter:card" content="summary_large_image">`,
    ].filter(Boolean).join('\n');

    html = html
      .replace('<head>', () => '<head>\n<base href="/">')
      .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(p.nome)} — NEWLANY RELÓGIOS</title>`)
      .replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${esc(p.descricao || desc)}">`)
      .replace('</head>', () => og + '\n</head>');

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    res.statusCode = 200;
    res.end(html);
  } catch (e) {
    // Qualquer falha: manda o cliente para o catálogo em vez de mostrar erro
    res.writeHead(302, { Location: '/#catalogo' });
    res.end();
  }
};
