/* =========================================================
   Femik — interações do site (sem dependências)
   ========================================================= */

/* ---- CONFIGURAÇÃO: troque aqui o número do WhatsApp ----
   Formato: código do país + DDD + número, só dígitos.
   */
const CONFIG = {
  whatsapp: "5577981061894",
};

/* Textos do idioma da página — injetados por tools/build.py (ver i18n/*.json) */
const I18N = window.FEMIK_I18N || { lang: "pt", msg: {}, langs: {} };
const fmt = (str, vars) => str.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");

const whatsLink = (texto) =>
  `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(texto)}`;

/* ---- Loader com o logo 3D: só na 1ª visita de cada sessão ----
   Na 1ª visita: o logo 3D aparece e some assim que a página carrega (mínimo curto de 1,2 s para o logo
   chegar a aparecer; máximo de 3,5 s). Nas páginas seguintes da mesma sessão (outro idioma, voltar,
   recarregar): sem loader e sem baixar a biblioteca 3D. */
(() => {
  const loader = document.getElementById("loader");
  const root = document.documentElement;
  let seen = false;
  try { seen = !!sessionStorage.getItem("femik-seen"); sessionStorage.setItem("femik-seen", "1"); } catch (e) {}
  if (seen || root.classList.contains("no-loader")) {
    root.classList.add("no-loader");
    loader.remove();
    document.body.classList.remove("is-loading");
    requestAnimationFrame(() => window.dispatchEvent(new Event("femik:loaded")));
    return;
  }
  const s = document.createElement("script"); // o 3D só é baixado quando o loader vai aparecer
  s.type = "module";
  s.src = document.currentScript?.dataset.logo3d || "js/logo3d.js";
  document.body.appendChild(s);
  const start = performance.now();
  let done = false;
  const hide = () => {
    if (done) return;
    done = true;
    loader.classList.add("hide");
    document.body.classList.remove("is-loading");
    window.dispatchEvent(new Event("femik:loaded"));
  };
  const onLoad = () => setTimeout(hide, Math.max(0, 1200 - (performance.now() - start)));
  if (document.readyState === "complete") onLoad();
  else window.addEventListener("load", onLoad);
  setTimeout(hide, 3500); // segurança: nunca prende o visitante
})();

/* ---- Links do WhatsApp ---- */
document.querySelectorAll(".js-whats").forEach((a) => {
  a.href = whatsLink(I18N.msg.defaultMsg);
  a.target = "_blank";
  a.rel = "noopener";
});

/* ---- Formulário → mensagem pronta no WhatsApp (no idioma da página) ---- */
document.getElementById("contact-form")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const m = I18N.msg;
  const texto =
    fmt(m.greeting, { name: f.get("name") }) +
    (f.get("company") ? fmt(m.fromCompany, { company: f.get("company") }) : "") +
    fmt(m.interest, { service: f.get("service") }) +
    (f.get("message") ? `\n\n${f.get("message")}` : "");
  window.open(whatsLink(texto), "_blank", "noopener");
});

/* ---- Navegação: fundo ao rolar + menu mobile ---- */
const nav = document.querySelector(".nav");
const menu = document.getElementById("menu");
const toggle = document.querySelector(".nav-toggle");
// transparente só na posição inicial; ao rolar, o fundo escuro volta.
// Um marcador de 8 px no topo da página avisa (IntersectionObserver é confiável no iPhone, inclusive no "embalo" da rolagem);
// o evento de scroll fica como reforço.
const atTop = () => (window.scrollY || document.documentElement.scrollTop || 0) <= 4;
const setTop = (v) => nav.classList.toggle("at-top", v);
const sentinel = document.createElement("div");
sentinel.className = "top-sentinel";
sentinel.setAttribute("aria-hidden", "true");
document.body.prepend(sentinel);
if ("IntersectionObserver" in window) new IntersectionObserver(([e]) => setTop(e.isIntersecting && atTop())).observe(sentinel);
const onScroll = () => setTop(atTop());
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();
toggle.addEventListener("click", () => {
  const open = menu.classList.toggle("open");
  nav.classList.toggle("menu-open", open);
  toggle.setAttribute("aria-expanded", open);
});
menu.querySelectorAll("a").forEach((a) =>
  a.addEventListener("click", () => {
    menu.classList.remove("open");
    nav.classList.remove("menu-open");
    toggle.setAttribute("aria-expanded", "false");
  })
);

/* ---- Carrossel de serviços ---- */
(() => {
  const root = document.querySelector(".carousel");
  const slides = [...root.querySelectorAll(".slide")];
  const dotsBox = root.querySelector(".dots");
  let i = 0;
  let timer;

  const dots = slides.map((s, n) => {
    const b = document.createElement("button");
    b.setAttribute("role", "tab");
    b.setAttribute("aria-label", s.querySelector("h2").textContent);
    b.addEventListener("click", () => { go(n); restart(); });
    dotsBox.appendChild(b);
    return b;
  });

  function go(n) {
    const next = (n + slides.length) % slides.length;
    if (next === i && slides[i].classList.contains("is-active")) { paint(); return; }
    const prev = slides[i];
    prev.classList.remove("is-active");
    prev.classList.add("is-leaving");
    setTimeout(() => prev.classList.remove("is-leaving"), 600);
    i = next;
    slides[i].classList.add("is-active");
    paint();
  }
  function paint() {
    dots.forEach((d, n) => {
      d.classList.toggle("on", n === i);
      d.setAttribute("aria-selected", n === i);
    });
  }
  let expanded = false;
  function restart() {
    clearInterval(timer);
    if (expanded) return; // aberto para leitura: sem troca automática
    timer = setInterval(() => go(i + 1), 5200);
  }

  // "Ver serviços": o quadro desliza para a esquerda e mostra mais detalhes
  const hero = document.querySelector(".hero");
  const copy = hero.querySelector(".hero-copy");
  const desk = matchMedia("(min-width: 961px)");
  const closeBtn = root.querySelector(".svc-close");
  const inner = hero.querySelector(".hero-inner");
  const box = root.querySelector(".slides");
  const FADE = 200, GROW = 600; // ms: conteúdo some · caixa cresce
  const EASE = "cubic-bezier(.65,0,.35,1)";
  let geo = null, tid = [];
  const later = (ms, fn) => tid.push(setTimeout(fn, ms));
  const stop = () => { tid.forEach(clearTimeout); tid = []; };
  const clip = (left, ms) => {
    box.style.transition = ms ? `clip-path ${ms}ms ${EASE}` : "none";
    box.style.clipPath = `inset(0 0 0 ${left}px round 28px)`;
  };
  // rola só a janela (scrollIntoView também rolaria o próprio hero por dentro, deslocando o texto para baixo do header)
  const scrollToCard = (where) => {
    const r = root.getBoundingClientRect();
    const y = where === "center" ? r.top + scrollY - (innerHeight - r.height) / 2 : r.top + scrollY - 88;
    window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
  };
  function inView() {
    const r = root.getBoundingClientRect();
    return r.top > -40 && r.bottom < innerHeight + 140;
  }
  function expand() {
    if (expanded) return;
    if (desk.matches && !inView()) { // veio do menu com a página rolada: primeiro rola, depois abre
      scrollToCard("center");
      setTimeout(expand, 550);
      return;
    }
    expanded = true;
    clearInterval(timer);
    stop();
    if (!desk.matches) { // celular: abre no lugar
      hero.classList.add("is-expanded");
      root.classList.add("is-expanded", "is-open");
      hero.scrollTop = 0;
      scrollToCard("start");
      return;
    }
    // 1) congela medidas (colunas em px, largura do texto, altura da caixa) e faz o conteúdo sumir
    const cs = getComputedStyle(inner);
    const [a, b] = cs.gridTemplateColumns.split(" ").map(parseFloat);
    geo = { a, b, gap: parseFloat(cs.columnGap), total: inner.clientWidth, h: box.offsetHeight };
    geo.dx = root.getBoundingClientRect().left - inner.getBoundingClientRect().left;
    copy.style.width = a + "px";
    box.style.height = geo.h + "px";
    inner.style.gridTemplateColumns = `${a}px ${b}px`;
    inner.style.columnGap = geo.gap + "px";
    hero.classList.add("is-expanded");
    root.classList.add("is-expanded", "is-morph");
    // 2) troca o layout por trás de um recorte do mesmo tamanho da caixa antiga e abre o recorte para a esquerda
    later(FADE, () => {
      inner.style.gridTemplateColumns = `0px ${geo.total}px`;
      inner.style.columnGap = "0px";
      root.classList.add("is-open");
      clip(geo.dx, 0);
      box.offsetWidth;
      clip(0, GROW);
    });
    // 3) caixa no tamanho final: entra o conteúdo detalhado, as setas e o ✕
    later(FADE + GROW, () => {
      box.style.clipPath = "";
      box.style.transition = "";
      root.classList.remove("is-morph");
      closeBtn.focus({ preventScroll: true });
    });
  }
  function collapse() {
    if (!expanded) return;
    expanded = false;
    stop();
    if (!desk.matches || !geo) {
      hero.classList.remove("is-expanded");
      root.classList.remove("is-expanded", "is-open", "is-morph");
      restart();
      return;
    }
    // 1) o conteúdo detalhado some
    root.classList.add("is-morph");
    // 2) a caixa encolhe para a direita até o tamanho original (mesma altura)
    later(FADE, () => { clip(0, 0); box.offsetWidth; clip(geo.dx, GROW); });
    // 3) volta o layout dividido (idêntico ao recorte) e o texto, os botões e as setas reaparecem
    later(FADE + GROW, () => {
      root.classList.remove("is-open");
      inner.style.gridTemplateColumns = `${geo.a}px ${geo.b}px`;
      inner.style.columnGap = geo.gap + "px";
      box.style.clipPath = "";
      box.style.transition = "";
      hero.classList.remove("is-expanded");
      root.classList.remove("is-expanded", "is-morph");
    });
    later(FADE + GROW + 500, () => { // devolve tudo ao CSS normal
      inner.style.gridTemplateColumns = "";
      inner.style.columnGap = "";
      copy.style.width = "";
      box.style.height = "";
      restart();
    });
  }
  document.querySelectorAll('a[href="#services"]').forEach((a) =>
    a.addEventListener("click", (e) => { e.preventDefault(); expand(); })
  );
  closeBtn.addEventListener("click", () => {
    collapse();
    hero.querySelector('.hero-cta a[href="#services"]')?.focus({ preventScroll: true });
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") collapse(); });
  desk.addEventListener("change", collapse); // mudou de celular para desktop (ou o contrário): volta ao normal

  root.querySelector(".next").addEventListener("click", () => { go(i + 1); restart(); });
  root.querySelector(".prev").addEventListener("click", () => { go(i - 1); restart(); });
  root.addEventListener("mouseenter", () => clearInterval(timer));
  root.addEventListener("mouseleave", restart);

  // gesto de arrastar no celular
  let x0 = null;
  const area = root.querySelector(".slides");
  area.addEventListener("touchstart", (e) => (x0 = e.touches[0].clientX), { passive: true });
  area.addEventListener("touchend", (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 40) { go(dx < 0 ? i + 1 : i - 1); restart(); }
    x0 = null;
  });

  paint();
  restart();
})();

/* ---- Ponto orbitando o infográfico ---- */
(() => {
  const dot = document.querySelector(".orbit-dot");
  if (!dot || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const r = 170, c = 260;
  const tick = (t) => {
    const a = (t / 4200) * Math.PI * 2 - Math.PI / 2;
    dot.setAttribute("cx", c + r * Math.cos(a));
    dot.setAttribute("cy", c + r * Math.sin(a));
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})();

/* ---- Infográfico: reduz rótulos longos para caber no círculo (qualquer idioma) ---- */
const fitLabels = () =>
  document.querySelectorAll(".info-svg .t-lbl").forEach((t) => {
    const max = 72; // largura útil do círculo na altura do rótulo
    t.style.fontSize = "";
    const w = t.getBBox().width;
    if (w > max) t.style.fontSize = `${(11.5 * max) / w}px`;
  });
fitLabels();
if (document.fonts) document.fonts.ready.then(fitLabels); // mede de novo com a fonte final

/* ---- Revelar seções ao rolar ---- */
(() => {
  const io = new IntersectionObserver(
    (entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
    }),
    { threshold: 0.15 }
  );
  document.querySelectorAll(".reveal").forEach((el, n) => {
    el.style.transitionDelay = `${(n % 3) * 90}ms`;
    io.observe(el);
  });
})();

document.getElementById("ano").textContent = new Date().getFullYear();

/* ---- Menu de idiomas ---- */
(() => {
  const box = document.querySelector(".lang");
  if (!box) return;
  const btn = box.querySelector(".lang-btn");
  const setOpen = (open) => {
    box.classList.toggle("open", open);
    btn.setAttribute("aria-expanded", open);
  };
  btn.addEventListener("click", (e) => { e.stopPropagation(); setOpen(!box.classList.contains("open")); });
  document.addEventListener("click", (e) => { if (!box.contains(e.target)) setOpen(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });

  // ao trocar de idioma: lembra a escolha e mantém a seção em que a pessoa está
  box.querySelectorAll("a[data-lang]").forEach((a) =>
    a.addEventListener("click", () => {
      try { localStorage.setItem("femik-lang", a.dataset.lang); } catch (_) {}
      a.href = a.getAttribute("href").split("#")[0] + location.hash;
    })
  );
})();

/* ---- Sugestão de idioma: se o navegador fala outro idioma que temos ---- */
(() => {
  let chosen = null;
  try { chosen = localStorage.getItem("femik-lang"); } catch (_) {}
  if (chosen) return; // a pessoa já escolheu um idioma
  const prefs = (navigator.languages || [navigator.language || ""]).map((l) => l.slice(0, 2).toLowerCase());
  const match = prefs.find((l) => I18N.langs[l]);
  if (!match || match === I18N.lang) return;
  const L = I18N.langs[match];
  const bar = document.createElement("div");
  bar.className = "lang-suggest";
  bar.lang = L.html;
  bar.innerHTML = `<span></span><a></a><button type="button">×</button>`;
  bar.querySelector("span").textContent = L.text;
  const go = bar.querySelector("a");
  go.textContent = L.go;
  go.href = L.href;
  go.addEventListener("click", () => {
    try { localStorage.setItem("femik-lang", match); } catch (_) {}
    go.href = L.href + location.hash;
  });
  const close = bar.querySelector("button");
  close.setAttribute("aria-label", L.close);
  close.addEventListener("click", () => {
    try { localStorage.setItem("femik-lang", I18N.lang); } catch (_) {}
    bar.remove();
  });
  const show = () => document.body.appendChild(bar);
  if (document.body.classList.contains("is-loading")) window.addEventListener("femik:loaded", show, { once: true });
  else show();
})();

/* ---- O time: ordem aleatória, pilha de polaroides (celular) e destaque (desktop) ---- */
(() => {
  const sec = document.getElementById("team");
  if (!sec) return;
  const grid = sec.querySelector(".team-grid");
  const detail = sec.querySelector(".team-detail");
  const dots = sec.querySelector(".team-dots");
  const mq = matchMedia("(max-width: 760px)");
  const rnd = (a, b) => a + Math.random() * (b - a);
  const sideTilt = () => (Math.random() < 0.5 ? -1 : 1) * rnd(4, 10);

  // ordem aleatória a cada carregamento
  const cards = [...grid.querySelectorAll(".team-card")];
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  cards.forEach((c) => grid.appendChild(c));
  cards.forEach(() => dots.appendChild(document.createElement("span")));

  const deskTilt = new Map(cards.map((c, i) => [c, [-4, 2.5, -1.5][i % 3] + rnd(-1, 1)]));
  let order = cards.slice(); // order[0] = foto da frente
  const tilt = new Map(order.map((c, i) => [c, i ? sideTilt() : rnd(-2, 2)]));

  const clearFocus = () => {
    grid.classList.remove("has-focus");
    cards.forEach((c) => c.classList.remove("is-focus"));
  };

  function layout() {
    const stack = mq.matches;
    sec.classList.toggle("is-stacked", stack);
    grid.classList.toggle("is-stack", stack);
    if (!stack) {
      cards.forEach((c) => {
        c.style.zIndex = ""; c.removeAttribute("data-pos"); c.removeAttribute("aria-hidden");
        c.style.setProperty("--x", "0px"); c.style.setProperty("--y", "0px");
        c.style.setProperty("--tilt", deskTilt.get(c) + "deg");
      });
      return;
    }
    clearFocus();
    order.forEach((c, i) => {
      const t = tilt.get(c);
      c.dataset.pos = i;
      c.style.zIndex = 10 - i;
      c.style.setProperty("--tilt", t + "deg");
      c.style.setProperty("--x", i ? (t > 0 ? 12 : -12) + "px" : "0px");
      c.style.setProperty("--y", i * 5 + "px");
      c.setAttribute("aria-hidden", i ? "true" : "false");
    });
    detail.classList.remove("show");
    detail.innerHTML = order[0].querySelector(".team-info").innerHTML;
    requestAnimationFrame(() => requestAnimationFrame(() => detail.classList.add("show")));
    [...dots.children].forEach((d, i) => d.classList.toggle("on", cards[i] === order[0]));
  }

  // joga a foto da frente para o lado e ela vai para baixo da pilha
  let busy = false;
  function next(dir = -1) {
    if (busy) return;
    busy = true;
    const top = order[0];
    top.style.setProperty("--x", dir * 130 + "%");
    top.style.setProperty("--tilt", dir * 18 + "deg");
    setTimeout(() => {
      order.push(order.shift());
      tilt.set(top, sideTilt());
      tilt.set(order[0], rnd(-2, 2));
      layout();
      busy = false;
    }, 320);
  }
  function prev() {
    if (busy) return;
    order.unshift(order.pop());
    tilt.set(order[1], sideTilt());
    tilt.set(order[0], rnd(-2, 2));
    layout();
  }

  // arrastar para o lado (celular)
  let drag = null;
  grid.addEventListener("pointerdown", (e) => {
    if (!mq.matches || busy) return;
    const card = e.target.closest(".team-card");
    if (!card || card !== order[0]) return;
    drag = { card, x0: e.clientX, y0: e.clientY, dx: 0, moved: false, id: e.pointerId };
  });
  grid.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.dx = e.clientX - drag.x0;
    if (!drag.moved) {
      if (Math.abs(e.clientY - drag.y0) > Math.abs(drag.dx) && Math.abs(e.clientY - drag.y0) > 8) { drag = null; return; } // rolagem vertical
      if (Math.abs(drag.dx) < 6) return;
      drag.moved = true;
      drag.card.classList.add("dragging");
      grid.setPointerCapture(e.pointerId);
    }
    drag.card.style.setProperty("--x", drag.dx + "px");
    drag.card.style.setProperty("--tilt", tilt.get(drag.card) + drag.dx / 16 + "deg");
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { card, dx, moved } = drag;
    drag = null;
    card.classList.remove("dragging");
    if (!moved) return;
    grid.dataset.justDragged = "1";
    setTimeout(() => delete grid.dataset.justDragged, 60);
    if (Math.abs(dx) > 70) next(dx < 0 ? -1 : 1);
    else layout();
  };
  grid.addEventListener("pointerup", endDrag);
  grid.addEventListener("pointercancel", endDrag);

  // celular: tocar na foto da frente passa para a próxima
  grid.addEventListener("click", (e) => {
    const card = e.target.closest(".team-card");
    if (!card || grid.dataset.justDragged || !mq.matches) return;
    if (card === order[0] && e.target.closest(".polaroid")) next(-1);
  });
  // desktop: passar o mouse (ou o foco do teclado) destaca a foto
  const focusCard = (card) => {
    if (mq.matches) return;
    clearFocus();
    grid.classList.add("has-focus");
    card.classList.add("is-focus");
  };
  cards.forEach((c) => {
    c.addEventListener("mouseenter", () => focusCard(c));
    c.addEventListener("focusin", () => focusCard(c));
  });
  grid.addEventListener("mouseleave", clearFocus);
  grid.addEventListener("focusout", (e) => { if (!grid.contains(e.relatedTarget)) clearFocus(); });
  document.addEventListener("keydown", (e) => {
    if (mq.matches && sec.contains(document.activeElement)) {
      if (e.key === "ArrowRight") next(-1);
      if (e.key === "ArrowLeft") prev();
    }
  });
  sec.querySelector(".team-next").addEventListener("click", () => next(-1));
  sec.querySelector(".team-prev").addEventListener("click", prev);
  mq.addEventListener("change", layout);
  layout();
})();

/* ---- WhatsApp flutuante: some enquanto a seção de contato (que já tem o link) está na tela ---- */
(() => {
  const btn = document.querySelector(".whats-float");
  const contact = document.getElementById("contact");
  if (!btn || !contact || !("IntersectionObserver" in window)) return;
  new IntersectionObserver(([e]) => btn.classList.toggle("is-hidden", e.isIntersecting), { threshold: 0.15 }).observe(contact);
})();
