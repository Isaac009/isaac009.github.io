(() => {
  const video = document.getElementById("horizon-film");
  const caption = document.getElementById("horizon-caption");
  const clips = document.querySelectorAll(".seed-link");
  for (const link of clips) {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      for (const clip of clips) clip.removeAttribute("aria-current");
      link.setAttribute("aria-current", "true");
      video.removeAttribute("poster");
      video.src = link.href;
      caption.textContent = link.dataset.caption;
      video.play().catch(() => { /* Native controls allow manual playback. */ });
    });
  }
})();
