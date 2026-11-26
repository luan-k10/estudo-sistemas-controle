(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const shuffle = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const L = "ABCDE";
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  };
  const num = (v, d = 2) => Number.isFinite(v) ? v.toLocaleString("pt-BR", { maximumFractionDigits: d }) : "—";
  const val = id => parseFloat(String($("#" + id).value).replace(",", "."));

  QUESTOES.forEach((q, i) => { q.id = i; });
  $("#ano").textContent = new Date().getFullYear();

  // ---------------- tema claro/escuro (igual ao portfólio) ----------------
  $("#theme-toggle").addEventListener("click", () => {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    store.set("theme", next);
  });

  // ---------------- tabelas empilháveis: rótulos para o celular ----------------
  $$("table.stack").forEach(t => {
    const heads = $$("thead th", t).map(th => th.textContent.trim());
    $$("tbody tr", t).forEach(tr => $$("td", tr).forEach((td, i) => td.setAttribute("data-l", heads[i] || "")));
  });

  // ---------------- progresso ----------------
  const KEY = "ctrl-progresso-v1";
  let prog = {};
  try { prog = JSON.parse(store.get(KEY)) || {}; } catch { prog = {}; }
  const save = () => store.set(KEY, JSON.stringify(prog));
  const registrar = (q, ok) => { prog[q.id] = ok ? 1 : 0; save(); };

  function renderStats() {
    const ids = Object.keys(prog).filter(k => QUESTOES[k]);
    const certas = ids.filter(k => prog[k] === 1).length;
    $("#st-total").textContent = ids.length;
    $("#st-acerto").textContent = ids.length ? Math.round(certas * 100 / ids.length) + "%" : "0%";
    $("#st-erradas").textContent = ids.length - certas;
    $("#progresso-temas").innerHTML = Object.entries(TEMAS).map(([k, nome]) => {
      const qs = QUESTOES.filter(q => q.t === k);
      const ok = qs.filter(q => prog[q.id] === 1).length;
      const pct = qs.length ? Math.round(ok * 100 / qs.length) : 0;
      return `<div class="prog-row"><span>${esc(nome)}</span><div class="bar"><div style="width:${pct}%"></div></div><span class="muted">${ok}/${qs.length}</span></div>`;
    }).join("");
  }
  $("#btn-reset").addEventListener("click", () => {
    if (confirm("Zerar todo o progresso do quiz?")) { prog = {}; save(); renderStats(); renderQuizOptions(); }
  });

  // ---------------- navegação ----------------
  function go(view) {
    if (!$("#view-" + view)) view = "inicio";
    $$("#nav button").forEach(b => b.classList.toggle("active", b.dataset.view === view));
    $$(".view").forEach(v => v.classList.toggle("active", v.id === "view-" + view));
    if (view === "inicio") renderStats();
    if (view === "quiz") { $("#quiz-setup").classList.remove("hidden"); $("#quiz-area").classList.add("hidden"); renderQuizOptions(); }
    if (view !== "simulado") clearInterval(simTimer);
    const active = $(`#nav button[data-view="${view}"]`);
    if (active) active.scrollIntoView({ block: "nearest", inline: "center" });
    if (history.replaceState) history.replaceState(null, "", view === "inicio" ? location.pathname : "#" + view);
    window.scrollTo(0, 0);
  }
  $$("#nav button").forEach(b => b.addEventListener("click", () => go(b.dataset.view)));
  $$("[data-go]").forEach(b => b.addEventListener("click", e => {
    e.preventDefault();
    go(b.dataset.go);
    if (b.dataset.lab) openLab(b.dataset.lab);
  }));
  $$(".practice[data-tema]").forEach(b => b.addEventListener("click", () => {
    go("quiz");
    startQuiz(TEMAS[b.dataset.tema], shuffle(QUESTOES.filter(q => q.t === b.dataset.tema)));
  }));

  // Índice de tópicos: abre o <details> e rola até ele
  $$(".week-index a").forEach(a => a.addEventListener("click", e => {
    e.preventDefault();
    const d = $("#" + a.dataset.week);
    d.open = true;
    d.scrollIntoView({ behavior: "smooth", block: "start" });
  }));

  // ---------------- quiz ----------------
  // Em data.js a correta é sempre o índice 0; as alternativas são sempre embaralhadas.
  function prep(q) {
    const ord = shuffle(q.o.map((_, i) => i));
    return { q, ord, correta: ord.indexOf(0) };
  }

  function renderQuizOptions() {
    const erradas = QUESTOES.filter(q => prog[q.id] === 0);
    const nunca = QUESTOES.filter(q => prog[q.id] === undefined);
    const opts = [
      { nome: "Todas misturadas", sub: `${QUESTOES.length} questões`, fn: () => startQuiz("Todas", shuffle(QUESTOES)) },
      { nome: "Todas na ordem das aulas", sub: `${QUESTOES.length} questões, na ordem do conteúdo`, fn: () => startQuiz("Ordem das aulas", [...QUESTOES]) },
      { nome: "Ainda não respondidas", sub: `${nunca.length} questões`, fn: () => nunca.length ? startQuiz("Não respondidas", shuffle(nunca)) : alert("Você já respondeu todas!") },
      { nome: "Revisar erradas", sub: `${erradas.length} questões`, fn: () => erradas.length ? startQuiz("Revisão de erradas", shuffle(erradas)) : alert("Nenhuma questão errada para revisar") },
      ...Object.entries(TEMAS).map(([k, nome]) => ({ nome, sub: `${QUESTOES.filter(q => q.t === k).length} questões`, fn: () => startQuiz(nome, shuffle(QUESTOES.filter(q => q.t === k))) })),
    ];
    const box = $("#quiz-options");
    box.innerHTML = "";
    opts.forEach(o => {
      const b = document.createElement("button");
      b.type = "button";
      b.innerHTML = `<b>${esc(o.nome)}</b><small>${esc(o.sub)}</small>`;
      b.addEventListener("click", o.fn);
      box.appendChild(b);
    });
  }

  function startQuiz(titulo, lista) {
    const itens = lista.map(prep);
    let i = 0, acertos = 0;
    const resp = new Array(itens.length).fill(null);
    $("#quiz-setup").classList.add("hidden");
    const area = $("#quiz-area");
    area.classList.remove("hidden");

    function render() {
      const it = itens[i], q = it.q;
      area.innerHTML = `<div class="card">
        <div class="qhead"><span><b>${esc(titulo)}</b>${titulo === TEMAS[q.t] ? "" : " · " + esc(TEMAS[q.t])}</span><span id="q-score">Questão ${i + 1}/${itens.length} · ✓ ${acertos}</span></div>
        <div class="progressline"><div style="width:${(i + 1) * 100 / itens.length}%"></div></div>
        <div class="qtext">${esc(q.q)}</div>
        <div id="opts">${it.ord.map((oi, k) => `<button type="button" class="opt" data-k="${k}"><span class="l">${L[k]})</span><span>${esc(q.o[oi])}</span></button>`).join("")}</div>
        <div id="explic"></div>
        <div class="qnav"><button type="button" class="btn" id="q-prev" ${i === 0 ? "disabled" : ""}>← Anterior</button>
        <button type="button" class="btn" id="q-sair">Sair</button>
        <button type="button" class="btn btn-primary" id="q-next">${i === itens.length - 1 ? "Finalizar" : "Próxima →"}</button></div></div>`;
      if (resp[i] !== null) mostrar(resp[i]);
      $$("#opts .opt", area).forEach(b => b.addEventListener("click", () => {
        if (resp[i] !== null) return;
        const k = +b.dataset.k;
        resp[i] = k;
        const ok = k === it.correta;
        if (ok) acertos++;
        registrar(q, ok);
        mostrar(k);
        $("#q-score").textContent = `Questão ${i + 1}/${itens.length} · ✓ ${acertos}`;
      }));
      $("#q-prev").onclick = () => { i--; render(); };
      $("#q-next").onclick = () => { if (i < itens.length - 1) { i++; render(); window.scrollTo(0, 0); } else fim(); };
      $("#q-sair").onclick = () => go("quiz");
    }
    function mostrar(k) {
      const it = itens[i];
      $$("#opts .opt", area).forEach((b, j) => {
        b.disabled = true;
        if (j === it.correta) b.classList.add("correct");
        else if (j === k) b.classList.add("wrong");
      });
      const ok = k === it.correta;
      $("#explic").innerHTML = `<div class="explic ${ok ? "" : "bad"}"><b>${ok ? "✓ Correto!" : `✗ Resposta certa: ${L[it.correta]}`}</b><br>${esc(it.q.e)}</div>`;
    }
    function fim() {
      const n = resp.filter(r => r !== null).length;
      const pct = n ? Math.round(acertos * 100 / n) : 0;
      area.innerHTML = `<div class="card center"><h2>Fim: ${esc(titulo)}</h2>
        <div class="score-big" style="color:${pct >= 70 ? "var(--ok)" : pct >= 50 ? "var(--warn)" : "var(--bad)"}">${pct}%</div>
        <p>${acertos} acertos de ${n} respondidas (${itens.length} no total).</p>
        <p class="muted">${pct >= 70 ? "Mandou bem! Tente o simulado." : "Releia os resumos das aulas em que errou e use “Revisar erradas”."}</p>
        <button type="button" class="btn btn-primary" id="q-again">Escolher outro conjunto</button></div>`;
      $("#q-again").onclick = () => go("quiz");
      window.scrollTo(0, 0);
    }
    render();
    window.scrollTo(0, 0);
  }

  // ---------------- simulado ----------------
  let simTimer = null;
  $("#sim-tema").innerHTML += Object.entries(TEMAS).map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join("");
  $("#sim-start").addEventListener("click", () => {
    const tema = $("#sim-tema").value;
    const base = tema ? QUESTOES.filter(q => q.t === tema) : QUESTOES;
    const n = Math.min(+$("#sim-n").value, base.length);
    const itens = shuffle(base).slice(0, n).map(prep);
    const resp = new Array(itens.length).fill(null);
    let i = 0;
    const t0 = Date.now();
    $("#sim-setup").classList.add("hidden");
    const area = $("#sim-area");
    area.classList.remove("hidden");
    const tempo = () => { const s = Math.floor((Date.now() - t0) / 1000); return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
    clearInterval(simTimer);
    simTimer = setInterval(() => { const el = $("#sim-time"); if (el) el.textContent = tempo(); }, 1000);

    function render() {
      const it = itens[i];
      const respondidas = resp.filter(r => r !== null).length;
      area.innerHTML = `<div class="card">
        <div class="qhead"><span>Simulado · Questão ${i + 1}/${itens.length} · respondidas ${respondidas}</span><span id="sim-time">${tempo()}</span></div>
        <div class="progressline"><div style="width:${respondidas * 100 / itens.length}%"></div></div>
        <div class="qtext">${esc(it.q.q)}</div>
        <div id="s-opts">${it.ord.map((oi, k) => `<button type="button" class="opt ${resp[i] === k ? "sel" : ""}" data-k="${k}"><span class="l">${L[k]})</span><span>${esc(it.q.o[oi])}</span></button>`).join("")}</div>
        <div class="qnav"><button type="button" class="btn" id="s-prev" ${i === 0 ? "disabled" : ""}>← Anterior</button>
        <button type="button" class="btn" id="s-next" ${i === itens.length - 1 ? "disabled" : ""}>Próxima →</button>
        <button type="button" class="btn btn-primary" id="s-end">Entregar prova</button></div></div>`;
      $$("#s-opts .opt", area).forEach(b => b.addEventListener("click", () => {
        resp[i] = +b.dataset.k;
        if (i < itens.length - 1) i++;
        render();
      }));
      $("#s-prev").onclick = () => { i--; render(); };
      $("#s-next").onclick = () => { i++; render(); };
      $("#s-end").onclick = () => {
        const falt = resp.filter(r => r === null).length;
        if (falt && !confirm(`Faltam ${falt} questões. Entregar mesmo assim?`)) return;
        fim();
      };
    }
    function fim() {
      clearInterval(simTimer);
      let acertos = 0;
      itens.forEach((it, k) => {
        if (resp[k] === null) return;
        const ok = resp[k] === it.correta;
        if (ok) acertos++;
        registrar(it.q, ok);
      });
      const nota = acertos * 10 / itens.length;
      const porTema = {};
      itens.forEach((it, k) => { const t = it.q.t; porTema[t] = porTema[t] || [0, 0]; porTema[t][1]++; if (resp[k] === it.correta) porTema[t][0]++; });
      area.innerHTML = `<div class="card center"><h2>Resultado do simulado</h2>
        <div class="score-big" style="color:${nota >= 7 ? "var(--ok)" : nota >= 5 ? "var(--warn)" : "var(--bad)"}">${num(nota, 1)}</div>
        <p>${acertos}/${itens.length} acertos · tempo ${tempo()}</p>
        <div style="max-width:600px;margin:0 auto 1rem;text-align:left">${Object.entries(porTema).map(([t, [a, n]]) => `<div class="prog-row"><span>${esc(TEMAS[t])}</span><div class="bar"><div style="width:${a * 100 / n}%"></div></div><span class="muted">${a}/${n}</span></div>`).join("")}</div>
        <button type="button" class="btn btn-primary" id="s-new">Novo simulado</button></div>
        <div class="card"><h3 style="margin-top:0">Correção</h3>${itens.map((it, k) => {
          const r = resp[k], ok = r === it.correta;
          return `<div class="review-item"><b class="${ok ? "ok" : "bad"}">${ok ? "✓" : "✗"} ${k + 1}.</b> ${esc(it.q.q)}<br>
            ${r === null ? `<span class="bad">Não respondida.</span><br>` : ok ? "" : `<span class="bad">Sua: ${esc(it.q.o[it.ord[r]])}</span><br>`}
            <span class="ok">Certa: ${esc(it.q.o[0])}</span><br><span class="muted">${esc(it.q.e)}</span></div>`;
        }).join("")}</div>`;
      $("#s-new").onclick = () => { area.classList.add("hidden"); $("#sim-setup").classList.remove("hidden"); window.scrollTo(0, 0); };
      window.scrollTo(0, 0);
    }
    render();
    window.scrollTo(0, 0);
  });

  // ---------------- flashcards ----------------
  let cards = [...FLASHCARDS], fi = 0;
  const fc = $("#flashcard");
  function setSide(flip) {
    fc.classList.toggle("flip", flip);
    $("#flash-side").textContent = flip ? "Resposta" : "Pergunta";
  }
  function renderCard() {
    setSide(false);
    $("#flash-front").textContent = cards[fi][0];
    $("#flash-back").innerHTML = cards[fi][1];
    $("#flash-count").textContent = `${fi + 1} / ${cards.length}`;
  }
  fc.addEventListener("click", () => setSide(!fc.classList.contains("flip")));
  fc.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); setSide(!fc.classList.contains("flip")); } });
  $("#flash-prev").onclick = () => { fi = (fi - 1 + cards.length) % cards.length; renderCard(); };
  $("#flash-next").onclick = () => { fi = (fi + 1) % cards.length; renderCard(); };
  $("#flash-shuffle").onclick = () => { cards = shuffle(cards); fi = 0; renderCard(); };
  document.addEventListener("keydown", e => {
    if (!$("#view-flash").classList.contains("active") || /TEXTAREA|INPUT|SELECT/.test(document.activeElement.tagName)) return;
    if (e.key === " ") { e.preventDefault(); setSide(!fc.classList.contains("flip")); }
    if (e.key === "ArrowRight") $("#flash-next").click();
    if (e.key === "ArrowLeft") $("#flash-prev").click();
  });
  renderCard();

  // ---------------- discursivas ----------------
  const grupo = d => d.f.split(" – ")[0];
  const grupos = [...new Set(DISCURSIVAS.map(grupo))];
  let discFiltro = "";
  $("#disc-filter").innerHTML = [`<button type="button" data-g="" class="active">Todas (${DISCURSIVAS.length})</button>`,
    ...grupos.map(g => `<button type="button" data-g="${esc(g)}">${esc(g)} (${DISCURSIVAS.filter(d => grupo(d) === g).length})</button>`)].join("");
  $("#disc-list").innerHTML = DISCURSIVAS.map((d, i) => `<div class="card disc" data-g="${esc(grupo(d))}">
    <div class="qhead"><span class="src">${esc(d.f)}</span><span>${esc(TEMAS[d.t] || "")}</span></div>
    <div class="qtext">${esc(d.q)}</div>
    <textarea placeholder="Escreva sua resposta aqui antes de ver o modelo..." data-i="${i}" aria-label="Sua resposta"></textarea>
    <button type="button" class="btn" data-show="${i}">Ver resposta-modelo</button>
    <div class="modelo hidden" id="disc-${i}">${d.r}
      <p><b>Confira se sua resposta tem os pontos-chave:</b></p>
      <div class="chk">${d.k.map(k => `<label><input type="checkbox"> <span>${esc(k)}</span></label>`).join("")}</div></div></div>`).join("");
  function aplicarFiltro() {
    $$("#disc-filter button").forEach(b => b.classList.toggle("active", b.dataset.g === discFiltro));
    $$("#disc-list .disc").forEach(c => c.classList.toggle("hidden", !!discFiltro && c.dataset.g !== discFiltro));
  }
  $$("#disc-filter button").forEach(b => b.addEventListener("click", () => { discFiltro = b.dataset.g; aplicarFiltro(); }));
  $$("#disc-list [data-show]").forEach(b => b.addEventListener("click", () => {
    const m = $("#disc-" + b.dataset.show);
    m.classList.toggle("hidden");
    b.textContent = m.classList.contains("hidden") ? "Ver resposta-modelo" : "Esconder resposta-modelo";
  }));
  $$("#disc-list textarea").forEach(t => {
    const k = "ctrl-disc-" + t.dataset.i;
    t.value = store.get(k) || "";
    t.addEventListener("input", () => store.set(k, t.value));
  });

  // ---------------- calculadoras ----------------
  function openLab(id) {
    $$("#lab-tabs button").forEach(b => b.classList.toggle("active", b.dataset.lab === id));
    $$(".lab").forEach(l => l.classList.toggle("hidden", l.id !== "lab-" + id));
    const b = $(`#lab-tabs button[data-lab="${id}"]`);
    if (b) b.scrollIntoView({ block: "nearest", inline: "center" });
  }
  $$("#lab-tabs button").forEach(b => b.addEventListener("click", () => openLab(b.dataset.lab)));
  const bind = (ids, fn) => { ids.forEach(id => $("#" + id).addEventListener("input", fn)); fn(); };
  const sv = id => $("#" + id).value;

  // ---- polinômios (coeficientes da maior para a menor potência) ----
  const SUP = { 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
  const sp = n => n === 0 ? "" : n === 1 ? "s" : "s" + String(n).split("").map(d => SUP[d]).join("");
  function polyStr(c, v = "s") {
    const n = c.length - 1, out = [];
    c.forEach((a, i) => {
      const p = n - i;
      if (Math.abs(a) < 1e-12) return;
      const abs = Math.abs(a);
      const coef = (abs === 1 && p > 0) ? "" : num(abs, 4);
      const term = coef + sp(p).replace("s", v);
      out.push((a < 0 ? (out.length ? " − " : "−") : (out.length ? " + " : "")) + term);
    });
    return out.length ? out.join("") : "0";
  }
  const trim0 = c => { const a = [...c]; while (a.length > 1 && Math.abs(a[0]) < 1e-15) a.shift(); return a; };
  const padTo = (c, n) => Array(Math.max(0, n - c.length)).fill(0).concat(c);
  const polyAdd = (a, b) => { const n = Math.max(a.length, b.length); const A = padTo(a, n), B = padTo(b, n); return trim0(A.map((x, i) => x + B[i])); };
  const polyMul = (a, b) => { const r = Array(a.length + b.length - 1).fill(0); a.forEach((x, i) => b.forEach((y, j) => { r[i + j] += x * y; })); return trim0(r); };
  const polyAt = (c, x) => c.reduce((acc, a) => acc * x + a, 0);

  // aceita "1 3 3 2 K", "1; 2,5; K+1" ...
  function parseCoefs(txt, K) {
    const s = String(txt).trim();
    if (!s) return null;
    const toks = s.includes(";") ? s.split(/\s*;\s*/) : s.split(/\s+/);
    const out = [];
    for (let t of toks) {
      if (!t) continue;
      t = t.replace(",", ".").replace(/\s/g, "");
      if (!/^[0-9.+\-*/()kK]+$/.test(t)) return null;
      const expr = t.replace(/(\d|\))(?=[kK(])/g, "$1*").replace(/[kK]/g, "(" + K + ")");
      let v;
      try { v = Function('"use strict";return (' + expr + ")")(); } catch { return null; }
      if (!Number.isFinite(v)) return null;
      out.push(v);
    }
    return out.length ? out : null;
  }
  const hasK = txt => /k/i.test(txt);

  // ---- tabela de Routh ----
  function routh(c) {
    c = trim0(c);
    const deg = c.length - 1;
    if (deg < 1) return null;
    const w = Math.ceil((deg + 1) / 2);
    const row = start => { const r = []; for (let i = start; i < c.length; i += 2) r.push(c[i]); while (r.length < w) r.push(0); return r; };
    const rows = [row(0), row(1)], notes = [];
    let eps = false, zeroRow = false;
    const EPS = 1e-9;
    const isZero = r => r.every(x => Math.abs(x) < 1e-12);
    for (let i = 2; i <= deg; i++) {
      let a = rows[i - 2], b = rows[i - 1];
      if (isZero(b)) {
        zeroRow = true;
        const p = deg - (i - 2);
        b = a.map((x, j) => x * (p - 2 * j));
        rows[i - 1] = b;
        notes.push(`Linha ${sp(deg - i + 1) || "s⁰"} toda nula → polinômio auxiliar ${polyStr(a.flatMap(x => [x, 0]).concat([0, 0]).slice(0, p + 1))} derivado.`);
      }
      if (Math.abs(b[0]) < 1e-12) { b[0] = EPS; eps = true; notes.push(`Zero na 1ª coluna (linha ${sp(deg - i + 1) || "s⁰"}) → substituído por ε > 0.`); }
      const r = [];
      for (let j = 0; j < w; j++) r.push(((b[0] * (a[j + 1] || 0)) - (a[0] * (b[j + 1] || 0))) / b[0]);
      rows.push(r);
    }
    if (Math.abs(rows[deg][0]) < 1e-12 && deg >= 1) { /* termo independente nulo → polo na origem */ }
    const col = rows.map(r => r[0]);
    let trocas = 0;
    for (let i = 1; i < col.length; i++) if (Math.sign(col[i]) !== Math.sign(col[i - 1]) && col[i] !== 0 && col[i - 1] !== 0) trocas++;
    const estrito = !eps && !zeroRow && col.every(x => x > 1e-12) || (!eps && !zeroRow && col.every(x => x < -1e-12));
    return { rows, col, trocas, eps, zeroRow, notes, deg, estavel: estrito && trocas === 0 };
  }

  // raízes (Durand–Kerner) só para conferência
  function roots(c) {
    c = trim0(c);
    const n = c.length - 1;
    if (n < 1) return [];
    const a = c.map(x => x / c[0]);
    const mul = (x, y) => [x[0] * y[0] - x[1] * y[1], x[0] * y[1] + x[1] * y[0]];
    const div = (x, y) => { const d = y[0] * y[0] + y[1] * y[1]; return [(x[0] * y[0] + x[1] * y[1]) / d, (x[1] * y[0] - x[0] * y[1]) / d]; };
    const ev = z => a.reduce((acc, k) => { const m = mul(acc, z); return [m[0] + k, m[1]]; }, [0, 0]);
    let z = Array.from({ length: n }, (_, k) => { const r = 1 + Math.max(...a.slice(1).map(Math.abs)); const t = 2 * Math.PI * k / n + 0.4; return [r * Math.cos(t), r * Math.sin(t)]; });
    for (let it = 0; it < 800; it++) {
      let mx = 0;
      z = z.map((zi, i) => {
        let d = [1, 0];
        z.forEach((zj, j) => { if (j !== i) d = mul(d, [zi[0] - zj[0], zi[1] - zj[1]]); });
        const q = div(ev(zi), d);
        mx = Math.max(mx, Math.hypot(q[0], q[1]));
        return [zi[0] - q[0], zi[1] - q[1]];
      });
      if (mx < 1e-13) break;
    }
    return z.map(([re, im]) => [Math.abs(re) < 1e-7 ? 0 : re, Math.abs(im) < 1e-7 ? 0 : im]).sort((p, q) => q[0] - p[0] || q[1] - p[1]);
  }
  const zStr = ([re, im]) => im === 0 ? num(re, 4) : `${num(re, 4)} ${im < 0 ? "−" : "+"} j${num(Math.abs(im), 4)}`;
  const regiao = ([re]) => re > 1e-6 ? '<span class="badge bad">SPD</span>' : re < -1e-6 ? '<span class="badge ok">SPE</span>' : '<span class="badge warn">eixo jω</span>';

  // ---- 1ª ordem ----
  bind(["p1-k", "p1-a"], () => {
    const K = val("p1-k"), a = val("p1-a");
    if (!(a > 0)) { $("#p1-res").innerHTML = 'Use <b>a &gt; 0</b> (polo em −a no semiplano esquerdo). Com a ≤ 0 o sistema não é estável.'; return; }
    $("#p1-res").innerHTML = `G(s) = ${num(K)} / (s + ${num(a)}) · polo em <b>s = −${num(a)}</b><br>
      τ = 1/a = <b class="big">${num(1 / a, 4)} s</b> (chega a 63% do final)<br>
      T<sub>r</sub> = 2,2/a = <b>${num(2.2 / a, 4)} s</b> · T<sub>s</sub> (2%) = 4/a = <b>${num(4 / a, 4)} s</b><br>
      Valor final para degrau unitário = K/a = <b>${num(K / a, 4)}</b>`;
  });

  // ---- 2ª ordem ----
  const TR = [[0.1, 1.104], [0.2, 1.203], [0.3, 1.321], [0.4, 1.463], [0.5, 1.638], [0.6, 1.854], [0.7, 2.126], [0.8, 2.467], [0.9, 2.883]];
  const trNorm = z => { if (z < 0.1 || z > 0.9) return NaN; for (let i = 1; i < TR.length; i++) if (z <= TR[i][0]) { const [z0, t0] = TR[i - 1], [z1, t1] = TR[i]; return t0 + (t1 - t0) * (z - z0) / (z1 - z0); } return TR[TR.length - 1][1]; };
  bind(["p2-k", "p2-a", "p2-b"], () => {
    const K = val("p2-k"), a = val("p2-a"), b = val("p2-b");
    if (!(b > 0)) { $("#p2-res").innerHTML = "Use <b>b &gt; 0</b> (ω<sub>n</sub>² = b)."; return; }
    const wn = Math.sqrt(b), z = a / (2 * wn);
    const ps = roots([1, a, b]);
    let tipo, extra = "";
    if (a < 0) tipo = '<span class="badge bad">instável (ζ &lt; 0)</span>';
    else if (Math.abs(z) < 1e-9) tipo = '<span class="badge warn">não amortecido (ζ = 0)</span>';
    else if (z < 1 - 1e-9) tipo = '<span class="badge ok">subamortecido (0 &lt; ζ &lt; 1)</span>';
    else if (Math.abs(z - 1) <= 1e-9) tipo = '<span class="badge ok">criticamente amortecido (ζ = 1)</span>';
    else tipo = '<span class="badge ok">superamortecido (ζ &gt; 1)</span>';
    if (z > 0 && z < 1) {
      const wd = wn * Math.sqrt(1 - z * z);
      const up = 100 * Math.exp(-z * Math.PI / Math.sqrt(1 - z * z));
      const tr = trNorm(z);
      extra = `<br>ω<sub>d</sub> = ω<sub>n</sub>√(1−ζ²) = ${num(wd, 4)} rad/s · θ = arccos ζ = ${num(Math.acos(z) * 180 / Math.PI, 2)}°
        <br>T<sub>p</sub> = π/ω<sub>d</sub> = <b>${num(Math.PI / wd, 4)} s</b>
        <br>%UP = 100·e<sup>−ζπ/√(1−ζ²)</sup> = <b class="big">${num(up, 2)}%</b>
        <br>T<sub>s</sub> (2%) = 4/(ζω<sub>n</sub>) = <b>${num(4 / (z * wn), 4)} s</b>
        <br>T<sub>r</sub> (10–90%) ≈ ${Number.isFinite(tr) ? `<b>${num(tr / wn, 4)} s</b> <span class="small muted">(tabela: ω<sub>n</sub>T<sub>r</sub> ≈ ${num(tr, 3)})</span>` : '<span class="muted">fora da tabela (0,1 ≤ ζ ≤ 0,9)</span>'}`;
    } else if (z >= 1) {
      extra = `<br>Sem sobressinal (%UP = 0). T<sub>s</sub> ≈ 4/|polo mais lento| = <b>${num(4 / Math.abs(Math.max(...ps.map(p => p[0]))), 4)} s</b>`;
    } else if (Math.abs(z) < 1e-9) {
      extra = `<br>Oscila para sempre com ω = ω<sub>n</sub> = ${num(wn, 4)} rad/s (período ${num(2 * Math.PI / wn, 4)} s).`;
    }
    $("#p2-res").innerHTML = `G(s) = ${num(K)} / (${polyStr([1, a, b])})<br>
      ω<sub>n</sub> = √b = <b>${num(wn, 4)} rad/s</b> · ζ = a/(2ω<sub>n</sub>) = <b>${num(z, 4)}</b> ${tipo}<br>
      Polos: ${ps.map(p => `<b>${zStr(p)}</b>`).join(" e ")}${extra}
      <br>Valor final (degrau unitário) = K/b = <b>${num(K / b, 4)}</b>`;
  });

  // ---- ζ ↔ %UP ----
  bind(["zu-up", "zu-ts", "zu-z"], () => {
    const up = val("zu-up"), ts = val("zu-ts"), z2 = val("zu-z");
    let h = "";
    if (up > 0 && up < 100) {
      const l = Math.log(up / 100), z = -l / Math.sqrt(Math.PI ** 2 + l * l);
      h += `ζ = −ln(%UP/100) / √(π² + ln²(%UP/100)) = <b class="big">${num(z, 4)}</b>`;
      if (ts > 0) { const wn = 4 / (z * ts); h += `<br>Com T<sub>s</sub> = ${num(ts)} s: ω<sub>n</sub> = 4/(ζ·T<sub>s</sub>) = <b>${num(wn, 4)} rad/s</b> → denominador desejado <b>${polyStr([1, 2 * z * wn, wn * wn])}</b>`; }
    } else h += "Informe 0 &lt; %UP &lt; 100.";
    if (z2 > 0 && z2 < 1) h += `<br><br>Para ζ = ${num(z2, 4)}: %UP = <b>${num(100 * Math.exp(-z2 * Math.PI / Math.sqrt(1 - z2 * z2)), 2)}%</b>`;
    else if (z2 >= 1) h += `<br><br>Para ζ ≥ 1 não há sobressinal (%UP = 0).`;
    $("#zu-res").innerHTML = h;
  });

  // ---- Routh ----
  function routhHTML(c) {
    const R = routh(c);
    if (!R) return null;
    const head = `<thead><tr><th>Linha</th>${R.rows[0].map((_, j) => `<th class="n">col ${j + 1}</th>`).join("")}</tr></thead>`;
    const body = R.rows.map((r, i) => `<tr${i === 0 ? "" : ""}><td><b>${sp(R.deg - i) || "s⁰"}</b></td>${r.map((x, j) => `<td class="n"${j === 0 ? ' style="font-weight:700"' : ""}>${Math.abs(x) < 1e-12 ? "0" : Math.abs(x) === 1e-9 ? "ε" : num(x, 4)}</td>`).join("")}</tr>`).join("");
    return { R, table: head + "<tbody>" + body + "</tbody>" };
  }
  function kRange(txt) {
    const ok = K => { const c = parseCoefs(txt, K); if (!c) return false; const R = routh(c); return R && R.estavel; };
    const grid = [];
    for (let e = -4; e <= 6; e += 0.01) grid.push(Math.pow(10, e));
    const all = [...grid.map(x => -x).reverse(), 0, ...grid];
    const iv = [];
    let start = null, prev = null;
    const refine = (a, b) => { let fa = ok(a); for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (ok(m) === fa) a = m; else b = m; } return (a + b) / 2; };
    all.forEach((K, i) => {
      const s = ok(K);
      if (s && start === null) start = i === 0 ? -Infinity : refine(all[i - 1], K);
      if (!s && start !== null) { iv.push([start, refine(prev, K)]); start = null; }
      prev = K;
    });
    if (start !== null) iv.push([start, Infinity]);
    const f = x => !Number.isFinite(x) ? "∞" : Math.abs(x) < 2e-4 ? "0" : num(x, 4);
    return iv.map(([a, b]) => `<b>${a === -Infinity ? "K" : f(a) + " &lt; K"} &lt; ${f(b)}</b>`.replace("&lt; ∞", "(sem limite superior)"));
  }
  bind(["rt-p", "rt-k"], () => {
    const txt = sv("rt-p"), K = val("rt-k");
    const c = parseCoefs(txt, Number.isFinite(K) ? K : 1);
    if (!c || c.length < 2) { $("#rt-res").innerHTML = "Digite os coeficientes da equação característica, do maior para o menor grau, separados por espaço (ex.: <code>1 3 3 2 K</code>)."; $("#rt-tab").innerHTML = ""; return; }
    if (Math.abs(c[0]) < 1e-12) { $("#rt-res").innerHTML = "O primeiro coeficiente não pode ser zero."; $("#rt-tab").innerHTML = ""; return; }
    const { R, table } = routhHTML(c);
    $("#rt-tab").innerHTML = table;
    const sinais = c.some(x => x < 0) && c.some(x => x > 0), falta = c.some(x => x === 0);
    let h = `Equação característica: <b>${polyStr(c)} = 0</b>${hasK(txt) ? ` <span class="small muted">(com K = ${num(K, 4)})</span>` : ""}<br>`;
    h += `Regra rápida: ${sinais ? '<span class="badge bad">sinais diferentes → instável</span>' : falta ? '<span class="badge warn">falta potência → instável ou no máximo marginal</span>' : '<span class="badge warn">todos presentes e positivos → inconclusivo, precisa de Routh</span>'}<br>`;
    h += `Trocas de sinal na 1ª coluna: <b class="big">${R.trocas}</b> → <b>${R.trocas}</b> polo(s) no semiplano direito. `;
    h += R.estavel ? '<span class="badge ok">ESTÁVEL</span>' : R.zeroRow && R.trocas === 0 ? '<span class="badge warn">MARGINALMENTE ESTÁVEL (polos no eixo jω)</span>' : '<span class="badge bad">INSTÁVEL</span>';
    if (R.notes.length) h += `<br><span class="small muted">${R.notes.join("<br>")}</span>`;
    const ps = roots(c);
    h += `<br><span class="small">Conferência numérica dos polos: ${ps.map(p => `${zStr(p)} ${regiao(p)}`).join(" · ")}</span>`;
    if (hasK(txt)) {
      const iv = kRange(txt);
      h += `<br><br>Faixa de K para estabilidade (varredura numérica): ${iv.length ? iv.join(" ou ") : "<b>nenhum K estabiliza</b>"}`;
    }
    $("#rt-res").innerHTML = h;
  });

  // ---- erro em regime ----
  bind(["er-n", "er-d", "er-k", "er-a"], () => {
    const n0 = parseCoefs(sv("er-n"), 0), d = parseCoefs(sv("er-d"), 0), K = val("er-k"), A = val("er-a");
    if (!n0 || !d || !Number.isFinite(K)) { $("#er-res").innerHTML = "Preencha numerador e denominador (coeficientes separados por espaço)."; return; }
    const n = trim0(n0.map(x => x * K)), D = trim0(d);
    let tipo = 0, dd = [...D];
    while (dd.length > 1 && Math.abs(dd[dd.length - 1]) < 1e-12) { dd.pop(); tipo++; }
    const g0 = polyAt(n, 0) / polyAt(dd, 0);
    const kc = t => tipo > t ? Infinity : tipo === t ? g0 : 0;
    const Kp = kc(0), Kv = kc(1), Ka = kc(2);
    const e = (k, inc) => !Number.isFinite(k) ? 0 : k === 0 ? Infinity : inc(k);
    const eD = e(Kp, k => A / (1 + k)), eR = e(Kv, k => A / k), eP = e(Ka, k => A / k);
    const f = x => Number.isFinite(x) ? num(x, 4) : "∞";
    const cl = polyAdd(D, n);
    const R = routh(cl);
    $("#er-res").innerHTML = `G(s) = (${polyStr(n)}) / (${polyStr(D)}) · <b>Tipo ${tipo}</b> (${tipo} polo(s) na origem)<br>
      K<sub>p</sub> = ${f(Kp)} · K<sub>v</sub> = ${f(Kv)} · K<sub>a</sub> = ${f(Ka)}
      <div class="table-wrap" style="margin:.6rem 0"><table><thead><tr><th>Entrada (amplitude ${num(A)})</th><th class="n">e(∞)</th></tr></thead><tbody>
      <tr><td>Degrau · A/(1+K<sub>p</sub>)</td><td class="n"><b>${f(eD)}</b></td></tr>
      <tr><td>Rampa · A/K<sub>v</sub></td><td class="n"><b>${f(eR)}</b></td></tr>
      <tr><td>Parábola · A/K<sub>a</sub></td><td class="n"><b>${f(eP)}</b></td></tr></tbody></table></div>
      Malha fechada (realimentação unitária): 1 + G = 0 → <b>${polyStr(cl)} = 0</b> ${R && R.estavel ? '<span class="badge ok">estável — os erros acima valem</span>' : '<span class="badge bad">NÃO é estável — o teorema do valor final não se aplica; os valores acima são só “de tabela”</span>'}`;
  });

  // ---- realimentação ----
  bind(["fb-gn", "fb-gd", "fb-hn", "fb-hd", "fb-sg"], () => {
    const gn = parseCoefs(sv("fb-gn"), 0), gd = parseCoefs(sv("fb-gd"), 0), hn = parseCoefs(sv("fb-hn"), 0), hd = parseCoefs(sv("fb-hd"), 0);
    const neg = sv("fb-sg") === "-";
    if (!gn || !gd || !hn || !hd) { $("#fb-res").innerHTML = "Preencha todos os campos."; return; }
    const N = polyMul(gn, hd), GH = polyMul(gn, hn), DD = polyMul(gd, hd);
    const Dt = polyAdd(DD, neg ? GH : GH.map(x => -x));
    const R = routh(Dt);
    $("#fb-res").innerHTML = `T(s) = G / (1 ${neg ? "+" : "−"} GH) = <b>(${polyStr(N)}) / (${polyStr(Dt)})</b><br>
      <span class="small muted">Numerador = N<sub>G</sub>·D<sub>H</sub> · Denominador = D<sub>G</sub>D<sub>H</sub> ${neg ? "+" : "−"} N<sub>G</sub>N<sub>H</sub></span><br>
      Polos de malha fechada: ${roots(Dt).map(p => `${zStr(p)} ${regiao(p)}`).join(" · ")}
      ${R ? `<br>${R.estavel ? '<span class="badge ok">estável</span>' : '<span class="badge bad">não estável</span>'}` : ""}`;
  });

  // ---- Ziegler–Nichols ----
  bind(["zn-l", "zn-t"], () => {
    const L = val("zn-l"), T = val("zn-t");
    if (!(L > 0 && T > 0)) { $("#zn1-tab").innerHTML = ""; return; }
    $("#zn1-tab").innerHTML = `<thead><tr><th>Controlador</th><th class="n">K<sub>p</sub></th><th class="n">T<sub>i</sub></th><th class="n">T<sub>d</sub></th></tr></thead><tbody>
      <tr><td>P</td><td class="n">T/L = <b>${num(T / L, 3)}</b></td><td class="n">∞</td><td class="n">0</td></tr>
      <tr><td>PI</td><td class="n">0,9T/L = <b>${num(0.9 * T / L, 3)}</b></td><td class="n">L/0,3 = <b>${num(L / 0.3, 3)}</b></td><td class="n">0</td></tr>
      <tr><td>PID</td><td class="n">1,2T/L = <b>${num(1.2 * T / L, 3)}</b></td><td class="n">2L = <b>${num(2 * L, 3)}</b></td><td class="n">0,5L = <b>${num(0.5 * L, 3)}</b></td></tr></tbody>`;
  });
  bind(["zn-ku", "zn-pu"], () => {
    const Ku = val("zn-ku"), Pu = val("zn-pu");
    if (!(Ku > 0 && Pu > 0)) { $("#zn2-tab").innerHTML = ""; return; }
    $("#zn2-tab").innerHTML = `<thead><tr><th>Controlador</th><th class="n">K<sub>p</sub></th><th class="n">T<sub>i</sub></th><th class="n">T<sub>d</sub></th></tr></thead><tbody>
      <tr><td>P</td><td class="n">0,5K<sub>u</sub> = <b>${num(0.5 * Ku, 3)}</b></td><td class="n">∞</td><td class="n">0</td></tr>
      <tr><td>PI</td><td class="n">0,45K<sub>u</sub> = <b>${num(0.45 * Ku, 3)}</b></td><td class="n">P<sub>u</sub>/1,2 = <b>${num(Pu / 1.2, 3)}</b></td><td class="n">0</td></tr>
      <tr><td>PID</td><td class="n">0,6K<sub>u</sub> = <b>${num(0.6 * Ku, 3)}</b></td><td class="n">P<sub>u</sub>/2 = <b>${num(Pu / 2, 3)}</b></td><td class="n">P<sub>u</sub>/8 = <b>${num(Pu / 8, 3)}</b></td></tr>
      <tr><td>PID c/ algum sobressinal</td><td class="n">0,33K<sub>u</sub> = <b>${num(0.33 * Ku, 3)}</b></td><td class="n">P<sub>u</sub>/2 = <b>${num(Pu / 2, 3)}</b></td><td class="n">P<sub>u</sub>/3 = <b>${num(Pu / 3, 3)}</b></td></tr>
      <tr><td>PID sem sobressinal</td><td class="n">0,2K<sub>u</sub> = <b>${num(0.2 * Ku, 3)}</b></td><td class="n">P<sub>u</sub>/2 = <b>${num(Pu / 2, 3)}</b></td><td class="n">P<sub>u</sub>/3 = <b>${num(Pu / 3, 3)}</b></td></tr></tbody>`;
  });

  // ---------------- início ----------------
  renderStats();
  const h = location.hash.slice(1);
  if (h && $("#view-" + h)) go(h);
})();

// Menu: se não couber numa linha no desktop, passa para 2 linhas; esmaece as bordas quando há itens escondidos.
(() => {
  const bar = document.querySelector(".topbar"), menu = bar && bar.querySelector(".menu");
  if (!menu) return;
  const wide = matchMedia("(min-width: 1000px)");
  const fades = () => {
    const rest = menu.scrollWidth - menu.clientWidth - menu.scrollLeft;
    menu.classList.toggle("fade-l", menu.scrollLeft > 2);
    menu.classList.toggle("fade-r", rest > 2);
  };
  const fit = () => {
    bar.classList.remove("stack");
    if (wide.matches && menu.scrollWidth > menu.clientWidth + 1) bar.classList.add("stack");
    fades();
  };
  menu.addEventListener("scroll", fades, { passive: true });
  addEventListener("resize", fit);
  if (document.fonts) document.fonts.ready.then(fit);
  fit();
})();