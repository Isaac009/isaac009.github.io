// A discrete prior over illustrated paths makes the conditional noise prediction
// exact and small enough to inspect in the browser. Coordinates are normalized.
const PathSampler = (() => {
  const pointCount = 19;
  const center = [235, 111];
  const scale = [96, 47];
  function normal() {
    return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  }
  function example(upper, bend) {
    const path = [];
    for (let i = 0; i < pointCount; i++) {
      const t = i / (pointCount - 1);
      const s = 1 - t;
      const x = s**3 * 63 + 3*s*s*t * 145 + 3*s*t*t * 300 + t**3 * (upper ? 381 : 377);
      const handle = (upper ? 14 : 194) + bend;
      const y = s**3 * 136 + 3*s*t * handle + t**3 * (upper ? 84 : 142);
      path.push((x-center[0])/scale[0], (y-center[1])/scale[1]);
    }
    return path;
  }
  const paths = [true, false].flatMap(upper => [-10, -5, 0, 5, 10].map(bend => example(upper, bend)));
  function noiseVector() {
    return Array.from({length: 2 * pointCount}, normal);
  }
  function predictClean(noisy, signal, upperFraction) {
    const logWeights = paths.map((path, index) => {
      const prior = index < paths.length / 2 ? upperFraction : 1 - upperFraction;
      const distance = path.reduce((sum, coord, j) => sum + (noisy[j] - Math.sqrt(signal) * coord)**2, 0);
      return Math.log(prior) - distance / (2 * (1 - signal));
    });
    const peak = Math.max(...logWeights);
    const weights = logWeights.map(value => Math.exp(value - peak));
    const total = weights.reduce((sum, value) => sum + value, 0);
    return {
      clean: noisy.map((_, j) => paths.reduce((sum, path, i) => sum + weights[i] * path[j], 0) / total),
      upper: weights.slice(0, paths.length / 2).reduce((sum, w) => sum + w, 0) / total
    };
  }
  function sample(seed, steps, upperFraction) {
    const signalAt = k => Math.max(0.0001, Math.sin(Math.PI * k / (2 * steps))**2);
    let noisy = [...seed];
    const frames = [];
    for (let k = 0; k <= steps; k++) {
      const signal = signalAt(k);
      // At the clean endpoint the previous iteration already produced x0.
      const prediction = k < steps ? predictClean(noisy, signal, upperFraction) : null;
      const upper = prediction ? prediction.upper : frames[k - 1].upper;
      frames.push({coords: noisy.map((v,i) => center[i%2] + v * scale[i%2]), upper});
      if (prediction) {
        const nextSignal = signalAt(k+1);
        noisy = noisy.map((v, j) => {
          const noise = (v - Math.sqrt(signal) * prediction.clean[j]) / Math.sqrt(1-signal);
          return Math.sqrt(nextSignal) * prediction.clean[j] + Math.sqrt(1-nextSignal) * noise;
        });
      }
    }
    return frames;
  }
  return {pointCount, noiseVector, sample};
})();
