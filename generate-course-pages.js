// generate-course-pages.js
// Builds one SEO-ready page per course from data/courses.json into /courses/<id>.html,
// refreshes the course URLs in sitemap.xml and rewrites llms.txt.
// All content is pre-rendered into the HTML (no JavaScript needed to read it).
// Run: node generate-course-pages.js

const fs = require('fs');
const path = require('path');

const SITE = {
  domain: 'https://diithisar.com',
  name: 'DIIT — Drishti Institute of Information Technology',
  shortName: 'DIIT Hisar',
  phone: '+919817738058',
  phoneDisplay: '98177-38058',
  wa: '919817738058',
  email: 'diithisar@gmail.com',
  address: {
    street: 'Between Camp Chowk & Matka Chowk, Behind IDBI Bank',
    locality: 'Hisar',
    region: 'Haryana',
    country: 'IN'
  },
  maps: 'https://www.google.com/maps?cid=2531538996595029837',
  hours: 'Mon–Sat · 8 AM – 6 PM',
  openingHours: 'Mo-Sa 08:00-18:00',
  ogImage: 'https://diithisar.com/assets/images/lab-1.jpg'
};

const NEARBY_AREAS = ['Hisar', 'Hisar Cantt', 'Balsamand', 'Mirzapur', 'Khedar', 'Agroha', 'Mangali', 'Nalwa', 'Sisai', 'Adampur', 'Hansi', 'Uklana', 'Barwala', 'Bhuna', 'Narnaund'];

const GROUPS = {
  'nielit': { label: 'NIELIT Accredited', anchor: 'nielit', kind: 'NIELIT computer course' },
  'nielit-advanced': { label: 'NIELIT · NSQF', anchor: 'nielit-advanced', kind: 'NIELIT NSQF course' },
  'ai': { label: 'AI Skill Course', anchor: 'ai', kind: 'AI course' },
  'tally': { label: 'Vocational · Tally', anchor: 'tally', kind: 'Tally course' },
  'programming': { label: 'Programming', anchor: 'programming', kind: 'programming course' }
};

const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'data/courses.json'), 'utf8'));
const courses = data.courses;
const byId = Object.fromEntries(courses.map(c => [c.id, c]));

// === Helpers ===
function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function rupees(n) { return '₹' + Number(n).toLocaleString('en-IN'); }
function pageUrl(c) { return `${SITE.domain}/courses/${c.id}.html`; }
function waLink(c) {
  return `https://wa.me/${SITE.wa}?text=${encodeURIComponent(`Hi DIIT, I want details of the ${c.short} course.`)}`;
}
function trimTo(s, max) {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,.;:]$/, '') + '…';
}
function feeSentence(c) {
  if (c.feeNow) {
    return `The ${c.short} course fee at DIIT Hisar is ${rupees(c.feeNow)}` +
      (c.feeWas ? ` (regular fee ${rupees(c.feeWas)})` : '') +
      '. Most courses can be paid in easy installments.';
  }
  return `Fees depend on the batch. Call ${SITE.phoneDisplay} or message us on WhatsApp for the current ${c.short} fee and installment options.`;
}
function isNielit(c) { return c.group === 'nielit' || c.group === 'nielit-advanced'; }

function faqsFor(c) {
  const list = [
    { q: `What is the duration of the ${c.short} course?`,
      a: `The ${c.short} course at DIIT Hisar runs for ${c.duration}${c.hours && !/Hours/.test(c.duration) ? ` (${c.hours} hours)` : ''}. Classes are in person at our Hisar campus, ${SITE.hours}.` },
    { q: `What is the fee for ${c.short} in Hisar?`, a: feeSentence(c) },
    { q: `Who can join ${c.short}?`, a: `Eligibility: ${c.eligibility}.` },
    { q: `Which certificate will I get after ${c.short}?`,
      a: isNielit(c)
        ? `You get the ${c.certificate} after clearing NIELIT's assessment. DIIT is a NIELIT-accredited centre in Hisar.`
        : `You get a ${c.certificate} after completing the course and its final assessment.` },
    ...c.faqs,
    { q: `Where is DIIT and how do I enrol in ${c.short}?`,
      a: `DIIT is ${SITE.address.street}, ${SITE.address.locality}, ${SITE.address.region}. Call ${SITE.phoneDisplay}, message us on WhatsApp or visit the campus, and we will tell you the next batch start date.` }
  ];
  return list;
}

function courseSchema(c) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: c.name,
    alternateName: c.short,
    description: c.tagline,
    url: pageUrl(c),
    provider: {
      '@type': 'EducationalOrganization',
      name: SITE.name,
      url: SITE.domain + '/',
      telephone: SITE.phone,
      address: {
        '@type': 'PostalAddress',
        streetAddress: SITE.address.street,
        addressLocality: SITE.address.locality,
        addressRegion: SITE.address.region,
        addressCountry: SITE.address.country
      }
    },
    educationalCredentialAwarded: c.certificate,
    coursePrerequisites: c.eligibility,
    teaches: c.curriculum,
    inLanguage: ['en', 'hi'],
    hasCourseInstance: {
      '@type': 'CourseInstance',
      courseMode: 'Onsite',
      ...(c.hours ? { courseWorkload: `PT${c.hours}H` } : {}),
      location: {
        '@type': 'Place',
        name: SITE.shortName,
        address: {
          '@type': 'PostalAddress',
          streetAddress: SITE.address.street,
          addressLocality: SITE.address.locality,
          addressRegion: SITE.address.region,
          addressCountry: SITE.address.country
        }
      }
    }
  };
  if (c.feeNow) {
    schema.offers = {
      '@type': 'Offer',
      category: 'Paid',
      price: c.feeNow,
      priceCurrency: 'INR',
      url: pageUrl(c)
    };
  }
  return schema;
}

function breadcrumbSchema(c) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE.domain + '/' },
      { '@type': 'ListItem', position: 2, name: 'Courses Offered', item: `${SITE.domain}/courses.html` },
      { '@type': 'ListItem', position: 3, name: c.short, item: pageUrl(c) }
    ]
  };
}

function faqSchema(faqs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
  };
}

const ICON_PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 12-9 12s-9-5-9-12a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>';
const ICON_CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
const ICON_PHONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3-8.6A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.7 2z"/></svg>';
const ICON_WA = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15l-1.3 4.7 4.8-1.3A10 10 0 1 0 12 2zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-2.8.7.8-2.7-.2-.3A8 8 0 1 1 12 20zm4.4-6c-.2-.1-1.4-.7-1.6-.8s-.4-.1-.5.1-.6.8-.8 1-.3.2-.5.1a6.5 6.5 0 0 1-3.2-2.8c-.2-.4.2-.4.6-1.2.1-.2 0-.3 0-.5s-.5-1.3-.7-1.7-.4-.4-.5-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-1 2.2A5.3 5.3 0 0 0 8 12.6c1.4 2 2.4 2.6 4 3.2 1.4.5 1.7.4 2 .4s1.4-.6 1.6-1.1.2-1 .1-1.1z"/></svg>';
const ICON_IG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>';

function feeBlock(c) {
  if (c.feeNow) {
    return `<div class="cd-fee"><span class="now">${rupees(c.feeNow)}</span>${c.feeWas ? `<span class="was">${rupees(c.feeWas)}</span>` : ''}</div>`;
  }
  return '<div class="cd-fee"><span class="tbd">Contact for fees</span></div>';
}

function relatedCard(r) {
  return `<div class="card"><div class="card-pad course-card">
        <div class="cc-top"><h3><a class="cc-name-link" href="${r.id}.html">${esc(r.short)}</a></h3><span class="badge ${r.badge === 'New' ? 'badge-amber' : 'badge-teal'}">${esc(r.badge)}</span></div>
        <p class="cc-desc">${esc(r.tagline)}</p>
        <div class="cc-meta"><span class="m">${esc(r.duration)}</span><span class="m">${esc(r.level)}</span></div>
        ${r.feeNow ? `<div class="cc-fee"><span class="now">${rupees(r.feeNow)}</span>${r.feeWas ? `<span class="was">${rupees(r.feeWas)}</span>` : ''}</div>` : `<div class="cc-fee"><span class="tbd">Contact for fees</span></div>`}
        <a class="cc-link" href="${r.id}.html">View ${esc(r.short)} details →</a>
      </div></div>`;
}

// === Page template ===
function template(c) {
  const g = GROUPS[c.group];
  const url = pageUrl(c);
  const title = `${c.short} Course in Hisar: Fees, Syllabus & Duration | DIIT`;
  const feeShort = c.feeNow ? `fee ${rupees(c.feeNow)}` : 'call for fees';
  const description = trimTo(`${c.short} course at DIIT Hisar, a NIELIT-accredited institute. ${c.duration}, ${feeShort}. ${c.tagline} Call ${SITE.phoneDisplay}.`, 160);
  const keywords = [
    `${c.short} course Hisar`, `${c.short} course fees`, `${c.short} syllabus`, `${c.short} duration`,
    `${c.short} eligibility`, `${c.name}`, `${g.kind} Hisar`, `${c.short} institute Hisar`,
    ...(isNielit(c) ? [`NIELIT ${c.short}`, 'NIELIT accredited centre Hisar'] : []),
    ...NEARBY_AREAS.slice(1, 7).map(a => `computer course ${a}`),
    'DIIT Hisar', 'computer institute Hisar'
  ].join(', ');
  const faqs = faqsFor(c);
  const related = (c.related || []).map(id => byId[id]).filter(Boolean);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="keywords" content="${esc(keywords)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(SITE.shortName)}">
<meta property="og:locale" content="en_IN">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE.ogImage}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${SITE.ogImage}">
<link rel="icon" type="image/png" href="../assets/logos/diit.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700&family=Inter:wght@400;500;600;700&family=Mukta:wght@400;600;700&family=Space+Grotesk:wght@500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../assets/css/styles.css">
<script type="application/ld+json">${JSON.stringify(courseSchema(c))}</script>
<script type="application/ld+json">${JSON.stringify(breadcrumbSchema(c))}</script>
<script type="application/ld+json">${JSON.stringify(faqSchema(faqs))}</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>

<div class="topbar">
  <div class="wrap">
    <div class="tb-left">
      <span>${ICON_PIN} <a href="${SITE.maps}" target="_blank" rel="noopener">Between Camp Chowk &amp; Matka Chowk, Behind IDBI Bank, Hisar</a></span>
      <span>${ICON_CLOCK} ${SITE.hours}</span>
    </div>
    <div class="tb-right">
      <a href="tel:${SITE.phone}">${ICON_PHONE} ${SITE.phoneDisplay}</a>
      <a href="mailto:${SITE.email}">${SITE.email}</a>
    </div>
  </div>
</div>

<header class="site-header">
  <nav class="nav" aria-label="Primary">
    <a class="brand" href="../index.html" aria-label="DIIT home">
      <img src="../assets/logos/diit.png" alt="DIIT Hisar — Computer Education &amp; Training logo" class="logo-diit">
      <span class="bsep"></span>
      <img src="../assets/logos/nielit.png" alt="NIELIT accredited — National Institute of Electronics &amp; IT" class="logo-nielit">
    </a>
    <button class="nav-toggle" aria-label="Toggle menu" aria-expanded="false"><span></span><span></span><span></span></button>
    <ul class="nav-links">
      <li><a href="../index.html">Home</a></li>
      <li><a href="../about.html">About Us</a></li>
      <li><a href="../courses.html" class="active">Courses Offered</a></li>
      <li><a href="../gallery.html">Gallery</a></li>
      <li><a href="../blogs.html">Blogs</a></li>
      <li class="has-drop">
        <button class="drop-toggle" aria-expanded="false" aria-haspopup="true">Student Section <svg class="caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg></button>
        <ul class="drop-menu">
          <li><a href="../internship.html">Internship</a></li>
          <li><a href="../verify.html">Certificate Verification</a></li>
        </ul>
      </li>
      <li><a href="../contact.html">Contact Us</a></li>
      <li><a href="../contact.html#enquire" class="nav-cta">Enquire Now</a></li>
    </ul>
  </nav>
</header>

<main id="main">

<section class="page-hero cd-hero">
  <div class="wrap">
    <div class="breadcrumb"><a href="../index.html">Home</a> / <a href="../courses.html">Courses Offered</a> / <a href="../courses.html#${g.anchor}">${esc(g.label)}</a> / ${esc(c.short)}</div>
    <span class="kicker">${esc(g.label)}${c.nsqf ? ` · Level ${esc(c.nsqf)}` : ''}</span>
    <h1>${esc(c.name)}</h1>
    <p>${esc(c.tagline)}</p>
    <div class="cd-meta">
      <div><small>Duration</small><b>${esc(c.duration)}</b></div>
      <div><small>Level</small><b>${esc(c.level)}</b></div>
      <div><small>Course fee</small><b>${c.feeNow ? rupees(c.feeNow) : 'Contact us'}</b></div>
      <div><small>Certificate</small><b>${isNielit(c) ? 'NIELIT' : 'DIIT'}</b></div>
    </div>
    <div class="cd-actions">
      <a class="btn btn-cta" href="${waLink(c)}" target="_blank" rel="noopener">${ICON_WA.replace('<svg ', '<svg width="18" height="18" ')} Enquire on WhatsApp</a>
      <a class="btn btn-ghost-light" href="tel:${SITE.phone}">Call ${SITE.phoneDisplay}</a>
    </div>
  </div>
</section>

<section>
  <div class="wrap cd-layout">
    <div class="cd-main">
      <h2>About this course</h2>
      <p>${esc(c.about)}</p>

      <h2>What you will learn</h2>
      <ol class="cd-list">
        ${c.curriculum.map(item => `<li>${esc(item)}</li>`).join('\n        ')}
      </ol>

      <h2>Career outcomes</h2>
      <ul class="cd-outcomes">
        ${c.outcomes.map(o => `<li>${esc(o)}</li>`).join('\n        ')}
      </ul>

      <h2>Eligibility and certificate</h2>
      <div class="cd-facts">
        <div><small>Who can join</small><p>${esc(c.eligibility)}</p></div>
        <div><small>Certificate</small><p>${esc(c.certificate)}</p></div>
        <div><small>Mode</small><p>In person, at our Hisar campus, with hands-on lab practice</p></div>
        ${c.hours ? `<div><small>Total hours</small><p>${c.hours} hours</p></div>` : ''}
      </div>

      <h2>Frequently asked questions</h2>
      <div class="faq cd-faq">
        ${faqs.map(f => `<details><summary>${esc(f.q)}</summary><div class="faq-a">${esc(f.a)}</div></details>`).join('\n        ')}
      </div>
    </div>

    <aside class="cd-side">
      <div class="cd-card">
        <span class="badge ${c.badge === 'New' ? 'badge-amber' : 'badge-teal'}">${esc(c.badge)}</span>
        <p class="cd-highlight">${esc(c.highlight)}</p>
        ${feeBlock(c)}
        <ul class="cd-quick">
          <li><span>Duration</span><b>${esc(c.duration)}</b></li>
          <li><span>Level</span><b>${esc(c.level)}</b></li>
          <li><span>Classes</span><b>${SITE.hours}</b></li>
        </ul>
        <a class="btn btn-primary cd-btn" href="${waLink(c)}" target="_blank" rel="noopener">${ICON_WA.replace('<svg ', '<svg width="18" height="18" ')} Chat on WhatsApp</a>
        <a class="btn btn-ghost cd-btn" href="tel:${SITE.phone}">Call ${SITE.phoneDisplay}</a>
        <div class="cd-areas"><b>Serving students from</b>${NEARBY_AREAS.join(' · ')}</div>
      </div>
    </aside>
  </div>
</section>

${related.length ? `<section class="bg-paper">
  <div class="wrap">
    <div class="section-head">
      <span class="kicker">Related courses</span>
      <h2>Students who join ${esc(c.short)} also look at</h2>
    </div>
    <div class="grid grid-3">
      ${related.map(relatedCard).join('\n      ')}
    </div>
    <p class="cd-all"><a href="../courses.html">See all ${courses.length} courses at DIIT →</a></p>
  </div>
</section>` : ''}

<section>
  <div class="wrap">
    <div class="cta-banner">
      <h2>Ready to join ${esc(c.short)}?</h2>
      <p>Ask us about fees, batch timings and the next start date. Free counselling for students from Hisar and nearby towns and villages.</p>
      <a href="${waLink(c)}" class="btn btn-ghost-light" target="_blank" rel="noopener">Chat on WhatsApp →</a>
    </div>
  </div>
</section>

</main>

<footer class="site-footer">
  <div class="wrap">
    <div class="footer-top">
      <div class="footer-brand">
        <img src="../assets/logos/diit.png" alt="DIIT logo">
        <p>Drishti Institute of Information Technology — a NIELIT-accredited computer education &amp; training centre in Hisar, run by a society educating since 2001.</p>
        <div class="footer-social">
          <a href="https://www.instagram.com/diit.india/" aria-label="Instagram" target="_blank" rel="noopener">${ICON_IG}</a>
          <a href="https://wa.me/${SITE.wa}" aria-label="WhatsApp" target="_blank" rel="noopener">${ICON_WA}</a>
        </div>
      </div>
      <div><h4>Courses</h4><ul>
        <li><a href="o-level.html">O Level</a></li>
        <li><a href="ccc.html">CCC</a> / <a href="ccc-plus.html">CCC Plus</a></li>
        <li><a href="ai-associate.html">AI Associate</a></li>
        <li><a href="iot-associate.html">IoT Associate</a></li>
        <li><a href="digital-marketing-ai.html">Digital Marketing with AI</a></li>
        <li><a href="tally-basic.html">Tally Prime</a></li>
        <li><a href="python.html">Python</a></li>
        <li><a href="../ai-course-in-hisar.html">AI courses in Hisar</a></li>
        <li><a href="../data-analysis-course-in-hisar.html">Data analysis courses in Hisar</a></li>
        <li><a href="../courses.html">All courses</a></li>
      </ul></div>
      <div><h4>Institute</h4><ul>
        <li><a href="../about.html">About DIIT</a></li>
        <li><a href="../internship.html">AI Internship</a></li>
        <li><a href="../gallery.html">Gallery</a></li>
        <li><a href="../blogs.html">Blog</a></li>
        <li><a href="../contact.html">Contact</a></li>
      </ul></div>
      <div><h4>Reach us</h4><ul>
        <li><a href="tel:${SITE.phone}">${SITE.phoneDisplay}</a></li>
        <li><a href="mailto:${SITE.email}">${SITE.email}</a></li>
        <li><a href="${SITE.maps}" target="_blank" rel="noopener">Between Camp Chowk &amp; Matka Chowk, Behind IDBI Bank, Hisar, Haryana</a></li>
        <li>${SITE.hours}</li>
      </ul></div>
    </div>
    <div class="footer-bottom">© <span id="year">2026</span> <b>DIIT</b> — Drishti Institute of Information Technology, Hisar. NIELIT Accredited.</div>
  </div>
</footer>

<div class="float-actions">
  <a class="fa-wa" href="${waLink(c)}" target="_blank" rel="noopener" aria-label="WhatsApp">${ICON_WA}</a>
  <a class="fa-call" href="tel:${SITE.phone}" aria-label="Call">${ICON_PHONE}</a>
</div>

<script src="../assets/js/main.js"></script>
</body>
</html>
`;
}

// === Sitemap: replace the block between the course markers ===
function updateSitemap() {
  const file = path.join(__dirname, 'sitemap.xml');
  let xml = fs.readFileSync(file, 'utf8');
  const block = '  <!-- courses:start -->\n' +
    [...LANDINGS.map(L => `  <url><loc>${SITE.domain}/${L.file}</loc><lastmod>${TODAY}</lastmod><priority>0.9</priority></url>`),
     ...courses.map(c => `  <url><loc>${pageUrl(c)}</loc><lastmod>${TODAY}</lastmod><priority>0.8</priority></url>`)].join('\n') +
    '\n  <!-- courses:end -->';
  if (/<!-- courses:start -->[\s\S]*<!-- courses:end -->/.test(xml)) {
    xml = xml.replace(/  <!-- courses:start -->[\s\S]*<!-- courses:end -->/, block);
  } else {
    xml = xml.replace('</urlset>', block + '\n</urlset>');
  }
  fs.writeFileSync(file, xml, 'utf8');
}

// === llms.txt: a plain summary for AI search tools ===
function writeLlms() {
  const lines = [
    '# DIIT — Drishti Institute of Information Technology, Hisar',
    '',
    '> NIELIT-accredited computer education and training centre in Hisar, Haryana, run by a society educating since 2001. All courses are taught in person at the Hisar campus.',
    '',
    '## Key facts',
    `- Address: ${SITE.address.street}, ${SITE.address.locality}, ${SITE.address.region}`,
    `- Phone and WhatsApp: +91 ${SITE.phoneDisplay}`,
    `- Email: ${SITE.email}`,
    `- Hours: ${SITE.hours.replace(' · ', ', ')}`,
    `- Courses offered: ${courses.length}`,
    `- Areas served: ${NEARBY_AREAS.join(', ')}`,
    '',
    '## Courses'
  ];
  for (const key of Object.keys(GROUPS)) {
    lines.push('', `### ${GROUPS[key].label}`);
    courses.filter(c => c.group === key).forEach(c => {
      lines.push(`- [${c.name}](${pageUrl(c)}): ${c.duration}${c.feeNow ? `, ${rupees(c.feeNow)}` : ''}. ${c.tagline}`);
    });
  }
  lines.push('', '## Other pages',
    `- [All courses](${SITE.domain}/courses.html)`,
    ...LANDINGS.map(L => `- [${L.h1}](${SITE.domain}/${L.file})`),
    `- [About DIIT](${SITE.domain}/about.html)`,
    `- [AI Internship](${SITE.domain}/internship.html)`,
    `- [Certificate verification](${SITE.domain}/verify.html)`,
    `- [Contact](${SITE.domain}/contact.html)`, '');
  fs.writeFileSync(path.join(__dirname, 'llms.txt'), lines.join('\n'), 'utf8');
}

// === Local landing pages (root of the site) for "<subject> course in Hisar" searches ===
const TODAY = new Date().toISOString().slice(0, 10);
const NIELIT_NOTE = 'NIELIT (National Institute of Electronics & Information Technology) is an institution of the Ministry of Electronics and IT, Government of India.';

const LANDINGS = [
  {
    file: 'ai-course-in-hisar.html',
    subject: 'AI',
    title: 'AI Course in Hisar: NIELIT AI Courses, Fees & Duration | DIIT',
    h1: 'AI Courses in Hisar',
    kicker: 'Artificial Intelligence · Hisar',
    lead: 'Learn artificial intelligence in Hisar at DIIT, a NIELIT-accredited computer institute teaching since 2001. Choose a government-certified NIELIT AI course or a short, practical AI skill course, all taught in person in our Hisar lab.',
    hindi: 'हिसार में AI कोर्स: NIELIT प्रमाणित कोर्स, आसान किश्तों में फीस। जानकारी के लिए 98177-38058 पर कॉल करें।',
    ids: ['ai-associate', 'foundation-ai-technology', 'data-analysis-associate', 'iot-associate', 'website-development-ai', 'office-automation-ai', 'digital-marketing-ai'],
    picks: [
      ['In school, 10th pass', 'foundation-ai-technology'],
      ['12th pass or graduate, want an AI career', 'ai-associate'],
      ['Want to work with data and reports', 'data-analysis-associate'],
      ['Like electronics and smart devices', 'iot-associate'],
      ['Want to build websites with AI tools', 'website-development-ai'],
      ['Work in an office and want to save time', 'office-automation-ai'],
      ['Run a business or want to market online', 'digital-marketing-ai']
    ],
    keywords: ['AI course in Hisar', 'AI course near me', 'artificial intelligence course Hisar', 'AI institute Hisar', 'NIELIT AI course Hisar', 'AI Associate course Hisar', 'AI course fees Hisar', 'machine learning course Hisar', 'AI course Hansi', 'AI course Barwala', 'AI course Adampur', 'best AI institute in Hisar'],
    extraFaqs: (cs) => [
      { q: 'Which AI course should I join in Hisar?', a: `For a government-recognised certificate, NIELIT's AI Associate (${cs['ai-associate'].duration}, NSQF Level 4) is the main AI course for 12th pass students and graduates. School students can start with Foundation of AI Technology (${cs['foundation-ai-technology'].duration}). For quick job and business skills, DIIT's AI skill courses run from 45 days to 3 months.` },
      { q: 'What is the fee for AI courses at DIIT Hisar?', a: `AI course fees at DIIT start at ${rupees(cs['website-development-ai'].feeNow)} (Website Development with AI). Foundation of AI Technology is ${rupees(cs['foundation-ai-technology'].feeNow)} and AI Associate is ${rupees(cs['ai-associate'].feeNow)}. Most fees can be paid in easy installments.` },
      { q: 'Is the NIELIT AI certificate recognised by the government?', a: `Yes. ${NIELIT_NOTE} DIIT is a NIELIT-accredited centre in Hisar, and NIELIT NSQF courses lead to a NIELIT certificate.` }
    ]
  },
  {
    file: 'data-analysis-course-in-hisar.html',
    subject: 'Data Analysis',
    title: 'Data Analysis Course in Hisar: Fees, Syllabus & Duration | DIIT',
    h1: 'Data Analysis Courses in Hisar',
    kicker: 'Data Analytics · Hisar',
    lead: 'Learn data analysis in Hisar at DIIT, a NIELIT-accredited computer institute teaching since 2001. Study spreadsheets, dashboards, Python and big data with a NIELIT certificate, or build practical Excel and reporting skills for office jobs.',
    hindi: 'हिसार में डेटा एनालिसिस कोर्स: NIELIT प्रमाणित कोर्स, आसान किश्तों में फीस। जानकारी के लिए 98177-38058 पर कॉल करें।',
    ids: ['data-analysis-associate', 'ai-associate', 'office-automation-ai', 'python'],
    picks: [
      ['12th pass or graduate, want an analyst job', 'data-analysis-associate'],
      ['Want data science and machine learning too', 'ai-associate'],
      ['Work with Excel and want MIS and reporting skills', 'office-automation-ai'],
      ['Want to learn coding for data', 'python']
    ],
    keywords: ['data analysis course in Hisar', 'data analytics course Hisar', 'data analyst course near me', 'data science course Hisar', 'Data Analysis Associate NIELIT Hisar', 'advanced Excel course Hisar', 'MIS course Hisar', 'Python course Hisar', 'data analysis course Hansi', 'data analysis course Barwala', 'best data analysis institute in Hisar'],
    extraFaqs: (cs) => [
      { q: 'Which data analysis course is right for me?', a: `NIELIT's Data Analysis Associate (${cs['data-analysis-associate'].duration}, NSQF Level 4) suits 12th pass students and graduates who want an analyst or MIS role. If you already work with Excel, Office Automation with AI (${cs['office-automation-ai'].duration}) covers advanced Excel, pivot tables and MIS reports.` },
      { q: 'What is the fee for the data analysis course in Hisar?', a: `At DIIT, Data Analysis Associate is ${rupees(cs['data-analysis-associate'].feeNow)} and Office Automation with AI is ${rupees(cs['office-automation-ai'].feeNow)}. Most fees can be paid in easy installments. Call ${SITE.phoneDisplay} for Python fees and batch timings.` },
      { q: 'What will I learn in the data analysis course?', a: `Data Analysis Associate covers ${cs['data-analysis-associate'].curriculum.slice(0, 5).join(', ').toLowerCase()}, and more. ${NIELIT_NOTE}` }
    ]
  }
];

function landingFaqs(L) {
  const cs = byId;
  return [
    ...L.extraFaqs(cs),
    { q: `Is there a ${L.subject} course near me in Hisar?`, a: `Yes. DIIT is in Hisar city, between Camp Chowk and Matka Chowk, behind IDBI Bank. Students come from ${NEARBY_AREAS.slice(1).join(', ')}.` },
    { q: 'What are the class timings?', a: `The institute is open ${SITE.hours.replace(' · ', ', ')}. Batch timings are flexible for school students, college students and working people.` },
    { q: `How do I join a ${L.subject} course at DIIT?`, a: `Call or WhatsApp ${SITE.phoneDisplay}, or visit the institute for free counselling. We will help you choose the right course and the next batch.` }
  ];
}

function landingCard(r) {
  const fee = r.feeNow
    ? `<div class="cc-fee"><span class="now">${rupees(r.feeNow)}</span>${r.feeWas ? `<span class="was">${rupees(r.feeWas)}</span>` : ''}</div>`
    : `<div class="cc-fee"><span class="tbd">Contact for fees</span></div>`;
  return `<div class="card"><div class="card-pad course-card">
        <div class="cc-top"><h3><a class="cc-name-link" href="courses/${r.id}.html">${esc(r.short)}</a></h3><span class="badge ${r.badge === 'New' ? 'badge-amber' : 'badge-teal'}">${esc(r.badge)}</span></div>
        <p class="cc-desc">${esc(r.tagline)}</p>
        <div class="cc-meta"><span class="m">${esc(r.duration)}</span><span class="m">${esc(r.level)}</span><span class="m">${isNielit(r) ? 'NIELIT certificate' : 'DIIT certificate'}</span></div>
        ${fee}
        <a class="cc-link" href="courses/${r.id}.html">Fees, syllabus &amp; details →</a>
      </div></div>`;
}

function landingTemplate(L) {
  const url = `${SITE.domain}/${L.file}`;
  const list = L.ids.map(id => byId[id]).filter(Boolean);
  const fees = list.filter(c => c.feeNow).map(c => c.feeNow);
  const minFee = fees.length ? Math.min(...fees) : null;
  const description = trimTo(`${L.subject} course in Hisar at DIIT, a NIELIT-accredited institute since 2001. ${list.length} courses${minFee ? `, fees from ${rupees(minFee)}` : ''}, easy installments. Call ${SITE.phoneDisplay}.`, 160);
  const faqs = landingFaqs(L);
  const wa = `https://wa.me/${SITE.wa}?text=${encodeURIComponent(`Hi DIIT, I want details of your ${L.subject} courses.`)}`;
  const org = {
    '@type': ['EducationalOrganization', 'LocalBusiness'], '@id': `${SITE.domain}/#org`, name: SITE.name, url: `${SITE.domain}/`,
    telephone: SITE.phone, email: SITE.email,
    address: { '@type': 'PostalAddress', streetAddress: SITE.address.street, addressLocality: SITE.address.locality, addressRegion: SITE.address.region, addressCountry: SITE.address.country },
    hasMap: SITE.maps, openingHours: SITE.openingHours,
    areaServed: NEARBY_AREAS.map(a => ({ '@type': 'Place', name: `${a}, Haryana` }))
  };
  const itemList = {
    '@context': 'https://schema.org', '@type': 'ItemList', name: `${L.subject} courses in Hisar at DIIT`,
    itemListElement: list.map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: pageUrl(c), name: c.name }))
  };
  const page = {
    '@context': 'https://schema.org', '@type': 'WebPage', name: L.title, url, description, inLanguage: 'en-IN',
    about: org,
    breadcrumb: { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE.domain}/` },
      { '@type': 'ListItem', position: 2, name: 'Courses Offered', item: `${SITE.domain}/courses.html` },
      { '@type': 'ListItem', position: 3, name: L.h1, item: url }
    ] }
  };
  const keywords = [...L.keywords, 'DIIT Hisar', 'computer institute Hisar'].join(', ');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(L.title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="keywords" content="${esc(keywords)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="geo.region" content="IN-HR">
<meta name="geo.placename" content="Hisar">
<meta name="geo.position" content="29.1478288;75.7250605">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(SITE.shortName)}">
<meta property="og:locale" content="en_IN">
<meta property="og:title" content="${esc(L.title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE.ogImage}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(L.title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${SITE.ogImage}">
<link rel="icon" type="image/png" href="assets/logos/diit.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700&family=Inter:wght@400;500;600;700&family=Mukta:wght@400;600;700&family=Space+Grotesk:wght@500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/css/styles.css">
<script type="application/ld+json">${JSON.stringify(page)}</script>
<script type="application/ld+json">${JSON.stringify(itemList)}</script>
<script type="application/ld+json">${JSON.stringify(faqSchema(faqs))}</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>

<div class="topbar">
  <div class="wrap">
    <div class="tb-left">
      <span>${ICON_PIN} <a href="${SITE.maps}" target="_blank" rel="noopener">Between Camp Chowk &amp; Matka Chowk, Behind IDBI Bank, Hisar</a></span>
      <span>${ICON_CLOCK} ${SITE.hours}</span>
    </div>
    <div class="tb-right">
      <a href="tel:${SITE.phone}">${ICON_PHONE} ${SITE.phoneDisplay}</a>
      <a href="mailto:${SITE.email}">${SITE.email}</a>
    </div>
  </div>
</div>

<header class="site-header">
  <nav class="nav" aria-label="Primary">
    <a class="brand" href="index.html" aria-label="DIIT home">
      <img src="assets/logos/diit.png" alt="DIIT Hisar — Computer Education &amp; Training logo" class="logo-diit">
      <span class="bsep"></span>
      <img src="assets/logos/nielit.png" alt="NIELIT accredited — National Institute of Electronics &amp; IT" class="logo-nielit">
    </a>
    <button class="nav-toggle" aria-label="Toggle menu" aria-expanded="false"><span></span><span></span><span></span></button>
    <ul class="nav-links">
      <li><a href="index.html">Home</a></li>
      <li><a href="about.html">About Us</a></li>
      <li><a href="courses.html" class="active">Courses Offered</a></li>
      <li><a href="gallery.html">Gallery</a></li>
      <li><a href="blogs.html">Blogs</a></li>
      <li class="has-drop">
        <button class="drop-toggle" aria-expanded="false" aria-haspopup="true">Student Section <svg class="caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg></button>
        <ul class="drop-menu">
          <li><a href="internship.html">Internship</a></li>
          <li><a href="verify.html">Certificate Verification</a></li>
        </ul>
      </li>
      <li><a href="contact.html">Contact Us</a></li>
      <li><a href="contact.html#enquire" class="nav-cta">Enquire Now</a></li>
    </ul>
  </nav>
</header>

<main id="main">

<section class="page-hero cd-hero">
  <div class="wrap">
    <div class="breadcrumb"><a href="index.html">Home</a> / <a href="courses.html">Courses Offered</a> / ${esc(L.h1)}</div>
    <span class="kicker">${esc(L.kicker)}</span>
    <h1>${esc(L.h1)}</h1>
    <p>${esc(L.lead)}</p>
    <p lang="hi" style="font-family:'Mukta',sans-serif">${esc(L.hindi)}</p>
    <div class="cd-actions">
      <a class="btn btn-cta" href="tel:${SITE.phone}">${ICON_PHONE.replace('<svg ', '<svg width="18" height="18" ')} Call ${SITE.phoneDisplay}</a>
      <a class="btn btn-ghost-light" href="${wa}" target="_blank" rel="noopener">${ICON_WA.replace('<svg ', '<svg width="18" height="18" ')} WhatsApp us</a>
    </div>
  </div>
</section>

<section>
  <div class="wrap">
    <div class="section-head">
      <span class="kicker">${list.length} courses</span>
      <h2>${esc(L.subject)} courses at DIIT Hisar, with fees</h2>
    </div>
    <div class="grid grid-3">
      ${list.map(landingCard).join('\n      ')}
    </div>
  </div>
</section>

<section class="bg-paper">
  <div class="wrap cd-layout">
    <div class="cd-main">
      <h2>Which ${esc(L.subject)} course suits you?</h2>
      <ul class="cd-outcomes">
        ${L.picks.map(([who, id]) => `<li><b>${esc(who)}:</b> <a href="courses/${id}.html">${esc(byId[id].short)}</a> (${esc(byId[id].duration)}${byId[id].feeNow ? `, ${rupees(byId[id].feeNow)}` : ''})</li>`).join('\n        ')}
      </ul>

      <h2>Why students choose DIIT</h2>
      <ul class="cd-outcomes">
        <li>NIELIT-accredited centre in Hisar, run by a society educating since 2001</li>
        <li>Classes in person, with hands-on practice in our computer lab</li>
        <li>Flexible batches, ${esc(SITE.hours.replace(' · ', ', '))}</li>
        <li>Affordable fees with easy installments</li>
        <li>Free counselling to help you pick the right course</li>
      </ul>

      <h2>Frequently asked questions</h2>
      <div class="faq cd-faq">
        ${faqs.map(f => `<details><summary>${esc(f.q)}</summary><div class="faq-a">${esc(f.a)}</div></details>`).join('\n        ')}
      </div>
    </div>

    <aside class="cd-side">
      <div class="cd-card">
        <p class="cd-highlight">Talk to us about ${esc(L.subject)} courses, fees and the next batch.</p>
        <a class="btn btn-primary cd-btn" href="tel:${SITE.phone}">Call ${SITE.phoneDisplay}</a>
        <a class="btn btn-ghost cd-btn" href="${wa}" target="_blank" rel="noopener">${ICON_WA.replace('<svg ', '<svg width="18" height="18" ')} Chat on WhatsApp</a>
        <ul class="cd-quick">
          <li><span>Address</span><b>Behind IDBI Bank, Hisar</b></li>
          <li><span>Classes</span><b>${SITE.hours}</b></li>
        </ul>
        <a class="cd-all" href="${SITE.maps}" target="_blank" rel="noopener">Get directions on Google Maps →</a>
        <div class="cd-areas"><b>Serving students from</b>${NEARBY_AREAS.join(' · ')}</div>
      </div>
    </aside>
  </div>
</section>

<section>
  <div class="wrap">
    <div class="cta-banner">
      <h2>Start your ${esc(L.subject)} course in Hisar</h2>
      <p>Call us for fees, batch timings and the next start date. Free counselling for students from Hisar and nearby towns and villages.</p>
      <a href="tel:${SITE.phone}" class="btn btn-ghost-light">Call ${SITE.phoneDisplay} →</a>
    </div>
  </div>
</section>

</main>

<footer class="site-footer">
  <div class="wrap">
    <div class="footer-top">
      <div class="footer-brand">
        <img src="assets/logos/diit.png" alt="DIIT logo">
        <p>Drishti Institute of Information Technology — a NIELIT-accredited computer education &amp; training centre in Hisar, run by a society educating since 2001.</p>
        <div class="footer-social">
          <a href="https://www.instagram.com/diit.india/" aria-label="Instagram" target="_blank" rel="noopener">${ICON_IG}</a>
          <a href="https://wa.me/${SITE.wa}" aria-label="WhatsApp" target="_blank" rel="noopener">${ICON_WA}</a>
        </div>
      </div>
      <div><h4>Courses</h4><ul>
        <li><a href="ai-course-in-hisar.html">AI courses in Hisar</a></li>
        <li><a href="data-analysis-course-in-hisar.html">Data analysis courses in Hisar</a></li>
        <li><a href="courses/o-level.html">O Level</a></li>
        <li><a href="courses/ccc.html">CCC</a></li>
        <li><a href="courses/tally-basic.html">Tally Prime</a></li>
        <li><a href="courses.html">All courses</a></li>
      </ul></div>
      <div><h4>Institute</h4><ul>
        <li><a href="about.html">About DIIT</a></li>
        <li><a href="internship.html">AI Internship</a></li>
        <li><a href="gallery.html">Gallery</a></li>
        <li><a href="blogs.html">Blog</a></li>
        <li><a href="contact.html">Contact</a></li>
      </ul></div>
      <div><h4>Reach us</h4><ul>
        <li><a href="tel:${SITE.phone}">${SITE.phoneDisplay}</a></li>
        <li><a href="mailto:${SITE.email}">${SITE.email}</a></li>
        <li><a href="${SITE.maps}" target="_blank" rel="noopener">Between Camp Chowk &amp; Matka Chowk, Behind IDBI Bank, Hisar, Haryana</a></li>
        <li>${SITE.hours}</li>
      </ul></div>
    </div>
    <div class="footer-bottom">© <span id="year">2026</span> <b>DIIT</b> — Drishti Institute of Information Technology, Hisar. NIELIT Accredited.</div>
  </div>
</footer>

<div class="float-actions">
  <a class="fa-wa" href="${wa}" target="_blank" rel="noopener" aria-label="WhatsApp">${ICON_WA}</a>
  <a class="fa-call" href="tel:${SITE.phone}" aria-label="Call">${ICON_PHONE}</a>
</div>

<script src="assets/js/main.js"></script>
</body>
</html>
`;
}

// === Run ===
const outDir = path.join(__dirname, 'courses');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
courses.forEach(c => {
  fs.writeFileSync(path.join(outDir, `${c.id}.html`), template(c), 'utf8');
  console.log(`✓ courses/${c.id}.html`);
});
LANDINGS.forEach(L => {
  fs.writeFileSync(path.join(__dirname, L.file), landingTemplate(L), 'utf8');
  console.log(`✓ ${L.file}`);
});
updateSitemap();
writeLlms();
console.log(`\nGenerated ${courses.length} course pages, updated sitemap.xml and llms.txt`);
