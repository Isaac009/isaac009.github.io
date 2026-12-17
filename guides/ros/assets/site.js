(() => {
  'use strict';
  const key = 'ros-workspace-guide-v1';
  const lessons = globalThis.ROS_GUIDE_LESSONS || [];
  let available = true;
  let state = { completed: {}, last: null };
  function restore() {
    let raw;
    try { raw = localStorage.getItem(key); available = true; } catch { available = false; return; }
    let saved;
    try { saved = JSON.parse(raw); } catch { saved = null; }
    state = { completed: {}, last: null };
    if (saved && typeof saved === 'object') {
      for (const lesson of lessons) {
        const levels = saved.completed?.[lesson.id];
        if (Array.isArray(levels)) state.completed[lesson.id] = [...new Set(levels.filter(n => Number.isInteger(n) && n >= 0 && n < 3))];
      }
      if (lessons.some(lesson => lesson.id === saved.last?.id) && Number.isInteger(saved.last.level) && saved.last.level >= 0 && saved.last.level < 3) state.last = saved.last;
    }
  }
  restore();
  function save() {
    try { localStorage.setItem(key, JSON.stringify(state)); available = true; } catch { available = false; }
    paint();
  }
  function paint() {
    const count = Object.values(state.completed).reduce((sum, levels) => sum + levels.length, 0);
    document.querySelectorAll('[data-course-progress]').forEach(node => { node.textContent = `${count} / ${lessons.length * 3} challenges complete`; });
    document.querySelectorAll('[data-lesson-progress]').forEach(node => {
      node.hidden = false;
      node.textContent = `${state.completed[node.dataset.lessonProgress]?.length || 0} / 3 complete`;
    });
    const resume = document.querySelector('[data-resume]');
    if (resume) resume.hidden = !state.last;
    if (resume && state.last) {
      resume.href = `${state.last.id}.html#lesson-practice`;
      resume.textContent = 'Resume practice →';
    }
  }
  globalThis.ROSGuideProgress = {
    completed: id => [...(state.completed[id] || [])],
    last: id => state.last?.id === id ? state.last.level : 0,
    available: () => available,
    visit(id, level) {
      if (state.last?.id === id && state.last.level === level) return;
      state.last = { id, level };
      save();
    },
    complete(id, level) { state.completed[id] = [...new Set([...(state.completed[id] || []), level])]; state.last = { id, level }; save(); }
  };
  document.querySelectorAll('[data-copy]').forEach(button => {
    button.hidden = false;
    button.addEventListener('click', async () => {
      const code = button.closest('.code-block').querySelector('code');
      try {
        await navigator.clipboard.writeText(code.textContent);
        button.textContent = 'Copied';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(code);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        button.textContent = 'Selected — copy with Ctrl/Cmd+C';
      }
    });
  });
  function refresh() {
    restore();
    paint();
    window.dispatchEvent(new Event('ros-progress-restored'));
  }
  window.addEventListener('pageshow', event => {
    if (event.persisted && available) refresh();
  });
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) refresh();
  });
  paint();
})();
