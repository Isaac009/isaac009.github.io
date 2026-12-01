(() => {
  const film = document.getElementById("push-film");
  const message = document.getElementById("film-message");
  const setupButton = document.getElementById("start-film");
  const recoveryButton = document.getElementById("play-recovery");
  const directories = {setup: "./media/push-t-setup.mp4", recovery: "./media/push-t-recovery.mp4"};
  const reasons = {
    finish: "Continuing to the finish zone would leave the T outside its target. The robot changes course after the disturbance.",
    return: "You spotted it. With the block off target, the next chunk of movements takes the fingertip back to fix the alignment.",
    stop: "The shifted block gives the robot a new scene to act on. It makes another approach without a person guiding it."
  };
  let phase = "setup";
  function showPanel(next) {
    phase = next;
    document.getElementById("scene-setup").hidden = next !== "setup";
    document.getElementById("decision").hidden = next !== "decision";
    document.getElementById("reveal").hidden = next !== "recovery";
    film.hidden = next === "decision";
    document.getElementById("decision-frame").hidden = next !== "decision";
    message.textContent = "";
  }
  function ask() {
    showPanel("decision");
    film.pause();
    film.controls = false;

    document.getElementById("decision-title").focus({preventScroll:true});
  }
  async function play() {
    const requested = phase;
    try {
      await film.play();
    } catch (error) {
      if (phase !== requested || error.name === "AbortError") return;
      message.textContent = phase === "setup"
        ? "Use the scene description to continue if the video cannot play."
        : "The recovery is described above. The full experiment is linked under the video.";
    }
  }
  function togglePlayback() {
    if (film.paused || film.ended) play();
    else film.pause();
  }
  function updateLabels() {
    setupButton.textContent = film.paused ? (film.currentTime > 0 ? "Resume the setup" : "Play the setup") : "Pause the setup";
    recoveryButton.textContent = film.ended ? "Replay recovery" : film.paused ? "Play recovery" : "Pause recovery";
  }
  film.addEventListener("play", updateLabels);
  film.addEventListener("pause", updateLabels);
  film.addEventListener("ended", () => {
    if (phase === "setup") ask();
    else updateLabels();
  });
  film.addEventListener("error", () => {
    if (phase === "setup") message.textContent = "Use the scene description to make a prediction while the video is unavailable.";
    if (phase === "recovery") message.textContent = "You can see the same recovery in the authors’ full experiment.";
  });
  setupButton.addEventListener("click", togglePlayback);
  recoveryButton.addEventListener("click", togglePlayback);
  document.getElementById("read-scene").addEventListener("click", ask);
  document.querySelectorAll("[data-choice]").forEach(button => {
    button.addEventListener("click", () => {
      showPanel("recovery");
      document.getElementById("result-reason").textContent = reasons[button.dataset.choice];
      film.poster = "./media/push-t-decision.webp";
      film.src = directories.recovery;
      film.controls = true;
      document.getElementById("reveal-title").focus({preventScroll:true});
      play();
    });
  });
  document.getElementById("restart-film").addEventListener("click", () => {
    showPanel("setup");
    film.pause();
    film.poster = "./media/push-t-start.webp";
    film.src = directories.setup;
    film.controls = true;
    updateLabels();
    setupButton.focus({preventScroll:true});
  });
})();
