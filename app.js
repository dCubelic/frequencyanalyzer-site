const STOPS = [[0,[242,85,90]],[.22,[247,138,60]],[.45,[245,198,60]],[.58,[88,208,143]],[.75,[63,193,224]],[.9,[132,148,250]],[1,[207,147,247]]];
const pos = f => Math.max(0, Math.min(1, Math.log10(f / 20) / 3));
const color = (p, a = 1) => { for (let i = 1; i < STOPS.length; i++) if (p <= STOPS[i][0]) { const [x, c] = STOPS[i - 1], [y, d] = STOPS[i], k = (p - x) / (y - x); return `rgba(${c.map((v, j) => Math.round(v + (d[j] - v) * k))},${a})`; } };
const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const lang = document.documentElement.lang;
const hz = f => f.toLocaleString(lang, { useGrouping: false, minimumFractionDigits: f >= 1e4 ? 0 : 1, maximumFractionDigits: f >= 1e4 ? 0 : 1 });
const $ = id => document.getElementById(id);
function show(f) {
  $('hz').textContent = f ? hz(f) : '--';
  if (!f) { $('note').textContent = $('cents').textContent = '\u00a0'; return; }
  const m = 69 + 12 * Math.log2(f / 440), n = Math.round(m), c = Math.round((m - n) * 100);
  $('note').textContent = NAMES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);
  $('cents').textContent = `${c < 0 ? '−' : '+'}${Math.abs(c)} ${lang === 'de' ? 'Cent' : 'cents'}`;
}
function fit(canvas) {
  const r = Math.min(devicePixelRatio || 1, 3), W = canvas.clientWidth, H = canvas.clientHeight;
  if (canvas.width !== Math.round(W * r)) { canvas.width = Math.round(W * r); canvas.height = Math.round(H * r); }
  const g = canvas.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H);
  return [g, W, H];
}
const store = document.querySelector('[data-text]')?.dataset.text, T = store ? JSON.parse(store) : {};

function analyzer(canvas) {
  let ctx, node, stream, data, frozen = false, steady = 0, last = 0, shown = 0, missed = 0, level = -100;
  const demo = f => { let v = -84 + 4 * Math.sin(f * 7.3) * Math.sin(f * 1.7); for (const [m, a] of [[1, -16], [2, -31], [3, -36], [4, -48], [5, -45], [6, -58], [8, -63]]) { const d = Math.abs(Math.log2(f / (440 * m))); v = Math.max(v, a - 330 * d / (1 + d * 1.5)); } return v; };
  const at = f => { if (!data) return demo(f); const x = f / (ctx.sampleRate / node.fftSize), i = Math.floor(x); return i + 1 < data.length ? data[i] + (data[i + 1] - data[i]) * (x - i) : -140; };
  function peak() {
    const w = ctx.sampleRate / node.fftSize, end = Math.min(data.length - 2, Math.ceil(2e4 / w)); let b = Math.ceil(20 / w);
    for (let i = b; i <= end; i++) if (data[i] > data[b]) b = i;
    const near = [...data.slice(Math.max(1, b - 28), b - 3), ...data.slice(b + 4, b + 29)].sort((x, y) => x - y);
    if (data[b] < -95 || data[b] - near[near.length >> 1] < 14) return 0;
    const [l, c, r] = [data[b - 1], data[b], data[b + 1]], o = (l - r) / (2 * (l - 2 * c + r) || 1); level = c;
    return (b + Math.max(-.5, Math.min(.5, o))) * w;
  }
  function draw() {
    const [g, W, H] = fit(canvas), L = 36, B = 28, Tp = 14, pw = W - L - 14, ph = H - Tp - B, X = f => L + pos(f) * pw, Y = d => Tp + Math.max(0, Math.min(1, d / -100)) * ph;
    g.font = "500 13px 'Barlow Semi Condensed',sans-serif"; g.lineWidth = 1; g.strokeStyle = 'rgba(169,189,191,.16)'; g.fillStyle = '#A9BDBF';
    for (const f of W < 520 ? [20, 100, 500, 1e3, 5e3, 2e4] : [20, 50, 100, 200, 500, 1e3, 2e3, 5e3, 1e4, 2e4]) { g.beginPath(); g.moveTo(X(f), Tp); g.lineTo(X(f), Tp + ph); g.stroke(); g.textAlign = 'center'; g.fillText(f >= 1e3 ? f / 1e3 + 'k' : f, Math.min(X(f), W - 14), H - 9); }
    for (const d of [0, -20, -40, -60, -80]) { g.beginPath(); g.moveTo(L, Y(d)); g.lineTo(L + pw, Y(d)); g.stroke(); g.textAlign = 'right'; g.fillText(String(d).replace('-', '−'), L - 6, Y(d) + 4); }
    const line = g.createLinearGradient(L, 0, L + pw, 0), soft = g.createLinearGradient(L, 0, L + pw, 0);
    for (const [p] of STOPS) { line.addColorStop(p, color(p)); soft.addColorStop(p, color(p, .26)); }
    g.beginPath();
    for (let i = 0; i <= pw; i++) {
      const a = 20 * 1e3 ** ((i - .5) / pw), b = 20 * 1e3 ** ((i + .5) / pw); let v = at(20 * 1e3 ** (i / pw));
      if (data) { const w = ctx.sampleRate / node.fftSize; for (let k = Math.ceil(a / w); k <= b / w && k < data.length; k++) v = Math.max(v, data[k]); }
      i ? g.lineTo(L + i, Y(v)) : g.moveTo(L, Y(v));
    }
    g.strokeStyle = line; g.lineWidth = 2.2; g.lineJoin = 'round'; g.stroke(); g.lineTo(L + pw, Tp + ph); g.lineTo(L, Tp + ph); g.fillStyle = soft; g.fill();
    const f = data ? shown : 440, y = data ? level : -16;
    if (f) { g.setLineDash([3, 4]); g.strokeStyle = color(pos(f), .7); g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(f), Tp); g.lineTo(X(f), Tp + ph); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(X(f), Y(y), 6.5, 0, 7); g.fillStyle = color(pos(f)); g.strokeStyle = '#0A2028'; g.lineWidth = 3; g.fill(); g.stroke(); }
  }
  function tick() {
    if (!stream) return;
    if (!frozen) {
      node.getFloatFrequencyData(data);
      const f = peak(); steady = f && last && Math.abs(Math.log2(f / last)) < .03 ? steady + 1 : 0; last = f;
      if (f && steady >= (level > -60 ? 1 : 24)) { shown = f; missed = 0; } else if (++missed > 60) shown = 0;
      show(shown); draw();
    }
    requestAnimationFrame(tick);
  }
  $('main').onclick = async () => {
    if (stream) { frozen = !frozen; $('main').textContent = frozen ? T.resume : T.freeze; return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      ctx = new AudioContext(); await ctx.resume(); node = ctx.createAnalyser(); node.fftSize = 16384; node.smoothingTimeConstant = .5; data = new Float32Array(node.frequencyBinCount);
      ctx.createMediaStreamSource(stream).connect(node); $('main').textContent = T.freeze; $('status').textContent = T.live; tick();
    } catch { $('status').textContent = T.denied; }
  };
  show(440); draw(); document.fonts?.ready.then(draw); addEventListener('resize', draw);
}

function generator(canvas) {
  let ctx, osc, gain, f = Math.min(2e4, Math.max(20, Number(new URLSearchParams(location.search).get('hz')) || 440)), form = 'sine';
  function draw() {
    const [g, W, H] = fit(canvas), per = 85; g.font = "500 14px 'Barlow Semi Condensed',sans-serif"; g.textAlign = 'center';
    for (let d = 10; d <= 1e4; d *= 10) for (let h = 2; h < 20; h++) {
      const s = h / 2, v = d * s, x = W / 2 + Math.log2(v / f) * per; if (v < 20 || v > 2e4 || x < 4 || x > W - 4) continue; const big = [1, 2, 5].includes(s);
      g.strokeStyle = color(pos(v)); g.lineWidth = big ? 4 : 2.4; g.beginPath(); g.moveTo(x, big ? 26 : h % 2 ? 64 : 48); g.lineTo(x, H - 42); g.stroke();
      if (big && x > 18 && x < W - 18) { g.fillStyle = '#A9BDBF'; g.fillText(v >= 1e3 ? v / 1e3 + 'k' : v, x, H - 17); }
    }
    g.strokeStyle = '#fff'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(W / 2, 16); g.lineTo(W / 2, H - 36); g.stroke();
  }
  function set(v, typed) { f = Math.min(2e4, Math.max(20, v)); if (osc) osc.frequency.setTargetAtTime(f, ctx.currentTime, .01); show(f); $('range').value = pos(f) * 1e3; if (!typed) $('exact').value = Math.round(f * 10) / 10; draw(); }
  $('range').oninput = e => set(20 * 1e3 ** (e.target.value / 1e3));
  $('exact').oninput = e => { const v = parseFloat(e.target.value); if (v >= 20 && v <= 2e4) set(v, true); };
  $('down').onclick = () => set(f - 1); $('up').onclick = () => set(f + 1);
  for (const b of document.querySelectorAll('[data-hz]')) b.onclick = () => set(+b.dataset.hz);
  for (const b of document.querySelectorAll('[data-form]')) b.onclick = () => { form = b.dataset.form; if (osc) osc.type = form; document.querySelectorAll('[data-form]').forEach(x => x.setAttribute('aria-pressed', x === b)); };
  let from, x0; canvas.onpointerdown = e => { from = f; x0 = e.clientX; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => { if (from) set(from * 2 ** ((x0 - e.clientX) / 85)); }; canvas.onpointerup = canvas.onpointercancel = () => { from = 0; };
  $('main').onclick = () => {
    if (osc) { const o = osc; gain.gain.setTargetAtTime(0, ctx.currentTime, .015); o.stop(ctx.currentTime + .15); osc = null; $('main').textContent = T.play; $('status').textContent = T.stopped; return; }
    ctx ??= new AudioContext(); ctx.resume(); gain = ctx.createGain(); gain.gain.value = 0; gain.gain.setTargetAtTime(.3, ctx.currentTime, .02);
    osc = ctx.createOscillator(); osc.type = form; osc.frequency.value = f; osc.connect(gain).connect(ctx.destination); osc.start(); $('main').textContent = T.stop; $('status').textContent = T.playing;
  };
  set(f); document.fonts?.ready.then(draw); addEventListener('resize', draw);
}
const a = $('analyzer'), t = $('generator'); if (a) analyzer(a); if (t) generator(t);
