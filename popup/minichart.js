// AlgoLens MiniChart — lightweight canvas chart (no external dependencies)

const MiniChart = {
  draw(canvasId, complexityClass, detectedLabel) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width  = canvas.offsetWidth  || 360;
    const H = canvas.height = canvas.offsetHeight || 160;

    const PAD = { top: 12, right: 16, bottom: 40, left: 44 };
    const plotW = W - PAD.left - PAD.right;
    const plotH = H - PAD.top  - PAD.bottom;

    ctx.clearRect(0, 0, W, H);

    // Background
    ctx.fillStyle = '#111318';
    ctx.fillRect(0, 0, W, H);

    const inputs = [1, 3, 6, 10, 15, 20];

    const fns = {
      constant:     n => 1,
      logarithmic:  n => Math.log2(n + 1),
      linear:       n => n,
      linearithmic: n => n * Math.log2(n + 1),
      quadratic:    n => n * n,
      cubic:        n => n * n * n,
      exponential:  n => Math.min(Math.pow(2, n), 1e6),
      factorial:    n => { let r=1; for(let i=2;i<=Math.min(n,12);i++) r*=i; return r; }
    };

    const lines = [
      { key: 'constant',    color: '#2a3245', label: 'O(1)' },
      { key: 'logarithmic', color: '#3a2f6e', label: 'O(log n)' },
      { key: 'linear',      color: '#1a3a4a', label: 'O(n)' },
      { key: 'quadratic',   color: '#4a2a1a', label: 'O(n²)' },
      { key: 'exponential', color: '#3a1a1a', label: 'O(2ⁿ)' },
    ];

    // Calculate max value for scaling
    const detectedFn = fns[complexityClass] || fns.linear;
    const maxDetected = Math.max(...inputs.map(detectedFn));
    const scaleMax = maxDetected * 1.2 || 1;

    const toX = i => PAD.left + (i / (inputs.length - 1)) * plotW;
    const toY = v => PAD.top  + plotH - Math.min(v / scaleMax, 1) * plotH;

    // Grid lines
    ctx.strokeStyle = '#1a2030';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = PAD.top + (i / 4) * plotH;
      ctx.beginPath();
      ctx.moveTo(PAD.left, y);
      ctx.lineTo(PAD.left + plotW, y);
      ctx.stroke();
    }

    // Axes
    ctx.strokeStyle = '#2a3245';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD.left, PAD.top);
    ctx.lineTo(PAD.left, PAD.top + plotH);
    ctx.lineTo(PAD.left + plotW, PAD.top + plotH);
    ctx.stroke();

    // X labels
    ctx.fillStyle = '#4a5568';
    ctx.font = '9px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    inputs.forEach((n, i) => {
      ctx.fillText('n=' + n, toX(i), PAD.top + plotH + 14);
    });

    // Y label
    ctx.save();
    ctx.translate(12, PAD.top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#4a5568';
    ctx.font = '9px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ops', 0, 0);
    ctx.restore();

    // Draw background comparison lines
    function drawLine(fn, color, width, dash) {
      const pts = inputs.map((n, i) => ({ x: toX(i), y: toY(fn(n)) }));
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash || []);
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        const cpx = (pts[i-1].x + pts[i].x) / 2;
        ctx.bezierCurveTo(cpx, pts[i-1].y, cpx, pts[i].y, pts[i].x, pts[i].y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    lines.forEach(l => {
      if (l.key !== complexityClass) {
        drawLine(fns[l.key] || fns.linear, l.color, 1, [3, 3]);
      }
    });

    // Draw detected complexity — highlighted
    const pts = inputs.map((n, i) => ({ x: toX(i), y: toY(detectedFn(n)) }));

    // Glow fill
    const grad = ctx.createLinearGradient(0, PAD.top, 0, PAD.top + plotH);
    grad.addColorStop(0, 'rgba(0,255,179,0.18)');
    grad.addColorStop(1, 'rgba(0,255,179,0)');
    ctx.beginPath();
    ctx.moveTo(pts[0].x, PAD.top + plotH);
    ctx.lineTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      const cpx = (pts[i-1].x + pts[i].x) / 2;
      ctx.bezierCurveTo(cpx, pts[i-1].y, cpx, pts[i].y, pts[i].x, pts[i].y);
    }
    ctx.lineTo(pts[pts.length-1].x, PAD.top + plotH);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Main line
    drawLine(detectedFn, '#00ffb3', 2.5);

    // Dots
    pts.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#00ffb3';
      ctx.fill();
      ctx.strokeStyle = '#0a0b0f';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    // Legend
    const legendItems = [
      { color: '#00ffb3', label: detectedLabel || 'detected', bold: true },
      { color: '#3a2f6e', label: 'O(log n)', bold: false },
      { color: '#1a3a4a', label: 'O(n)',     bold: false },
      { color: '#4a2a1a', label: 'O(n²)',    bold: false },
    ];
    let lx = PAD.left;
    const ly = H - 10;
    ctx.font = '9px JetBrains Mono, monospace';
    ctx.textAlign = 'left';
    legendItems.forEach(item => {
      ctx.fillStyle = item.color;
      ctx.fillRect(lx, ly - 6, 12, 6);
      ctx.fillStyle = item.bold ? '#e2e8f0' : '#4a5568';
      ctx.fillText(item.label, lx + 15, ly);
      lx += ctx.measureText(item.label).width + 28;
    });
  }
};
