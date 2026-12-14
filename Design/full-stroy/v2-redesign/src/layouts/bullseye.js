export function computeDialFrame({w,h,gateBottom,dockTop,act}) {
    const topSafe = Math.max(122, Math.min(gateBottom, 138));
    const decisionAct = act >= 1 && act <= 3;
    // Keep the complete dial, including failed-run bubbles outside its rim,
    // above the decision sheet and leave lateral space for anchored evidence.
    const bottomSafe = Math.min(h - 30, dockTop - (decisionAct ? 205 : 16));
    const safeH = Math.max(240, bottomSafe - topSafe);
    const cy = (topSafe + bottomSafe) / 2;
    const R = decisionAct
      ? Math.max(90, Math.min(w * 0.25, (safeH - 144) / 2))
      : Math.max(120, Math.min(w * 0.34, safeH * 0.455, w / 2 - 118));
    return { cx: w * 0.5, cy, R, topSafe, bottomSafe };
  }
