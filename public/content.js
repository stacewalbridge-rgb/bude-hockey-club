/* Bude Hockey Club — content renderers.
   Everything here reads the simple files in /data (news, sponsors, training, events,
   committee) so the club can update the site by editing those files only. */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = u => {
    u = String(u || '').trim();
    if (/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(u)) return u;
    if (/^[\w./%~-][\w./%~?&=#-]*$/.test(u) && !/^[a-z]+:/i.test(u)) return u; // relative file
    return '';
  };
  // Tiny markup: [text](link) becomes a link; everything else is plain text.
  const md = s => esc(s).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => {
    const href = safeUrl(u.replace(/&amp;/g, '&'));
    return href ? '<a class="link" href="' + esc(href) + '"' + (/^https?:/i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + t + '</a>' : t;
  });
  const longDate = d => {
    const t = new Date(d + 'T12:00:00');
    return isNaN(t) ? '' : t.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  };
  const getJSON = async path => {
    const r = await fetch(path, { cache: 'no-cache' });
    if (!r.ok) throw new Error(path + ' ' + r.status);
    return r.json();
  };
  const hideBroken = 'onerror="this.style.display=\'none\'"';
  const $ = id => document.getElementById(id);
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date());

  /* ---------- Training times ---------- */
  async function training() {
    const el = $('training-grid'); if (!el) return;
    try {
      const d = await getJSON('/data/training.json');
      if (!Array.isArray(d.sessions) || !d.sessions.length) return;
      el.innerHTML = d.sessions.map(s => '<div class="training-time-card"><strong>' + esc(s.day) + ' · ' + esc(s.time) + '</strong><span>' + esc(s.who) + '</span></div>').join('');
      const v = $('training-venue'); if (v && d.venue) v.textContent = 'Training at ' + d.venue + '.';
    } catch (e) { console.warn('Training times unavailable', e); }
  }

  /* ---------- News, ticker, social posts ---------- */
  async function news() {
    const list = $('news-list'), ticker = $('ticker-track');
    if (!list && !ticker) return;
    let posts = [];
    try { posts = (await getJSON('/data/news.json')).posts || []; } catch (e) { console.warn('News unavailable', e); }
    posts = posts.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    if (list && posts.length) {
      list.innerHTML = posts.map(p => {
        const img = p.image && safeUrl(p.image.src)
          ? (p.image.href ? '<a href="' + esc(safeUrl(p.image.href)) + '" target="_blank" rel="noopener noreferrer">' : '') +
            '<img loading="lazy" src="' + esc(safeUrl(p.image.src)) + '" alt="' + esc(p.image.alt || '') + '" style="width:100%;border-radius:12px" ' + hideBroken + '>' +
            (p.image.href ? '</a>' : '')
          : '';
        const gallery = Array.isArray(p.images) && p.images.length
          ? '<div class="u8-photo-gallery">' + p.images.map((src, i) => '<a href="' + esc(safeUrl(src)) + '" target="_blank"><img loading="lazy" src="' + esc(safeUrl(src)) + '" alt="' + esc(p.title) + ' photo ' + (i + 1) + '" ' + hideBroken + '></a>').join('') + '</div>' : '';
        return '<article class="news-card' + (p.featured ? ' featured' : '') + '">' +
          '<div class="news-kicker">' + esc(p.kicker || 'Club news') + (p.date ? ' · ' + esc(longDate(p.date)) : '') + '</div>' +
          '<h3>' + esc(p.title) + '</h3>' + img + gallery +
          (p.body || []).map(t => '<p>' + md(t) + '</p>').join('') +
          (p.link && safeUrl(p.link.href) ? '<p><a class="link" href="' + esc(safeUrl(p.link.href)) + '">' + esc(p.link.text || 'Read more →') + '</a></p>' : '') +
          '</article>';
      }).join('');
    }
    if (ticker) {
      const items = posts.filter(p => p.ticker).slice(0, 4).map(p => '<a href="#news">' + esc(p.ticker) + '</a>');
      items.push('<a href="#fixtures">See upcoming Bude Hockey Club fixtures</a>');
      ticker.innerHTML = items.join('') + items.join('');
    }
  }

  async function social() {
    const feed = $('social-news-feed'); if (!feed) return;
    try {
      const data = await getJSON('/social-posts.json');
      if (!Array.isArray(data.posts) || !data.posts.length) return;
      const card = p => {
        const date = p.date ? new Date(p.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
        const image = safeUrl(p.image), link = safeUrl(p.url);
        return '<article class="news-card"><div class="news-kicker">' + esc(p.category) + ' · ' + esc(date) + '</div>' +
          (image ? '<img loading="lazy" style="width:100%;max-height:280px;object-fit:cover;border-radius:12px" src="' + esc(image) + '" alt="Bude Hockey Club ' + esc(p.category) + ' photo" ' + hideBroken + '>' : '') +
          '<p style="white-space:pre-line">' + esc(p.text).slice(0, 700) + (String(p.text).length > 700 ? '…' : '') + '</p>' +
          (link ? '<a class="link" href="' + esc(link) + '" target="_blank" rel="noopener noreferrer">View original ' + esc(p.source) + ' post →</a>' : '') + '</article>';
      };
      feed.innerHTML = data.posts.slice(0, 6).map(card).join('');
      const head = $('social-news-head'); if (head) head.hidden = false;
    } catch (e) { console.warn('Social news unavailable', e); }
  }

  /* ---------- Sponsors ---------- */
  async function sponsors() {
    const el = $('sponsors-grid'); if (!el) return;
    try {
      const d = await getJSON('/data/sponsors.json');
      if (!Array.isArray(d.club) || !d.club.length) return;
      el.innerHTML = d.club.map(s => '<a class="sponsor-card" href="' + esc(safeUrl(s.url)) + '" target="_blank" rel="noreferrer">' +
        (s.logo ? '<img loading="lazy" src="' + esc(safeUrl(s.logo)) + '" alt="' + esc(s.name) + ' logo" ' + hideBroken + '>'
                : '<div class="sponsor-logo-text">' + esc(s.brand || s.name).replace(/\n/g, '<br>') + '</div>') +
        '<div><h3>' + esc(s.name) + '</h3><p>' + esc(s.text || '') + '</p></div></a>').join('');
    } catch (e) { console.warn('Sponsors unavailable', e); }
  }

  /* ---------- Events ---------- */
  async function events() {
    const el = $('events-list'); if (!el) return;
    try {
      const d = await getJSON('/data/events.json');
      const list = (d.events || []).filter(e => !e.date || e.date >= today()).sort((a, b) => String(a.date).localeCompare(String(b.date)));
      if (!list.length) return;
      el.innerHTML = list.map(e => '<div class="event-card"><div class="event-icon">' + esc(e.icon || '📅') + '</div><h3>' + esc(e.title) + '</h3>' +
        (e.date ? '<p><strong>' + esc(longDate(e.date)) + (e.time ? ' · ' + esc(e.time) : '') + '</strong></p>' : '') +
        '<p>' + md(e.text || '') + '</p>' +
        (e.link && safeUrl(e.link) ? '<a class="btn" href="' + esc(safeUrl(e.link)) + '">' + esc(e.linkText || 'Find out more') + '</a>' : '') + '</div>').join('');
      const soon = $('events-soon'); if (soon) soon.remove();
    } catch (e) { console.warn('Events unavailable', e); }
  }

  /* ---------- Committee & coaches ---------- */
  async function committee() {
    const grid = $('committee-grid'), coaches = $('coaches-root');
    if (!grid && !coaches) return;
    try {
      const d = await getJSON('/data/committee.json');
      if (grid && Array.isArray(d.committee)) {
        grid.innerHTML = d.committee.map(p => {
          const photo = p.photo ? '<img class="committee-person-photo" src="' + esc(safeUrl(p.photo)) + '" alt="' + esc(p.name + ', ' + p.role) + '" loading="lazy" ' + hideBroken + '>' : '';
          if (p.phone || p.email) {
            return '<div class="info-card committee-person-card contact-person-card tammy-profile">' + photo + '<div class="tammy-details"><h3>' + esc(p.name) + '</h3><p class="tammy-role">' + esc(p.role) + '</p>' +
              (p.phone ? '<a class="tammy-contact" href="tel:' + esc(String(p.phone).replace(/\s+/g, '')) + '"><span aria-hidden="true">☎</span><span>' + esc(p.phone) + '</span></a>' : '') +
              (p.email ? '<a class="tammy-contact" href="mailto:' + esc(p.email) + '"><span aria-hidden="true">✉</span><span>' + esc(p.email) + '</span></a>' : '') + '</div></div>';
          }
          return '<div class="info-card' + (photo ? ' committee-person-card' : '') + '">' + photo +
            (photo ? '<div class="committee-person-copy"><strong>' + esc(p.role) + '</strong><span>' + esc(p.name) + '</span></div>' : '<strong>' + esc(p.role) + '</strong><span>' + esc(p.name) + '</span>') + '</div>';
        }).join('');
      }
      if (coaches && Array.isArray(d.coaches)) {
        coaches.innerHTML = d.coaches.map(c => '<h3 class="coach-category">' + esc(c.category) + '</h3>' + (c.intro ? '<p class="coach-intro">' + esc(c.intro) + '</p>' : '') +
          '<div class="coach-groups">' + (c.groups || []).map(g => '<article class="coach-group' + (g.featured ? ' coach-group-featured' : '') + '"><h3>' + esc(g.name) + '</h3><div class="coach-people">' +
            (g.people || []).map(p => '<div class="coach-profile">' + (p.photo ? '<img src="' + esc(safeUrl(p.photo)) + '" alt="' + esc(p.name) + '" loading="lazy">' : '<div class="coach-photo-placeholder" aria-label="Photograph not yet available"><span aria-hidden="true">👤</span></div>') + '<span>' + esc(p.name) + '</span></div>').join('') +
            '</div></article>').join('') + '</div>').join('');
      }
    } catch (e) { console.warn('Committee unavailable', e); }
  }

  const go = () => { training(); news(); social(); sponsors(); events(); committee(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
