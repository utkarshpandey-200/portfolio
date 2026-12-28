// Builds the agent-readable files from the JD, WORK and TESTI arrays in index.html.
// Run after editing any of them:  node tools/build-agent-files.mjs
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';

const root = new URL('../', import.meta.url);
const SITE = 'https://pandeyutkarsh.com/';
const CONTACT = `${SITE}#hello`;
const LINKEDIN = 'https://www.linkedin.com/in/utkarsh-pandey20/';
const src = readFileSync(new URL('index.html', root), 'utf8');
const RESUME = src.match(/id="cv"[^>]*?href="([^"]+)"/)[1];
const put = (path, text) => { writeFileSync(new URL(path, root), text.trimEnd() + '\n'); console.log('wrote', path); };

function array(name) {
  const m = src.match(new RegExp(`var ${name} = (\\[[\\s\\S]*?\\n  \\]);`));
  if (!m) throw new Error(`${name} array not found in index.html`);
  return runInNewContext(m[1]);
}
const entities = { amp: '&', ndash: '–', mdash: '—', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', middot: '·', nbsp: ' ', lt: '<', gt: '>', quot: '"' };
const decode = (s) => s.replace(/&(\w+);/g, (all, k) => {
  if (!(k in entities)) throw new Error(`Unknown entity ${all}: add it to the entities map`);
  return entities[k];
});
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plain = (h) => decode(h.replace(/<[^>]+>/g, '')).trim();
const md = (h) => decode(h
  .replace(/<a [^>]*?href="([^"]+)"[^>]*>(.*?)<\/a>/g, '[$2]($1)')
  .replace(/<\/?b>/g, '**')
  .replace(/<li>/g, '- ').replace(/<\/li>/g, '\n')
  .replace(/<ul>/g, '\n').replace(/<\/ul>/g, '\n')
  .replace(/<p>/g, '').replace(/<\/p>/g, '\n\n')
  .replace(/<[^>]+>/g, '')).replace(/\n{3,}/g, '\n\n').trim();

const jobs = array('JD').map((j) => ({
  company: plain(j.co), role: plain(j.role), place: plain(j.place), dates: plain(j.when),
  summary: plain(j.text), results: j.stats.map(([n, l]) => `${plain(n)} ${plain(l)}`)
}));
const work = array('WORK').map((w) => ({
  slug: plain(w.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
  name: plain(w.name), headline: plain(w.head), summary: plain(w.pitch),
  results: w.res.map(([n, l]) => `${plain(n)} ${plain(l)}`),
  objective: md(w.obj), audience: md(w.aud), strategy: md(w.str), html: w
}));
const quotes = array('TESTI').map((t) => ({ name: t.name, linkedin: t.li, quote: t.q }));
const now = jobs.at(-1);
const INTRO = 'Growth marketer in India with nine years across brand, performance and lifecycle marketing.';
const CURRENT = `${now.role} at ${now.company}, ${now.place}`;

// ---------- Markdown ----------
const jobMd = [...jobs].reverse().map((j) => `### ${j.role}, ${j.company}\n\n${j.place} · ${j.dates}\n\n${j.summary}\n\n${j.results.map((r) => `- ${r}`).join('\n')}`).join('\n\n');
const contactMd = `- LinkedIn: ${LINKEDIN}\n- Email: use the Mail link in the homepage contact section, ${CONTACT}\n- Resume: ${RESUME}`;

put('index.md', `# Utkarsh Pandey

> ${INTRO} Currently ${CURRENT}.

## Selected work

${work.map((w) => `- [${w.name}](${SITE}work/#${w.slug}): ${w.summary}`).join('\n')}

## Experience

${jobMd}

## What people say

${quotes.map((q) => `> ${q.quote}\n>\n> [${q.name}](${q.linkedin})`).join('\n\n')}

## Contact

${contactMd}

## More

- [About](${SITE}about/)
- [Case studies](${SITE}work/)
- [Contact](${SITE}contact/)
- [Terms and privacy](${SITE}terms/)`);

put('about/index.md', `# About Utkarsh Pandey

${INTRO} Currently ${CURRENT}.

It started with student activation projects across Poland and Georgia. Since then I've built growth engines that keep brands seen and pipelines full.

## Experience

${jobMd}`);

put('work/index.md', `# Case studies

${work.map((w) => `## ${w.name}

**${w.headline}**

${w.summary}

### Results

${w.results.map((r) => `- ${r}`).join('\n')}

### Objective

${w.objective}

### Audience

${w.audience}

### Strategy

${w.strategy}`).join('\n\n')}`);

put('contact/index.md', `# Contact Utkarsh Pandey\n\nRoles, projects, or just hi.\n\n${contactMd}`);

const TERMS = [
  ['Who runs this site', `This is the personal portfolio of Utkarsh Pandey. For questions about it, use the [contact page](${SITE}contact/).`],
  ['Using the content', 'You are welcome to read, link to and quote this site with credit. Company names, logos and campaign material belong to their owners and appear here to describe past work. Please ask before reusing photos or testimonials.'],
  ['Accuracy', 'Figures describe results at the time of each project. The site is provided for information, as it is, and is not professional advice.'],
  ['What the site stores', 'There are no accounts or contact forms. Your theme, music and sound choices are saved in your own browser (local storage).'],
  ['Third parties', 'The homepage loads fonts from Google Fonts, a script from jsDelivr and a music player from YouTube (youtube-nocookie.com). The other pages load fonts from Google Fonts. These services and the site\'s host receive standard request data such as your IP address.']
];
put('terms/index.md', `# Terms and privacy\n\n${TERMS.map(([h, t]) => `## ${h}\n\n${t}`).join('\n\n')}`);

put('llms.txt', `# Utkarsh Pandey

> Personal portfolio. ${INTRO} Currently ${CURRENT}.

Every page below also has a Markdown version: send \`Accept: text/markdown\`, or use the links here.

## Pages

- [Home](${SITE}index.md): overview, experience, selected work and testimonials
- [About](${SITE}about/index.md): background and full work history
- [Case studies](${SITE}work/index.md): ${work.map((w) => w.name).join(', ')}
- [Contact](${SITE}contact/index.md): LinkedIn, email and resume
- [Terms and privacy](${SITE}terms/index.md): content use and data

## Tools

- [MCP server](${SITE}mcp): read-only, no sign-in, Streamable HTTP
- [MCP server card](${SITE}.well-known/mcp/server-card.json): connection details`);

// ---------- data shared by the MCP server (mcp.php) and the WebMCP tools (assets/webmcp.js) ----------
put('assets/agent-data.json', JSON.stringify({
  profile: { name: 'Utkarsh Pandey', summary: INTRO, current: CURRENT, url: SITE, experience: [...jobs].reverse() },
  contact: { linkedin: LINKEDIN, contactSection: CONTACT, resume: RESUME },
  caseStudies: work.map(({ html, ...w }) => ({ ...w, url: `${SITE}work/#${w.slug}` }))
}, null, 2));

// ---------- structured data ----------
const personRef = { '@id': `${SITE}#person` };
const siteRef = { '@id': `${SITE}#website` };
const person = {
  '@type': 'Person', '@id': `${SITE}#person`, name: 'Utkarsh Pandey', url: SITE,
  image: `${SITE}assets/gallery/desert-quad.jpg`, jobTitle: now.role, description: INTRO,
  worksFor: { '@id': `${SITE}#employer` }, sameAs: [LINKEDIN],
  knowsAbout: ['Growth marketing', 'Influencer marketing', 'Referral programs', 'Event marketing', 'Brand marketing', 'Lifecycle marketing']
};
const employer = { '@type': 'Organization', '@id': `${SITE}#employer`, name: 'Corridor Platforms', url: 'https://www.corridorplatforms.com/', logo: `${SITE}assets/logos/corridor.png` };
if (now.company !== employer.name) throw new Error('Current employer changed: update the employer node');
const website = { '@type': 'WebSite', '@id': siteRef['@id'], url: SITE, name: 'Utkarsh Pandey', inLanguage: 'en', publisher: personRef };
const ld = (graph) => `<script type="application/ld+json">\n${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 1).replace(/</g, '\\u003c')}\n</script>`;

const homeLd = ld([website,
  { '@type': 'ProfilePage', '@id': `${SITE}#page`, url: SITE, name: 'Utkarsh Pandey', isPartOf: siteRef, mainEntity: personRef },
  person, employer,
  { '@type': 'ItemList', name: 'Selected work', itemListElement: work.map((w, i) => ({ '@type': 'ListItem', position: i + 1, name: w.name, url: `${SITE}work/#${w.slug}` })) }]);
const START = '<!-- agent:jsonld (generated by tools/build-agent-files.mjs) -->', END = '<!-- /agent:jsonld -->';
const a = src.indexOf(START), b = src.indexOf(END);
if (a < 0 || b < a) throw new Error('agent:jsonld markers missing from index.html');
put('index.html', src.slice(0, a) + START + '\n' + homeLd + '\n' + src.slice(b));

// ---------- HTML pages ----------
const inline = (s) => esc(s).replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
const jobHtml = [...jobs].reverse().map((j) => `<article>
  <h3>${esc(j.role)}, ${esc(j.company)}</h3>
  <p class="meta">${esc(j.place)} &middot; ${esc(j.dates)}</p>
  <p>${esc(j.summary)}</p>
  <ul>${j.results.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
</article>`).join('\n');

function page(dir, type, title, description, body, extra = {}) {
  const url = `${SITE}${dir}/`;
  const links = [['about', 'About'], ['work', 'Case studies'], ['contact', 'Contact'], ['terms', 'Terms and privacy']];
  put(`${dir}/index.html`, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | Utkarsh Pandey</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<link rel="alternate" type="text/markdown" href="${url}index.md">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,600;12..96,800&display=swap">
<link rel="stylesheet" href="../assets/page.css">
<script>try { var t = localStorage.getItem('theme'); } catch (e) {} document.documentElement.dataset.theme = t || (matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day');</script>
${ld([{ '@type': type, '@id': `${url}#page`, url, name: title, description, isPartOf: siteRef, ...extra }, website, person, employer])}
</head>
<body>
<header><a class="name" href="../">Utkarsh Pandey</a></header>
<main>
<h1>${esc(title)}</h1>
${body}
</main>
<footer><nav aria-label="Site pages"><a href="../">Home</a>${links.map(([d, l]) => `<a href="../${d}/"${d === dir ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav></footer>
<script src="../assets/webmcp.js" defer></script>
</body>
</html>`);
}

page('about', 'AboutPage', 'About', `${INTRO} Currently ${CURRENT}.`, `<p class="lead">${esc(INTRO)} Currently ${esc(CURRENT)}.</p>
<p>It started with student activation projects across Poland and Georgia. Since then I've built growth engines that keep brands seen and pipelines full.</p>
<h2>Experience</h2>
${jobHtml}`, { mainEntity: personRef });

page('work', 'CollectionPage', 'Case studies', `${work.length} campaigns by Utkarsh Pandey, with goals, audience, strategy and results.`,
  `<ul class="toc">${work.map((w) => `<li><a href="#${w.slug}">${esc(w.name)}</a></li>`).join('')}</ul>
${work.map((w) => `<article id="${w.slug}">
<h2>${esc(w.name)}</h2>
<p class="lead">${esc(w.headline)}</p>
<p>${esc(w.summary)}</p>
<h3>Results</h3>
<ul>${w.results.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
<h3>Objective</h3>
${w.html.obj}
<h3>Audience</h3>
${w.html.aud}
<h3>Strategy</h3>
${w.html.str}
</article>`).join('\n')}`,
  { hasPart: work.map((w) => ({ '@type': 'Article', '@id': `${SITE}work/#${w.slug}`, url: `${SITE}work/#${w.slug}`, headline: w.headline, about: w.name, description: w.summary, author: personRef })) });

page('contact', 'ContactPage', 'Contact', 'How to reach Utkarsh Pandey: LinkedIn, email and resume.', `<p class="lead">Roles, projects, or just hi.</p>
<ul>
<li>LinkedIn: <a href="${LINKEDIN}">utkarsh-pandey20</a></li>
<li>Email: <a href="../#hello">use the Mail key on the homepage</a></li>
<li>Resume: <a href="${esc(RESUME)}">view on Google Drive</a></li>
</ul>`, { mainEntity: personRef });

page('terms', 'WebPage', 'Terms and privacy', 'How content on this site may be used, what it stores and which third parties it loads.',
  TERMS.map(([h, t]) => `<h2>${esc(h)}</h2>\n<p>${inline(t)}</p>`).join('\n'));

// <lastmod> per URL: the date that page's content last actually changed. Each page (its .html and .md) is hashed and the
// hash is kept in tools/lastmod.json; the date only moves forward when the hash changes, so unchanged pages keep their date.
// The first time a page is seen its date comes from its last git commit (or the file's modified time).
const PAGES = ['', 'about/', 'work/', 'contact/', 'terms/'];
const stateUrl = new URL('tools/lastmod.json', root);
const state = existsSync(stateUrl) ? JSON.parse(readFileSync(stateUrl, 'utf8')) : {};
const day = (d) => d.toISOString().slice(0, 10);
const firstSeen = (files) => {
  try {
    const iso = execFileSync('git', ['log', '-1', '--format=%cI', '--', ...files], { cwd: root, encoding: 'utf8' }).trim();
    if (iso) return iso.slice(0, 10);
  } catch (e) { /* not a git checkout */ }
  return day(new Date(Math.max(...files.map((f) => statSync(new URL(f, root)).mtimeMs))));
};
const lastmod = Object.fromEntries(PAGES.map((p) => {
  const files = [`${p}index.html`, `${p}index.md`];
  const hash = createHash('sha256').update(files.map((f) => readFileSync(new URL(f, root))).join('\u0000')).digest('hex');
  const prev = state[p || '/'];
  if (!prev) state[p || '/'] = { hash, lastmod: firstSeen(files) };
  else if (prev.hash !== hash) state[p || '/'] = { hash, lastmod: day(new Date()) };
  return [p, state[p || '/'].lastmod];
}));
writeFileSync(stateUrl, JSON.stringify(state, null, 2) + '\n');

put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PAGES.map((p) => `  <url><loc>${SITE}${p}</loc><lastmod>${lastmod[p]}</lastmod></url>`).join('\n')}
</urlset>`);
