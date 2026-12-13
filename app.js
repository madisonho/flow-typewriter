/* Typewriter — write forward only. No backspace, no edits, no pasting. */
(() => {
  "use strict";

  const COLS = 60;            // characters per line, like a real carriage
  const CHIME_ZONE = 8;       // a return within this many columns of the margin earns the chime
  const STORE_KEY = "typewriter.v1";

  // ---------- elements ----------
  const $ = (id) => document.getElementById(id);
  const keys = $("keys"), linesEl = $("lines"), paper = $("paper"), desk = $("desk");
  const drawer = $("drawer"), sheetList = $("sheet-list"), titleEl = $("doc-title");
  const hint = $("hint"), toastEl = $("toast"), soundBtn = $("btn-sound");
  const platen = $("platen"), mech = $("mech"), guideBar = document.querySelector(".guide");
  const roller = $("roller"), carriageEls = [platen, roller];

  // ---------- storage ----------
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const newDoc = () => ({ id: uid(), lines: [""], created: Date.now(), updated: Date.now() });

  let state;
  try { state = JSON.parse(localStorage.getItem(STORE_KEY)); } catch (_) { state = null; }
  if (!state || !Array.isArray(state.docs) || !state.docs.length) {
    const d = newDoc();
    state = { docs: [d], activeId: d.id };
  }
  // two independent sound switches; older saves only had one on/off
  if (typeof state.clack !== "boolean") state.clack = state.sound !== false;
  if (typeof state.chime !== "boolean") state.chime = state.sound !== false;
  delete state.sound;
  let doc = state.docs.find((d) => d.id === state.activeId) || state.docs[0];

  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (_) {}
    }, 250);
  }

  // ---------- sound (synthesised, no audio files needed) ----------
  let ctx = null, master = null, noise = null;
  let chimeStep = 0, lastChime = 0;
  // kind is which switch the sound belongs to: "clack" (typing), "chime", or "scene"
  // (loading a sheet: paper, knob, carriage push), which isn't typing and always plays
  function audio(kind = "clack") {
    if (kind !== "scene" && !state[kind]) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.7;
      master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 1, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  const rnd = (a, b) => a + Math.random() * (b - a);

  function burst(t, { freq, q = 1, dur, gain, type = "bandpass" }) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.playbackRate.value = rnd(0.9, 1.1);
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random() * 0.5, dur + 0.05);
  }
  function thump(t, { freq, dur, gain }) {
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 0.5, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  const sfx = {
    key() {
      if (!audio()) return;
      const t = ctx.currentTime, v = rnd(0.7, 1);
      burst(t, { freq: rnd(2600, 4200), q: 2.5, dur: 0.03, gain: 0.9 * v });        // type bar strike
      burst(t + 0.004, { freq: rnd(900, 1400), q: 1.5, dur: 0.06, gain: 0.5 * v }); // body clack
      thump(t, { freq: rnd(140, 190), dur: 0.07, gain: 0.5 * v });                  // platen thud
    },
    space() {
      if (!audio()) return;
      const t = ctx.currentTime;
      burst(t, { freq: rnd(600, 900), q: 1, dur: 0.05, gain: 0.45 });
      thump(t, { freq: 110, dur: 0.06, gain: 0.35 });
    },
    ret() {
      if (!audio()) return;
      const t = ctx.currentTime;
      // lever ratchet: line-feed clicks
      for (let i = 0; i < 3; i++) burst(t + i * 0.035, { freq: 3200, q: 4, dur: 0.02, gain: 0.6 });
      // the carriage sliding back
      burst(t + 0.09, { freq: 1800, q: 0.7, dur: 0.32, gain: 0.25 });
      // slam at the left margin
      burst(t + 0.42, { freq: 1100, q: 1.2, dur: 0.08, gain: 0.9 });
      thump(t + 0.42, { freq: 120, dur: 0.12, gain: 0.7 });
    },
    push() { // carriage shoved to the right by hand: a long slide, then the slam at the margin
      if (!audio("scene")) return;
      const t = ctx.currentTime;
      burst(t + 0.05, { freq: 1700, q: 0.7, dur: 0.5, gain: 0.22 });
      burst(t + 0.56, { freq: 1100, q: 1.2, dur: 0.08, gain: 0.9 });
      thump(t + 0.56, { freq: 115, dur: 0.14, gain: 0.75 });
    },
    rustle() { // a sheet dropped in behind the platen
      if (!audio("scene")) return;
      const t = ctx.currentTime;
      burst(t, { freq: 2400, q: 0.5, dur: 0.35, gain: 0.14 });
      burst(t + 0.12, { freq: 5200, q: 0.6, dur: 0.25, gain: 0.09 });
    },
    tick() { // one ratchet click of the platen knob
      if (!audio("scene")) return;
      const t = ctx.currentTime;
      burst(t, { freq: rnd(2800, 3400), q: 5, dur: 0.018, gain: 0.35 });
      thump(t, { freq: 240, dur: 0.025, gain: 0.12 });
    },
    chime(delay = 0) { // reward for a finished line: a soft, warm two-note chime with a little air
      if (!audio("chime")) return;
      const t = ctx.currentTime + delay;
      // a quiet echo so it blooms and fades instead of stopping dead
      const wet = ctx.createGain(); wet.gain.value = 0.28;
      const echo = ctx.createDelay(1); echo.delayTime.value = 0.19;
      const fb = ctx.createGain(); fb.gain.value = 0.32;
      const soft = ctx.createBiquadFilter(); soft.type = "lowpass"; soft.frequency.value = 3200;
      wet.connect(echo).connect(soft).connect(master); soft.connect(fb).connect(echo);
      // a pair of notes from a pentatonic scale, a little different each line
      const pairs = [[784, 1175], [880, 1319], [659, 988], [784, 1047], [698, 1047]];
      const [lo, hi] = pairs[chimeStep++ % pairs.length];
      [[lo, 0], [hi, 0.11]].forEach(([f, at]) => {
        [[f, 0.11, 1.8], [f * 2, 0.025, 0.9], [f * 3.01, 0.01, 0.5]].forEach(([pf, gv, dur]) => {
          const o = ctx.createOscillator();
          o.type = "sine"; o.frequency.value = pf * rnd(0.998, 1.002);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t + at);
          g.gain.exponentialRampToValueAtTime(gv, t + at + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
          o.connect(g); g.connect(master); g.connect(wet);
          o.start(t + at); o.stop(t + at + dur + 0.05);
        });
      });
      // a faint breath of air under the notes
      burst(t, { freq: 6000, q: 0.4, dur: 0.5, gain: 0.025 });
      setTimeout(() => wet.disconnect(), (delay + 3) * 1000);
    },
    jam() { // a key that does nothing: dull mechanical clunk
      if (!audio()) return;
      const t = ctx.currentTime;
      thump(t, { freq: 80, dur: 0.08, gain: 0.45 });
      burst(t, { freq: 400, q: 1, dur: 0.04, gain: 0.3 });
    },
  };

  // ---------- rendering ----------
  // deterministic "ink" for each struck character so it looks the same after reload
  function hash(a, b) {
    let h = (a * 374761393 + b * 668265263) ^ 0x5bd1e995;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function makeChar(c, row, col, fresh) {
    const s = document.createElement("span");
    s.className = fresh ? "ch fresh" : "ch";
    s.textContent = c;
    if (c !== " ") {
      const r1 = hash(row, col), r2 = hash(col + 7, row + 13), r3 = hash(row + 31, col * 3);
      const ink = 0.62 + r1 * 0.38;                       // uneven ribbon
      s.style.opacity = ink.toFixed(2);
      s.style.transform = `translateY(${((r2 - 0.5) * 1.4).toFixed(2)}px) rotate(${((r3 - 0.5) * 3).toFixed(2)}deg)`;
      if (r3 > 0.85) s.style.textShadow = "0 0 0.6px rgba(36,31,28,0.9)"; // heavy strike
    }
    return s;
  }
  function makeLine(text, row) {
    const div = document.createElement("div");
    div.className = "line";
    for (let i = 0; i < text.length; i++) div.appendChild(makeChar(text[i], row, i, false));
    return div;
  }

  const cursor = document.createElement("span");
  cursor.className = "cursor";

  function renderAll() {
    if (reviewing) leaveReview(false);
    linesEl.textContent = "";
    doc.lines.forEach((t, i) => linesEl.appendChild(makeLine(t, i)));
    currentLineEl().appendChild(cursor);
    titleEl.textContent = titleOf(doc);
    position(false);
  }
  const currentLineEl = () => linesEl.lastElementChild;

  // keep the line being typed fixed at the "type line", moving the paper up instead,
  // and slide the carriage sideways so the next letter always lands on the type guide
  function position(animate = true, returning = false) {
    if (loading) return;
    const line = currentLineEl();
    const lineH = line ? line.offsetHeight : 30;
    const padTop = parseFloat(getComputedStyle(paper).paddingTop) || 0;
    const guideTop = guideBar.getBoundingClientRect().top;
    // the line being typed sits well clear of the type guide so it's easy to read
    const typeLine = guideTop - lineH * 1.6;
    const y = typeLine - padTop - (doc.lines.length - 1) * lineH;
    paper.style.transition = animate ? "" : "none";
    paper.style.transform = `translateY(${y}px)`;

    const fs = parseFloat(getComputedStyle(platen).fontSize) || 18;
    const chW = fs * 0.6, padLeft = fs * 2;
    const col = doc.lines[doc.lines.length - 1].length;
    if (returning) carriageMode("returning", 450);
    carriageEls.forEach((n) => {
      n.style.transition = animate ? "" : "none";
      n.style.transform = `translateX(${-(padLeft + col * chW + chW / 2)}px)`;
    });

    // the mechanism stays put on the platen, just under the typing line
    const scale = mech.getBoundingClientRect().width / 800;
    mech.style.top = `${guideTop - lineH * 0.3 - STRIKE.y * scale}px`;

    if (!animate) { paper.offsetHeight; paper.style.transition = ""; carriageEls.forEach((n) => (n.style.transition = "")); }
  }

  // ---------- the carriage ----------
  // a temporary transition style on the carriage (paper + roller), e.g. a return or a push
  function carriageMode(mode, ms) {
    carriageEls.forEach((n) => n.classList.remove("returning", "pushing"));
    carriageEls.forEach((n) => n.classList.add(mode));
    clearTimeout(carriageMode.t);
    carriageMode.t = setTimeout(() => carriageEls.forEach((n) => n.classList.remove(mode)), ms);
  }
  function carriageAt(col, transition) {
    const fs = parseFloat(getComputedStyle(platen).fontSize) || 18;
    const x = -(fs * 2 + col * fs * 0.6 + fs * 0.3);
    carriageEls.forEach((n) => {
      if (transition != null) n.style.transition = transition;
      n.style.transform = `translateX(${x}px)`;
    });
  }

  // Loading a fresh sheet: drop it in behind the platen, wind it up with the knob,
  // then push the carriage all the way to the right to start the first line.
  let loading = false, loadRun = 0;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  function cancelFeed() {
    loadRun++;
    loading = false;
    desk.classList.remove("loading", "winding");
  }
  function soundUnlocked() {
    if (navigator.userActivation) return navigator.userActivation.hasBeenActive;
    return !!(audio("scene") && ctx.state === "running");
  }
  function firstGesture() {
    return new Promise((resolve) => {
      const go = () => {
        ["pointerdown", "keydown", "touchend"].forEach((t) => window.removeEventListener(t, go, true));
        audio("scene");                          // create and resume the sound inside the gesture
        resolve();
      };
      ["pointerdown", "keydown", "touchend"].forEach((t) => window.addEventListener(t, go, true));
    });
  }
  async function feedSheet() {
    position(false);                               // where everything ends up
    const run = ++loadRun;
    const live = () => run === loadRun;
    const target = parseFloat(paper.style.transform.replace(/[^\d.\-]/g, "")) || 0;
    const lineH = currentLineEl().offsetHeight || 30;
    const r = roller.getBoundingClientRect();
    const hidden = r.top + r.height * 0.6;         // sheet's top edge tucked behind the roller
    loading = true;
    desk.classList.add("loading");
    paper.style.transition = "none";
    paper.style.transform = `translateY(${hidden}px)`;
    carriageAt(COLS - 8, "none");                  // where the last sheet left it
    paper.offsetHeight;
    const finish = () => {
      if (!live()) return;
      loading = false;
      desk.classList.remove("loading", "winding");
      position(false);
    };
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return finish();

    // browsers keep sound locked until the first click or key, so on a fresh visit the
    // sheet waits by the machine until then, and loads with its sounds
    if (!soundUnlocked()) {
      hint.textContent = "Click or press any key to load a sheet.";
      hint.classList.remove("gone");
      await firstGesture();
      hint.classList.add("gone");
      if (!live()) return;
    }

    await wait(300); if (!live()) return;
    sfx.rustle();
    await wait(420); if (!live()) return;

    // wind the knob: the platen ratchets the sheet up and around, a notch at a time
    desk.classList.add("winding");
    const dist = hidden - target, steps = Math.min(16, Math.max(8, Math.ceil(dist / (lineH * 0.5)))); // capped so a tall sheet still loads quickly
    for (let i = 1; i <= steps; i++) {
      paper.style.transition = "transform 60ms ease-out";
      paper.style.transform = `translateY(${hidden - (dist * i) / steps}px)`;
      sfx.tick();
      await wait(i <= 2 || i >= steps - 1 ? 120 : 80); if (!live()) return;
    }
    desk.classList.remove("winding");
    await wait(300); if (!live()) return;

    // push the carriage over to the right margin
    carriageMode("pushing", 650);
    carriageEls.forEach((n) => (n.style.transition = ""));
    carriageAt(0);
    sfx.push();
    await wait(620);
    finish();
  }

  // ---------- the mechanism: type guide, ribbon, typebars ----------
  const STRIKE = { x: 400, y: 22 };          // where letters hit, in the drawing's coordinates
  const HUB = { x: 400, y: 190 };            // centre of the segment
  const BARS = 44, R_IN = 150, R_OUT = 290;
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const polar = (r, deg) => ({ x: HUB.x + r * Math.cos(deg * Math.PI / 180), y: HUB.y + r * Math.sin(deg * Math.PI / 180) });
  const barAngle = (i) => 10 + (160 * i) / (BARS - 1);   // fanned out below the hub
  const bars = [];
  let flying = null;

  function buildMechanism() {
    const defs = el("defs", {}, mech);
    const metal = el("linearGradient", { id: "metal", x1: 0, y1: 0, x2: 1, y2: 1 }, defs);
    [["0", "#b3aa97"], ["0.4", "#6b6355"], ["0.68", "#978d79"], ["1", "#40392f"]].forEach(([o, c]) => el("stop", { offset: o, "stop-color": c }, metal));
    const ink = el("linearGradient", { id: "ribbon", x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    [["0", "#3a3330"], ["0.5", "#141110"], ["1", "#272120"]].forEach(([o, c]) => el("stop", { offset: o, "stop-color": c }, ink));

    // age: fine pitting and brown tarnish over the plated parts
    const worn = el("filter", { id: "worn", x: "-5%", y: "-5%", width: "110%", height: "110%" }, defs);
    el("feTurbulence", { type: "fractalNoise", baseFrequency: "0.11 0.16", numOctaves: 3, seed: 11, result: "n" }, worn);
    el("feColorMatrix", { in: "n", type: "matrix", values: "0 0 0 0 0.30  0 0 0 0 0.17  0 0 0 0 0.08  0 0 0 -4.2 2.1", result: "rust" }, worn);
    el("feComposite", { in: "rust", in2: "SourceGraphic", operator: "atop" }, worn);

    // basket shadow and the slotted ring the bars sit in
    el("ellipse", { cx: HUB.x, cy: HUB.y + 110, rx: 320, ry: 190, fill: "#0b0908", opacity: 0.8 }, mech);
    el("circle", { cx: HUB.x, cy: HUB.y, r: R_IN + 6, fill: "none", stroke: "#2c2724", "stroke-width": 16 }, mech);

    // the typebars, resting in a fan
    const g = el("g", {}, mech);
    for (let i = 0; i < BARS; i++) {
      const a = barAngle(i), p1 = polar(R_IN, a), p2 = polar(R_OUT, a);
      const bar = el("g", {}, g);
      el("line", { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, stroke: "#241f1b", "stroke-width": 6, "stroke-linecap": "round" }, bar);
      el("line", { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, stroke: "url(#metal)", "stroke-width": 3.4, "stroke-linecap": "round" }, bar);
      const t = polar(R_OUT + 4, a);
      el("circle", { cx: t.x, cy: t.y, r: 4.5, fill: "#938a78", stroke: "#3a342c", "stroke-width": 1 }, bar);
      bars.push(bar);
    }

    // the segment: a tarnished arch with a slot for every bar
    const arch = (r) => { const a = polar(r, 180), b = polar(r, 360); return [a, b]; };
    const [o1, o2] = arch(150), [i1, i2] = arch(112);
    el("path", { d: `M${o1.x} ${o1.y} A150 150 0 0 1 ${o2.x} ${o2.y} L${i2.x} ${i2.y} A112 112 0 0 0 ${i1.x} ${i1.y} Z`, fill: "url(#metal)", stroke: "#2e2822", "stroke-width": 1.5, filter: "url(#worn)" }, mech);
    for (let d = 186; d <= 354; d += 4) {
      const a = polar(118, d), b = polar(144, d);
      el("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: "#1d1916", "stroke-width": 1.4, opacity: 0.85 }, mech);
    }
    el("circle", { cx: HUB.x, cy: HUB.y, r: 11, fill: "url(#metal)", stroke: "#4d4842", "stroke-width": 1.5 }, mech);
    el("line", { x1: HUB.x - 7, y1: HUB.y, x2: HUB.x + 7, y2: HUB.y, stroke: "#4d4842", "stroke-width": 2 }, mech);

    // the bar that is currently flying up to strike
    flying = el("line", { stroke: "url(#metal)", "stroke-width": 4, "stroke-linecap": "round", visibility: "hidden" }, mech);

    // ribbon running in from both spools, through the guide
    const rib = el("g", { class: "ribbon" }, mech);
    el("path", { d: `M-40 150 C 120 120, 260 70, 386 50`, fill: "none", stroke: "url(#ribbon)", "stroke-width": 24 }, rib);
    el("path", { d: `M840 150 C 680 120, 540 70, 414 50`, fill: "none", stroke: "url(#ribbon)", "stroke-width": 24 }, rib);

    // the type guide (card holder) that frames each letter as it lands
    const tg = el("g", { class: "tguide" }, mech);
    el("path", {
      d: "M378 36 L386 36 L386 6 Q386 2 390 2 L390 36 L410 36 L410 2 Q414 2 414 6 L414 36 L422 36 L426 78 Q400 86 374 78 Z",
      fill: "url(#metal)", stroke: "#2e2822", "stroke-width": 1.4, "stroke-linejoin": "round", filter: "url(#worn)",
    }, tg);
    el("rect", { x: 392, y: 52, width: 16, height: 10, rx: 3, fill: "#2a2522" }, tg);
    el("path", { d: "M380 46 L392 46 M408 46 L420 46", stroke: "#4a4338", "stroke-width": 1.2 }, tg);
  }

  // swing one typebar up to the guide and back
  let hitTimer = null;
  function swingBar(c) {
    if (!flying) return;
    const i = (c.toLowerCase().charCodeAt(0) * 7) % BARS;
    const a = barAngle(i), pivot = polar(R_IN, a), rest = polar(R_OUT, a);
    const bar = bars[i];
    const t0 = performance.now(), UP = 45, DOWN = 110;
    bar.style.visibility = "hidden";
    flying.setAttribute("x1", pivot.x); flying.setAttribute("y1", pivot.y);
    flying.setAttribute("visibility", "visible");
    mech.classList.add("hit");
    clearTimeout(hitTimer);
    hitTimer = setTimeout(() => mech.classList.remove("hit"), 90);
    const step = (now) => {
      const t = now - t0;
      let k = t < UP ? t / UP : 1 - Math.min(1, (t - UP) / DOWN);
      k = 1 - (1 - k) * (1 - k);
      flying.setAttribute("x2", rest.x + (STRIKE.x - rest.x) * k);
      flying.setAttribute("y2", rest.y + (STRIKE.y - rest.y) * k);
      if (t < UP + DOWN) requestAnimationFrame(step);
      else { flying.setAttribute("visibility", "hidden"); bar.style.visibility = ""; }
    };
    requestAnimationFrame(step);
  }

  function titleOf(d) {
    if (d.title) return d.title;
    const first = d.lines.find((l) => l.trim());
    return first ? first.trim().slice(0, 40) : "Untitled sheet";
  }

  // ---------- typing ----------
  function strike(c) {
    if (loading) return;
    let row = doc.lines.length - 1;
    if (doc.lines[row].length >= COLS) {
      // end of the carriage: return automatically, carrying a half-typed word down
      const line = doc.lines[row];
      const m = c === " " ? null : line.match(/(\S{1,20})$/);
      const carry = m && m[1].length < line.length ? m[1] : "";
      if (carry) {
        doc.lines[row] = line.slice(0, -carry.length);
        const el = currentLineEl();
        for (let i = 0; i < carry.length; i++) el.removeChild(cursor.previousSibling);
      }
      carriageReturn(true);
      if (c === " ") return;          // a space at the margin just becomes the return
      row++;
      for (let i = 0; i < carry.length; i++) {
        doc.lines[row] += carry[i];
        currentLineEl().insertBefore(makeChar(carry[i], row, i, false), cursor);
      }
    }
    const col = doc.lines[row].length;
    doc.lines[row] += c;
    currentLineEl().insertBefore(makeChar(c, row, col, true), cursor);
    if (c === " ") sfx.space(); else { sfx.key(); swingBar(c); }
    position(true);
    touch();
  }

  // wrapped: the carriage ran out of room and returned by itself
  function carriageReturn(wrapped = false) {
    if (loading) return;
    // the chime is a reward for running a line out to the margin; short lines return quietly
    const nearMargin = doc.lines[doc.lines.length - 1].trimEnd().length >= COLS - CHIME_ZONE;
    const now = performance.now();
    if ((wrapped || nearMargin) && now - lastChime > 600) { lastChime = now; sfx.chime(0.48); }
    doc.lines.push("");
    const div = makeLine("", doc.lines.length - 1);
    linesEl.appendChild(div);
    div.appendChild(cursor);
    sfx.ret();
    position(true, true);
    touch();
  }

  function touch() {
    doc.updated = Date.now();
    if (doc.lines.length <= 2 && !doc.title) titleEl.textContent = titleOf(doc);
    save();
  }

  function typeText(text) {
    for (const c of text.replace(/\r/g, "")) {
      if (c === "\n") carriageReturn();
      else if (c === "\t") strike(" ");
      else if (c >= " ") strike(c);
    }
  }

  // ---------- reading back ----------
  // When the sheet gets long, scrolling up rolls the page back so you can read what's above.
  // It never moves the carriage or the cursor: scroll back down (or press any key)
  // and the sheet drops back to exactly where you left off.
  const topBar = document.querySelector(".bar");
  let reviewing = false, reviewOff = 0, zoomTimer = null;

  function metrics() {
    const lineH = currentLineEl().offsetHeight || 30;
    const padTop = parseFloat(getComputedStyle(paper).paddingTop) || 0;
    const typeLine = guideBar.getBoundingClientRect().top - lineH * 1.6;
    return { lineH, padTop, typeLine, top: topBar.getBoundingClientRect().bottom + 16 };
  }
  // only worth it once earlier lines have scrolled up out of sight
  function canReview() {
    const m = metrics();
    return (doc.lines.length - 1) * m.lineH > m.typeLine - m.top;
  }
  function zooming() {
    desk.classList.add("zooming");
    clearTimeout(zoomTimer);
    zoomTimer = setTimeout(() => desk.classList.remove("zooming"), 450);
  }
  function applyReview() {
    const m = metrics(), n = doc.lines.length;
    // furthest you can scroll: the top edge of the sheet just under the toolbar
    const max = Math.max(0, m.top - m.typeLine + m.padTop + (n - 1) * m.lineH);
    reviewOff = Math.max(0, Math.min(reviewOff, max));
    const y = m.typeLine - (m.padTop + (n - 1) * m.lineH) + reviewOff;
    paper.style.transform = `translateY(${y}px)`;
  }
  function enterReview() {
    if (reviewing || loading || !canReview()) return false;
    reviewing = true;
    reviewOff = 0;
    desk.classList.add("reviewing");
    zooming();
    applyReview();
    return true;
  }
  function leaveReview(animate = true) {
    if (!reviewing) return;
    reviewing = false;
    reviewOff = 0;
    desk.classList.remove("reviewing");
    if (animate) zooming();
    position(animate);
  }
  // dy > 0 reads further down the sheet, dy < 0 further up
  function reviewScroll(dy) {
    if (!reviewing) {
      if (dy < 0) enterReview();
      return;
    }
    if (dy > 0 && reviewOff <= 0) { leaveReview(); return; }
    reviewOff -= dy;
    applyReview();
  }

  window.addEventListener("wheel", (e) => {
    if (e.ctrlKey || e.metaKey) return;          // leave pinch / browser zoom alone
    if (drawer.contains(e.target)) return;       // the sheets list scrolls normally
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? window.innerHeight : 1;
    reviewScroll(e.deltaY * unit);
  }, { passive: false });

  let touchY = null;
  desk.addEventListener("touchstart", (e) => { touchY = e.touches[0].clientY; }, { passive: true });
  desk.addEventListener("touchmove", (e) => {
    if (touchY == null) return;
    const y = e.touches[0].clientY;
    reviewScroll(touchY - y);
    touchY = y;
  }, { passive: true });
  desk.addEventListener("touchend", () => { touchY = null; });

  // ---------- input ----------
  // Everything arrives through a hidden textarea so phones get a keyboard too.
  const focusKeys = () => { if (document.activeElement !== keys) keys.focus({ preventScroll: true }); };

  keys.addEventListener("beforeinput", (e) => {
    const t = e.inputType;
    if (t === "insertCompositionText") return; // let IME compose; handled on compositionend
    e.preventDefault();
    if (reviewing) { leaveReview(); return; }  // a key while reading back just drops you back in
    if (t === "insertText" || t === "insertReplacementText") typeText(e.data || "");
    else if (t === "insertLineBreak" || t === "insertParagraph") carriageReturn();
    else if (t === "insertFromPaste" || t === "insertFromDrop") { sfx.jam(); toast("No pasting. Type it out, word by word."); }
    else if (t.startsWith("delete")) { sfx.jam(); toast("No backspace. What's typed is typed."); }
    else if (t.startsWith("history")) { sfx.jam(); toast("No undo on a typewriter."); }
  });
  let isComposing = false;
  keys.addEventListener("compositionstart", () => { isComposing = true; });
  keys.addEventListener("compositionend", (e) => { isComposing = false; typeText(e.data || ""); keys.value = ""; });
  keys.addEventListener("input", () => { if (!isComposing) keys.value = ""; });

  keys.addEventListener("keydown", (e) => {
    // reading back: any key (Escape too) returns to the typing line without typing anything
    if (reviewing && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); leaveReview(); return; }
    if (e.metaKey || e.ctrlKey) {
      if (e.key === "s") { e.preventDefault(); download(); }
      return;
    }
    if (e.key === "Tab") { e.preventDefault(); typeText("     "); return; }
    if (/^(Arrow|Home|End|Page)/.test(e.key)) { e.preventDefault(); sfx.jam(); return; }
    // some browsers don't fire beforeinput for Backspace on an empty field
    if ((e.key === "Backspace" || e.key === "Delete") && !keys.value) {
      e.preventDefault(); sfx.jam(); toast("No backspace. What's typed is typed.");
    }
  });

  desk.addEventListener("pointerdown", (e) => { e.preventDefault(); closeDrawer(); focusKeys(); });
  window.addEventListener("keydown", (e) => {
    if (document.activeElement === titleInput) return;
    if (document.activeElement !== keys && !e.metaKey && !e.ctrlKey && e.key.length === 1) { closeSoundMenu(); focusKeys(); }
  }, true);
  window.addEventListener("resize", () => (reviewing ? applyReview() : position(false)));
  document.addEventListener("copy", (e) => e.preventDefault()); // text stays on the paper

  // ---------- toolbar ----------
  $("btn-new").addEventListener("click", () => {
    if (doc.lines.length === 1 && doc.lines[0] === "") { toast("This sheet is still blank."); focusKeys(); return; }
    doc = newDoc();
    state.docs.unshift(doc);
    state.activeId = doc.id;
    save();
    cancelFeed();
    renderAll();
    renderSheets();
    feedSheet();
    focusKeys();
  });

  // ---------- renaming (the title is the one thing you can edit) ----------
  const titleInput = $("title-input");
  function startRename() {
    titleInput.value = titleOf(doc) === "Untitled sheet" && !doc.title ? "" : titleOf(doc);
    titleInput.placeholder = "Name this sheet";
    titleEl.hidden = true; titleInput.hidden = false;
    titleInput.focus(); titleInput.select();
  }
  function finishRename(keep) {
    if (titleInput.hidden) return;
    if (keep) {
      const v = titleInput.value.trim();
      if (v) doc.title = v; else delete doc.title;
      doc.updated = Date.now();
      save();
    }
    titleInput.hidden = true; titleEl.hidden = false;
    titleEl.textContent = titleOf(doc);
    renderSheets();
    focusKeys();
  }
  $("btn-rename").addEventListener("click", startRename);
  titleEl.addEventListener("dblclick", startRename);
  titleInput.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Enter") { e.preventDefault(); finishRename(true); }
    else if (e.key === "Escape") { e.preventDefault(); finishRename(false); }
  });
  titleInput.addEventListener("blur", () => finishRename(true));

  $("btn-download").addEventListener("click", download);
  function download() {
    const blob = new Blob([doc.lines.join("\n") + "\n"], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = (titleOf(doc).replace(/[^\w\- ]+/g, "").trim() || "typewriter") + ".txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------- sound menu: the click-clack and the chime switch on and off separately ----------
  const soundMenu = $("sound-menu");
  function renderSound() {
    soundBtn.classList.toggle("muted", !state.clack && !state.chime);
    soundMenu.querySelectorAll("input[data-sound]").forEach((box) => { box.checked = !!state[box.dataset.sound]; });
  }
  function closeSoundMenu() {
    if (soundMenu.hidden) return;
    soundMenu.hidden = true;
    soundBtn.setAttribute("aria-expanded", "false");
  }
  soundBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const open = soundMenu.hidden;
    soundMenu.hidden = !open;
    soundBtn.setAttribute("aria-expanded", String(open));
    if (!open) focusKeys();
  });
  soundMenu.addEventListener("change", (e) => {
    const kind = e.target.dataset.sound;
    if (!kind) return;
    state[kind] = e.target.checked;
    renderSound(); save();
    if (state[kind]) (kind === "chime" ? sfx.chime() : sfx.key()); // a little sample of what you switched on
  });
  document.addEventListener("pointerdown", (e) => {
    if (!soundMenu.hidden && !soundMenu.contains(e.target) && e.target !== soundBtn) closeSoundMenu();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !soundMenu.hidden) { closeSoundMenu(); soundBtn.focus(); }
  }, true);

  $("btn-sheets").addEventListener("click", () => {
    drawer.classList.toggle("open");
    drawer.setAttribute("aria-hidden", String(!drawer.classList.contains("open")));
    renderSheets();
  });
  function closeDrawer() { drawer.classList.remove("open"); drawer.setAttribute("aria-hidden", "true"); }

  function renderSheets() {
    sheetList.textContent = "";
    state.docs.forEach((d) => {
      const li = document.createElement("li");
      if (d.id === doc.id) li.className = "active";
      li.textContent = titleOf(d);
      const small = document.createElement("small");
      const words = d.lines.join(" ").split(/\s+/).filter(Boolean).length;
      small.textContent = new Date(d.updated).toLocaleString();
      li.appendChild(small);
      const count = document.createElement("small");
      count.className = "word-count";
      count.textContent = `${words} ${words === 1 ? "word" : "words"}`;
      li.appendChild(count);
      li.addEventListener("click", () => {
        doc = d; state.activeId = d.id; save();
        cancelFeed(); renderAll(); renderSheets(); closeDrawer(); focusKeys();
      });
      sheetList.appendChild(li);
    });
  }

  // ---------- messages ----------
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1800);
  }

  // ---------- start ----------
  renderSound();
  buildMechanism();
  renderAll();
  const blank = doc.lines.length === 1 && !doc.lines[0];
  const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  ready.then(() => (blank ? feedSheet() : position(false)));
  focusKeys();
})();
