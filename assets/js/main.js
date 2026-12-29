(function () {
  const WA_NUMBER = '263786890345';

  // 1. Fumati-style Loader
  const loader = document.getElementById('site-loader');
  if (loader) {
    const isQuick = sessionStorage.getItem('ac_visited') === '1';
    if (isQuick) loader.classList.add('is-quick');
    sessionStorage.setItem('ac_visited', '1');

    const nameEl = loader.querySelector('.loader-name');
    if (nameEl) {
      const text = nameEl.dataset.text || 'ALL CLEAN';
      nameEl.innerHTML = text
        .split('')
        .map((ch, i) => `<span style="animation-delay:${(isQuick ? 0.02 : 0.05) * i}s">${ch === ' ' ? '&nbsp;' : ch}</span>`)
        .join('');
    }

    const taglineEl = loader.querySelector('.loader-tagline');
    const barEl = loader.querySelector('.loader-progress-bar');
    const tagline = 'PROFESSIONAL CLEANING SOLUTIONS';

    if (isQuick) {
      if (taglineEl) taglineEl.textContent = tagline;
      if (barEl) barEl.style.width = '100%';
      setTimeout(() => loader.classList.add('is-splitting'), 260);
      setTimeout(() => loader.classList.add('is-done'), 650);
    } else {
      let idx = 0;
      const timer = setInterval(() => {
        idx += 2;
        if (taglineEl) taglineEl.textContent = tagline.slice(0, idx);
        if (barEl) barEl.style.width = `${Math.min(100, Math.round((idx / tagline.length) * 100))}%`;
        if (idx >= tagline.length) {
          clearInterval(timer);
          setTimeout(() => loader.classList.add('is-splitting'), 220);
          setTimeout(() => loader.classList.add('is-done'), 900);
        }
      }, 36);
    }
  }

  // 2. Sticky Header & Mobile Nav
  const header = document.getElementById('site-header');
  if (header && !header.classList.contains('solid')) {
    const onScroll = () => {
      if (window.scrollY > 32) header.classList.add('scrolled');
      else header.classList.remove('scrolled');
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  const menuBtn = document.getElementById('menu-toggle');
  const navLinks = document.getElementById('nav-links');
  if (menuBtn && navLinks) {
    menuBtn.addEventListener('click', () => navLinks.classList.toggle('open'));
  }

  // 3. Hero Slideshow + Rotating Line + Glass Card
  const slides = Array.from(document.querySelectorAll('.hero-slide'));
  const rotatingEl = document.getElementById('hero-rotating');
  const slideNumEl = document.getElementById('glass-num');
  const slideCapEl = document.getElementById('glass-caption');
  const glassBar = document.getElementById('glass-bar-fill');

  if (slides.length) {
    const lines = [
      'Your trusted partner in cleaning detergents, mining chemicals and professional hygiene solutions.',
      'We manufacture concentrated cleaning, mining & water treatment chemicals.',
      'We supply PPE, sanitary wear, car care & commercial floor equipment.',
      'We deliver commercial, industrial, post-construction & deep cleaning.'
    ];
    const captions = [
      'Commercial & Industrial Cleaning',
      'Concentrated Detergent Manufacturing',
      'PPE, Sanitary Wear & Equipment',
      'Deep Sanitisation & Fumigation'
    ];
    let current = 0;
    const DURATION = 5500;

    function showSlide(nextIdx) {
      slides.forEach((s, i) => s.classList.toggle('active', i === nextIdx));
      if (slideNumEl) slideNumEl.textContent = `0${nextIdx + 1} / 0${slides.length}`;
      if (slideCapEl) slideCapEl.textContent = captions[nextIdx] || '';
      if (rotatingEl) {
        rotatingEl.classList.add('is-changing');
        setTimeout(() => {
          rotatingEl.textContent = lines[nextIdx] || '';
          rotatingEl.classList.remove('is-changing');
        }, 220);
      }
      if (glassBar) {
        glassBar.style.transition = 'none';
        glassBar.style.width = '0%';
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            glassBar.style.transition = `width ${DURATION}ms linear`;
            glassBar.style.width = '100%';
          });
        });
      }
      current = nextIdx;
    }

    showSlide(0);
    setInterval(() => showSlide((current + 1) % slides.length), DURATION);
  }

  // 4. Staggered Scroll Reveal
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && revealEls.length) {
    revealEls.forEach((el) => {
      const parent = el.parentElement;
      if (parent) {
        const siblings = Array.from(parent.children).filter((c) => c.classList.contains('reveal'));
        const idx = siblings.indexOf(el);
        if (idx > 0) el.style.transitionDelay = `${Math.min(idx * 90, 360)}ms`;
      }
    });
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in-view');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('in-view'));
  }

  // 5. Parallax Scroll (Bands + Stacked About Photos)
  const parallaxBgs = Array.from(document.querySelectorAll('.parallax-bg'));
  const stackedSub = document.querySelector('.stacked-sub');
  if ((parallaxBgs.length || stackedSub) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let ticking = false;
    const updateParallax = () => {
      parallaxBgs.forEach((bg) => {
        const rect = bg.parentElement.getBoundingClientRect();
        const offset = (rect.top - window.innerHeight / 2) * 0.16;
        bg.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
      });
      if (stackedSub) {
        const rect = stackedSub.parentElement.getBoundingClientRect();
        const offset = (rect.top - window.innerHeight / 2) * -0.06;
        stackedSub.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
      }
      ticking = false;
    };
    window.addEventListener('scroll', () => {
      if (!ticking) {
        requestAnimationFrame(updateParallax);
        ticking = true;
      }
    }, { passive: true });
    updateParallax();
  }

  // 6. Floating WhatsApp Bubble
  const waBubble = document.getElementById('wa-bubble');
  const waClose = document.getElementById('wa-bubble-close');
  if (waBubble) {
    const timer = setTimeout(() => {
      if (!sessionStorage.getItem('ac_wa_closed')) {
        waBubble.classList.add('visible');
      }
    }, 2500);
    if (waClose) {
      waClose.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        clearTimeout(timer);
        waBubble.classList.remove('visible');
        sessionStorage.setItem('ac_wa_closed', '1');
      });
    }
  }

  // 7. FAQ Accordion
  function bindFaqToggles(root = document) {
    root.querySelectorAll('.faq-q').forEach((btn) => {
      btn.addEventListener('click', () => {
        btn.parentElement.classList.toggle('open');
      });
    });
  }
  bindFaqToggles();

  // 8. Contact Form -> WhatsApp
  const contactForm = document.getElementById('contact-wa-form');
  if (contactForm) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('cf-name')?.value.trim() || '';
      const service = document.getElementById('cf-service')?.value.trim() || '';
      const msg = document.getElementById('cf-msg')?.value.trim() || '';
      const text = `Hi All Clean, I am ${name}. Service needed: ${service}. ${msg}`;
      window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    });
  }

  // 9. Hydrate Dynamic Content from /api/content
  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  fetch('/api/content')
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (!data) return;

      // Media slots
      if (data.media) {
        document.querySelectorAll('[data-media-slot]').forEach((el) => {
          const slot = el.getAttribute('data-media-slot');
          const url = data.media?.[slot]?.url;
          if (!url) return;
          if (el.tagName === 'IMG') el.src = url;
          else el.style.backgroundImage = `url('${url}')`;
        });
      }

      // Services cards
      const servicesTarget = document.getElementById('dynamic-services');
      if (servicesTarget && Array.isArray(data.services)) {
        const limit = Number(servicesTarget.dataset.limit || 0);
        const list = limit > 0 ? data.services.slice(0, limit) : data.services;
        servicesTarget.innerHTML = list
          .map(
            (s) => `
          <article class="service-card reveal in-view">
            <img src="${esc(s.image)}" alt="${esc(s.title)}" loading="lazy" />
            <div class="service-card-body">
              <span class="service-cat">${esc(s.category)}</span>
              <h3>${esc(s.title)}</h3>
              <p>${esc(s.summary)}</p>
              <a class="text-link" href="https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(`Hi All Clean, I'd like a quote for ${s.title}`)}" target="_blank" rel="noopener">Request quote &rarr;</a>
            </div>
          </article>`
          )
          .join('');
      }

      // FAQs
      const faqTarget = document.getElementById('dynamic-faqs');
      if (faqTarget && Array.isArray(data.faqs)) {
        const limit = Number(faqTarget.dataset.limit || 0);
        const list = limit > 0 ? data.faqs.slice(0, limit) : data.faqs;
        faqTarget.innerHTML = list
          .map(
            (f) => `
          <div class="faq-item">
            <button class="faq-q" type="button">
              <span>${esc(f.question)}</span>
              <span class="faq-icon">+</span>
            </button>
            <div class="faq-a"><p>${esc(f.answer)}</p></div>
          </div>`
          )
          .join('');
        bindFaqToggles(faqTarget);
      }

      // Latest 3 Blog Posts on Homepage
      const blogTarget = document.getElementById('dynamic-blog-home');
      if (blogTarget && Array.isArray(data.posts)) {
        const list = data.posts.slice(0, 3);
        blogTarget.innerHTML = list
          .map((p) => {
            const d = p.publishedAt
              ? new Date(p.publishedAt).toLocaleDateString('en-ZW', { year: 'numeric', month: 'short', day: 'numeric' })
              : '';
            return `
            <article class="blog-card reveal in-view">
              <a href="/blog/${esc(p.slug)}" class="blog-card-img">
                <img src="${esc(p.cover || '/assets/img/team-lobby.jpg')}" alt="${esc(p.title)}" loading="lazy" />
              </a>
              <div class="blog-card-body">
                <span class="blog-date">${esc(d)}</span>
                <h3><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a></h3>
                <p>${esc(p.summary)}</p>
                <a href="/blog/${esc(p.slug)}" class="text-link">Read article &rarr;</a>
              </div>
            </article>`;
          })
          .join('');
      }
    })
    .catch(() => {});
})();
