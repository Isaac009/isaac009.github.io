/* Start page: how fast does random exploration become hopeless? */
(() => {
  const lab = document.getElementById("explore-lab");
  if (!lab) return;
  lab.hidden = false;
  const dims = document.getElementById("ex-dims"), steps = document.getElementById("ex-steps");
  const sup = s => s.replace(/[-0-9]/g, c => "⁻⁰¹²³⁴⁵⁶⁷⁸⁹"["-0123456789".indexOf(c)]);
  // write 10^l as a readable number
  const big = l => {
    if (l < 6) return Math.round(10 ** l).toLocaleString("en-US");
    const e = Math.floor(l), m = 10 ** (l - e);
    return `${m.toFixed(1)} × 10${sup(String(e))}`;
  };
  const small = l => {   // 10^-l as a chance
    if (l < 3) return `${(100 * 10 ** -l).toPrecision(2)}%`;
    const e = Math.ceil(l), m = 10 ** (e - l);
    return `${m.toFixed(1)} × 10${sup(String(-e))}`;
  };
  function update() {
    const d = +dims.value, b = +lab.querySelector("[name=ex-bins]:checked").value, t = +steps.value;
    document.getElementById("ex-dims-value").textContent = d;
    document.getElementById("ex-steps-value").textContent = t;
    const perStep = d * Math.log10(b), perTry = perStep * t;
    document.getElementById("ex-actions").textContent = `${b}${sup(String(d))} = ${big(perStep)}`;
    document.getElementById("ex-step-chance").textContent = small(perStep);
    document.getElementById("ex-try-chance").textContent = small(perTry);
    document.getElementById("ex-tries").textContent = big(perTry);
    // expected wait for the first success at a million tries per second
    const seconds = perTry - 6;
    const units = [[0, "seconds"], [Math.log10(60), "minutes"], [Math.log10(3600), "hours"], [Math.log10(86400), "days"], [Math.log10(3.156e7), "years"]];
    let reading;
    if (perTry < 2) reading = "Easy: a random robot gets lucky often, so RL has plenty of successes to learn from.";
    else if (seconds < 0) reading = "A fast simulator running a million tries a second finds the first success in under a second.";
    else if (seconds - Math.log10(3.156e7) > Math.log10(1.4e10)) reading = `At a million tries a second, the first lucky success would take about ${big(seconds - Math.log10(3.156e7) - Math.log10(1.4e10))} times the age of the universe. RL needs a better starting point.`;
    else {
      const [u, name] = units.filter(([l]) => seconds >= l).pop();
      reading = `At a million tries a second, the first lucky success would take about ${big(seconds - u)} ${name}.`;
    }
    document.getElementById("ex-reading").textContent = reading;
  }
  lab.addEventListener("input", update);
  update();
})();
