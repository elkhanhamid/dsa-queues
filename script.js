/* ===== Queues and Circular Queues - script.js =====
   Plain JavaScript. Works without PyScript; PyScript is only used
   for the "Run demo" button and the speed test. */
(function () {
  'use strict';

  /* ---------- 1. Circular queue (same logic as CircularQueue in queues.py) ---------- */
  // <queue-class>
  class OverflowError extends Error {
    constructor(message) { super(message); this.name = 'OverflowError'; }
  }
  class UnderflowError extends Error {
    constructor(message) { super(message); this.name = 'UnderflowError'; }
  }
  class CircularQueue {
    constructor(capacity) {
      if (!Number.isInteger(capacity) || capacity < 1) {
        throw new RangeError('capacity must be at least 1');
      }
      this.capacity = capacity;
      this.data = new Array(capacity).fill(null); // fixed-size array
      this.head = 0;  // index of the front item
      this.tail = 0;  // index of the next free slot
      this.size = 0;  // number of stored items
    }
    isEmpty() { return this.size === 0; }
    isFull() { return this.size === this.capacity; }
    enqueue(item) {
      if (this.size === this.capacity) {
        throw new OverflowError('queue is full (capacity ' + this.capacity + ')');
      }
      const slot = this.tail;
      this.data[slot] = item;
      this.tail = (this.tail + 1) % this.capacity;
      this.size += 1;
      return slot; // slot used (handy for the log)
    }
    dequeue() {
      if (this.size === 0) {
        throw new UnderflowError('queue is empty');
      }
      const item = this.data[this.head];
      this.data[this.head] = null;
      this.head = (this.head + 1) % this.capacity;
      this.size -= 1;
      return item;
    }
    peek() {
      if (this.size === 0) { throw new UnderflowError('queue is empty'); }
      return this.data[this.head];
    }
    toArray() { // items from front to back
      const out = [];
      for (let i = 0; i < this.size; i++) {
        out.push(this.data[(this.head + i) % this.capacity]);
      }
      return out;
    }
  }
  // </queue-class>

  /* ---------- helpers ---------- */
  const $ = (id) => document.getElementById(id);
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function svgEl(tag, attrs, text) {
    const e = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs || {}).forEach((k) => e.setAttribute(k, attrs[k]));
    if (text !== undefined) e.textContent = text;
    return e;
  }

  /* ---------- 2. Slide system ---------- */
  const slides = Array.from(document.querySelectorAll('.slide'));
  const dotsBox = $('dots');
  const stage = $('stage');
  let current = 0;

  slides.forEach((s, i) => {
    const b = el('button', 'dot');
    b.type = 'button';
    b.setAttribute('aria-label', 'Go to slide ' + (i + 1) + ': ' + s.dataset.label);
    b.title = s.dataset.label;
    b.addEventListener('click', () => go(i));
    dotsBox.appendChild(b);
  });

  function go(i) {
    current = Math.max(0, Math.min(slides.length - 1, i));
    slides.forEach((s, k) => { s.hidden = k !== current; });
    Array.from(dotsBox.children).forEach((d, k) => {
      d.classList.toggle('active', k === current);
      if (k === current) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current');
    });
    $('counter').textContent = (current + 1) + ' / ' + slides.length;
    $('btn-prev').disabled = current === 0;
    $('btn-next').disabled = current === slides.length - 1;
    stage.scrollTop = 0;
  }
  function goId(id) {
    const i = slides.findIndex((s) => s.id === id);
    if (i >= 0) go(i);
  }

  $('btn-prev').addEventListener('click', () => go(current - 1));
  $('btn-next').addEventListener('click', () => go(current + 1));
  $('btn-toc').addEventListener('click', () => goId('s-agenda'));
  document.addEventListener('click', (e) => {
    const t = e.target.closest ? e.target.closest('[data-goto],[data-next]') : null;
    if (!t) return;
    if (t.hasAttribute('data-next')) go(current + 1);
    else goId(t.getAttribute('data-goto'));
  });
  document.addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight') go(current + 1);
    else if (e.key === 'ArrowLeft') go(current - 1);
  });

  /* ---------- 3. Ring view (SVG circle of slots) ---------- */
  const CX = 240, CY = 210, R = 125, SR = 27, BR = 165;
  function slotAngle(i, cap) { return -90 + (i * 360) / cap; }
  function polar(deg, radius) {
    const a = (deg * Math.PI) / 180;
    return { x: CX + radius * Math.cos(a), y: CY + radius * Math.sin(a) };
  }
  function shortText(v) {
    const s = String(v);
    return s.length > 5 ? s.slice(0, 4) + '\u2026' : s;
  }

  class RingView {
    constructor(svg, animate) {
      this.svg = svg;
      this.animate = animate;
      this.cap = 0;
      this.cur = { H: null, T: null };
      this.tokens = { H: 0, T: 0 };
    }
    build(cap) {
      const svg = this.svg;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      this.cap = cap;
      this.slots = [];
      svg.appendChild(svgEl('circle', { cx: CX, cy: CY, r: R, class: 'ring-track' }));
      for (let i = 0; i < cap; i++) {
        const a = slotAngle(i, cap);
        const p = polar(a, R);
        const q = polar(a, R - 47);
        const g = svgEl('g', { class: 'slot' });
        const c = svgEl('circle', { cx: p.x, cy: p.y, r: SR });
        const v = svgEl('text', { x: p.x, y: p.y + 5, class: 'val' });
        const n = svgEl('text', { x: q.x, y: q.y + 4, class: 'idx' }, String(i));
        g.appendChild(c); g.appendChild(v); g.appendChild(n);
        svg.appendChild(g);
        this.slots.push({ g: g, v: v });
      }
      this.centerA = svgEl('text', { x: CX, y: CY - 2, class: 'center-big' });
      this.centerB = svgEl('text', { x: CX, y: CY + 20, class: 'center-small' }, 'next = (i + 1) % ' + cap);
      svg.appendChild(this.centerA);
      svg.appendChild(this.centerB);
      this.badges = { H: this.makeBadge('H'), T: this.makeBadge('T') };
      this.cur = { H: null, T: null };
    }
    makeBadge(letter) {
      const g = svgEl('g', { class: 'badge badge-' + letter });
      g.appendChild(svgEl('circle', { r: 13, cx: 0, cy: 0 }));
      g.appendChild(svgEl('text', { x: 0, y: 5 }, letter));
      this.svg.appendChild(g);
      return g;
    }
    moveBadge(key, target, instant) {
      const b = this.badges[key];
      const from = this.cur[key];
      const place = (ang) => {
        const p = polar(ang, BR);
        b.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ')');
      };
      this.tokens[key] += 1;
      const token = this.tokens[key];
      if (from === null || instant || !this.animate || REDUCED) {
        this.cur[key] = target;
        place(target);
        return;
      }
      // shortest signed turn, so the badge moves clockwise around the ring
      const d = ((((target - from) % 360) + 540) % 360) - 180;
      const t0 = performance.now();
      const DUR = 320;
      const step = (now) => {
        if (token !== this.tokens[key]) return;
        const t = Math.min(1, (now - t0) / DUR);
        const e = 1 - Math.pow(1 - t, 3);
        place(from + d * e);
        if (t < 1) requestAnimationFrame(step);
      };
      this.cur[key] = from + d;
      requestAnimationFrame(step);
    }
    render(q, instant) {
      if (q.capacity !== this.cap) this.build(q.capacity);
      for (let i = 0; i < this.cap; i++) {
        const val = q.data[i];
        const s = this.slots[i];
        s.v.textContent = val === null ? '' : shortText(val);
        let cls = 'slot';
        if (val !== null) cls += ' filled';
        if (i === q.head) cls += ' is-head';
        if (i === q.tail) cls += ' is-tail';
        s.g.setAttribute('class', cls);
      }
      const same = q.head === q.tail;
      this.moveBadge('H', slotAngle(q.head, this.cap) + (same ? -11 : 0), instant);
      this.moveBadge('T', slotAngle(q.tail, this.cap) + (same ? 11 : 0), instant);
      this.centerA.textContent = 'size ' + q.size + ' / ' + q.capacity;
      this.svg.setAttribute('aria-label',
        'Circular array with ' + q.capacity + ' slots. Head at slot ' + q.head +
        ', tail at slot ' + q.tail + ', ' + q.size + ' items stored.');
    }
  }

  /* static ring for Part 2: capacity 6, items A,B,C,D wrapped around */
  (function staticRing() {
    const svg = $('static-ring');
    if (!svg) return;
    const q = new CircularQueue(6);
    q.data = ['C', 'D', null, null, 'A', 'B'];
    q.head = 4; q.tail = 2; q.size = 4;
    const view = new RingView(svg, false);
    view.render(q, true);
  })();

  /* ---------- 4. Worked example stepper (Part 3) ---------- */
  const STEP_CAP = 5;
  const OPS = [
    ['enq', 'A'], ['enq', 'B'], ['enq', 'C'], ['enq', 'D'], ['enq', 'E'],
    ['enq', 'F'], ['deq'], ['deq'], ['enq', 'F'], ['enq', 'G'], ['deq']
  ];

  function snapshot(q) {
    return { data: q.data.slice(), head: q.head, tail: q.tail, size: q.size, full: q.isFull(), empty: q.isEmpty() };
  }

  function buildSteps() {
    const q = new CircularQueue(STEP_CAP);
    const steps = [{
      title: 'Start', op: 'empty queue', ok: true, snap: snapshot(q),
      note: 'Capacity 5. head = 0, tail = 0, size = 0, so the queue is empty (size == 0).'
    }];
    OPS.forEach((op) => {
      if (op[0] === 'enq') {
        const item = op[1];
        try {
          const slot = q.enqueue(item);
          let note = 'Stored ' + item + ' in slot ' + slot + '. tail = (' + slot + ' + 1) % ' + STEP_CAP + ' = ' + q.tail + '.';
          if (q.tail === 0) note += ' The tail wrapped around to slot 0.';
          if (q.isFull()) note += ' size == capacity, so the queue is now FULL.';
          steps.push({ title: 'enqueue(' + item + ')', op: 'enqueue ' + item, ok: true, snap: snapshot(q), note: note });
        } catch (err) {
          steps.push({
            title: 'enqueue(' + item + ')', op: 'enqueue ' + item + ' (rejected)', ok: false, snap: snapshot(q),
            note: 'Overflow: size == capacity (' + STEP_CAP + '). ' + item + ' is rejected and nothing changes. It must wait until someone leaves.'
          });
        }
      } else {
        const oldHead = q.head;
        const item = q.dequeue();
        let note = 'Removed ' + item + ' from slot ' + oldHead + ' (slot is freed). head = (' + oldHead + ' + 1) % ' + STEP_CAP + ' = ' + q.head + '.';
        if (q.head === 0) note += ' The head wrapped around to slot 0.';
        steps.push({ title: 'dequeue()', op: 'dequeue \u2192 ' + item, ok: true, snap: snapshot(q), note: note });
      }
    });
    return steps;
  }

  const steps = buildSteps();
  let stepIndex = 0;

  function stateWord(s) { return s.empty ? 'empty' : (s.full ? 'FULL' : 'partly filled'); }

  function renderTrace() {
    const body = document.querySelector('#trace tbody');
    body.textContent = '';
    steps.forEach((st, i) => {
      const tr = el('tr');
      tr.dataset.step = String(i);
      const arr = '[' + st.snap.data.map((v) => (v === null ? '_' : v)).join(', ') + ']';
      [String(i), st.op, arr, String(st.snap.head), String(st.snap.tail), String(st.snap.size)].forEach((t) => {
        tr.appendChild(el('td', '', t));
      });
      body.appendChild(tr);
    });
  }

  function renderStep() {
    const st = steps[stepIndex];
    $('step-title').textContent = 'Step ' + stepIndex + ' of ' + (steps.length - 1) + ': ' + st.title;
    const pill = $('step-op');
    pill.textContent = st.op;
    pill.className = 'pill ' + (st.ok ? 'ok' : 'err');
    const cells = $('step-cells');
    cells.textContent = '';
    for (let i = 0; i < STEP_CAP; i++) {
      const v = st.snap.data[i];
      let cls = 'cell';
      if (v !== null) cls += ' filled';
      if (i === st.snap.head) cls += ' head';
      if (i === st.snap.tail) cls += ' tail';
      const c = el('div', cls);
      c.appendChild(el('span', 'i', String(i)));
      c.appendChild(el('span', 'v', v === null ? '' : v));
      let ptr = '';
      if (i === st.snap.head && i === st.snap.tail) ptr = 'H \u00b7 T';
      else if (i === st.snap.head) ptr = 'H';
      else if (i === st.snap.tail) ptr = 'T';
      c.appendChild(el('span', 'ptr', ptr));
      cells.appendChild(c);
    }
    $('v-head').textContent = st.snap.head;
    $('v-tail').textContent = st.snap.tail;
    $('v-size').textContent = st.snap.size;
    $('v-state').textContent = stateWord(st.snap);
    const note = $('step-note');
    note.textContent = st.note;
    note.className = 'note' + (st.ok ? '' : ' err');
    $('step-prev').disabled = stepIndex === 0;
    $('step-next').disabled = stepIndex === steps.length - 1;
    document.querySelectorAll('#trace tbody tr').forEach((tr) => {
      tr.classList.toggle('current', Number(tr.dataset.step) === stepIndex);
    });
  }
  $('step-prev').addEventListener('click', () => { if (stepIndex > 0) { stepIndex--; renderStep(); } });
  $('step-next').addEventListener('click', () => { if (stepIndex < steps.length - 1) { stepIndex++; renderStep(); } });
  $('step-reset').addEventListener('click', () => { stepIndex = 0; renderStep(); });
  renderTrace();
  renderStep();

  /* ---------- 5. Interactive ticket-queue simulation (Part 4) ---------- */
  const sim = {
    q: new CircularQueue(5),
    next: 101,
    ops: 0,
    log: [],
    served: null,
    flash: false,
    ring: new RingView($('sim-ring'), true)
  };

  function setMsg(text, kind) {
    const m = $('sim-msg');
    m.textContent = text;
    m.className = 'msg' + (kind ? ' ' + kind : '');
    if (kind === 'warn' && !REDUCED) {
      void m.offsetWidth; // restart the shake animation
      m.classList.add('shake');
    }
  }
  function addLog(text, bad) {
    sim.ops += 1;
    sim.log.unshift({ text: sim.ops + '. ' + text, bad: !!bad });
    if (sim.log.length > 8) sim.log.pop();
  }

  function renderSim(instant) {
    const q = sim.q;
    // View A: the line
    const line = $('sim-line');
    line.textContent = '';
    const items = q.toArray();
    if (items.length === 0) {
      line.appendChild(el('span', 'empty', '(nobody in line)'));
    } else {
      line.appendChild(el('span', 'end', 'front \u25B8'));
      items.forEach((it, i) => {
        const slot = (q.head + i) % q.capacity;
        const chip = el('span', 'chip' + (sim.flash && i === items.length - 1 ? ' pop' : ''));
        chip.appendChild(el('b', '', it));
        chip.appendChild(el('small', '', 'slot ' + slot));
        line.appendChild(chip);
      });
      line.appendChild(el('span', 'end', '\u25C2 back'));
    }
    $('sim-serving').textContent = sim.served === null ? '\u2014' : sim.served;
    // View B: the ring
    sim.ring.render(q, instant);
    // stats and log
    $('st-size').textContent = q.size + ' / ' + q.capacity;
    $('st-head').textContent = q.head;
    $('st-tail').textContent = q.tail;
    $('st-state').textContent = q.isEmpty() ? 'empty' : (q.isFull() ? 'FULL' : 'partly filled');
    const log = $('sim-log');
    log.textContent = '';
    if (sim.log.length === 0) log.appendChild(el('li', '', 'No operations yet.'));
    sim.log.forEach((l) => log.appendChild(el('li', l.bad ? 'bad' : '', l.text)));
    sim.flash = false;
  }

  function simEnqueue() {
    const input = $('sim-input');
    const typed = input.value.trim();
    const label = typed || ('#' + sim.next);
    try {
      const slot = sim.q.enqueue(label);
      if (!typed) sim.next += 1;
      input.value = '';
      sim.flash = true;
      addLog('enqueue ' + label + ' \u2192 slot ' + slot + ', tail is now ' + sim.q.tail);
      let msg = 'Ticket ' + label + ' joined the line (slot ' + slot + ').';
      if (sim.q.isFull()) msg += ' The queue is now full.';
      setMsg(msg, 'ok');
    } catch (err) {
      addLog('enqueue ' + label + ' blocked: ' + err.message, true);
      setMsg('The queue is full (' + sim.q.size + ' of ' + sim.q.capacity + ' slots used). Dequeue someone first, or pick a bigger capacity.', 'warn');
    }
    renderSim(false);
  }

  function simDequeue() {
    try {
      const oldHead = sim.q.head;
      const item = sim.q.dequeue();
      sim.served = item;
      addLog('dequeue \u2192 ' + item + ' from slot ' + oldHead + ', head is now ' + sim.q.head);
      setMsg('Now serving ' + item + '. ' + (sim.q.isEmpty() ? 'The line is empty.' : 'Next in line: ' + sim.q.peek() + '.'), 'ok');
    } catch (err) {
      addLog('dequeue blocked: ' + err.message, true);
      setMsg('The queue is empty. There is nobody to serve. Enqueue a ticket first.', 'warn');
    }
    renderSim(false);
  }

  function simReset() {
    const cap = parseInt($('sim-cap').value, 10);
    sim.q = new CircularQueue(cap);
    sim.next = 101;
    sim.ops = 0;
    sim.log = [];
    sim.served = null;
    $('sim-input').value = '';
    setMsg('Queue reset (capacity ' + cap + '). Press Enqueue to add the first ticket.', '');
    renderSim(true);
  }

  $('sim-enq').addEventListener('click', simEnqueue);
  $('sim-deq').addEventListener('click', simDequeue);
  $('sim-reset').addEventListener('click', simReset);
  $('sim-cap').addEventListener('change', simReset);
  $('sim-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') simEnqueue(); });
  renderSim(true);

  /* ---------- 6. PyScript hooks (Run demo + speed test) ---------- */
  const staticOut = $('py-out').textContent;
  const statusPills = [$('py-status'), $('py-status-2')];
  let pyReady = false;
  const startedAt = Date.now();

  function setPyStatus(text, cls) {
    statusPills.forEach((p) => { p.textContent = text; p.className = 'pill' + (cls ? ' ' + cls : ''); });
  }
  const pyTimer = setInterval(() => {
    if (window.pyRunDemo && window.pyRunSpeedTest) {
      pyReady = true;
      setPyStatus('Python: ready \u2713', 'ok');
      clearInterval(pyTimer);
    } else if (Date.now() - startedAt > 25000) {
      setPyStatus('Python: still loading or unavailable (static output shown)', 'err');
    }
  }, 700);

  function showOut(text, caption) {
    $('py-out').textContent = text;
    $('py-out-cap').innerHTML = '';
    const b = document.createElement('b');
    b.textContent = caption;
    $('py-out-cap').appendChild(b);
  }
  $('py-run').addEventListener('click', () => {
    if (!window.pyRunDemo) {
      showOut(staticOut, 'Python is not ready, so this is the static sample output');
      return;
    }
    try {
      showOut(String(window.pyRunDemo()), 'Live output (Python running in your browser via PyScript)');
    } catch (err) {
      showOut(staticOut, 'Python raised an error, showing the static sample output');
    }
  });
  $('py-static').addEventListener('click', () => showOut(staticOut, 'Sample output (static text)'));

  // speed test
  function fmtMs(sec) { return sec * 1000 < 0.1 ? '< 0.1 ms' : (sec * 1000).toFixed(1) + ' ms'; }
  $('speed-run').addEventListener('click', () => {
    const out = $('speed-out');
    if (!window.pyRunSpeedTest) {
      out.textContent = 'Python (PyScript) is not ready yet or could not load. Try again in a few seconds.';
      return;
    }
    const btn = $('speed-run');
    btn.disabled = true;
    out.textContent = 'Running\u2026 the page may freeze for a moment.';
    setTimeout(() => {
      try {
        const r = JSON.parse(window.pyRunSpeedTest($('speed-n').value));
        const max = Math.max(r.list, r.deque, 1e-9);
        out.textContent = '';
        [['list.pop(0)', 'list', r.list], ['deque.popleft()', 'deque', r.deque]].forEach((row) => {
          const wrap = el('div', 'bar-row');
          wrap.appendChild(el('span', '', row[0]));
          const track = el('div', 'bar-track');
          const bar = el('div', 'bar ' + row[1], fmtMs(row[2]));
          bar.style.width = Math.max(2, (row[2] / max) * 100) + '%';
          track.appendChild(bar);
          wrap.appendChild(track);
          out.appendChild(wrap);
        });
        let note = r.n.toLocaleString() + ' dequeues each.';
        if (r.deque > 0 && r.list > r.deque) note += ' On this run, deque was about ' + Math.round(r.list / r.deque) + '\u00d7 faster.';
        note += ' Times vary by machine, browser and run.';
        out.appendChild(el('p', 'small', note));
      } catch (err) {
        out.textContent = 'The speed test could not run: ' + err.message;
      } finally {
        btn.disabled = false;
      }
    }, 40);
  });

  /* ---------- 7. Simple Python syntax highlighting ---------- */
  function highlightPython(src) {
    const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const re = /("""[\s\S]*?""")|(#[^\n]*)|((?:f|r)?"(?:[^"\\\n]|\\.)*"|(?:f|r)?'(?:[^'\\\n]|\\.)*')|\b(class|def|return|if|else|elif|for|while|in|not|and|or|is|raise|try|except|import|from|as|with|pass|None|True|False|self)\b|\b(print|len|range|list|int|str|deque|json|time|ValueError|IndexError|OverflowError)\b|\b(\d+(?:\.\d+)?)\b/g;
    let out = '';
    let last = 0;
    let m;
    while ((m = re.exec(src)) !== null) {
      out += esc(src.slice(last, m.index));
      const t = esc(m[0]);
      let cls = '';
      if (m[1]) cls = 'd';
      else if (m[2]) cls = 'c';
      else if (m[3]) cls = 's';
      else if (m[4]) cls = 'k';
      else if (m[5]) cls = 'b';
      else if (m[6]) cls = 'n';
      out += '<span class="' + cls + '">' + t + '</span>';
      last = m.index + m[0].length;
    }
    return out + esc(src.slice(last));
  }
  const codeEl = $('code-src');
  if (codeEl) codeEl.innerHTML = highlightPython(codeEl.textContent);

  /* ---------- 8. Self-check quiz (Part 8) ---------- */
  const QUIZ = [
    {
      q: 'In a FIFO queue, which item is removed first?',
      opts: ['The item that arrived last', 'The item that arrived first', 'The largest item', 'A random item'],
      ans: 1,
      why: 'FIFO means First In, First Out: the oldest item (the front) leaves first, like the first person in a ticket line.'
    },
    {
      q: 'Why is list.pop(0) slow for a big queue?',
      opts: ['It copies the list to disk', 'Python sorts the list first', 'It is not slow, it is O(1)', 'Every remaining item shifts one place left, so it takes O(n)'],
      ans: 3,
      why: 'Removing index 0 leaves a hole at the front, so all the other n \u2212 1 items shift left. That is O(n) per dequeue.'
    },
    {
      q: 'What is the time complexity of deque.popleft()?',
      opts: ['O(n)', 'O(n log n)', 'O(1)', 'O(log n)'],
      ans: 2,
      why: 'A deque is built from linked blocks, so removing at the left end just moves an index. Constant time: O(1).'
    },
    {
      q: 'Which formula moves the tail forward in a circular queue?',
      opts: ['tail = (tail + 1) % capacity', 'tail = tail + 1', 'tail = tail * capacity', 'tail = capacity - tail'],
      ans: 0,
      why: 'The modulo (%) wraps the index back to 0 after the last slot, so the array behaves like a ring.'
    },
    {
      q: 'In a circular queue head == tail. How do we know whether it is empty or full?',
      opts: ['It is always empty', 'It is always full', 'Check the size counter: 0 means empty, capacity means full', 'Look at the first item in the array'],
      ans: 2,
      why: 'Equal head and tail fits both states, so we keep a size counter: size == 0 is empty and size == capacity is full.'
    }
  ];
  let quizAnswered = 0;
  let quizScore = 0;

  function renderQuiz() {
    const box = $('quiz');
    box.textContent = '';
    quizAnswered = 0;
    quizScore = 0;
    QUIZ.forEach((item, qi) => {
      const card = el('div', 'card q-card');
      card.appendChild(el('h3', '', (qi + 1) + '. ' + item.q));
      const opts = el('div', 'opts');
      const fb = el('p', 'feedback');
      fb.setAttribute('aria-live', 'polite');
      const buttons = [];
      item.opts.forEach((text, oi) => {
        const b = el('button', 'opt', text);
        b.type = 'button';
        b.addEventListener('click', () => {
          buttons.forEach((x) => { x.disabled = true; });
          quizAnswered += 1;
          if (oi === item.ans) {
            quizScore += 1;
            b.classList.add('correct');
            fb.className = 'feedback ok';
            fb.textContent = '\u2713 Correct. ' + item.why;
          } else {
            b.classList.add('wrong');
            buttons[item.ans].classList.add('correct');
            fb.className = 'feedback bad';
            fb.textContent = '\u2717 Not quite. ' + item.why;
          }
          updateScore();
        });
        buttons.push(b);
        opts.appendChild(b);
      });
      card.appendChild(opts);
      card.appendChild(fb);
      box.appendChild(card);
    });
    updateScore();
  }
  function updateScore() {
    const s = $('quiz-score');
    if (quizAnswered < QUIZ.length) {
      s.textContent = 'Answered ' + quizAnswered + ' of ' + QUIZ.length + '. Score so far: ' + quizScore + '.';
    } else {
      let msg = 'Final score: ' + quizScore + ' / ' + QUIZ.length + '. ';
      msg += quizScore === QUIZ.length ? 'Perfect!' : (quizScore >= 3 ? 'Good job! Review the explanations above.' : 'Keep practising: revisit Parts 2 and 3, then press Retry.');
      s.textContent = msg;
    }
  }
  $('quiz-retry').addEventListener('click', renderQuiz);
  renderQuiz();

  /* ---------- start ---------- */
  go(0);
})();
