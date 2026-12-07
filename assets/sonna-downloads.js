(() => {
  "use strict";

  const section = document.getElementById("extras");
  const dialog = section?.querySelector("[data-wallpaper-dialog]");
  if (!dialog || typeof dialog.showModal !== "function") return;

  const previews = [...section.querySelectorAll("[data-wallpaper-open]")].map((trigger) => {
    const card = trigger.closest(".wallpaper-card");
    return {
      trigger,
      title: card.querySelector("h3").textContent,
      size: card.querySelector(".wallpaper-card-copy p").textContent,
      tone: card.dataset.tone,
      alt: trigger.querySelector("img").alt,
      file: card.querySelector("a[download]"),
    };
  });
  if (!previews.length) return;

  const title = dialog.querySelector("[data-wallpaper-title]");
  const size = dialog.querySelector("[data-wallpaper-size]");
  const image = dialog.querySelector("[data-wallpaper-image]");
  const clock = dialog.querySelector("[data-wallpaper-clock]");
  const download = dialog.querySelector("[data-wallpaper-download]");
  const close = dialog.querySelector("[data-wallpaper-close]");
  const views = [...dialog.querySelectorAll("[data-wallpaper-view]")];
  const timeFormat = new Intl.DateTimeFormat(document.documentElement.lang, { hour: "numeric", minute: "2-digit" });
  let index = 0;
  let opener;

  const setView = (view) => {
    dialog.dataset.view = view;
    for (const control of views) {
      control.setAttribute("aria-pressed", String(control.dataset.wallpaperView === view));
    }
  };

  const showWallpaper = (position) => {
    index = (position + previews.length) % previews.length;
    const preview = previews[index];
    dialog.dataset.tone = preview.tone;
    title.textContent = preview.title;
    size.textContent = preview.size;
    image.alt = preview.alt;
    image.src = preview.file.href;
    download.href = preview.file.href;
    download.download = preview.file.download;
    download.setAttribute("aria-label", preview.file.getAttribute("aria-label"));
  };

  previews.forEach(({ trigger }, position) => {
    trigger.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = trigger;
      clock.textContent = timeFormat
        .formatToParts(new Date())
        .filter(({ type }) => ["hour", "minute", "literal"].includes(type))
        .map(({ value }) => value)
        .join("")
        .trim();
      showWallpaper(position);
      setView("phone");
      dialog.showModal();
    });
  });

  for (const control of views) {
    control.addEventListener("click", () => setView(control.dataset.wallpaperView));
  }

  dialog.querySelector("[data-wallpaper-prev]").addEventListener("click", () => showWallpaper(index - 1));
  dialog.querySelector("[data-wallpaper-next]").addEventListener("click", () => showWallpaper(index + 1));
  close.addEventListener("click", () => dialog.close());

  dialog.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    showWallpaper(index + (event.key === "ArrowRight" ? 1 : -1));
  });

  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const { left, top, right, bottom } = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
      dialog.close();
    }
  });

  dialog.addEventListener("close", () => opener?.focus({ preventScroll: true }));
})();
