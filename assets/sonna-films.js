(() => {
  const room = document.querySelector("[data-film-room]");
  if (!room) return;

  const section = room.closest(".films");
  const feature = room.querySelector("[data-film-feature]");
  const poster = room.querySelector("[data-film-poster]");
  const title = room.querySelector("[data-film-title]");
  const description = room.querySelector("[data-film-description]");
  const announcement = room.querySelector("[data-film-announcement]");
  const controls = room.querySelector("[data-film-controls]");
  const position = room.querySelector("[data-film-position]");
  const list = room.querySelector("[data-film-list]");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Keep all original links usable without JavaScript. When the projector is active,
  // give its choices button semantics and leave playback to the main poster link.
  const films = Array.from(list.querySelectorAll("[data-film-option]"), (link) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = link.className;
    button.append(...link.childNodes);
    link.replaceWith(button);
    return {
      button,
      url: link.href,
      key: link.dataset.key,
      name: link.dataset.label,
      tone: link.dataset.filmOption,
      image: link.dataset.filmPosterName,
      imagePosition: link.dataset.filmPositionY,
      description: button.querySelector("small").textContent,
    };
  });
  if (!films.length) return;

  let current = 0;
  let posterRequest = 0;
  let activeImage = poster.querySelector("img");

  function scrollChoice(button, animated) {
    const bounds = button.getBoundingClientRect();
    const rail = list.getBoundingClientRect();
    const adjustment = bounds.left < rail.left ? bounds.left - rail.left : Math.max(0, bounds.right - rail.right);
    if (adjustment) list.scrollBy({ left: adjustment, behavior: animated ? "smooth" : "instant" });
  }

  function showPoster(film) {
    const request = ++posterRequest;
    const image = new Image(1280, 958);
    image.alt = "";
    image.decoding = "async";
    image.style.setProperty("--film-poster-y", film.imagePosition);
    image.sizes = activeImage.sizes;
    image.srcset = `./assets/${film.image}-640.webp 640w, ./assets/${film.image}-1280.webp 1280w`;
    image.src = `./assets/${film.image}-1280.webp`;

    image.decode().then(() => {
      if (request !== posterRequest) return;

      const outgoing = activeImage;
      activeImage = image;
      poster.append(image);
      if (reduceMotion.matches || typeof image.animate !== "function") {
        outgoing.remove();
        return;
      }

      image.animate([
        { opacity: 0, transform: "scale(1.042)" },
        { opacity: 1, transform: "scale(1)" },
      ], { duration: 450, easing: "cubic-bezier(.2,.65,.28,1)" }).finished.then(
        () => outgoing.remove(),
        () => outgoing.remove(),
      );
    }).catch(() => {
      if (request === posterRequest) activeImage.hidden = true;
    });
  }

  function select(index, { initial = false, reveal = false, focus = false } = {}) {
    const next = (index + films.length) % films.length;
    const film = films[next];

    if (initial || next !== current) {
      current = next;
      films.forEach(({ button }, i) => button.setAttribute("aria-pressed", i === current ? "true" : "false"));
      section.dataset.filmTone = film.tone;
      feature.href = film.url;
      feature.dataset.key = film.key;
      feature.dataset.label = film.name;
      feature.setAttribute("aria-label", `Watch ${film.name}`);
      title.textContent = film.name;
      description.textContent = film.description;
      position.textContent = `${current + 1} / ${films.length}`;
      if (!initial) {
        announcement.textContent = `${film.name} selected`;
        showPoster(film);
      }
    }

    if (reveal) scrollChoice(film.button, !reduceMotion.matches && !focus);
    if (focus) film.button.focus({ preventScroll: true });
  }

  films.forEach(({ button }, i) => button.addEventListener("click", () => select(i)));
  controls.querySelectorAll("[data-film-step]").forEach((button) => {
    button.addEventListener("click", () => select(current + Number(button.dataset.filmStep), { reveal: true }));
  });
  list.addEventListener("keydown", (event) => {
    const at = films.findIndex(({ button }) => button === event.target);
    if (at < 0) return;

    const target = {
      ArrowLeft: at - 1,
      ArrowUp: at - 1,
      ArrowRight: at + 1,
      ArrowDown: at + 1,
      Home: 0,
      End: films.length - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    select(target, { reveal: true, focus: true });
  });

  select(0, { initial: true });
  controls.hidden = false;
})();
