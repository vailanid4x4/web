/* net.index — niche 2000s internet art runtime */
(() => {
  'use strict';

  const STORAGE_KEY = 'netindex_portfolio_v1';
  const CATEGORIES = ['All', 'Installation', 'Video'];

  const clone = (obj) => JSON.parse(JSON.stringify(obj));

  const esc = (str) =>
    String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  // playful multi-font single-word renderer using niche internet-art fonts
  function mixWord(word, pattern) {
    const chars = Array.from(String(word).toLowerCase());
    return chars
      .map((ch, i) => {
        if (ch === ' ') return ' ';
        const cls = pattern[i % pattern.length];
        return `<span class="${cls}">${esc(ch)}</span>`;
      })
      .join('');
  }

  const PAT_BRAND = ['f-sym', 'f-syn', 'f-jac', 'f-xan', 'f-cut', 'f-xani', 'f-syn', 'f-jac', 'f-sym'];
  const PAT_ART = ['f-syn', 'f-xani', 'f-jac', 'f-smi', 'f-sym', 'f-cut', 'f-xan', 'f-jac'];
  const PAT_EXP = ['f-smi', 'f-syn', 'f-xan', 'f-jac', 'f-cut', 'f-sym', 'f-syn', 'f-jac', 'f-xani', 'f-cut', 'f-syn'];
  const PAT_CON = ['f-sym', 'f-jac', 'f-syn', 'f-xani', 'f-cut', 'f-syn', 'f-jac', 'f-sm'];
  const PAT_SUB = ['f-syn', 'f-jac', 'f-xani', 'f-cut'];

  const safeUrl = (url) => {
    const trimmed = String(url ?? '').trim();
    if (!trimmed) return '';
    if (
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('mailto:') ||
      trimmed.startsWith('./') ||
      trimmed.startsWith('/') ||
      trimmed.startsWith('data:image/')
    ) {
      return trimmed;
    }
    if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) {
      return 'https://' + trimmed;
    }
    return '';
  };

  function getArtworkImages(item) {
    if (!item) return [];
    const list = [];
    if (Array.isArray(item.images)) {
      item.images.forEach((u) => {
        const clean = safeUrl(u);
        if (clean && !list.includes(clean)) list.push(clean);
      });
    }
    const single = safeUrl(item.image);
    if (single && !list.includes(single)) {
      list.unshift(single);
    }
    return list;
  }

  function normalizeState(parsed) {
    const base = parsed && parsed.profile && Array.isArray(parsed.artworks) && Array.isArray(parsed.experiences)
      ? parsed
      : clone(window.PORTFOLIO_SEED);

    // normalize categories to Installation or Video and ensure images[] exists
    base.artworks = base.artworks.map((a) => {
      const cat = String(a.category || '').toLowerCase() === 'video' ? 'Video' : 'Installation';
      const imgs = getArtworkImages(a);
      return {
        ...a,
        category: cat,
        images: imgs,
        image: imgs[0] || ''
      };
    });
    base.profile.brand = String(base.profile.brand || 'net.index').toLowerCase();
    return base;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return normalizeState(JSON.parse(raw));
      }
    } catch {
      // fallback to seed data
    }
    return normalizeState(null);
  }

  let data = loadState();

  // silent console helper for exporting browser-saved data into data.js for GitHub Pages
  window.exportPortfolioData = function exportPortfolioData() {
    const content = '/* portfolio data */\nwindow.PORTFOLIO_SEED = ' + JSON.stringify(data, null, 2) + ';\n';
    const blob = new Blob([content], { type: 'application/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'data.js';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'downloaded data.js — replace data.js in your github repo with this file';
  };

  const ui = {
    route: parseHash(),
    artFilter: 'All',
    artView: 'grid',
    expFilter: 'all',
    lightboxId: null,
    lightboxImgIdx: 0,
    contactReceipt: null
  };

  const stage = document.getElementById('stage');
  const modalRoot = document.getElementById('modalRoot');
  const toastEl = document.getElementById('toast');
  let toastTimer = null;
  let clockTimer = null;

  const TAMPA_TIME_FMT = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  });

  function formatTampaTime() {
    try {
      return TAMPA_TIME_FMT.format(new Date());
    } catch {
      return new Date().toLocaleTimeString('en-GB', { hour12: false });
    }
  }

  function stopTampaClock() {
    if (clockTimer) {
      clearInterval(clockTimer);
      clockTimer = null;
    }
  }

  function startTampaClock() {
    stopTampaClock();
    const el = document.getElementById('tampaClockTime');
    if (!el) return;
    const tick = () => {
      const target = document.getElementById('tampaClockTime');
      if (!target) {
        stopTampaClock();
        return;
      }
      target.textContent = formatTampaTime();
    };
    tick();
    clockTimer = setInterval(tick, 1000);
  }

  function parseHash() {
    const h = window.location.hash.replace(/^#/, '').toLowerCase();
    if (h === 'artworks' || h === 'experiences' || h === 'contact') return h;
    return 'home';
  }

  function navigate(route) {
    const next = ['home', 'artworks', 'experiences', 'contact'].includes(route) ? route : 'home';
    ui.route = next;
    const targetHash = '#' + next;
    if (window.location.hash !== targetHash) {
      history.pushState(null, '', targetHash);
    }
    document.title = (next === 'home'
      ? (data.profile.brand || 'net.index')
      : `${next} — ${data.profile.brand || 'net.index'}`).toLowerCase();
    render();
    window.scrollTo({ top: 0, behavior: 'auto' });
    stage.focus({ preventScroll: true });
  }

  function showToast(msg) {
    toastEl.textContent = String(msg).toLowerCase();
    toastEl.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2400);
  }

  function renderFallbackBox(item, idx = 0) {
    const style = item.fallbackStyle || 'cobalt';
    const cls = style === 'dark' ? 'art-fallback art-fallback--dark' : style === 'mono' ? 'art-fallback art-fallback--mono' : 'art-fallback';
    const num = String(idx + 1).padStart(2, '0');
    return `
      <div class="${cls}">
        <span style="font-size:10px;">${num} / ${esc(item.year || '—')}</span>
        <span class="art-fallback-title">${esc(item.title)}</span>
      </div>
    `;
  }

  function renderMediaContent(item, idx = 0, imageOverride = '') {
    const src = imageOverride ? safeUrl(imageOverride) : (getArtworkImages(item)[0] || '');
    if (!src) return renderFallbackBox(item, idx);
    return `
      <img
        src="${esc(src)}"
        alt="${esc(item.title)}"
        referrerpolicy="no-referrer"
        loading="lazy"
        draggable="false"
        data-fallback-idx="${idx}"
        data-fallback-title="${esc(item.title)}"
        data-fallback-year="${esc(item.year || '—')}"
        data-fallback-style="${esc(item.fallbackStyle || 'cobalt')}"
      >
    `;
  }

  function attachImageFallbacks(container) {
    container.querySelectorAll('img[data-fallback-title]').forEach((img) => {
      img.addEventListener('error', () => {
        const idx = Number(img.dataset.fallbackIdx || 0);
        const wrapper = document.createElement('div');
        wrapper.innerHTML = renderFallbackBox(
          {
            title: img.dataset.fallbackTitle || 'untitled',
            year: img.dataset.fallbackYear || '—',
            fallbackStyle: img.dataset.fallbackStyle || 'cobalt'
          },
          idx
        );
        if (img.parentNode && wrapper.firstElementChild) {
          img.parentNode.replaceChild(wrapper.firstElementChild, img);
        }
      }, { once: true });
    });
  }

  function renderInnerBar(current) {
    return `
      <header class="inner-bar">
        <button type="button" class="raw-link raw-link--ink" data-go="home">&larr; ${esc((data.profile.brand || 'net.index').toLowerCase())}</button>
        <nav class="inner-nav" aria-label="sections">
          <button type="button" class="raw-link ${current === 'artworks' ? 'is-on' : ''}" data-go="artworks">artworks</button>
          <button type="button" class="raw-link ${current === 'experiences' ? 'is-on' : ''}" data-go="experiences">experiences</button>
          <button type="button" class="raw-link ${current === 'contact' ? 'is-on' : ''}" data-go="contact">contact</button>
        </nav>
      </header>
    `;
  }

  // ---------- views ----------

  function renderHome() {
    const brandStr = (data.profile.brand || 'net.index').toLowerCase();

    return `
      <section class="poster" aria-label="main index">
        <header class="poster-top">
          <div class="poster-id">
            <span class="poster-brand" aria-label="${esc(brandStr)}">${mixWord(brandStr, PAT_BRAND)}</span>
          </div>
          <div class="poster-corner-links">
            <div class="poster-clock" aria-label="current time in tampa, florida">
              <time class="poster-clock-time" id="tampaClockTime">${esc(formatTampaTime())}</time>
            </div>
          </div>
        </header>

        <nav class="poster-arena" aria-label="primary navigation">
          <button type="button" class="wild-btn wild-btn--art" data-go="artworks" aria-label="artworks">
            <span>${mixWord('artworks', PAT_ART)}</span>
            <span class="wild-sup">(${String(data.artworks.length).padStart(2, '0')})</span>
          </button>

          <p class="poster-note poster-note--a">
            ${esc(data.profile.role)}
          </p>

          <button type="button" class="wild-btn wild-btn--exp" data-go="experiences" aria-label="experiences">
            <span>${mixWord('experiences', PAT_EXP)}</span>
          </button>

          <button type="button" class="wild-btn wild-btn--contact" data-go="contact" aria-label="contact">
            <span>${mixWord('contact*', PAT_CON)}</span>
            <span class="wild-sup">&nearr;</span>
          </button>
        </nav>

        <footer class="poster-foot">
          <span>&copy; ${new Date().getFullYear()} ${esc(String(data.profile.artistName || '').toLowerCase())}</span>
        </footer>
      </section>
    `;
  }

  function isFeaturedLatestArtwork(item) {
    const t = String((item && item.title) || '').trim().toLowerCase();
    return t === 'o-------_____u' || (t.startsWith('o') && t.endsWith('u') && t.includes('---') && t.includes('___'));
  }

  function getMixedArtworks(items) {
    const list = Array.isArray(items) ? items.slice() : [];
    const featuredIdx = list.findIndex(isFeaturedLatestArtwork);
    const featured = featuredIdx !== -1 ? list.splice(featuredIdx, 1)[0] : null;

    const videos = [];
    const installations = [];
    const others = [];
    list.forEach((item) => {
      const cat = String(item.category || '').toLowerCase();
      if (cat === 'video') videos.push(item);
      else if (cat === 'installation') installations.push(item);
      else others.push(item);
    });

    const out = [];
    let preferVideo = false;
    if (featured) {
      out.push(featured);
      preferVideo = String(featured.category || '').toLowerCase() !== 'video';
    }

    let vi = 0;
    let ii = 0;
    while (vi < videos.length || ii < installations.length) {
      if (preferVideo) {
        if (vi < videos.length) out.push(videos[vi++]);
        else if (ii < installations.length) out.push(installations[ii++]);
      } else {
        if (ii < installations.length) out.push(installations[ii++]);
        else if (vi < videos.length) out.push(videos[vi++]);
      }
      preferVideo = !preferVideo;
    }

    return out.concat(others);
  }

  function getVisibleArtworks() {
    return ui.artFilter === 'All'
      ? getMixedArtworks(data.artworks)
      : data.artworks.filter((item) => item.category === ui.artFilter);
  }

  function renderArtworks() {
    const filtered = getVisibleArtworks();

    return `
      <section class="inner" aria-label="artworks">
        ${renderInnerBar('artworks')}

        <div class="wild-page-head">
          <h1 class="wild-h1" aria-label="artworks">${mixWord('artworks', PAT_ART)}<sup>${String(filtered.length).padStart(2, '0')}</sup></h1>
        </div>

        <div class="raw-controls">
          <div class="raw-filters" role="tablist" aria-label="filter artworks">
            ${CATEGORIES.map((cat) => `
              <button
                type="button"
                role="tab"
                aria-selected="${ui.artFilter === cat}"
                class="raw-filter ${ui.artFilter === cat ? 'is-active' : ''}"
                data-art-filter="${esc(cat)}"
              >${esc(cat.toLowerCase())}</button>
            `).join('')}
          </div>
          <div class="raw-filters" role="group" aria-label="view mode">
            <button type="button" class="raw-filter ${ui.artView === 'grid' ? 'is-active' : ''}" data-art-view="grid">free</button>
            <button type="button" class="raw-filter ${ui.artView === 'list' ? 'is-active' : ''}" data-art-view="list">list</button>
          </div>
        </div>

        ${filtered.length === 0 ? `
          <div class="empty-state">
            <span>nothing under "${esc(ui.artFilter.toLowerCase())}" yet.</span>
          </div>
        ` : ui.artView === 'grid' ? `
          <div class="free-art-canvas">
            ${filtered.map((item, idx) => {
              const imgCount = getArtworkImages(item).length;
              return `
              <article class="c-item">
                <button type="button" class="c-img-btn" data-open-lightbox="${esc(item.id)}" aria-label="view ${esc(item.title)}">
                  ${renderMediaContent(item, idx)}
                </button>
                <div class="c-cap">
                  <h2 class="c-title">
                    <button type="button" data-open-lightbox="${esc(item.id)}">${esc(item.title)}</button>
                  </h2>
                  <span class="c-year">${esc(item.year)}</span>
                </div>
                <div class="c-sub">${esc(item.category.toLowerCase())} / ${esc(item.medium)}${imgCount > 1 ? ` · ${imgCount} images` : ''}</div>
              </article>
            `;
            }).join('')}
          </div>
        ` : `
          <div style="overflow-x:auto;">
            <table class="apache-list">
              <thead>
                <tr>
                  <th>no.</th>
                  <th>title</th>
                  <th>year</th>
                  <th>type</th>
                  <th>medium</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.map((item, idx) => {
                  const imgCount = getArtworkImages(item).length;
                  return `
                  <tr>
                    <td class="num-col">${String(idx + 1).padStart(2, '0')}</td>
                    <td class="apache-title"><button type="button" data-open-lightbox="${esc(item.id)}">${esc(item.title)}</button>${imgCount > 1 ? ` <span class="num-col">(${imgCount})</span>` : ''}</td>
                    <td style="font-variant-numeric:tabular-nums;white-space:nowrap;">${esc(item.year)}</td>
                    <td style="color:var(--muted);">${esc(item.category.toLowerCase())}</td>
                    <td style="color:var(--muted);">${esc(item.medium)}</td>
                  </tr>
                `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `}
      </section>
    `;
  }

  function renderExpRows(items) {
    return `
      <ul class="exp-rows">
        ${items.map((item) => `
          <li class="exp-item">
            <div class="exp-yr">${esc(item.year)}</div>
            <div class="exp-mid">
              <h3 class="exp-t">${esc(item.title)}</h3>
              <div class="exp-org">${esc(item.organization)}</div>
              ${item.notes ? `<p class="exp-note">${esc(item.notes)}</p>` : ''}
            </div>
            <div class="exp-loc">
              <div>${esc(item.location)}</div>
              <div>${esc(item.format)}</div>
            </div>
          </li>
        `).join('')}
      </ul>
    `;
  }

  function renderExperiences() {
    const jobs = data.experiences.filter((e) => e.type === 'job');
    const exhibitions = data.experiences.filter((e) => e.type === 'exhibition');

    const showJobs = ui.expFilter === 'all' || ui.expFilter === 'job';
    const showExh = ui.expFilter === 'all' || ui.expFilter === 'exhibition';

    return `
      <section class="inner" aria-label="experiences">
        ${renderInnerBar('experiences')}

        <div class="wild-page-head">
          <h1 class="wild-h1" aria-label="experiences">${mixWord('exp.cv', PAT_EXP)}<sup>${String(data.experiences.length).padStart(2, '0')}</sup></h1>
          <div class="wild-head-side">
            <div style="display:flex;gap:14px;align-items:center;">
              <button type="button" class="raw-link raw-link--ink" id="openPrintCvBtn">print pdf</button>
            </div>
          </div>
        </div>

        <div class="raw-controls">
          <div class="raw-filters" role="tablist" aria-label="filter experiences">
            <button type="button" role="tab" aria-selected="${ui.expFilter === 'all'}" class="raw-filter ${ui.expFilter === 'all' ? 'is-active' : ''}" data-exp-filter="all">all (${data.experiences.length})</button>
            <button type="button" role="tab" aria-selected="${ui.expFilter === 'exhibition'}" class="raw-filter ${ui.expFilter === 'exhibition' ? 'is-active' : ''}" data-exp-filter="exhibition">exhibitions (${exhibitions.length})</button>
            <button type="button" role="tab" aria-selected="${ui.expFilter === 'job'}" class="raw-filter ${ui.expFilter === 'job' ? 'is-active' : ''}" data-exp-filter="job">jobs (${jobs.length})</button>
          </div>
        </div>

        ${data.experiences.length === 0 ? `
          <div class="empty-state">
            <span>no experiences added yet.</span>
          </div>
        ` : `
          ${showExh ? `
            <div class="exp-section">
              <h2 class="exp-section-label" aria-label="exhibitions">${mixWord('exhibitions', PAT_SUB)}</h2>
              ${exhibitions.length ? renderExpRows(exhibitions) : '<p style="color:var(--muted);">no exhibition entries yet.</p>'}
            </div>
          ` : ''}

          ${showJobs ? `
            <div class="exp-section">
              <h2 class="exp-section-label" aria-label="jobs">${mixWord('jobs', PAT_SUB)}</h2>
              ${jobs.length ? renderExpRows(jobs) : '<p style="color:var(--muted);">no job entries yet.</p>'}
            </div>
          ` : ''}
        `}
      </section>
    `;
  }

  function renderContact() {
    const links = Array.isArray(data.profile.links) ? data.profile.links : [];
    const receipt = ui.contactReceipt;

    return `
      <section class="inner" aria-label="contact">
        ${renderInnerBar('contact')}

        <div class="contact-free-stage">
          <div class="contact-float-top">
            <h1 class="wild-h1 wild-h1--contact" aria-label="contact">${mixWord('contact*', PAT_CON)}</h1>
            <div class="contact-avail">
              ${esc(data.profile.availability || 'available for projects & exhibitions.')}
            </div>
          </div>

          <div class="contact-email-zone">
            <a href="mailto:${esc(data.profile.email)}" class="contact-email-mega">${esc(data.profile.email)}</a>
            <div class="contact-email-tools">
              <button type="button" class="raw-link" id="copyEmailBtn">copy address</button>
            </div>
          </div>

          <div class="contact-drift-row">
            <div class="contact-links-cloud">
              <div class="contact-base-line">
                <span style="font-family:var(--f-sym);font-size:11.5px;color:var(--faint);display:block;margin-bottom:6px;">based in</span>
                ${esc(data.profile.location)}
              </div>

              ${links.length ? `
                <ul class="contact-links-raw" aria-label="social links">
                  ${links.map((lk) => `
                    <li><a href="${esc(safeUrl(lk.url) || '#')}" target="_blank" rel="noopener noreferrer">${esc(lk.label.toLowerCase())} &nearr;</a></li>
                  `).join('')}
                </ul>
              ` : '<p style="color:var(--muted);">no links yet.</p>'}
            </div>

            <div class="contact-note-zone">
              <h2 class="contact-note-heading" aria-label="write a note">${mixWord('write a note', PAT_SUB)}</h2>
              <form id="contactForm" novalidate>
                <div class="form-grid">
                  <div class="field">
                    <label for="msgName">name</label>
                    <input id="msgName" name="name" type="text" required>
                  </div>
                  <div class="field">
                    <label for="msgEmail">email</label>
                    <input id="msgEmail" name="email" type="email" required>
                  </div>
                  <div class="field field--full">
                    <label for="msgSubject">subject</label>
                    <input id="msgSubject" name="subject" type="text">
                  </div>
                  <div class="field field--full">
                    <label for="msgBody">message</label>
                    <textarea id="msgBody" name="message" required></textarea>
                  </div>
                </div>
                <div id="contactFormError"></div>
                ${receipt ? `
                  <div class="form-success" role="status">
                    draft prepared for <strong>${esc(receipt.name)}</strong> —
                    <a class="raw-link" href="${esc(receipt.mailto)}">open in mail app &rarr;</a>
                  </div>
                ` : ''}
                <div class="form-actions">
                  <button type="submit" class="raw-btn-big">prepare message</button>
                  <a class="raw-link raw-link--ink" href="mailto:${esc(data.profile.email)}">mailto link</a>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  function render() {
    stopTampaClock();
    if (ui.route === 'artworks') {
      stage.innerHTML = renderArtworks();
    } else if (ui.route === 'experiences') {
      stage.innerHTML = renderExperiences();
    } else if (ui.route === 'contact') {
      stage.innerHTML = renderContact();
    } else {
      stage.innerHTML = renderHome();
      startTampaClock();
    }
    attachImageFallbacks(stage);
    bindStageEvents();
  }

  function bindStageEvents() {
    stage.querySelectorAll('[data-go]').forEach((el) => {
      el.addEventListener('click', () => navigate(el.dataset.go));
    });

    stage.querySelectorAll('[data-art-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.artFilter = btn.dataset.artFilter;
        render();
      });
    });

    stage.querySelectorAll('[data-art-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.artView = btn.dataset.artView;
        render();
      });
    });

    stage.querySelectorAll('[data-open-lightbox]').forEach((btn) => {
      btn.addEventListener('click', () => openLightbox(btn.dataset.openLightbox));
    });

    stage.querySelectorAll('[data-exp-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.expFilter = btn.dataset.expFilter;
        render();
      });
    });

    const printBtn = document.getElementById('openPrintCvBtn');
    if (printBtn) printBtn.addEventListener('click', () => window.print());

    const copyBtn = document.getElementById('copyEmailBtn');
    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(data.profile.email);
          copyBtn.textContent = 'copied';
          showToast('email copied');
          setTimeout(() => { copyBtn.textContent = 'copy address'; }, 1600);
        } catch {
          showToast(data.profile.email);
        }
      });
    }

    const contactForm = document.getElementById('contactForm');
    if (contactForm) {
      contactForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(contactForm);
        const name = String(fd.get('name') || '').trim();
        const email = String(fd.get('email') || '').trim();
        const subject = String(fd.get('subject') || 'inquiry').trim();
        const message = String(fd.get('message') || '').trim();
        const errBox = document.getElementById('contactFormError');

        if (!name || !email || !email.includes('@') || !message) {
          if (errBox) errBox.innerHTML = '<div class="form-error">enter name, valid email, and message.</div>';
          return;
        }

        const bodyText = `from: ${name} (${email})\n\n${message}`;
        const mailto = `mailto:${encodeURIComponent(data.profile.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyText)}`;
        ui.contactReceipt = { name, mailto };
        render();
        showToast('draft ready');
      });
    }
  }

  // ---------- modals & lightbox ----------

  function closeModal() {
    ui.lightboxId = null;
    ui.lightboxImgIdx = 0;
    modalRoot.hidden = true;
    modalRoot.classList.remove('modal-root--dark');
    modalRoot.innerHTML = '';
    document.body.style.overflow = '';
  }

  function showModal(html, dark = false) {
    modalRoot.classList.toggle('modal-root--dark', dark);
    modalRoot.innerHTML = html;
    modalRoot.hidden = false;
    document.body.style.overflow = 'hidden';
    attachImageFallbacks(modalRoot);
    modalRoot.querySelectorAll('[data-close-modal]').forEach((el) => {
      el.addEventListener('click', closeModal);
    });
    const first = modalRoot.querySelector('input, select, textarea, button');
    if (first) first.focus();
  }

  modalRoot.addEventListener('click', (e) => {
    if (e.target === modalRoot) closeModal();
  });

  document.addEventListener('keydown', (e) => {
    if (modalRoot.hidden) return;
    if (e.key === 'Escape') {
      closeModal();
    } else if (ui.lightboxId && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      const list = getVisibleArtworks();
      const idx = list.findIndex((a) => a.id === ui.lightboxId);
      if (idx === -1) return;
      const step = e.key === 'ArrowRight' ? 1 : -1;
      const next = list[(idx + step + list.length) % list.length];
      if (next) openLightbox(next.id, 0);
    } else if (ui.lightboxId && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      const item = data.artworks.find((a) => a.id === ui.lightboxId);
      if (!item) return;
      const imgs = getArtworkImages(item);
      if (imgs.length <= 1) return;
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      openLightbox(item.id, ui.lightboxImgIdx + step);
    }
  });

  function openLightbox(id, imgIdx = 0) {
    const list = getVisibleArtworks();
    const idx = list.findIndex((a) => a.id === id);
    if (idx === -1) return;
    const item = list[idx];
    const imgs = getArtworkImages(item);
    const activeImgIdx = imgs.length ? ((imgIdx % imgs.length) + imgs.length) % imgs.length : 0;
    ui.lightboxId = id;
    ui.lightboxImgIdx = activeImgIdx;
    const extUrl = safeUrl(item.link);
    const hasGallery = imgs.length > 1;

    showModal(`
      <div class="lightbox-shell" role="dialog" aria-modal="true" aria-label="${esc(item.title)}">
        <div class="lightbox-top">
          <span>${String(idx + 1).padStart(2, '0')} / ${String(list.length).padStart(2, '0')}${hasGallery ? ` · image ${activeImgIdx + 1}/${imgs.length}` : ''}</span>
          <button type="button" data-close-modal>close ×</button>
        </div>
        <div class="lightbox-grid">
          <div class="lightbox-media ${hasGallery ? 'lightbox-media--multi' : ''}">
            ${renderMediaContent(item, idx, imgs[activeImgIdx] || '')}
            ${hasGallery ? `
              <div class="lb-gallery-bar" aria-label="artwork images">
                <button type="button" class="lb-img-nav" id="lbPrevImg" aria-label="previous image">&larr; img</button>
                <div class="lb-thumbs">
                  ${imgs.map((src, i) => `
                    <button
                      type="button"
                      class="lb-thumb ${i === activeImgIdx ? 'is-active' : ''}"
                      data-lb-img-idx="${i}"
                      aria-label="view image ${i + 1}"
                      aria-current="${i === activeImgIdx ? 'true' : 'false'}"
                    >
                      <img src="${esc(src)}" alt="${esc(item.title)} (${i + 1})" referrerpolicy="no-referrer" draggable="false">
                    </button>
                  `).join('')}
                </div>
                <button type="button" class="lb-img-nav" id="lbNextImg" aria-label="next image">img &rarr;</button>
              </div>
            ` : ''}
          </div>
          <div class="lightbox-info">
            <h2 class="lightbox-title">${esc(item.title)}</h2>
            <div class="lightbox-meta">
              <div>${esc(item.year)} · ${esc(item.category.toLowerCase())}${hasGallery ? ` · ${imgs.length} images` : ''}</div>
              <div>${esc(item.medium)}</div>
              ${item.dimensions ? `<div>${esc(item.dimensions)}</div>` : ''}
            </div>
            ${item.description ? `<p class="lightbox-desc">${esc(item.description)}</p>` : ''}
            <div class="lightbox-ops">
              <button type="button" id="lbPrev">&larr; prev</button>
              <button type="button" id="lbNext">next &rarr;</button>
              ${extUrl ? `<a href="${esc(extUrl)}" target="_blank" rel="noopener noreferrer">link &nearr;</a>` : ''}
            </div>
          </div>
        </div>
      </div>
    `, true);

    document.getElementById('lbPrev').addEventListener('click', () => {
      openLightbox(list[(idx - 1 + list.length) % list.length].id, 0);
    });
    document.getElementById('lbNext').addEventListener('click', () => {
      openLightbox(list[(idx + 1) % list.length].id, 0);
    });

    if (hasGallery) {
      document.getElementById('lbPrevImg').addEventListener('click', () => {
        openLightbox(id, activeImgIdx - 1);
      });
      document.getElementById('lbNextImg').addEventListener('click', () => {
        openLightbox(id, activeImgIdx + 1);
      });
      modalRoot.querySelectorAll('[data-lb-img-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          openLightbox(id, Number(btn.dataset.lbImgIdx || 0));
        });
      });
    }
  }

  window.addEventListener('popstate', () => {
    ui.route = parseHash();
    render();
  });

  document.title = (ui.route === 'home'
    ? (data.profile.brand || 'net.index')
    : `${ui.route} — ${data.profile.brand || 'net.index'}`).toLowerCase();
  render();
})();
