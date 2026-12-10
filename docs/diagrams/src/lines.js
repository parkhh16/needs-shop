// 상자 사이를 직각 선으로 잇는다. 좌표는 #canvas 기준.
(function () {
  // 테마는 ?theme=dark, 폰트 CSS는 render.mjs가 window.__fontCss로 넘긴다
  document.documentElement.dataset.theme = new URLSearchParams(location.search).get('theme') || 'light';
  if (window.__fontCss) {
    const s = document.createElement('style'); s.textContent = window.__fontCss; document.head.appendChild(s);
  }
  // 폰트가 바뀌면 상자 크기가 달라지므로, 폰트를 다 받은 뒤에 선을 그린다
  window.whenReady = async fn => {
    await Promise.all([400, 500, 600, 700, 800].map(w => document.fonts.load(`${w} 16px Pretendard`)));
    await document.fonts.ready;
    fn();
    window.__drawn = true;
  };
  const canvas = document.getElementById('canvas');
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'lines');
  svg.innerHTML = '<defs>' + ['line', 'accent', 'unc', 'good', 'bad'].map(c =>
    `<marker id="arrow-${c}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
       <path d="M0,0 L10,5 L0,10 z" fill="var(--${c})"/></marker>`).join('') + '</defs>';
  canvas.appendChild(svg);

  function rect(id) {
    const el = document.getElementById(id);
    if (!el) throw new Error('no element #' + id);
    const c = canvas.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { l: r.left - c.left, t: r.top - c.top, r: r.right - c.left, b: r.bottom - c.top, w: r.width, h: r.height };
  }
  function anchor(id, side, t) {
    const r = rect(id);
    if (side === 'left') return { x: r.l, y: r.t + r.h * t };
    if (side === 'right') return { x: r.r, y: r.t + r.h * t };
    if (side === 'top') return { x: r.l + r.w * t, y: r.t };
    return { x: r.l + r.w * t, y: r.b };
  }
  const horiz = s => s === 'left' || s === 'right';

  // o: {from, to, fs, ts, ft, tt, mid, color, dash, arrow, label, at, dx, dy, ends:[a,b]}
  window.connect = function (o) {
    const a = anchor(o.from, o.fs, o.ft ?? 0.5), b = anchor(o.to, o.ts, o.tt ?? 0.5);
    let pts;
    if (horiz(o.fs) && horiz(o.ts)) {
      const mx = o.mid ?? (a.x + b.x) / 2;
      pts = Math.abs(a.y - b.y) < 0.5 ? [a, b] : [a, { x: mx, y: a.y }, { x: mx, y: b.y }, b];
    } else if (!horiz(o.fs) && !horiz(o.ts)) {
      const my = o.mid ?? (a.y + b.y) / 2;
      pts = Math.abs(a.x - b.x) < 0.5 ? [a, b] : [a, { x: a.x, y: my }, { x: b.x, y: my }, b];
    } else if (horiz(o.fs)) {
      pts = [a, { x: b.x, y: a.y }, b];
    } else {
      pts = [a, { x: a.x, y: b.y }, b];
    }
    const color = o.color || 'line';
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', 'M' + pts.map(q => q.x + ',' + q.y).join(' L'));
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', `var(--${color})`);
    p.setAttribute('stroke-width', o.width || 2);
    p.setAttribute('stroke-linejoin', 'round');
    if (o.dash) p.setAttribute('stroke-dasharray', '6 5');
    if (o.arrow !== false) p.setAttribute('marker-end', `url(#arrow-${color})`);
    if (o.both) p.setAttribute('marker-start', `url(#arrow-${color})`);
    svg.appendChild(p);

    if (o.label) {
      // 기본 위치: 가장 긴 선분의 가운데
      let best = 0, at = null;
      for (let i = 0; i < pts.length - 1; i++) {
        const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
        if (len > best) { best = len; at = { x: (pts[i].x + pts[i + 1].x) / 2, y: (pts[i].y + pts[i + 1].y) / 2 }; }
      }
      if (typeof o.seg === 'number') at = { x: (pts[o.seg].x + pts[o.seg + 1].x) / 2, y: (pts[o.seg].y + pts[o.seg + 1].y) / 2 };
      label(o.label, at.x + (o.dx || 0), at.y + (o.dy || 0), o.labelClass);
    }
    if (o.ends) {
      // ERD용 1 / N 표시. 가로선은 선 위에, 세로선은 시작 쪽은 왼쪽·끝 쪽은 오른쪽에 둔다
      const [ea, eb] = o.ends, off = 14, gap = 12;
      const place = (p0, p1, text, sideSign) => {
        const horizontal = Math.abs(p1.x - p0.x) >= Math.abs(p1.y - p0.y);
        if (horizontal) label(text, p0.x + Math.sign(p1.x - p0.x) * off, p0.y - gap, 'card');
        else label(text, p0.x + sideSign * gap, p0.y + Math.sign(p1.y - p0.y) * off, 'card');
      };
      place(pts[0], pts[1], ea, -1);
      place(pts[pts.length - 1], pts[pts.length - 2], eb, 1);
    }
  };
  function label(html, x, y, cls) {
    const d = document.createElement('div');
    d.className = 'lbl' + (cls ? ' ' + cls : '');
    d.innerHTML = html;
    d.style.left = x + 'px'; d.style.top = y + 'px';
    canvas.appendChild(d);
  }
  window.label = label;
})();
