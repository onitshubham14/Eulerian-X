import React, { useEffect, useRef } from "react";
const STEPS = [
  {
    code: "01",
    label: "Ingest sources",
    detail: "Journals, calendars, expenses, and project logs parsed locally with row-level provenance."
  },
  {
    code: "02",
    label: "Privacy gate",
    detail: "Private records are isolated before graph construction, AI prompts, or story exports."
  },
  {
    code: "03",
    label: "Graph merge",
    detail: "Canonical topic & entity deduplication anchored to original source IDs and quotes."
  },
  {
    code: "04",
    label: "Signal rhythm",
    detail: "Month-by-month strain and progress mentions counted transparently without mood scores."
  },
  {
    code: "05",
    label: "Reflection hold",
    detail: "Human checkpoint: challenge interpretations, inspect quotes, and verify AI citations.",
    held: true
  },
  {
    code: "06",
    label: "Next-year plan",
    detail: "Grounded 4-week experiments linked directly back to supporting year evidence."
  },
  {
    code: "07",
    label: "Sealed story",
    detail: "Shareable Markdown review regenerated strictly from shareable records."
  }
].map((s) => ({ ...s, short: s.code + " " + s.label, hash: "" }));
async function sha256Hex(input) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export default function HeroCanvas() {
  const steps = STEPS;
  const canvasRef = useRef(null);
  const tipRef = useRef(null);
  const hashesRef = useRef(steps.map((s) => s.hash));
  useEffect(() => {
    const canvas = canvasRef.current;
    const tip = tipRef.current;
    const section = canvas?.parentElement;
    if (!canvas || !tip || !section) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const count = steps.length;
    const heldIdx = Math.max(0, steps.findIndex((s) => s.held));
    const ink = "#edebe6";
    const ink2 = "#a3a19c";
    const accent = "#ff6a3d";
    const fontSans = getComputedStyle(document.body).getPropertyValue("--font-sans") || "system-ui, sans-serif";
    const fontMono = getComputedStyle(document.body).getPropertyValue("--font-mono") || "ui-monospace, monospace";
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let isMobile = false;
    let rafId = 0;
    let pts = [];
    if (steps.some((s) => !s.hash)) {
      (async () => {
        let prev = "0".repeat(64);
        for (let i = 0; i < count; i++) {
          prev = await sha256Hex(`${prev}|${steps[i].label}|${steps[i].detail}`);
          hashesRef.current[i] = prev;
        }
        if (reducedMotion && canvas.isConnected) draw(performance.now());
      })().catch(() => {
      });
    }
    const stepTime = (i) => i <= heldIdx ? 0.5 + 0.6 * i : 0.5 + 0.6 * heldIdx + 2.8 + (i - heldIdx - 1) * 0.6;
    const endReveal = stepTime(count - 1) + 0.6;
    const loopDuration = endReveal + 5.2;
    const easeOutCubic = (v) => {
      const t = Math.max(0, Math.min(1, v));
      return 1 - Math.pow(1 - t, 3);
    };
    let startTime = performance.now();
    if (reducedMotion) startTime -= (endReveal + 3) * 1e3;
    const draw = (now) => {
      let elapsed = reducedMotion ? endReveal + 3 : (now - startTime) / 1e3;
      if (elapsed > loopDuration) {
        startTime = now;
        elapsed = 0;
      }
      const fadeOut = elapsed > loopDuration - 0.9 ? Math.max(0, (loopDuration - elapsed) / 0.9) : 1;
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = "rgba(237,235,230,.06)";
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 5]);
      ctx.beginPath();
      pts.forEach((p, idx) => idx ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = fadeOut;
      for (let i = 1; i < count; i++) {
        const prog = easeOutCubic((elapsed - (stepTime(i) - 0.35)) / 0.35);
        if (prog <= 0) continue;
        const a = pts[i - 1];
        const b = pts[i];
        ctx.strokeStyle = ink2;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(a.x + (b.x - a.x) * prog, a.y + (b.y - a.y) * prog);
        ctx.stroke();
      }
      const isHolding = elapsed > stepTime(heldIdx) && elapsed < stepTime(heldIdx + 1) - 0.35;
      if (isHolding && pts[heldIdx + 1]) {
        const a = pts[heldIdx];
        const b = pts[heldIdx + 1];
        ctx.strokeStyle = accent;
        ctx.setLineDash([3, 4]);
        ctx.lineDashOffset = -(12 * elapsed);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      const sweep = (elapsed - endReveal - 0.2) / 1.8;
      pts.forEach((p, idx) => {
        const t0 = stepTime(idx);
        if (elapsed < t0) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(237,235,230,.14)";
          ctx.fill();
          return;
        }
        const dt = elapsed - t0;
        const isHeldNode = idx === heldIdx;
        const isLast = idx === count - 1;
        const verified = sweep > idx / (count - 1);
        if (dt < 0.7) {
          ctx.strokeStyle = `rgba(237,235,230,${0.5 * (1 - dt / 0.7)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 5 + 12 * easeOutCubic(dt / 0.7), 0, Math.PI * 2);
          ctx.stroke();
        }
        if (isHeldNode && isHolding) {
          const pulse = 1.2 * elapsed % 1;
          ctx.strokeStyle = `rgba(255,106,61,${0.6 * (1 - pulse)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 6 + 12 * pulse, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, isLast ? 5.5 : 4, 0, Math.PI * 2);
        ctx.fillStyle = isHeldNode && isHolding || isLast && elapsed > endReveal ? isLast && verified ? "#7fd1a1" : accent : verified ? ink : "#0a0a0b";
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = isHeldNode && isHolding || isLast ? accent : ink;
        ctx.stroke();
        let hashText = (hashesRef.current[idx] || "").slice(0, 8);
        if (dt < 0.35) {
          hashText = [...Array(8)].map((_, k) => "0123456789abcdef"[(Math.floor(40 * elapsed) + 7 * k + idx) % 16]).join("");
        }
        ctx.globalAlpha = fadeOut * Math.min(1, dt / 0.3);
        ctx.textAlign = isMobile ? "left" : "center";
        const above = !isMobile && p.tier < 0;
        const lx = isMobile ? p.x + 18 : Math.max(64, Math.min(width - 64, p.x + p.nx * p.tier));
        const ly = isMobile ? p.y - 3 : above ? p.y + p.ny * p.tier - 12 : p.y + p.ny * p.tier + 4;
        if (!isMobile) {
          const sign = Math.sign(p.tier);
          const stemLen = Math.abs(p.tier) - 12;
          ctx.strokeStyle = "rgba(237,235,230,.13)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x + 8 * p.nx * sign, p.y + 8 * p.ny * sign);
          ctx.lineTo(p.x + p.nx * stemLen * sign, p.y + p.ny * stemLen * sign);
          ctx.stroke();
        }
        ctx.font = `500 ${isMobile ? 13 : 12.5}px ${fontSans}`;
        ctx.fillStyle = isHeldNode && isHolding ? accent : ink;
        const title = isMobile ? isHeldNode && isHolding ? "05 Reflection · review evidence" : steps[idx].short : isHeldNode && isHolding ? "05 Review evidence" : steps[idx].short;
        ctx.fillText(title, lx, ly);
        ctx.font = `10.5px ${fontMono}`;
        ctx.fillStyle = verified ? ink2 : "#62615d";
        ctx.fillText((verified ? "✓ " : "") + hashText, lx, ly + 15);
        ctx.globalAlpha = fadeOut;
      });
      if (sweep > 0 && sweep < 1) {
        const pos = sweep * (count - 1);
        const idx = Math.floor(pos);
        const frac = pos - idx;
        const a = pts[idx];
        const b = pts[Math.min(count - 1, idx + 1)];
        const vx = a.x + (b.x - a.x) * frac;
        const vy = a.y + (b.y - a.y) * frac;
        ctx.save();
        ctx.shadowColor = accent;
        ctx.shadowBlur = 14;
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(vx, vy, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,106,61,.35)";
        ctx.beginPath();
        ctx.arc(vx, vy, 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      const lastHash = hashesRef.current[count - 1];
      if (elapsed > endReveal + 2 && lastHash) {
        const alpha = easeOutCubic((elapsed - endReveal - 2) / 0.5);
        const p = pts[count - 1];
        const pillText = `steps · Step SHA-256 ${lastHash.slice(0, 8)}`;
        ctx.font = `11px ${fontMono}`;
        const pillW = ctx.measureText(pillText).width + 22;
        const px = isMobile ? p.x + 14 : width - pillW - 18;
        const py = isMobile ? p.y + 20 : p.y - 44;
        ctx.globalAlpha = fadeOut * alpha;
        ctx.fillStyle = "rgba(127,209,161,.1)";
        ctx.beginPath();
        ctx.roundRect(px, py, pillW, 24, 12);
        ctx.fill();
        ctx.strokeStyle = "rgba(127,209,161,.5)";
        ctx.beginPath();
        ctx.roundRect(px + 0.5, py + 0.5, pillW - 1, 23, 11.5);
        ctx.stroke();
        ctx.fillStyle = "#7fd1a1";
        ctx.textAlign = "left";
        ctx.fillText(pillText, px + 11, py + 16);
      }
      ctx.globalAlpha = 1;
      if (!reducedMotion) rafId = requestAnimationFrame(draw);
    };
    const onMove = (ev) => {
      const rect = canvas.getBoundingClientRect();
      const mx = ev.clientX - rect.left;
      const my = ev.clientY - rect.top;
      let hit = -1;
      let best = 22;
      pts.forEach((p, idx) => {
        const d = Math.hypot(p.x - mx, p.y - my);
        if (d < best) {
          best = d;
          hit = idx;
        }
      });
      if (hit < 0) {
        tip.style.opacity = "0";
        return;
      }
      const secRect = section.getBoundingClientRect();
      const item = steps[hit];
      tip.innerHTML = "";
      const b = document.createElement("b");
      b.textContent = item.label;
      const d1 = document.createElement("div");
      d1.textContent = item.detail;
      const d2 = document.createElement("div");
      d2.textContent = `sha256 ${(hashesRef.current[hit] || "").slice(0, 32)}…`;
      const d3 = document.createElement("div");
      d3.textContent = `prev ${hit ? (hashesRef.current[hit - 1] || "").slice(0, 16) + "…" : "genesis"}`;
      tip.append(b, d1, d2, d3);
      tip.style.left = Math.max(8, Math.min(ev.clientX + 14, innerWidth - tip.offsetWidth - 10)) + "px";
      tip.style.top = Math.max(8, Math.min(ev.clientY - 80, innerHeight - tip.offsetHeight - 10)) + "px";
      tip.style.opacity = "1";
    };
    const onLeave = () => {
      tip.style.opacity = "0";
    };
    const onClick = (ev) => {
      if (!ev.target.closest("a,button")) startTime = performance.now();
    };
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, devicePixelRatio || 1);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      isMobile = innerWidth <= 860;
      pts = steps.map((_, idx) => {
        if (isMobile) {
          return { x: 26, y: 24 + (height - 84) / Math.max(1, count - 1) * idx, nx: 0, ny: 1, tier: 0 };
        }
        const x = width * (0.07 + idx / Math.max(1, count - 1) * 0.86);
        const halfW = 0.43 * width;
        const normX = (x - width / 2) / halfW;
        const yBottom = height - 138;
        const yEdge = height * 0.56;
        const slope = -2 * (yBottom - yEdge) * normX / halfW;
        const mag = Math.hypot(1, slope);
        return {
          x,
          y: yBottom - (yBottom - yEdge) * normX * normX,
          nx: -slope / mag,
          ny: 1 / mag,
          tier: [32, -32, 54, -44, 32, -32, 54][idx]
        };
      });
      if (reducedMotion) draw(performance.now());
    };
    canvas.addEventListener("mousemove", onMove);
    canvas.addEventListener("mouseleave", onLeave);
    section.addEventListener("click", onClick);
    addEventListener("resize", resize);
    resize();
    document.fonts?.ready.then(() => {
      if (canvas.isConnected) resize();
    });
    if (!reducedMotion) rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener("mousemove", onMove);
      canvas.removeEventListener("mouseleave", onLeave);
      section.removeEventListener("click", onClick);
      removeEventListener("resize", resize);
    };
  }, []);
  return <><canvas ref={canvasRef} className="hero-canvas" role="button" tabIndex={0} aria-label="Replay the seven reflection steps" onKeyDown={(e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.currentTarget.click();
    }
  }} /><div className="hero-tip" style={{ opacity: 0 }} ref={tipRef} /></>;
}
