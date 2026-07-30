/**
 * Chiri Blog Builder
 * Zero-dependency static site generator.
 */

const fs = require('fs');
const path = require('path');

const POSTS_DIR = '_posts';
const TEMPLATES_DIR = '_templates';
const OUTPUT_DIR = 'posts';

function mdToHtml(md) {
  const lines = md.split('\n');
  const html = [];
  let inCode = false, codeBuf = [];
  let inBlockquote = false, quoteBuf = [];
  let inList = false, listType = null, listBuf = [];
  let inParagraph = false, paraBuf = [];

  function flushP() { if (paraBuf.length) { html.push('<p>' + inlineMd(paraBuf.join('\n')) + '</p>'); paraBuf = []; inParagraph = false; } }
  function flushQ() { if (quoteBuf.length) { html.push('<blockquote>\n' + quoteBuf.map(function(l) { return '  <p>' + inlineMd(l.replace(/^>\s?/, '')) + '</p>'; }).join('\n') + '\n</blockquote>'); quoteBuf = []; inBlockquote = false; } }
  function flushL() { if (listBuf.length) { var tag = listType === 'ol' ? 'ol' : 'ul'; html.push('<' + tag + '>\n' + listBuf.join('') + '</' + tag + '>'); listBuf = []; inList = false; listType = null; } }

  for (var i = 0; i < lines.length; i++) {
    var line = lines[i];
    if (line.startsWith('```')) {
      if (inCode) {
        var rl = codeBuf;
        while (rl.length > 0 && rl[rl.length - 1].trim() === '') rl.pop();
        var n = rl.length;
        var cid = 'cb-' + Math.random().toString(36).slice(2, 8);
        var pad = String(n).length;
        var lh = '';
        for (var li = 0; li < n; li++) {
          var num = String(li + 1).padStart(pad, ' ');
          var esc = escXml(rl[li] || '');
          lh += '<span class="code-line"><span class="line-num">' + num + '</span><span class="line-code">' + esc + '</span></span>\n';
        }
        html.push('<div class="code-block-wrap" data-lines="' + n + '">');
        html.push('  <div class="code-block-bar"><div class="code-dots"><span class="dot dot-red"></span><span class="dot dot-yellow"></span><span class="dot dot-green"></span></div><button class="copy-btn" data-target="' + cid + '">Copy</button></div>');
        html.push('  <div class="code-block-body">');
        html.push('    <pre><code id="' + cid + '" class="code-lines">' + lh + '</code></pre>');
        html.push('  </div>');
        if (n > 5) {
          html.push('  <div class="code-fade"></div>');
          html.push('  <button class="code-expand-btn">Show more ↓</button>');
        }
        html.push('</div>');
        codeBuf = []; inCode = false;
      } else { flushP(); flushQ(); flushL(); inCode = true; }
      continue;
    }
    if (inCode) { codeBuf.push(line); continue; }
    if (line.trim() === '') { flushP(); flushQ(); flushL(); continue; }

    var hm = line.match(/^(#{1,6})\s+(.+)/);
    if (hm) {
      flushP(); flushQ(); flushL();
      var lvl = hm[1].length, id = slugify(hm[2]);
      html.push('<' + 'h' + lvl + ' id="' + id + '">' + inlineMd(hm[2]) + '<' + '/h' + lvl + '>');
      continue;
    }
    if (/^---+\s*$/.test(line) || /^\*\*\*+\s*$/.test(line)) { flushP(); flushQ(); flushL(); html.push('<hr />'); continue; }
    if (line.startsWith('>')) { flushP(); if (inList) flushL(); inBlockquote = true; quoteBuf.push(line); continue; }
    if (inBlockquote) flushQ();

    var ulm = line.match(/^[-*+]\s+(.+)/), olm = line.match(/^\d+\.\s+(.+)/);
    if (ulm) { flushP(); if (inList && listType !== 'ul') flushL(); if (!inList) { inList = true; listType = 'ul'; } listBuf.push('    <li>' + inlineMd(ulm[1]) + '</li>\n'); continue; }
    if (olm) { flushP(); if (inList && listType !== 'ol') flushL(); if (!inList) { inList = true; listType = 'ol'; } listBuf.push('    <li>' + inlineMd(olm[1]) + '</li>\n'); continue; }
    if (inList) { var cu = line.match(/^[-*+]\s+(.+)/), co = line.match(/^\d+\.\s+(.+)/); if (!cu && !co) flushL(); }
    if (!inList && !inBlockquote) { inParagraph = true; paraBuf.push(line); }
  }
  flushP(); flushQ(); flushL();
  if (inCode) { html.push('<pre><code>' + escXml(codeBuf.join('\n')) + '</code></pre>'); }
  return html.join('\n');
}

function inlineMd(text) {
  text = text.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" />');
  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  text = text.replace(/`([^`]+)`/g, '<code>$1</code>');
  text = text.replace(/\n/g, '<br />');
  return text;
}

function escXml(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

function slugify(text) { return text.toLowerCase().replace(/[^\w一-鿿]+/g, '-').replace(/^-|-$/g, ''); }

function parseFm(raw) {
  // Normalize Windows line endings
  raw = raw.replace(/\r\n/g, '\n');
  var m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: raw.trim() };
  var y = m[1], bd = (m[2] || '').trim(), meta = {};
  y.split('\n').forEach(function(l) {
    var ma = l.match(/^(\w+):\s*(.+)$/);
    if (ma) {
      var v = ma[2].trim();
      if (v.startsWith('[') && v.endsWith(']')) { meta[ma[1]] = v.slice(1, -1).split(',').map(function(s) { return s.trim().replace(/['"]/g, ''); }); }
      else { meta[ma[1]] = v.replace(/['"]/g, ''); }
    }
  });
  return { meta: meta, body: bd };
}

function readTime(text) {
  var cn = (text.match(/[一-鿿]/g) || []).length;
  var en = (text.match(/[a-zA-Z]+/g) || []).length;
  return Math.max(1, Math.round(cn / 300 + en / 200));
}

function rTags(tags) { return tags.map(function(t) { return '<span class="tag">' + t.trim() + '</span>'; }).join(''); }

function extractH(body) {
  var tree = [], lines = body.split('\n'), cur = null;
  for (var i = 0; i < lines.length; i++) {
    var h2 = lines[i].match(/^##\s+(.+)/), h3 = lines[i].match(/^###\s+(.+)/);
    if (h2) { cur = { text: h2[1].trim(), id: slugify(h2[1]), children: [] }; tree.push(cur); }
    else if (h3 && cur) { cur.children.push({ text: h3[1].trim(), id: slugify(h3[1]) }); }
  }
  return tree;
}

// ---- Main ----

var files = fs.readdirSync(POSTS_DIR).filter(function(f) { return f.endsWith('.md'); });
if (files.length === 0) { console.log('No markdown files'); process.exit(0); }

var posts = [];
for (var i = 0; i < files.length; i++) {
  var file = files[i], raw = fs.readFileSync(path.join(POSTS_DIR, file), 'utf-8'), p = parseFm(raw);
  posts.push({ name: file.replace(/\.md$/i, ''), title: p.meta.title || file.replace(/\.md$/i, ''), date: p.meta.date || '0000-00-00', tags: p.meta.tags || [], body: p.body });
}
posts.sort(function(a, b) { return b.date.localeCompare(a.date); });

// 1. Generate article pages
var tmpl = fs.readFileSync(path.join(TEMPLATES_DIR, 'post.html'), 'utf-8');
if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });

for (var i = 0; i < posts.length; i++) {
  var post = posts[i];
  var rt = readTime(post.body);
  var fl = post.body.replace(/^# .+\n/, '');
  var excerpt = fl.replace(/>.*?\n/g, '').slice(0, 120).replace(/\n/g, ' ').trim() + '…';
  var content = mdToHtml(post.body);
  var th = post.tags.length > 0 ? '<span class="post-meta-sep">·</span> ' + rTags(post.tags) : '';
  var headings = extractH(post.body);
  var toc = '';
  if (headings.length > 0) {
    toc = '<ul class="sidebar-toc">\n';
    for (var h = 0; h < headings.length; h++) {
      var hk = headings[h].children.length > 0;
      toc += '    <li class="toc-h2' + (hk ? ' has-children' : '') + '"><a href="#' + headings[h].id + '">' + headings[h].text + '</a>';
      if (hk) {
        toc += '\n      <ul class="toc-children">\n';
        for (var c = 0; c < headings[h].children.length; c++) { toc += '        <li class="toc-h3"><a href="#' + headings[h].children[c].id + '">' + headings[h].children[c].text + '</a></li>\n'; }
        toc += '      </ul>\n';
      }
      toc += '    </li>\n';
    }
    toc += '  </ul>';
  }
  var html = tmpl.replace(/\{\{title\}\}/g, post.title).replace(/\{\{date\}\}/g, post.date).replace(/\{\{readTime\}\}/g, rt).replace(/\{\{excerpt\}\}/g, excerpt).replace(/\{\{content\}\}/g, content).replace(/\{\{tags_html\}\}/g, th).replace(/\{\{sidebar_toc\}\}/g, toc);
  fs.writeFileSync(path.join(OUTPUT_DIR, post.name + '.html'), html, 'utf-8');
  console.log('  OK posts/' + post.name + '.html');
}

// 2. Update index.html
var idx = fs.readFileSync('index.html', 'utf-8');
var plh = '';
for (var i = 0; i < posts.length; i++) {
  plh += '      <li class="post-item">\n        <a href="posts/' + posts[i].name + '.html" class="post-card">\n          <h3 class="post-title">' + posts[i].title + '</h3>\n        </a>\n      </li>\n';
}
var ls = '<ul class="post-list">', le = '</ul>';
var i1 = idx.indexOf(ls), i2 = idx.indexOf(le, i1);
if (i1 === -1 || i2 === -1) { console.log('ERROR: no post-list'); }
else { idx = idx.slice(0, i1 + ls.length) + '\n' + plh + '    ' + idx.slice(i2); fs.writeFileSync('index.html', idx, 'utf-8'); console.log('  OK index.html'); }

// 3. RSS
var fi = '';
for (var i = 0; i < posts.length; i++) {
  var ex = posts[i].body.replace(/^# .+\n/, '').replace(/>.*?\n/g, '').slice(0, 200).replace(/\n/g, ' ').trim();
  var d = new Date(posts[i].date + 'T00:00:00+08:00');
  fi += '    <item>\n      <title><![CDATA[' + posts[i].title + ']]></title>\n      <link>https://ether-blog-577p.vercel.app/posts/' + posts[i].name + '.html</link>\n      <guid>https://ether-blog-577p.vercel.app/posts/' + posts[i].name + '.html</guid>\n      <pubDate>' + d.toUTCString() + '</pubDate>\n      <description><![CDATA[' + escXml(ex) + ']]></description>\n    </item>\n';
}
var nd = new Date().toUTCString();
var feed = '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n  <channel>\n    <title>Ether</title>\n    <link>https://ether-blog-577p.vercel.app</link>\n    <description>Effortlessly share your thoughts in a calm &amp; dustless space.</description>\n    <language>zh-CN</language>\n    <lastBuildDate>' + nd + '</lastBuildDate>\n    <atom:link href="https://ether-blog-577p.vercel.app/feed.xml" rel="self" type="application/rss+xml"/>\n' + fi + '  </channel>\n</rss>';
fs.writeFileSync('feed.xml', feed, 'utf-8');
console.log('  OK feed.xml');
console.log('Done!');
