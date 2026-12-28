/* Skyloop — motion engine and interactions. No dependencies. */
document.addEventListener('DOMContentLoaded', () => {
  'use strict';
  window.__skyloop = true;

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const root = document.documentElement;

  const reducedMq = matchMedia('(prefers-reduced-motion: reduce)');
  const fineMq = matchMedia('(pointer: fine)');
  const hoverMq = matchMedia('(hover: hover) and (pointer: fine)');
  const stickyMq = matchMedia('(min-width: 900px) and (min-height: 620px) and (prefers-reduced-motion: no-preference)');

  /* ---------- Scroll engine ---------- */
  const progressBar = $('.progress span');
  const hero = $('.hero');
  const heroLayer = $('[data-parallax="hero"]');
  const band = $('.interlude');
  const bandLayer = $('[data-parallax="band"]');
  const loop = $('.loop-section');
  const watermark = $('.watermark');
  const chapters = $$('.chapter');
  const dots = $$('.dots button');

  let targetY = window.scrollY;
  let currentY = targetY;
  let rafId = null;
  let chapterIndex = -1;
  const geo = {};

  const clamp = (v) => Math.min(1, Math.max(0, v));
  const docTop = (el) => el.getBoundingClientRect().top + window.scrollY;

  function measure() {
    root.classList.toggle('is-sticky', stickyMq.matches);
    geo.vh = window.innerHeight;
    geo.max = Math.max(1, root.scrollHeight - geo.vh);
    geo.heroH = hero.offsetHeight;
    geo.bandTop = docTop(band);
    geo.bandH = band.offsetHeight;
    geo.loopTop = docTop(loop);
    geo.loopRange = Math.max(1, loop.offsetHeight - geo.vh);
    if (!stickyMq.matches) { watermark.style.transform = ''; }
    if (reducedMq.matches) {
      heroLayer.style.transform = '';
      bandLayer.style.transform = '';
    }
  }

  function setChapter(i) {
    if (i === chapterIndex) return;
    chapterIndex = i;
    chapters.forEach((c, n) => {
      c.classList.toggle('is-active', n === i);
      c.classList.toggle('is-past', n < i);
    });
    dots.forEach((d, n) => {
      if (n === i) d.setAttribute('aria-current', 'step');
      else d.removeAttribute('aria-current');
    });
  }

  function updateScene() {
    rafId = null;
    const lerp = fineMq.matches && !reducedMq.matches;
    if (lerp) {
      currentY += (targetY - currentY) * 0.085;
      if (Math.abs(targetY - currentY) < 0.1) currentY = targetY;
    } else {
      currentY = targetY;
    }

    progressBar.style.transform = `scaleX(${clamp(currentY / geo.max)})`;

    if (!reducedMq.matches) {
      if (currentY < geo.heroH) {
        const p = clamp(currentY / geo.heroH);
        heroLayer.style.transform = `translate3d(0, ${(currentY * 0.28).toFixed(1)}px, 0) scale(${(1 + p * 0.08).toFixed(4)})`;
      }
      const enter = currentY + geo.vh - geo.bandTop;
      if (enter > 0 && enter < geo.vh + geo.bandH) {
        const p = enter / (geo.vh + geo.bandH);
        bandLayer.style.transform = `translate3d(0, ${((p - 0.5) * geo.bandH * 0.2).toFixed(1)}px, 0)`;
      }
    }

    if (stickyMq.matches) {
      const p = clamp((currentY - geo.loopTop) / geo.loopRange);
      watermark.style.transform = `rotate(${(p * 70 - 20).toFixed(2)}deg) scale(${(0.9 + p * 0.25).toFixed(4)})`;
      setChapter(Math.min(2, Math.floor(p * 3)));
    }

    if (currentY !== targetY) request();
  }

  function request() {
    if (!rafId) rafId = requestAnimationFrame(updateScene);
  }

  function onScroll() {
    targetY = window.scrollY;
    root.classList.toggle('is-scrolled', targetY > 48);
    request();
  }

  let resizeQueued = false;
  function onResize() {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => {
      resizeQueued = false;
      measure();
      chapterIndex = -1;
      onScroll();
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  stickyMq.addEventListener('change', onResize);
  reducedMq.addEventListener('change', onResize);
  if ('ResizeObserver' in window) new ResizeObserver(onResize).observe(document.body);

  measure();
  currentY = targetY = window.scrollY;
  onScroll();

  dots.forEach((dot, i) => dot.addEventListener('click', () => {
    window.scrollTo({ top: geo.loopTop + geo.loopRange * ((i + 0.5) / 3), behavior: reducedMq.matches ? 'auto' : 'smooth' });
  }));

  /* ---------- Reveals ---------- */
  const revealables = $$('[data-reveal], [data-mask]');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      let n = 0;
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.style.setProperty('--stagger', `${n++ * 70}ms`);
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -8% 0px' });
    revealables.forEach((el) => io.observe(el));
  } else {
    revealables.forEach((el) => el.classList.add('is-in'));
  }
  // Drop the delay afterwards so it never slows a later transition.
  document.addEventListener('transitionend', (e) => {
    if (e.target.matches?.('[data-reveal].is-in')) e.target.style.removeProperty('--stagger');
  });

  /* ---------- Spender tabs ---------- */
  const tabs = $$('[role="tab"]');
  const pill = $('.tabs__pill');
  const screens = $$('.screen');

  function selectTab(index, focus) {
    tabs.forEach((tab, i) => {
      const on = i === index;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      $('#' + tab.getAttribute('aria-controls')).classList.toggle('is-active', on);
    });
    screens.forEach((screen) => {
      const on = screen.dataset.screen === tabs[index].id;
      screen.classList.toggle('is-active', on);
      screen.setAttribute('aria-hidden', String(!on));
    });
    pill.style.transform = `translate3d(${index * 100}%, 0, 0)`;
    if (focus) tabs[index].focus();
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => selectTab(i));
    tab.addEventListener('keydown', (e) => {
      const last = tabs.length - 1;
      const next = { ArrowRight: i === last ? 0 : i + 1, ArrowLeft: i === 0 ? last : i - 1, Home: 0, End: last }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      selectTab(next, true);
    });
  });

  /* ---------- Mobile menu ---------- */
  const menu = $('#menu');
  const menuBtn = $('.menu-btn');
  const behind = [$('#main'), $('footer'), $('.logo', $('.site-header'))];
  let closeTimer;

  const menuOpen = () => menuBtn.getAttribute('aria-expanded') === 'true';

  function openMenu() {
    clearTimeout(closeTimer);
    menu.hidden = false;
    void menu.offsetWidth; // start the transition from the hidden state
    menu.classList.add('is-open');
    menuBtn.setAttribute('aria-expanded', 'true');
    menuBtn.setAttribute('aria-label', 'Close menu');
    root.classList.add('is-scrolled');
    behind.forEach((el) => { el.inert = true; });
    $('a', menu).focus({ preventScroll: true });
  }

  function closeMenu(restoreFocus) {
    if (!menuOpen()) return;
    menu.classList.remove('is-open');
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.setAttribute('aria-label', 'Open menu');
    root.classList.toggle('is-scrolled', window.scrollY > 48);
    behind.forEach((el) => { el.inert = false; });
    closeTimer = setTimeout(() => { menu.hidden = true; }, reducedMq.matches ? 0 : 300);
    if (restoreFocus) menuBtn.focus();
  }

  menuBtn.addEventListener('click', () => (menuOpen() ? closeMenu(true) : openMenu()));
  $$('a', menu).forEach((a) => a.addEventListener('click', () => closeMenu(false)));
  matchMedia('(min-width: 769px)').addEventListener('change', (e) => { if (e.matches) closeMenu(false); });

  document.addEventListener('keydown', (e) => {
    if (!menuOpen()) return;
    if (e.key === 'Escape') { closeMenu(true); return; }
    if (e.key !== 'Tab') return;
    const items = [menuBtn, ...$$('a', menu)];
    const i = items.indexOf(document.activeElement);
    const next = e.shiftKey ? (i <= 0 ? items.length - 1 : i - 1) : (i === items.length - 1 ? 0 : i + 1);
    e.preventDefault();
    items[next].focus();
  });

  /* ---------- Waitlist (local demo: nothing is sent or stored) ---------- */
  const form = $('.form');
  const input = $('#email');
  const msg = $('#email-msg');
  const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;
  let touched = false;

  function setMessage(text, state) {
    msg.textContent = text;
    msg.className = 'form__msg' + (state ? ` is-${state}` : '');
    input.setAttribute('aria-invalid', String(state === 'error'));
  }

  function errorFor(value) {
    if (!value) return 'Enter your email address.';
    return EMAIL.test(value) ? '' : 'That address looks incomplete. Use the form name@example.com.';
  }

  input.addEventListener('input', () => {
    if (!touched) { setMessage('', ''); return; }
    const error = errorFor(input.value.trim());
    setMessage(error, error ? 'error' : '');
  });
  input.addEventListener('blur', () => {
    if (!input.value.trim()) return;
    touched = true;
    const error = errorFor(input.value.trim());
    if (error) setMessage(error, 'error');
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    touched = true;
    const error = errorFor(input.value.trim());
    if (error) {
      setMessage(error, 'error');
      input.focus();
      return;
    }
    // TODO before launch: send the address to your form service here,
    // then show success only after it confirms.
    form.reset();
    touched = false;
    setMessage('This is a preview: sign-ups aren’t connected yet, so your email wasn’t sent or saved. Follow @skylooplk for launch news.', 'done');
  });

  /* ---------- Back to top ---------- */
  $('.to-top').addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reducedMq.matches ? 'auto' : 'smooth' });
    $('.site-header .logo').focus({ preventScroll: true });
  });

  /* ---------- Pointer effects (mouse and trackpad only) ---------- */
  const device = $('.device');
  const tilt = $('.device__tilt');
  let tiltFrame = null;

  device.addEventListener('pointermove', (e) => {
    if (!hoverMq.matches || reducedMq.matches || tiltFrame) return;
    tiltFrame = requestAnimationFrame(() => {
      tiltFrame = null;
      const r = device.getBoundingClientRect();
      const x = clamp((e.clientX - r.left) / r.width) - 0.5;
      const y = clamp((e.clientY - r.top) / r.height) - 0.5;
      tilt.style.transform = `perspective(1200px) rotateX(${(-y * 12).toFixed(2)}deg) rotateY(${(x * 12).toFixed(2)}deg)`;
    });
  }, { passive: true });
  device.addEventListener('pointerleave', () => {
    cancelAnimationFrame(tiltFrame);
    tiltFrame = null;
    tilt.style.transform = '';
  });

  $$('.card').forEach((card) => {
    let frame = null;
    card.addEventListener('pointermove', (e) => {
      if (!hoverMq.matches || frame) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${(e.clientX - r.left).toFixed(0)}px`);
        card.style.setProperty('--my', `${(e.clientY - r.top).toFixed(0)}px`);
      });
    }, { passive: true });
  });
});
