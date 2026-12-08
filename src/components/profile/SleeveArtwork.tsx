"use client";

/**
 * Static artwork that decorates the VHS sleeve: the header rule/mark pair, the
 * "Home Video" line, and the generated barcode on the back cover.
 *
 * Split out of ProfileClient during Phase 6. The markup, class names and
 * generated barcode geometry are unchanged, so the Phase 5 stylesheet applies
 * exactly as before.
 */

const BARCODE_BARS = (() => {
  let seed = 2026;
  const rand = () => (seed = (16807 * seed) % 0x7fffffff) / 0x7fffffff;
  const bars: { x: number; w: number }[] = [];
  for (let x = 2; x < 96; ) {
    const w = 0.6 + 0.6 * Math.floor(3 * rand());
    bars.push({ x, w });
    x += w + 0.6 + 0.6 * Math.floor(2 * rand());
  }
  return bars;
})();

function SleeveHeaderMarks() {
  return (
    <>
      <span className="sleeve-rule is-top" />
      <span className="sleeve-rule is-bottom" />
      <img
        className="sleeve-mark"
        src="/about/cover-arc-mark.svg"
        width={46}
        height={12}
        alt=""
      />
      <span className="sleeve-home">Home Video</span>
    </>
  );
}

function SleeveBarcode() {
  return (
    <span className="back-barcode">
      <svg viewBox="0 0 98 40" preserveAspectRatio="none" aria-hidden={true}>
        <rect width="98" height="40" fill="#fff" />
        {BARCODE_BARS.map((b) => (
          <rect key={b.x} x={b.x} y={3} width={b.w} height={28} fill="#000" />
        ))}
      </svg>
      <span>0 26 1997 0308 4</span>
    </span>
  );
}

export { SleeveHeaderMarks, SleeveBarcode };
