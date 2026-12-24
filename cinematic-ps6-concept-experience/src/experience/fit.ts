/**
 * Headline auto-fit.
 *
 * Headlines are composed as locked lines (they never wrap mid-line). Each
 * `.t-display` block has a fluid base size; if its widest line would overflow
 * the editorial column, a single `--fit` multiplier scales the whole block down
 * just enough to fit. Runs once after fonts are ready and on resize.
 */
export function fitHeadlines(root: ParentNode) {
  const heads = Array.from(root.querySelectorAll<HTMLElement>(".t-display"));
  for (const h of heads) {
    h.style.setProperty("--fit", "1");
    const avail = h.clientWidth;
    if (avail <= 0) continue;
    let ratio = 1;
    const lines = h.querySelectorAll<HTMLElement>(".line-mask");
    for (const line of lines) {
      const w = line.scrollWidth;
      if (w > 0) ratio = Math.min(ratio, avail / w);
    }
    if (ratio < 0.999) h.style.setProperty("--fit", String(Math.max(0.52, ratio * 0.995)));
  }
}
