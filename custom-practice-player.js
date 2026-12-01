/* InnerDivine Custom Affirmations practice.
   Playback uses the visitor's browser speech synthesis, NOT the recorded Flutter/Core voice.
   All affirmation text is taken from the on-page AFFIRMATION_POOL. */
(function () {
  "use strict";
  const root = document.getElementById("customPlayer");
  if (!root) return;
  const $ = id => document.getElementById(id);
  const cards = Array.from(document.querySelectorAll("#customSection .grid-2 .card"));
  const pool = typeof AFFIRMATION_POOL !== "undefined" ? AFFIRMATION_POOL.slice(7, 17) : [];
  if (pool.length !== 10) {
    $("customStatus").textContent = "Custom affirmation texts are unavailable.";
    $("customPlay").disabled = true;
    return;
  }
  const selector = $("customAffirmation");
  const repeat = $("customRepeat");
  const voice = $("customVoice");
  const play = $("customPlay");
  const stop = $("customStop");
  const title = $("customStageTitle");
  const words = $("customStageWords");
  const kicker = $("customKicker");
  const status = $("customStatus");
  const progress = $("customProgress");
  const full = $("customFullscreen");
  const synth = window.speechSynthesis;
  const usableSpeech = !!(synth && window.SpeechSynthesisUtterance);
  let active = false;
  let paused = false;
  let session = 0;
  let index = 0;
  let completed = 0;
  let target = 1;
  let sequence = [];
  let resumeTimer = null;

  function state(text) { status.textContent = text; }
  function updateButtons() {
    play.textContent = !active ? "▶ Begin Practice" : voice.value === "read" ? "→ Next repetition" : paused ? "▶ Resume" : "Ⅱ Pause";
    stop.disabled = !active;
  }
  function view(item, label) {
    if (!item) return;
    title.textContent = item.title;
    words.textContent = item.affirmation;
    kicker.textContent = label || "Custom Affirmations";
  }
  function preview() {
    const n = selector.value;
    if (n === "all") {
      view(pool[0], "Custom Affirmations · All Ten");
      state("Ready to listen to all ten custom affirmations.");
    } else {
      const item = pool[Number(n)] || pool[0];
      view(item, "Custom Affirmation " + (Number(n) + 8));
      state("Ready to practice this affirmation.");
    }
    progress.style.width = "0%";
  }
  function clearSession() {
    session++;
    if (resumeTimer) { clearTimeout(resumeTimer); resumeTimer = null; }
    active = false;
    paused = false;
    if (usableSpeech) synth.cancel();
    updateButtons();
  }
  function stopPlayback() {
    clearSession();
    preview();
    state(usableSpeech ? "Stopped. Ready to begin again." : "Reading practice stopped.");
  }
  function speakNext(token) {
    if (!active || token !== session || paused) return;
    const item = sequence[index];
    if (!item) {
      finish();
      return;
    }
    view(item, "Affirmation " + (pool.indexOf(item) + 8) + " · Repeat " + (completed + 1));
    state("Speaking " + item.title + "…");
    const utterance = new SpeechSynthesisUtterance(item.affirmation);
    utterance.rate = 0.83;
    utterance.pitch = 1;
    utterance.volume = 1;
    utterance.lang = "en-US";
    utterance.onend = function () {
      if (token !== session || !active) return;
      index++;
      if (index >= sequence.length) {
        index = 0;
        completed++;
      }
      if (target !== Infinity) {
        const total = target * sequence.length;
        const done = completed * sequence.length + index;
        progress.style.width = (100 * Math.min(done / total, 1)) + "%";
        if (completed >= target) { finish(); return; }
      } else {
        progress.style.width = (100 * index / sequence.length) + "%";
      }
      resumeTimer = setTimeout(function () {
        resumeTimer = null;
        speakNext(token);
      }, 400);
    };
    utterance.onerror = function (e) {
      if (token !== session || !active) return;
      clearSession();
      state("Voice playback could not continue. Please try again or read the words on screen.");
    };
    synth.speak(utterance);
  }
  function finish() {
    clearSession();
    progress.style.width = "100%";
    state("Practice complete. You can begin again whenever you like.");
  }
  function startPlayback() {
    if (voice.value !== "read" && !usableSpeech) {
      state("Voice playback is unavailable in this browser. You can still read the affirmation above.");
      return;
    }
    clearSession();
    const n = selector.value;
    sequence = n === "all" ? pool.slice() : [pool[Number(n)] || pool[0]];
    target = repeat.value === "loop" ? Infinity : Math.max(1, Number(repeat.value) || 1);
    completed = 0;
    index = 0;
    active = true;
    paused = false;
    progress.style.width = "0%";
    updateButtons();
    if (voice.value === "read") {
      view(sequence[0], "Custom Affirmation " + (pool.indexOf(sequence[0]) + 8) + " · Read silently");
      state("Read at your own pace, then choose Next repetition.");
    } else {
      speakNext(session);
    }
  }
  function advanceReading() {
    if (!active) return;
    index++;
    if (index >= sequence.length) { index = 0; completed++; }
    if (target !== Infinity) {
      const total = target * sequence.length;
      const done = completed * sequence.length + index;
      progress.style.width = (100 * Math.min(done / total, 1)) + "%";
      if (completed >= target) { finish(); return; }
    }
    const item = sequence[index];
    view(item, "Custom Affirmation " + (pool.indexOf(item) + 8) + " · Read silently");
    state("Read at your own pace, then choose Next repetition.");
  }
  play.addEventListener("click", function () {
    if (!active) { startPlayback(); return; }
    if (voice.value === "read") { advanceReading(); return; }
    if (paused) {
      paused = false;
      if (usableSpeech) synth.resume();
      state("Resumed.");
    } else {
      paused = true;
      if (usableSpeech) synth.pause();
      state("Paused.");
    }
    updateButtons();
  });
  stop.addEventListener("click", stopPlayback);
  selector.addEventListener("change", stopPlayback);
  repeat.addEventListener("change", function () {
    if (active) stopPlayback();
  });
  voice.addEventListener("change", function () {
    if (active) stopPlayback();
    play.disabled = voice.value === "speech" && !usableSpeech;
    preview();
    if (play.disabled) state("Device voice is unavailable. Select Read silently to practice.");
  });
  pool.forEach(function (item, i) {
    const option = document.createElement("option");
    option.value = String(i);
    option.textContent = (i + 8) + ". " + item.title;
    selector.append(option);
  });
  cards.forEach(function (card, i) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "custom-card-play";
    button.textContent = "▶ Practice this";
    button.setAttribute("aria-label", "Practice " + pool[i].title);
    button.addEventListener("click", function () {
      clearSession();
      selector.value = String(i);
      preview();
      root.scrollIntoView({ behavior: "smooth", block: "start" });
      // Selection alone does not unexpectedly start audio.
    });
    card.append(button);
  });
  full.addEventListener("click", function () {
    if (document.fullscreenElement === root || document.webkitFullscreenElement === root) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) Promise.resolve(exit.call(document)).catch(function () {});
      return;
    }
    const enter = root.requestFullscreen || root.webkitRequestFullscreen;
    if (enter) Promise.resolve(enter.call(root)).catch(function () {
      state("Full screen is not available in this browser.");
    });
    else state("Full screen is not available in this browser.");
  });
  function syncFullscreen() {
    const selected = document.fullscreenElement === root || document.webkitFullscreenElement === root;
    full.textContent = selected ? "✕" : "⛶";
    full.title = selected ? "Exit full screen" : "Full screen";
    full.setAttribute("aria-label", full.title);
  }
  document.addEventListener("fullscreenchange", syncFullscreen);
  document.addEventListener("webkitfullscreenchange", syncFullscreen);
  // A paused or hidden tab should not continue speaking a custom affirmation.
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && active) stopPlayback();
  });
  document.querySelectorAll("#coreMode,#journeyMode,#customMode").forEach(function (button) {
    button.addEventListener("click", function () {
      if (button.id !== "customMode" && active) stopPlayback();
    });
  });
  window.addEventListener("hashchange", function () {
    if (location.hash !== "#custom" && active) stopPlayback();
  });
  if (!usableSpeech) {
    voice.value = "read";
    state("Device voice unavailable; read the affirmations at your own pace.");
  }
  preview();
  updateButtons();
})();
