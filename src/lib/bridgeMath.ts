// Two perpendicular population axes. The sliders name axes, not sorted eigenvalues.
export function modelVariance(a: number, b: number, angle: number, probe: number) {
  const va = a * a, vb = b * b;
  const total = va + vb;
  const leading = Math.max(va, vb);
  const bestAngle = va === vb ? null : (angle + (vb > va ? 90 : 0)) % 180;
  const delta = (probe - angle) * Math.PI / 180;
  const projected = va === vb ? va : va * Math.cos(delta) ** 2 + vb * Math.sin(delta) ** 2;
  return {
    bestAngle, leading, total, projected,
    atMaximum: bestAngle === null || (probe - bestAngle) % 180 === 0,
    axisA: va === vb ? "A" : va > vb ? "PC1" : "PC2",
    axisB: va === vb ? "B" : vb > va ? "PC1" : "PC2",
  };
}

// On the 0.1 slider grid, the smallest positive SSE is 0.1² / 6.
// Four decimals distinguish that case from roundoff in a perfect fit.
export function displaySSE(sse: number) {
  return sse.toFixed(4);
}

// OLS with an intercept, at the lab's fixed x coordinates 1, 2, 3.
export function fitThree(ys: readonly [number, number, number]) {
  const [first, middle, last] = ys;
  const constant = first === middle && middle === last;
  const mean = constant ? first : (first + middle + last) / 3;
  const b1 = (last - first) / 2;
  const b0 = mean - 2 * b1;
  const yHat = [mean - b1, mean, mean + b1];
  const eVec = ys.map((y, i) => y - yHat[i]);
  const sse = eVec.reduce((sum, e) => sum + e ** 2, 0);
  const sst = ys.reduce((sum, y) => sum + (y - mean) ** 2, 0);
  // The mean-only baseline also fits constant observations perfectly (0/0).
  const r2 = constant ? null : Math.max(0, 1 - sse / sst);
  return {b0, b1, yHat, eVec, sse, sst, r2};
}
