/* ZenX Ultra — RACE scientific visualisations
   Token-driven SVG primitives that re-skin with the Home day/night toggle.
   All colours read off the live Z token set at render time.
   Exports: ZRadar · ZCutoffBank · ZProbBand · ZFuelGap · ZFatigueArrow */

// ── Hexagonal / N-axis radar ─────────────────────────────────────────────────
// axes:   [{ label }]                      (N axes, drawn clockwise from top)
// series: [{ values:[…N], color, fill, dashed, label }]
function ZRadar({ axes, series, size = 256, max = 100, rings = 4 }) {
  const padX = 44;                       // side room for axis labels
  const W = size + padX * 2;
  const cx = W / 2, cy = size / 2, R = size / 2 - 30;
  const n = axes.length;
  const ang = i => (-90 + (i * 360) / n) * Math.PI / 180;
  const at = (i, v) => [cx + (v / max) * R * Math.cos(ang(i)), cy + (v / max) * R * Math.sin(ang(i))];
  const poly = vals => vals.map((v, i) => at(i, v).join(",")).join(" ");
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${size}`} style={{ display: "block" }}>
      {/* grid rings */}
      {Array.from({ length: rings }, (_, k) => {
        const rv = ((k + 1) / rings) * max;
        return <polygon key={k} points={axes.map((_, i) => at(i, rv).join(",")).join(" ")}
          fill="none" stroke={za(Z.BORDER_MUTED, k === rings - 1 ? 0.9 : 0.45)} strokeWidth="1" />;
      })}
      {/* spokes */}
      {axes.map((_, i) => {
        const [x, y] = at(i, max);
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke={za(Z.BORDER_MUTED, 0.45)} strokeWidth="1" />;
      })}
      {/* series */}
      {series.map((s, si) => (
        <g key={si}>
          <polygon points={poly(s.values)} fill={s.fill ? za(s.color, s.fill) : "none"}
            stroke={s.color} strokeWidth="2" strokeLinejoin="round"
            strokeDasharray={s.dashed ? "4 3" : "none"} />
          {s.values.map((v, i) => {
            const [x, y] = at(i, v);
            return <circle key={i} cx={x} cy={y} r="2.6" fill={s.color} stroke={Z.CARD} strokeWidth="1.2" />;
          })}
        </g>
      ))}
      {/* axis labels */}
      {axes.map((a, i) => {
        const lr = max * (R + 16) / R;
        const [lx, ly] = at(i, lr);
        const anchor = Math.abs(lx - cx) < 6 ? "middle" : lx > cx ? "start" : "end";
        return (
          <text key={i} x={lx} y={ly} textAnchor={anchor} dominantBaseline="middle"
            fontSize="9.5" fontFamily={Z.mono} fill={Z.MUTED} letterSpacing="0.04em">
            {a.label}
          </text>
        );
      })}
    </svg>
  );
}

// ── Cutoff "time bank" — buffer hours decaying across checkpoints ────────────
// splits: [{ name, km, eta, cut, bufMin, fin }]  · safe>180 / watch 90-180 / danger<90
function ZCutoffBank({ splits, labels }) {
  const W = 312, H = 150, padL = 4, padR = 4, padT = 8, padB = 30;
  const plotH = H - padT - padB, plotW = W - padL - padR;
  const maxBuf = Math.max(...splits.map(s => s.bufMin)) * 1.1;       // minutes
  const maxKm = splits[splits.length - 1].km;
  const px = km => padL + (km / maxKm) * plotW;
  const py = m => padT + (1 - m / maxBuf) * plotH;
  const bufColor = m => m >= 180 ? Z.GREEN : m >= 90 ? Z.AMBER : Z.RED;
  // zone band y-positions
  const ySafe = py(180), yWatch = py(90), yZero = py(0);
  const line = splits.map((s, i) => `${i ? "L" : "M"} ${px(s.km)},${py(s.bufMin)}`).join(" ");
  const area = `M ${px(0)},${yZero} ` + splits.map(s => `L ${px(s.km)},${py(s.bufMin)}`).join(" ") + ` L ${px(maxKm)},${yZero} Z`;
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: "block" }}>
      <defs>
        <linearGradient id="zcb-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={za(Z.GREEN, 0.22)} />
          <stop offset="100%" stopColor={za(Z.GREEN, 0.02)} />
        </linearGradient>
      </defs>
      {/* danger / watch zone bands */}
      <rect x={padL} y={yWatch} width={plotW} height={yZero - yWatch} fill={za(Z.RED, 0.07)} />
      <rect x={padL} y={ySafe} width={plotW} height={yWatch - ySafe} fill={za(Z.AMBER, 0.06)} />
      {/* threshold lines */}
      <line x1={padL} x2={W - padR} y1={ySafe} y2={ySafe} stroke={za(Z.GREEN, 0.5)} strokeWidth="1" strokeDasharray="3 3" />
      <line x1={padL} x2={W - padR} y1={yWatch} y2={yWatch} stroke={za(Z.RED, 0.5)} strokeWidth="1" strokeDasharray="3 3" />
      <text x={W - padR} y={ySafe - 3} textAnchor="end" fontSize="7.5" fontFamily={Z.mono} fill={za(Z.GREEN, 0.9)}>3h00</text>
      <text x={W - padR} y={yWatch - 3} textAnchor="end" fontSize="7.5" fontFamily={Z.mono} fill={za(Z.RED, 0.9)}>1h30</text>
      {/* area + decay line */}
      <path d={area} fill="url(#zcb-fill)" />
      <path d={line} fill="none" stroke={Z.T2} strokeWidth="1.6" strokeLinejoin="round" />
      {/* CP markers */}
      {splits.map((s, i) => {
        const x = px(s.km), y = py(s.bufMin), c = bufColor(s.bufMin);
        const h = Math.floor(s.bufMin / 60), mm = s.bufMin % 60;
        const last = i === splits.length - 1;
        const anchor = i === 0 ? "start" : last ? "end" : "middle";
        return (
          <g key={i}>
            <line x1={x} x2={x} y1={y} y2={yZero} stroke={za(c, 0.25)} strokeWidth="1" />
            <circle cx={x} cy={y} r={s.fin ? 4 : 3.4} fill={c} stroke={Z.CARD} strokeWidth="1.4" />
            <text x={x} y={y - 7} textAnchor={anchor} fontSize="8" fontFamily={Z.mono} fill={c} fontWeight="600">
              {`+${h}:${String(mm).padStart(2, "0")}`}
            </text>
            <text x={x} y={H - 16} textAnchor={anchor} fontSize="8" fontFamily={Z.mono} fill={Z.MUTED}>{s.km}</text>
            <text x={x} y={H - 5} textAnchor={anchor} fontSize="7.5" fontFamily={Z.mono} fill={Z.DIM}>
              {s.name.length > 7 ? s.name.slice(0, 6) + "…" : s.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// ── Finish-probability scale with confidence band ───────────────────────────
// value 0-100, ci = half-width of the confidence interval (points)
function ZProbBand({ value, ci = 7, color }) {
  const W = 312, H = 56, padX = 6, trackY = 30, trackH = 9;
  const tw = W - padX * 2;
  const x = v => padX + (Math.max(0, Math.min(v, 100)) / 100) * tw;
  const col = color || (value >= 70 ? Z.GREEN : value >= 50 ? Z.AMBER : Z.RED);
  const lo = value - ci, hi = value + ci;
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: "block" }}>
      {/* zone track */}
      <rect x={x(0)} y={trackY} width={x(50) - x(0)} height={trackH} rx={2} fill={za(Z.RED, 0.28)} />
      <rect x={x(50)} y={trackY} width={x(70) - x(50)} height={trackH} fill={za(Z.AMBER, 0.3)} />
      <rect x={x(70)} y={trackY} width={x(100) - x(70)} height={trackH} rx={2} fill={za(Z.GREEN, 0.3)} />
      {/* zone ticks */}
      {[["50", 50], ["70", 70]].map(([l, v]) => (
        <text key={v} x={x(v)} y={trackY + trackH + 12} textAnchor="middle" fontSize="8" fontFamily={Z.mono} fill={Z.DIM}>{l}</text>
      ))}
      {/* confidence interval bracket */}
      <line x1={x(lo)} x2={x(hi)} y1={trackY - 7} y2={trackY - 7} stroke={col} strokeWidth="2" strokeLinecap="round" />
      <line x1={x(lo)} x2={x(lo)} y1={trackY - 10} y2={trackY - 4} stroke={col} strokeWidth="1.6" />
      <line x1={x(hi)} x2={x(hi)} y1={trackY - 10} y2={trackY - 4} stroke={col} strokeWidth="1.6" />
      <text x={x(lo)} y={trackY - 13} textAnchor="middle" fontSize="8" fontFamily={Z.mono} fill={Z.DIM}>{Math.round(lo)}</text>
      <text x={x(hi)} y={trackY - 13} textAnchor="middle" fontSize="8" fontFamily={Z.mono} fill={Z.DIM}>{Math.round(hi)}</text>
      {/* point estimate marker */}
      <line x1={x(value)} x2={x(value)} y1={trackY - 4} y2={trackY + trackH + 4} stroke={col} strokeWidth="2" />
      <circle cx={x(value)} cy={trackY + trackH / 2} r="5" fill={col} stroke={Z.CARD} strokeWidth="2" />
    </svg>
  );
}

// ── Fuel demand vs absorbable ceiling (gap) ──────────────────────────────────
// demand/absorbable in kcal. Ceiling = physiological carb-absorption limit.
function ZFuelGap({ demand, absorbable, hours }) {
  const W = 312, H = 96, padL = 4, padR = 4, topPad = 6, barH = 26, gap = 14;
  const plotW = W - padL - padR;
  const max = Math.max(demand, absorbable) * 1.08;
  const bw = v => (v / max) * plotW;
  const deficit = Math.max(demand - absorbable, 0);
  const deficitPct = Math.round((deficit / demand) * 100);
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: "block" }}>
      {/* demand bar */}
      <rect x={padL} y={topPad} width={bw(demand)} height={barH} rx={3} fill={za(Z.RED, 0.32)} stroke={za(Z.RED, 0.5)} strokeWidth="1" />
      <text x={padL + 7} y={topPad + barH / 2} dominantBaseline="middle" fontSize="9.5" fontFamily={Z.mono} fill={Z.T1}>
        {demand.toLocaleString()} kcal
      </text>
      <text x={padL} y={topPad - 1} fontSize="8" fontFamily={Z.mono} fill={Z.DIM} dominantBaseline="ideographic" style={{ display: "none" }} />
      {/* absorbable bar */}
      <rect x={padL} y={topPad + barH + gap} width={bw(absorbable)} height={barH} rx={3} fill={za(Z.GREEN, 0.3)} stroke={za(Z.GREEN, 0.5)} strokeWidth="1" />
      <text x={padL + 7} y={topPad + barH + gap + barH / 2} dominantBaseline="middle" fontSize="9.5" fontFamily={Z.mono} fill={Z.T1}>
        {absorbable.toLocaleString()} kcal
      </text>
      {/* ceiling line at absorbable */}
      <line x1={padL + bw(absorbable)} x2={padL + bw(absorbable)} y1={topPad - 2} y2={topPad + barH * 2 + gap + 2}
        stroke={Z.GREEN} strokeWidth="1.4" strokeDasharray="3 2" />
      {/* deficit bracket */}
      {deficit > 0 && (
        <>
          <rect x={padL + bw(absorbable)} y={topPad} width={bw(deficit)} height={barH} rx={0} fill={za(Z.RED, 0.14)} />
          <text x={padL + bw(absorbable) + bw(deficit) / 2} y={topPad + barH + gap + barH / 2}
            textAnchor="middle" dominantBaseline="middle" fontSize="9" fontFamily={Z.mono} fill={Z.RED}>
            −{deficitPct}%
          </text>
        </>
      )}
      {/* legend row */}
      <text x={padL} y={H - 6} fontSize="8.5" fontFamily={Z.mono} fill={Z.DIM}>
        {hours ? `~${Math.round(absorbable / hours)} kcal/h trần hấp thụ · ${hours}h` : "trần hấp thụ carb ~90g/h"}
      </text>
    </svg>
  );
}

// ── Fatigue trajectory (current → race-day) compact arrow strip ──────────────
function ZFatigueArrow({ now, raceDay, labelNow, labelRace }) {
  const W = 312, H = 50, padX = 6, y = 26;
  const tw = W - padX * 2;
  const x = v => padX + (v / 100) * tw;
  const colOf = v => v >= 80 ? Z.RED : v >= 60 ? Z.AMBER : Z.GREEN;
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: "block" }}>
      <defs>
        <marker id="zfa-head" markerWidth="7" markerHeight="7" refX="4" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill={colOf(raceDay)} />
        </marker>
      </defs>
      <line x1={padX} x2={W - padX} y1={y} y2={y} stroke={Z.BORDER_MUTED} strokeWidth="3" strokeLinecap="round" />
      {/* segment from now→raceDay */}
      <line x1={x(now)} x2={x(raceDay) - 7} y1={y} y2={y} stroke={colOf(raceDay)} strokeWidth="3" strokeLinecap="round" markerEnd="url(#zfa-head)" />
      {/* now marker */}
      <circle cx={x(now)} cy={y} r="5" fill={colOf(now)} stroke={Z.CARD} strokeWidth="2" />
      <text x={x(now)} y={y - 9} textAnchor="middle" fontSize="9" fontFamily={Z.mono} fill={Z.T1}>{now}</text>
      <text x={x(now)} y={y + 16} textAnchor="middle" fontSize="7.5" fontFamily={Z.mono} fill={Z.DIM}>{labelNow}</text>
      {/* race-day marker */}
      <circle cx={x(raceDay)} cy={y} r="5" fill={colOf(raceDay)} stroke={Z.CARD} strokeWidth="2" />
      <text x={x(raceDay)} y={y - 9} textAnchor="middle" fontSize="9" fontFamily={Z.mono} fill={Z.T1}>{raceDay}</text>
      <text x={x(raceDay)} y={y + 16} textAnchor="middle" fontSize="7.5" fontFamily={Z.mono} fill={Z.DIM}>{labelRace}</text>
    </svg>
  );
}

Object.assign(window, { ZRadar, ZCutoffBank, ZProbBand, ZFuelGap, ZFatigueArrow });
