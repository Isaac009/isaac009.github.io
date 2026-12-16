(() => {
  const byId = id => document.getElementById(id);
  const samples = JSON.parse(byId('pose-data').textContent);
  const points = byId('route').getAttribute('points').split(' ');
  const clock = byId('pose-time');

  function showPose() {
    const index = Math.round((clock.valueAsNumber - Number(clock.min)) / Number(clock.step));
    const [x, y, angle] = samples[index];
    byId('travel').setAttribute('points', points.slice(0, index + 1).join(' '));
    byId('turtle').setAttribute('transform', `translate(${points[index]}) rotate(${-angle})`);
    byId('pose-x').textContent = x.toFixed(2);
    byId('pose-y').textContent = y.toFixed(2);
    byId('pose-angle').textContent = angle + '°';
    byId('pose-clock').textContent = clock.valueAsNumber.toFixed(1) + ' s';
    clock.setAttribute('aria-valuetext', `${clock.value} seconds, x ${x}, y ${y}, heading ${angle} degrees`);
  }

  clock.addEventListener('input', showPose);
  showPose();
  byId('scrub').hidden = false;
})();
