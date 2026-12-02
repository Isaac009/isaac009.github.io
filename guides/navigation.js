(() => {
  const nav = document.querySelector(".guide-menu");
  const topics = [...nav.querySelectorAll("details")];
  const currentPage = nav.querySelector('[aria-current="page"]');

  function closeTopics() {
    for (const topic of topics) topic.open = false;
  }

  function markLocation() {
    const section = [...nav.querySelectorAll('a[href^="#"]')].find(link =>
      link !== currentPage && link.hash === location.hash
    );
    nav.querySelector("[aria-current]")?.removeAttribute("aria-current");
    (section || currentPage).setAttribute("aria-current", section ? "location" : "page");
  }

  nav.addEventListener("keydown", event => {
    const topic = event.target.closest("details[open]");
    if (event.key !== "Escape" || !topic) return;
    topic.open = false;
    topic.querySelector("summary").focus();
  });
  nav.addEventListener("focusout", event => {
    if (event.relatedTarget && !nav.contains(event.relatedTarget)) closeTopics();
  });
  document.addEventListener("click", event => {
    if (!nav.contains(event.target) || event.target.closest("a")) closeTopics();
  });
  window.addEventListener("hashchange", markLocation);
  window.addEventListener("pageshow", closeTopics);
  markLocation();
})();
