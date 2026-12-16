export function computeDialFrame({w,h,gateBottom,dockTop}) {
    const topSafe = Math.max(122, Math.min(gateBottom, 138));
    // The transient decision sheet never changes the dial frame.
    const bottomSafe = Math.min(h - 30, dockTop - 16);
    const safeH = Math.max(240, bottomSafe - topSafe);
    const cy = (topSafe + bottomSafe) / 2;
    const R = Math.max(90, Math.min(w * 0.34, safeH * 0.455, w / 2 - 118));
    return { cx: w * 0.5, cy, R, topSafe, bottomSafe };
  }
