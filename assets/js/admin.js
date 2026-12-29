(function () {
  const loginView = document.getElementById('login-view');
  const appView = document.getElementById('app-view');
  const loginForm = document.getElementById('login-form');
  const loginError = document.getElementById('login-error');
  const panel = document.getElementById('panel-content');
  const toastEl = document.getElementById('toast');
  const fileInput = document.getElementById('hidden-file-input');
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');

  let state = { tab: 'dashboard', media: {}, faqs: [], services: [], posts: [], editingPost: null, editingServiceIdx: null, editingFaqIdx: null };

  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(() => (toastEl.hidden = true), 3000);
  }

  async function api(url, opts = {}) {
    const headers = { ...(opts.headers || {}) };
    if (opts.method && opts.method !== 'GET') headers['x-cs'] = '1';
    const res = await fetch(url, { ...opts, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  // Client-side resize to max 1920px JPEG before upload
  function shrinkImageToJpeg(file, maxDim = 1920) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error('Image compression failed'))),
          'image/jpeg',
          0.86
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Could not read image'));
      };
      img.src = url;
    });
  }

  function pickAndUpload(slot, onDone) {
    fileInput.value = '';
    fileInput.onchange = async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        toast('Resizing & uploading...');
        const blob = await shrinkImageToJpeg(file, 1920);
        const fd = new FormData();
        fd.append('file', blob, `${slot || 'image'}.jpg`);
        if (slot) fd.append('slot', slot);
        const res = await api('/api/upload', { method: 'POST', body: fd });
        toast('Photo uploaded');
        await loadAllData();
        if (onDone) onDone(res.url);
        else render();
      } catch (err) {
        toast(err.message);
      }
    };
    fileInput.click();
  }

  async function loadAllData() {
    const [content, postsData] = await Promise.all([api('/api/content'), api('/api/posts')]);
    state.media = content.media || {};
    state.faqs = content.faqs || [];
    state.services = content.services || [];
    state.posts = postsData.posts || [];
  }

  function renderMediaRows(title, subtitle, prefixList) {
    const entries = Object.entries(state.media).filter(([k]) => prefixList.some((p) => k.startsWith(p)));
    return `
      <h1 class="page-title">${esc(title)}</h1>
      <p class="page-sub">${esc(subtitle)}</p>
      <div class="list-rows">
        ${entries
          .map(
            ([slot, info]) => `
          <div class="list-row">
            <img class="row-thumb" src="${esc(info.url)}" alt="${esc(info.label)}" />
            <div>
              <div class="row-title">${esc(info.label)}</div>
              <div class="row-meta"><span class="badge ${info.custom ? 'custom' : ''}">${info.custom ? 'Custom' : 'Default'}</span> ${esc(slot)}</div>
            </div>
            <div class="row-actions">
              <button type="button" class="btn btn-primary btn-sm" data-upload-slot="${esc(slot)}">Replace</button>
              ${info.custom ? `<button type="button" class="btn btn-secondary btn-sm" data-reset-slot="${esc(slot)}">Reset</button>` : ''}
            </div>
          </div>`
          )
          .join('')}
      </div>`;
  }

  function renderDashboard() {
    const customCount = Object.values(state.media).filter((m) => m.custom).length;
    const pubCount = state.posts.filter((p) => p.status === 'published').length;
    return `
      <h1 class="page-title">Dashboard</h1>
      <p class="page-sub">Manage your All Clean website photos, service cards, FAQs, and SEO blog articles.</p>
      <div class="stats-grid">
        <div class="stat-card"><span>Custom Photos</span><strong>${customCount}</strong></div>
        <div class="stat-card"><span>Service Cards</span><strong>${state.services.length}</strong></div>
        <div class="stat-card"><span>Published Articles</span><strong>${pubCount}</strong></div>
        <div class="stat-card"><span>FAQs</span><strong>${state.faqs.length}</strong></div>
      </div>
      <div class="box">
        <h3>Quick actions</h3>
        <div class="quick-actions">
          <button type="button" class="btn btn-primary" data-goto="hero">Update Hero Photos</button>
          <button type="button" class="btn btn-secondary" data-goto="articles">Write New Article</button>
          <button type="button" class="btn btn-secondary" data-goto="faqs">Manage FAQs</button>
          <button type="button" class="btn btn-secondary" data-goto="password">Change Password</button>
        </div>
      </div>`;
  }

  function renderServices() {
    if (state.editingServiceIdx !== null) {
      const s = state.services[state.editingServiceIdx] || { id: '', title: '', category: 'Cleaning Services', summary: '', image: '/assets/img/team-lobby.jpg' };
      return `
        <h1 class="page-title">${state.editingServiceIdx === -1 ? 'Add Service Card' : 'Edit Service Card'}</h1>
        <p class="page-sub">Update service title, category, summary, and photo.</p>
        <form id="service-form" class="box">
          <div class="field"><label>Title</label><input id="svc-title" required value="${esc(s.title)}" /></div>
          <div class="field"><label>Category</label><input id="svc-cat" required value="${esc(s.category)}" /></div>
          <div class="field"><label>Summary</label><textarea id="svc-sum" rows="3" required>${esc(s.summary)}</textarea></div>
          <div class="field">
            <label>Image URL</label>
            <div style="display:flex;gap:8px;">
              <input id="svc-img" required value="${esc(s.image)}" />
              <button type="button" id="svc-upload-btn" class="btn btn-secondary">Upload</button>
            </div>
          </div>
          <div style="display:flex;gap:10px;">
            <button type="submit" class="btn btn-primary">Save Service</button>
            <button type="button" id="svc-cancel" class="btn btn-secondary">Cancel</button>
          </div>
        </form>`;
    }

    return `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <h1 class="page-title">Service cards</h1>
        <button type="button" id="add-svc-btn" class="btn btn-primary">+ Add Service</button>
      </div>
      <p class="page-sub">Add, edit, or reorder the services displayed on the Home and Services pages.</p>
      <div class="list-rows">
        ${state.services
          .map(
            (s, i) => `
          <div class="list-row">
            <img class="row-thumb" src="${esc(s.image)}" alt="${esc(s.title)}" />
            <div>
              <div class="row-title">${esc(s.title)}</div>
              <div class="row-meta"><span class="badge">${esc(s.category)}</span> ${esc(s.summary.slice(0, 75))}...</div>
            </div>
            <div class="row-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-svc-up="${i}">&uarr;</button>
              <button type="button" class="btn btn-secondary btn-sm" data-svc-down="${i}">&darr;</button>
              <button type="button" class="btn btn-primary btn-sm" data-svc-edit="${i}">Edit</button>
              <button type="button" class="btn btn-danger btn-sm" data-svc-del="${i}">Delete</button>
            </div>
          </div>`
          )
          .join('')}
      </div>`;
  }

  function renderFaqs() {
    if (state.editingFaqIdx !== null) {
      const f = state.faqs[state.editingFaqIdx] || { id: '', question: '', answer: '' };
      return `
        <h1 class="page-title">${state.editingFaqIdx === -1 ? 'Add FAQ' : 'Edit FAQ'}</h1>
        <p class="page-sub">Update the question and answer shown on the website.</p>
        <form id="faq-form" class="box">
          <div class="field"><label>Question</label><input id="faq-q" required value="${esc(f.question)}" /></div>
          <div class="field"><label>Answer</label><textarea id="faq-a" rows="4" required>${esc(f.answer)}</textarea></div>
          <div style="display:flex;gap:10px;">
            <button type="submit" class="btn btn-primary">Save FAQ</button>
            <button type="button" id="faq-cancel" class="btn btn-secondary">Cancel</button>
          </div>
        </form>`;
    }

    return `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <h1 class="page-title">FAQs</h1>
        <button type="button" id="add-faq-btn" class="btn btn-primary">+ Add FAQ</button>
      </div>
      <p class="page-sub">Add, edit, reorder, or remove frequently asked questions.</p>
      <div class="list-rows">
        ${state.faqs
          .map(
            (f, i) => `
          <div class="list-row no-thumb">
            <div>
              <div class="row-title">${esc(f.question)}</div>
              <div class="row-meta">${esc(f.answer.slice(0, 100))}...</div>
            </div>
            <div class="row-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-faq-up="${i}">&uarr;</button>
              <button type="button" class="btn btn-secondary btn-sm" data-faq-down="${i}">&darr;</button>
              <button type="button" class="btn btn-primary btn-sm" data-faq-edit="${i}">Edit</button>
              <button type="button" class="btn btn-danger btn-sm" data-faq-del="${i}">Delete</button>
            </div>
          </div>`
          )
          .join('')}
      </div>`;
  }

  function renderArticles() {
    if (state.editingPost) {
      const p = state.editingPost;
      return `
        <h1 class="page-title">${p._isNew ? 'Write New Article' : 'Edit Article'}</h1>
        <p class="page-sub">Write SEO articles with a live Google search preview and cover photo.</p>
        <form id="post-form" class="box">
          <div class="field"><label>Title</label><input id="post-title" required value="${esc(p.title)}" /></div>
          <div class="field"><label>URL Slug</label><input id="post-slug" required value="${esc(p.slug)}" placeholder="e.g. office-cleaning-harare" /></div>
          <div class="field">
            <label>Meta Summary <span id="sum-count" class="char-count">${(p.summary || '').length}/160</span></label>
            <textarea id="post-summary" rows="2" maxlength="160" required>${esc(p.summary)}</textarea>
          </div>
          <div class="google-preview">
            <div class="gp-url">https://allclean.digitsdigital.co.zw/blog/<span id="gp-slug">${esc(p.slug || 'article-slug')}</span></div>
            <div id="gp-title" class="gp-title">${esc(p.title || 'Article Title')} | All Clean Harare</div>
            <div id="gp-desc" class="gp-desc">${esc(p.summary || 'Your article summary will appear here in Google search results.')}</div>
          </div>
          <div class="field">
            <label>Cover Photo URL</label>
            <div style="display:flex;gap:8px;">
              <input id="post-cover" value="${esc(p.cover || '/assets/img/team-lobby.jpg')}" />
              <button type="button" id="post-cover-upload" class="btn btn-secondary">Upload Cover</button>
            </div>
          </div>
          <div class="field">
            <label>Status</label>
            <select id="post-status">
              <option value="published" ${p.status === 'published' ? 'selected' : ''}>Published</option>
              <option value="draft" ${p.status === 'draft' ? 'selected' : ''}>Draft</option>
            </select>
          </div>
          <div class="field">
            <label>Article Content (HTML)</label>
            <div class="toolbar">
              <button type="button" data-fmt="<h2>|</h2>">H2</button>
              <button type="button" data-fmt="<h3>|</h3>">H3</button>
              <button type="button" data-fmt="<strong>|</strong>">Bold</button>
              <button type="button" data-fmt="<ul>\n<li>|</li>\n</ul>">Bullet List</button>
              <button type="button" data-fmt="<a href='https://wa.me/263786890345'>|</a>">Link</button>
            </div>
            <textarea id="post-body" rows="10" required>${esc(p.body || '')}</textarea>
          </div>
          <div style="display:flex;gap:10px;">
            <button type="submit" class="btn btn-primary">Save Article</button>
            <button type="button" id="post-cancel" class="btn btn-secondary">Cancel</button>
          </div>
        </form>`;
    }

    return `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <h1 class="page-title">Articles</h1>
        <button type="button" id="new-post-btn" class="btn btn-primary">+ New Article</button>
      </div>
      <p class="page-sub">Publish local SEO guides and checklists to rank for cleaning services in Harare and Zimbabwe.</p>
      <div class="list-rows">
        ${state.posts
          .map(
            (p) => `
          <div class="list-row">
            <img class="row-thumb" src="${esc(p.cover || '/assets/img/team-lobby.jpg')}" alt="${esc(p.title)}" />
            <div>
              <div class="row-title">${esc(p.title)}</div>
              <div class="row-meta"><span class="badge ${p.status}">${esc(p.status)}</span> /blog/${esc(p.slug)}</div>
            </div>
            <div class="row-actions">
              <a href="/blog/${esc(p.slug)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">View</a>
              <button type="button" class="btn btn-primary btn-sm" data-post-edit="${esc(p.slug)}">Edit</button>
              <button type="button" class="btn btn-danger btn-sm" data-post-del="${esc(p.slug)}">Delete</button>
            </div>
          </div>`
          )
          .join('')}
      </div>`;
  }

  function renderPassword() {
    return `
      <h1 class="page-title">Password</h1>
      <p class="page-sub">Change your admin dashboard password. Use at least 8 characters.</p>
      <form id="pw-form" class="box" style="max-width:460px;">
        <div class="field"><label>Current Password</label><input id="pw-cur" type="password" required /></div>
        <div class="field"><label>New Password</label><input id="pw-new" type="password" minlength="8" required /></div>
        <div id="pw-msg" class="form-msg" hidden></div>
        <button type="submit" class="btn btn-primary">Update Password</button>
      </form>`;
  }

  function render() {
    document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.tab === state.tab));
    if (state.tab === 'dashboard') panel.innerHTML = renderDashboard();
    else if (state.tab === 'hero') panel.innerHTML = renderMediaRows('Hero slideshow', 'Replace or reset the 4 rotating hero photos on the homepage.', ['hero_']);
    else if (state.tab === 'sections') panel.innerHTML = renderMediaRows('Section photos', 'Replace or reset the About stacked photos and parallax background bands.', ['about_', 'parallax_']);
    else if (state.tab === 'gallery') panel.innerHTML = renderMediaRows('Gallery', 'Manage the 6 work-in-action gallery photos.', ['gallery_']);
    else if (state.tab === 'banners') panel.innerHTML = renderMediaRows('Page banners', 'Replace or reset the header banner images for inner pages.', ['banner_']);
    else if (state.tab === 'services') panel.innerHTML = renderServices();
    else if (state.tab === 'articles') panel.innerHTML = renderArticles();
    else if (state.tab === 'faqs') panel.innerHTML = renderFaqs();
    else if (state.tab === 'password') panel.innerHTML = renderPassword();
    bindPanelEvents();
  }

  function bindPanelEvents() {
    panel.querySelectorAll('[data-goto]').forEach((b) =>
      b.addEventListener('click', () => {
        state.tab = b.dataset.goto;
        render();
      })
    );

    panel.querySelectorAll('[data-upload-slot]').forEach((b) =>
      b.addEventListener('click', () => pickAndUpload(b.dataset.uploadSlot))
    );

    panel.querySelectorAll('[data-reset-slot]').forEach((b) =>
      b.addEventListener('click', async () => {
        await api('/api/media/reset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slot: b.dataset.resetSlot })
        });
        toast('Photo reset to default');
        await loadAllData();
        render();
      })
    );

    // Services
    const addSvc = document.getElementById('add-svc-btn');
    if (addSvc) addSvc.onclick = () => { state.editingServiceIdx = -1; render(); };
    const svcCancel = document.getElementById('svc-cancel');
    if (svcCancel) svcCancel.onclick = () => { state.editingServiceIdx = null; render(); };
    const svcUpload = document.getElementById('svc-upload-btn');
    if (svcUpload) svcUpload.onclick = () => pickAndUpload('', (url) => { document.getElementById('svc-img').value = url; });
    const svcForm = document.getElementById('service-form');
    if (svcForm) {
      svcForm.onsubmit = async (e) => {
        e.preventDefault();
        const item = {
          id: `svc-${Date.now()}`,
          title: document.getElementById('svc-title').value.trim(),
          category: document.getElementById('svc-cat').value.trim(),
          summary: document.getElementById('svc-sum').value.trim(),
          image: document.getElementById('svc-img').value.trim()
        };
        if (state.editingServiceIdx === -1) state.services.push(item);
        else state.services[state.editingServiceIdx] = { ...state.services[state.editingServiceIdx], ...item };
        await api('/api/services', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ services: state.services }) });
        state.editingServiceIdx = null;
        toast('Services saved');
        render();
      };
    }
    panel.querySelectorAll('[data-svc-edit]').forEach((b) => (b.onclick = () => { state.editingServiceIdx = Number(b.dataset.svcEdit); render(); }));
    panel.querySelectorAll('[data-svc-del]').forEach((b) => (b.onclick = async () => {
      state.services.splice(Number(b.dataset.svcDel), 1);
      await api('/api/services', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ services: state.services }) });
      toast('Service removed');
      render();
    }));
    panel.querySelectorAll('[data-svc-up], [data-svc-down]').forEach((b) => (b.onclick = async () => {
      const idx = Number(b.dataset.svcUp ?? b.dataset.svcDown);
      const swap = b.dataset.svcUp !== undefined ? idx - 1 : idx + 1;
      if (swap < 0 || swap >= state.services.length) return;
      [state.services[idx], state.services[swap]] = [state.services[swap], state.services[idx]];
      await api('/api/services', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ services: state.services }) });
      render();
    }));

    // FAQs
    const addFaq = document.getElementById('add-faq-btn');
    if (addFaq) addFaq.onclick = () => { state.editingFaqIdx = -1; render(); };
    const faqCancel = document.getElementById('faq-cancel');
    if (faqCancel) faqCancel.onclick = () => { state.editingFaqIdx = null; render(); };
    const faqForm = document.getElementById('faq-form');
    if (faqForm) {
      faqForm.onsubmit = async (e) => {
        e.preventDefault();
        const item = {
          id: `faq-${Date.now()}`,
          question: document.getElementById('faq-q').value.trim(),
          answer: document.getElementById('faq-a').value.trim()
        };
        if (state.editingFaqIdx === -1) state.faqs.push(item);
        else state.faqs[state.editingFaqIdx] = { ...state.faqs[state.editingFaqIdx], ...item };
        await api('/api/faqs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ faqs: state.faqs }) });
        state.editingFaqIdx = null;
        toast('FAQs saved');
        render();
      };
    }
    panel.querySelectorAll('[data-faq-edit]').forEach((b) => (b.onclick = () => { state.editingFaqIdx = Number(b.dataset.faqEdit); render(); }));
    panel.querySelectorAll('[data-faq-del]').forEach((b) => (b.onclick = async () => {
      state.faqs.splice(Number(b.dataset.faqDel), 1);
      await api('/api/faqs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ faqs: state.faqs }) });
      toast('FAQ removed');
      render();
    }));
    panel.querySelectorAll('[data-faq-up], [data-faq-down]').forEach((b) => (b.onclick = async () => {
      const idx = Number(b.dataset.faqUp ?? b.dataset.faqDown);
      const swap = b.dataset.faqUp !== undefined ? idx - 1 : idx + 1;
      if (swap < 0 || swap >= state.faqs.length) return;
      [state.faqs[idx], state.faqs[swap]] = [state.faqs[swap], state.faqs[idx]];
      await api('/api/faqs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ faqs: state.faqs }) });
      render();
    }));

    // Articles
    const newPostBtn = document.getElementById('new-post-btn');
    if (newPostBtn) newPostBtn.onclick = () => {
      state.editingPost = { _isNew: true, title: '', slug: '', summary: '', cover: '/assets/img/team-lobby.jpg', status: 'published', body: '<h2>Section heading</h2>\n<p>Write your article here...</p>' };
      render();
    };
    const postCancel = document.getElementById('post-cancel');
    if (postCancel) postCancel.onclick = () => { state.editingPost = null; render(); };
    const coverUpload = document.getElementById('post-cover-upload');
    if (coverUpload) coverUpload.onclick = () => pickAndUpload('', (url) => { document.getElementById('post-cover').value = url; });

    panel.querySelectorAll('[data-post-edit]').forEach((b) => (b.onclick = async () => {
      const res = await api(`/api/posts?slug=${encodeURIComponent(b.dataset.postEdit)}`);
      state.editingPost = res.post;
      render();
    }));
    panel.querySelectorAll('[data-post-del]').forEach((b) => (b.onclick = async () => {
      await api(`/api/posts?slug=${encodeURIComponent(b.dataset.postDel)}`, { method: 'DELETE' });
      toast('Article deleted');
      await loadAllData();
      render();
    }));

    const postForm = document.getElementById('post-form');
    if (postForm) {
      const titleIn = document.getElementById('post-title');
      const slugIn = document.getElementById('post-slug');
      const sumIn = document.getElementById('post-summary');
      const bodyIn = document.getElementById('post-body');
      const updatePreview = () => {
        if (state.editingPost._isNew) {
          slugIn.value = titleIn.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        }
        document.getElementById('sum-count').textContent = `${sumIn.value.length}/160`;
        document.getElementById('gp-slug').textContent = slugIn.value || 'article-slug';
        document.getElementById('gp-title').textContent = `${titleIn.value || 'Article Title'} | All Clean Harare`;
        document.getElementById('gp-desc').textContent = sumIn.value || 'Your article summary will appear here.';
      };
      titleIn.oninput = updatePreview;
      slugIn.oninput = updatePreview;
      sumIn.oninput = updatePreview;

      panel.querySelectorAll('[data-fmt]').forEach((btn) =>
        btn.addEventListener('click', () => {
          const [before, after] = btn.dataset.fmt.split('|');
          const start = bodyIn.selectionStart;
          const end = bodyIn.selectionEnd;
          const sel = bodyIn.value.slice(start, end) || 'text';
          bodyIn.value = bodyIn.value.slice(0, start) + before + sel + after + bodyIn.value.slice(end);
          bodyIn.focus();
        })
      );

      postForm.onsubmit = async (e) => {
        e.preventDefault();
        await api('/api/posts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: titleIn.value.trim(),
            slug: slugIn.value.trim(),
            summary: sumIn.value.trim(),
            cover: document.getElementById('post-cover').value.trim(),
            status: document.getElementById('post-status').value,
            body: bodyIn.value
          })
        });
        state.editingPost = null;
        toast('Article saved');
        await loadAllData();
        render();
      };
    }

    // Password
    const pwForm = document.getElementById('pw-form');
    if (pwForm) {
      pwForm.onsubmit = async (e) => {
        e.preventDefault();
        const msg = document.getElementById('pw-msg');
        msg.hidden = true;
        try {
          await api('/api/auth/password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              currentPassword: document.getElementById('pw-cur').value,
              newPassword: document.getElementById('pw-new').value
            })
          });
          msg.className = 'form-msg ok';
          msg.textContent = 'Password updated successfully.';
          msg.hidden = false;
          pwForm.reset();
        } catch (err) {
          msg.className = 'form-msg error';
          msg.textContent = err.message;
          msg.hidden = false;
        }
      };
    }
  }

  // Sidebar navigation
  document.querySelectorAll('.nav-item').forEach((b) =>
    b.addEventListener('click', () => {
      state.tab = b.dataset.tab;
      state.editingPost = null;
      state.editingServiceIdx = null;
      state.editingFaqIdx = null;
      sidebar.classList.remove('open');
      backdrop.classList.remove('open');
      render();
    })
  );

  document.getElementById('mobile-menu-btn').onclick = () => {
    sidebar.classList.add('open');
    backdrop.classList.add('open');
  };
  backdrop.onclick = () => {
    sidebar.classList.remove('open');
    backdrop.classList.remove('open');
  };

  document.getElementById('logout-btn').onclick = async () => {
    await api('/api/auth/logout', { method: 'POST' });
    appView.hidden = true;
    loginView.hidden = false;
  };

  loginForm.onsubmit = async (e) => {
    e.preventDefault();
    loginError.hidden = true;
    const btn = document.getElementById('login-btn');
    btn.disabled = true;
    btn.textContent = 'Checking...';
    try {
      await api('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: document.getElementById('login-password').value })
      });
      await loadAllData();
      loginView.hidden = true;
      appView.hidden = false;
      render();
    } catch (err) {
      loginError.textContent = err.message;
      loginError.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Sign In';
    }
  };

  // Check session on load
  api('/api/auth/me')
    .then(async (res) => {
      if (res.authenticated) {
        await loadAllData();
        loginView.hidden = true;
        appView.hidden = false;
        render();
      }
    })
    .catch(() => {});
})();
