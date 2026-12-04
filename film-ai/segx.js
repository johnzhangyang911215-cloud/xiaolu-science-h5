/* 皮肤段科技 HUD：插入的 6.4 s「深入肌底」停留（视频时间 74.5–83.03 s）。
   左侧金色深度刻度，标记随镜头下沉依次点亮三层；一道扫描线同步下行；右下一句短文案。时间均为视频秒。 */
window.SEGX = (function () {
  'use strict';
  const A = 75.4, B = 82.45;              // HUD 显隐
  const M0 = 76.0, M1 = 81.6;             // 深度标记下沉
  const X = 176, Y0 = 300, Y1 = 790;      // 刻度位置
  const LAYERS = [['角质层', 'CORNEUM', 0.0], ['表皮层', 'EPIDERMIS', 0.38], ['真皮层', 'DERMIS', 1.0]];
  const NS = 'http://www.w3.org/2000/svg';
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lin = (t, a, b) => clamp((t - a) / (b - a));
  const eOut = (x) => 1 - Math.pow(1 - x, 3);
  const eIO = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const mk = (tag, attr, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attr) e.setAttribute(k, attr[k]);
    parent.appendChild(e); return e;
  };
  let root, rule, ticks = [], marker, mline, scan, labels = [], tag, corners;

  function build() {
    const stage = document.getElementById('stage');
    root = document.createElement('div'); root.id = 'segx';
    stage.insertBefore(root, document.getElementById('hud'));
    const svg = mk('svg', { viewBox: '0 0 1920 1080' }, root);
    const defs = mk('defs', {}, svg);
    const g = mk('linearGradient', { id: 'sxScan', x1: 0, x2: 1, y1: 0, y2: 0 }, defs);
    [[0, 0], [0.18, 0.55], [0.5, 0.9], [0.82, 0.55], [1, 0]].forEach(([o, a]) =>
      mk('stop', { offset: o, 'stop-color': '#f2d9a6', 'stop-opacity': a }, g));
    scan = mk('rect', { x: 0, y: 0, width: 1920, height: 1.6, fill: 'url(#sxScan)' }, svg);
    rule = mk('line', { x1: X, x2: X, y1: Y0, y2: Y1, stroke: '#b8894a', 'stroke-width': 1.4, pathLength: 1 }, svg);
    for (let i = 0; i <= 24; i++) {
      const y = Y0 + (Y1 - Y0) * i / 24, w = i % 6 === 0 ? 16 : 7;
      ticks.push(mk('line', { x1: X - w, x2: X, y1: y, y2: y, stroke: '#b8894a', 'stroke-width': 1 }, svg));
    }
    corners = mk('g', { fill: 'none', stroke: '#c9a46a', 'stroke-width': 1.4 }, svg);
    [[96, 96, 1, 1], [1824, 96, -1, 1], [96, 984, 1, -1], [1824, 984, -1, -1]].forEach(([x, y, sx, sy]) =>
      mk('path', { d: `M${x} ${y + sy * 42}V${y}H${x + sx * 42}` }, corners));
    mline = mk('line', { x1: X, x2: X + 64, y1: 0, y2: 0, stroke: '#f4dfb4', 'stroke-width': 1.4 }, svg);
    marker = mk('g', {}, svg);
    mk('circle', { r: 12, fill: 'none', stroke: '#f4dfb4', 'stroke-width': 1.2 }, marker);
    mk('circle', { r: 4.5, fill: '#fff6e6', stroke: '#b8894a', 'stroke-width': 1.4 }, marker);
    LAYERS.forEach(([cn, en, k]) => {
      const d = document.createElement('div'); d.className = 'sx-l';
      d.innerHTML = `<b>${cn}</b><i>${en}</i>`;
      d.style.top = (Y0 + (Y1 - Y0) * k - 22) + 'px';
      root.appendChild(d); labels.push([d, k]);
    });
    tag = document.createElement('div'); tag.className = 'sx-tag';
    tag.innerHTML = '直抵肌底<span>·</span>层层渗透';
    root.appendChild(tag);
  }

  function render(vt) {
    if (!root) return;
    const a = Math.min(lin(vt, A, A + 0.7), 1 - lin(vt, B - 0.45, B));
    root.style.visibility = a > 0.001 ? 'visible' : 'hidden';
    if (a <= 0.001) return;
    root.style.opacity = a.toFixed(3);
    const draw = eOut(lin(vt, A, A + 1.1));
    rule.style.strokeDasharray = `${draw} 1`;
    ticks.forEach((tk, i) => (tk.style.opacity = (lin(draw, i / 24 - 0.04, i / 24) * 0.75).toFixed(3)));
    corners.style.opacity = (0.55 * eOut(lin(vt, A + 0.2, A + 1.0))).toFixed(3);
    const k = eIO(lin(vt, M0, M1)), y = Y0 + (Y1 - Y0) * k;
    marker.setAttribute('transform', `translate(${X} ${y.toFixed(1)})`);
    marker.style.opacity = lin(vt, M0 - 0.4, M0).toFixed(3);
    mline.setAttribute('y1', y.toFixed(1)); mline.setAttribute('y2', y.toFixed(1));
    mline.style.opacity = (0.7 * lin(vt, M0 - 0.4, M0)).toFixed(3);
    const sy = 140 + 800 * k;
    scan.setAttribute('y', sy.toFixed(1));
    scan.style.opacity = (0.55 * lin(vt, M0, M0 + 0.5) * (1 - lin(vt, M1, M1 + 0.4))).toFixed(3);
    labels.forEach(([d, lk]) => {
      const on = lin(k, lk - 0.06, lk), past = lk < 1 ? lin(k, lk + 0.12, lk + 0.3) : 0;
      const base = 0.42 * lin(vt, A + 0.3, A + 1.0);
      d.style.opacity = Math.max(base, (1 - 0.45 * past) * on).toFixed(3);
      d.classList.toggle('on', on > 0.5 && past < 0.5);
    });
    const ta = lin(vt, 77.2, 78.2);
    tag.style.opacity = ta.toFixed(3);
    tag.style.letterSpacing = (0.42 - 0.12 * eOut(ta)).toFixed(3) + 'em';
    tag.style.filter = `blur(${((1 - eOut(lin(vt, 77.2, 77.9))) * 8).toFixed(2)}px)`;
  }

  return { build, render };
})();
