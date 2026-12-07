(() => {
  const one = (selector, parent = document) => parent.querySelector(selector);
  const all = (selector, parent = document) => [...parent.querySelectorAll(selector)];
  const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
  const mix = (a, b, t) => a + (b - a) * t;
  const ramp = (value, start, end) => clamp((value - start) / (end - start));
  const ease = (t) => t * t * (3 - 2 * t);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  function show(dialog, opener) {
    dialog.showModal();
    const dismiss = one("[data-close]", dialog);
    dismiss?.focus();
    dialog.addEventListener("close", () => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    }, { once: true });
  }

  function setupDialogs() {
    for (const dialog of all("dialog")) {
      one("[data-close]", dialog)?.addEventListener("click", () => dialog.close());
      let outside = false;
      const hitsBackdrop = (event) => {
        if (event.target !== dialog) return false;
        const { top, right, bottom, left } = dialog.getBoundingClientRect();
        return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
      };
      dialog.addEventListener("pointerdown", (event) => { outside = hitsBackdrop(event); });
      dialog.addEventListener("click", (event) => {
        if (outside && hitsBackdrop(event)) dialog.close();
        outside = false;
      });
    }

    const menu = one("[data-menu]");
    const menuButton = one("[data-menu-toggle]");
    if (menu && menuButton && typeof menu.showModal === "function") {
      menuButton.setAttribute("aria-haspopup", "dialog");
      menuButton.addEventListener("click", (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        show(menu, menuButton);
      });
      for (const target of all('a[href^="#"]', menu)) {
        target.addEventListener("click", (event) => {
          const section = document.getElementById(target.hash.slice(1));
          if (!section) return;
          event.preventDefault();
          menu.close();
          requestAnimationFrame(() => {
            history.pushState(null, "", target.hash);
            section.scrollIntoView();
            const heading = one("h2", section) || section;
            heading.setAttribute("tabindex", "-1");
            heading.focus({ preventScroll: true });
          });
        });
      }
    }

    const media = one("[data-media-dialog]");
    if (media && typeof media.showModal === "function" && location.protocol !== "file:") {
      const title = one("[data-media-title]", media);
      const slot = one("[data-media-slot]", media);
      const status = one("[data-media-status]", media);
      const fallback = one("[data-media-fallback]", media);
      document.addEventListener("click", (event) => {
        const trigger = event.target.closest("[data-media]");
        if (!trigger || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const { media: provider, key, label } = trigger.dataset;
        const video = provider === "youtube" && /^[\w-]{11}$/.test(key);
        const spotify = provider === "spotify" && /^[A-Za-z0-9]{22}$/.test(key);
        if (!video && !spotify) return;
        event.preventDefault();
        const player = document.createElement("iframe");
        player.title = label + (video ? " on YouTube" : " on Spotify");
        player.className = video ? "video-frame" : "spotify-frame";
        if (!video) player.height = "152";
        player.allow = video
          ? "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          : "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
        player.allowFullscreen = true;
        player.referrerPolicy = "strict-origin-when-cross-origin";
        player.src = video
          ? "https://www.youtube-nocookie.com/embed/" + key + "?autoplay=1&rel=0"
          : "https://open.spotify.com/embed/track/" + key + "?theme=0";
        title.textContent = label;
        status.textContent = video ? "If playback is unavailable here, open the video on YouTube." : "Spotify controls preview and playback availability.";
        fallback.href = trigger.href;
        fallback.textContent = video ? "Open on YouTube" : "Open on Spotify";
        slot.replaceChildren(player);
        show(media, trigger);
      });
      media.addEventListener("close", () => slot.replaceChildren());
    }

    const gallery = one("[data-gallery-dialog]");
    const photos = all("[data-gallery-open-photo]");
    if (!gallery || !photos.length || typeof gallery.showModal !== "function") return;
    const image = one("[data-gallery-image]", gallery);
    const caption = one("[data-gallery-caption]", gallery);
    const open = one("[data-gallery-open]", gallery);
    let current = 0;
    function goTo(index) {
      current = (index + photos.length) % photos.length;
      const photo = photos[current];
      image.src = photo.href;
      image.alt = one("img", photo).alt;
      caption.textContent = photo.dataset.caption + " · " + (current + 1) + " of " + photos.length;
      open.href = photo.href;
    }
    photos.forEach((photo, index) => {
      photo.setAttribute("aria-haspopup", "dialog");
      photo.addEventListener("click", (event) => {
        if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        goTo(index);
        show(gallery, photo);
      });
    });
    one("[data-gallery-prev]", gallery).addEventListener("click", () => goTo(current - 1));
    one("[data-gallery-next]", gallery).addEventListener("click", () => goTo(current + 1));
    gallery.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      goTo(current + (event.key === "ArrowLeft" ? -1 : 1));
    });
  }

  function setupSides() {
    const switches = one("[data-sides]");
    if (!switches) return;
    const buttons = all("[data-side]", switches);
    const panels = buttons.map((button) => document.getElementById(button.getAttribute("aria-controls")));
    if (panels.some((panel) => !panel)) return;
    const hasPanel = panels.findIndex((panel) => panel.id === location.hash.slice(1) || all("[id]", panel).some((link) => link.id === location.hash.slice(1)));
    function select(index) {
      panels.forEach((panel, position) => { panel.hidden = position !== index; });
      buttons.forEach((button, position) => { button.setAttribute("aria-pressed", String(position === index)); });
    }
    buttons.forEach((button, position) => button.addEventListener("click", () => select(position)));
    window.addEventListener("hashchange", () => {
      const destination = document.getElementById(location.hash.slice(1));
      const panel = panels.findIndex((candidate) => candidate.contains(destination));
      if (panel >= 0) select(panel);
    });
    select(Math.max(hasPanel, 0));
    switches.hidden = false;
    switches.parentElement.classList.add("has-sides");
  }

  function drag(surface, callbacks, { mouseOnly = false } = {}) {
    let session = null;
    let suppressUntil = 0;
    surface.addEventListener("dragstart", (event) => event.preventDefault());
    surface.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.button !== 0 || (mouseOnly && event.pointerType !== "mouse")) return;
      session = { x: event.clientX, y: event.clientY, id: event.pointerId, delta: 0, active: false };
    });
    surface.addEventListener("pointermove", (event) => {
      if (!session || event.pointerId !== session.id) return;
      const { x, y } = session;
      const distanceX = event.clientX - x;
      const distanceY = event.clientY - y;
      if (!session.active) {
        if (Math.abs(distanceY) > 10 && Math.abs(distanceY) > Math.abs(distanceX)) return void (session = null);
        if (Math.abs(distanceX) < 8) return;
        session.active = true;
        surface.setPointerCapture(event.pointerId);
        surface.classList.add("is-dragging");
        callbacks.start?.();
      }
      session.delta = distanceX;
      callbacks.move?.(distanceX);
    });
    const end = (event) => {
      if (!session || event.pointerId !== session.id) return;
      if (session.active) {
        surface.classList.remove("is-dragging");
        callbacks.end?.(session.delta, event.type !== "pointerup");
        suppressUntil = performance.now() + 350;
      }
      session = null;
    };
    surface.addEventListener("pointerup", end);
    surface.addEventListener("pointercancel", end);
    surface.addEventListener("lostpointercapture", end);
    surface.addEventListener("pointerleave", (event) => { if (!session?.active) end(event); });
    surface.addEventListener("click", (event) => {
      if (event.detail && performance.now() < suppressUntil) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, true);
  }

  function setupRails() {
    for (const carousel of all("[data-carousel]")) {
      const rail = one("[data-rail]", carousel);
      const previous = one("[data-prev]", carousel);
      const next = one("[data-next]", carousel);
      const controls = one("[data-carousel-controls]", carousel);
      if (!rail || !previous || !next || !controls) continue;
      controls.hidden = false;
      const update = () => {
        previous.disabled = rail.scrollLeft <= 2;
        next.disabled = rail.scrollLeft >= rail.scrollWidth - rail.clientWidth - 2;
      };
      function move(step) {
        const [first, second] = rail.children;
        const width = second ? second.offsetLeft - first.offsetLeft : rail.clientWidth;
        rail.scrollBy({ left: width * step, behavior: reduced.matches ? "instant" : "smooth" });
      }
      previous.addEventListener("click", () => move(-1));
      next.addEventListener("click", () => move(1));
      rail.addEventListener("scroll", update, { passive: true });
      window.addEventListener("resize", update, { passive: true });
      let startLeft = 0;
      drag(rail, {
        start() { startLeft = rail.scrollLeft; },
        move(distance) { rail.scrollLeft = startLeft - distance; },
        end() { update(); },
      }, { mouseOnly: true });
      update();
    }
  }

  function setupDeck() {
    const deck = one("[data-deck]");
    if (!deck) return;
    const surface = one("[data-deck-surface]", deck);
    const cards = all("[data-release-card]", deck);
    if (!cards.length) return;
    const vinyl = one("[data-deck-vinyl]", deck);
    const title = one("[data-deck-title]", deck);
    const caption = one("[data-deck-meta]", deck);
    const link = one("[data-deck-link]", deck);
    const controls = one("[data-deck-controls]", deck);
    const count = one("[data-deck-hint]", deck);
    const selector = one("[data-deck-index]", deck);
    const optionList = one("[data-deck-options]", deck);
    const atmosphere = one("[data-deck-atmosphere]", deck);
    const groove = one("[data-deck-groove]", deck);
    const tones = ["pink", "silver", "plum", "gold", "bronze", "amber", "red"];
    const midpoint = Math.floor(cards.length / 2);
    let index = -1;
    let turn = 0;
    let grooveMotion;
    const options = cards.map((card, position) => {
      const item = document.createElement("li");
      const option = document.createElement("button");
      const thumbnail = document.createElement("img");
      const name = document.createElement("span");
      option.type = "button";
      option.setAttribute("data-deck-select", "");
      thumbnail.src = one("img", card).src;
      thumbnail.alt = "";
      thumbnail.width = thumbnail.height = 40;
      thumbnail.loading = "lazy";
      name.textContent = card.dataset.label;
      option.append(thumbnail, name);
      option.addEventListener("click", () => goTo(position));
      item.append(option);
      optionList.append(item);
      return option;
    });
    function arrange(dragOffset = 0) {
      cards.forEach((card, position) => {
        const offset = ((position - index + midpoint + cards.length) % cards.length) - midpoint + dragOffset;
        const magnitude = Math.abs(offset);
        card.style.setProperty("--fan-offset", offset.toFixed(3));
        card.style.setProperty("--fan-abs", magnitude.toFixed(3));
        card.style.setProperty("--fan-scale", Math.max(.68, 1 - magnitude * .115));
        card.style.setProperty("--fan-z", Math.max(1, 9 - Math.round(magnitude * 2)));
        card.style.setProperty("--fan-light", Math.max(.54, 1 - magnitude * .155));
      });
    }
    function goTo(value) {
      const next = (value + cards.length) % cards.length;
      const changed = next !== index;
      const initialized = index !== -1;
      if (initialized) turn += ((next - index + midpoint + cards.length) % cards.length - midpoint) * 64;
      index = next;
      const selected = cards[index];
      cards.forEach((card, position) => {
        const active = index === position;
        card.tabIndex = options[position].tabIndex = active ? 0 : -1;
        card.setAttribute("aria-current", String(active));
        options[position].setAttribute("aria-pressed", String(active));
      });
      vinyl.style.setProperty("--wheel-turn", turn + "deg");
      arrange();
      if (!changed) return;

      const { media, key, label, meta } = selected.dataset;
      title.textContent = label;
      caption.textContent = meta;
      count.textContent = String(index + 1).padStart(2, "0") + " / " + String(cards.length).padStart(2, "0");
      link.href = selected.href;
      link.setAttribute("aria-label", "Listen to " + label + " on Spotify");
      Object.assign(link.dataset, { media, key, label });
      deck.dataset.deckTone = tones[index];
      atmosphere.src = one("img", selected).src;

      const selectedOption = options[index];
      const rail = selector.getBoundingClientRect();
      const option = selectedOption.getBoundingClientRect();
      const delta = option.left < rail.left ? option.left - rail.left - 4 : Math.max(0, option.right - rail.right + 4);
      if (delta) selector.scrollBy({ left: delta, behavior: reduced.matches ? "instant" : "smooth" });
      if (initialized && !reduced.matches && groove.animate) {
        grooveMotion?.cancel();
        grooveMotion = groove.animate([
          { opacity: 0, transform: "translateX(-50%) scale(.64)" },
          { opacity: .85, offset: .24 },
          { opacity: 0, transform: "translateX(-50%) scale(1.7)" }
        ], { duration: 760, easing: "cubic-bezier(.18,.68,.32,1)" });
      }
    }
    deck.classList.add("deck-ready");
    vinyl.hidden = controls.hidden = count.hidden = selector.hidden = false;
    vinyl.addEventListener("click", () => goTo(index + 1));
    one("[data-deck-prev]", deck).addEventListener("click", () => goTo(index - 1));
    one("[data-deck-next]", deck).addEventListener("click", () => goTo(index + 1));
    cards.forEach((card, position) => {
      card.addEventListener("click", (event) => {
        if (index === position || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        goTo(position);
      });
    });
    deck.addEventListener("keydown", (event) => {
      const focused = document.activeElement;
      const optionFocused = options.includes(focused);
      const arrow = event.key === "ArrowLeft" || event.key === "ArrowRight";
      if (!arrow && !(optionFocused && ["Home", "End"].includes(event.key))) return;
      event.preventDefault();
      const destination = arrow ? index + (event.key === "ArrowLeft" ? -1 : 1) : (event.key === "Home" ? 0 : cards.length - 1);
      goTo(destination);
      if (optionFocused) options[index].focus({ preventScroll: true });
      else if (cards.includes(focused)) cards[index].focus({ preventScroll: true });
    });
    drag(surface, {
      move(distance) {
        arrange(clamp(distance / Math.max(90, surface.clientWidth * .24), -.72, .72));
        vinyl.style.setProperty("--wheel-turn", turn + distance * .23 + "deg");
      },
      end(distance, cancelled) {
        const step = !cancelled && Math.abs(distance) > 33 ? -Math.sign(distance) : 0;
        goTo(index + step);
      },
    });
    goTo(0);
  }

  function setupScroll() {
    const root = document.documentElement;
    const header = one(".mast");
    const hero = one("[data-hero]");
    const heroTrack = one("[data-hero-track]") || hero;
    const vinyl = one("[data-vinyl]");
    const vinylPin = one(".vinyl-stage", vinyl || document);
    const liveTrack = one("[data-live-track]");
    const liveScene = one("[data-live-scene]") || one(".live");
    const releaseTrack = one("[data-release-track]") || one("#releases");
    const releasePin = one(".release-pin", releaseTrack || document);
    const about = one("[data-about]");
    const aboutPin = one(".about-transition-inner", about || document);
    const bio = one(".bio") || one(".policy-body");
    const seam = one("[data-portrait-seam]");
    const portal = one("[data-sound-portal]");
    const footer = one(".footer");
    const ticker = one("[data-ticker]");
    const sections = all(".mast-nav a").map((anchor) => [anchor, document.getElementById(anchor.hash.slice(1))]);
    const reveals = all("[data-reveal]");
    const parallax = all("[data-parallax]");
    const motionProperties = new Map();
    const warmBrown = [75, 34, 29];
    const copper = [213, 101, 53];
    const headerStops = [[vinyl, [59, 24, 16]], [liveTrack || liveScene, [23, 22, 36]], [bio, [53, 30, 47]], [portal, [43, 18, 28]], [footer, [40, 14, 23]]];
    let frame = 0;
    let fragmentTimer = 0;
    let currentAnchor;
    const requestUpdate = () => { if (!frame) frame = requestAnimationFrame(render); };

    function write(element, name, value) {
      const next = String(value);
      if (element.style.getPropertyValue(name) !== next) element.style.setProperty(name, next);
    }

    function pinnedProgress(track, pin, rectOf, fallback) {
      if (!pin || track === pin) return fallback;
      const pinStyle = getComputedStyle(pin);
      if (pinStyle.position !== "sticky") return fallback;
      const bounds = rectOf(track);
      const bottomPadding = Number.parseFloat(getComputedStyle(track).paddingBottom) || 0;
      const travel = bounds.height - rectOf(pin).height - bottomPadding;
      const inset = Number.parseFloat(pinStyle.top) || 0;
      return travel > 1 ? clamp((inset - bounds.top) / travel) : fallback;
    }

    function untransformedTop(element, rectOf) {
      const container = element.offsetParent;
      if (!container) return rectOf(element).top;
      // offsetTop follows the layout even when the reveal applies a CSS transform.
      return rectOf(container).top + container.clientTop + element.offsetTop - container.scrollTop;
    }

    function checkFragment(behavior) {
      const hash = window.location.hash;
      const target = hash && document.getElementById(hash.slice(1));
      if (!target) return;
      const position = window.scrollY;
      window.clearTimeout(fragmentTimer);
      // Let native anchor scrolling and history restoration settle before correcting a missed jump.
      fragmentTimer = window.setTimeout(() => {
        if (hash !== window.location.hash || Math.abs(window.scrollY - position) > 2) return;
        const bounds = target.getBoundingClientRect();
        if (bounds.top >= window.innerHeight * .84 || bounds.bottom <= 0) {
          target.scrollIntoView({ block: "start", behavior: reduced.matches ? "instant" : behavior });
          requestUpdate();
        }
      }, 240);
    }

    function render() {
      frame = 0;
      const animate = !reduced.matches;
      root.classList.toggle("has-scroll", animate);
      const viewport = Math.max(1, window.innerHeight);
      const height = root.scrollHeight - viewport;
      const bounds = new Map();
      const queued = [];
      const rectOf = (element) => {
        if (!bounds.has(element)) bounds.set(element, element.getBoundingClientRect());
        return bounds.get(element);
      };
      const effects = (element, values) => queued.push([element, values]);
      let activeSection = null;
      for (const [anchor, section] of sections) {
        if (section && rectOf(section).top <= viewport * .43) activeSection = anchor;
      }
      let headerTint = [25, 19, 28];
      for (const [element, next] of headerStops) {
        if (!element) continue;
        const top = rectOf(element).top;
        const blend = animate ? ease(ramp(top, viewport * .8, viewport * .15)) : Number(top <= viewport * .43);
        headerTint = headerTint.map((channel, index) => mix(channel, next[index], blend));
      }

      if (animate && hero && heroTrack) {
        const bounds = rectOf(heroTrack);
        const fallback = clamp(-bounds.top / Math.max(1, Math.min(bounds.height, viewport)));
        const progress = pinnedProgress(heroTrack, hero, rectOf, fallback);
        const opening = ease(ramp(progress, .12, .98));
        const travel = mix(0, Math.min(130, viewport * .14), progress);
        effects(hero, {
          "--hero-photo-y": `${travel}px`,
          "--hero-zoom": mix(1.001, 1.28, progress),
          "--hero-copy-y": `${mix(0, -115, ease(progress))}px`,
          "--hero-alpha": mix(1, .04, ease(ramp(progress, .10, .66))),
          "--hero-iris": `${mix(110, 29, opening)}%`,
          "--hero-glow": mix(0, .67, ease(ramp(progress, .07, .89))),
        });
      }

      if (animate && vinyl) {
        const scene = rectOf(vinyl);
        const fallback = ramp(scene.top, viewport * .48, -viewport * .25);
        const progress = pinnedProgress(vinyl, vinylPin, rectOf, fallback);
        const disc = ease(ramp(progress, 0, .67));
        const sleeve = ease(ramp(progress, .3, .89));
        const copperMix = ease(ramp(progress, .07, .86));
        const field = warmBrown.map((channel, index) => Math.round(mix(channel, copper[index], copperMix))).join(" ");
        effects(vinyl, {
          "--vinyl-entry-dim": .83 * ease(clamp(scene.top / viewport)),
          "--vinyl-field": field,
          "--disc-scale": mix(3.2, 1, disc),
          "--disc-x": `${mix(0, 22, disc)}%`,
          "--disc-y": `${mix(5, -4, disc)}%`,
          "--disc-rotation": `${mix(-28, 99, disc)}deg`,
          "--sleeve-x": `${mix(-45, -18, sleeve)}%`,
          "--sleeve-y": `${mix(130, 8, sleeve)}%`,
          "--sleeve-rotation": `${mix(-18, -4, sleeve)}deg`,
          "--sleeve-alpha": sleeve,
        });
      }

      if (animate && liveScene) {
        const track = liveTrack || liveScene;
        const fallback = ramp(rectOf(track).top, viewport * .82, viewport * .22);
        const progress = pinnedProgress(track, liveScene, rectOf, fallback);
        const opened = ease(ramp(progress, .05, .89));
        effects(liveScene, {
          "--live-aperture": `${mix(27, 0, opened)}%`,
          "--live-wash": mix(.82, .3, opened),
          "--live-light": `${mix(-22, 19, ease(progress))}%`,
          "--live-type": ease(ramp(progress, .16, .79)),
        });
      }

      if (animate && releaseTrack) {
        const fallback = ramp(rectOf(releaseTrack).top, viewport * .96, viewport * .25);
        const progress = pinnedProgress(releaseTrack, releasePin, rectOf, fallback);
        const spread = ease(ramp(progress, .04, .89));
        effects(releaseTrack, {
          "--fan-open": mix(.22, 1, spread),
          "--fan-scrub": `${mix(-120, 0, ease(progress))}deg`,
          "--fan-rise": `${mix(70, 0, spread)}px`,
        });
      }

      if (animate && about) {
        const fallback = ramp(rectOf(about).top, viewport * .64, -viewport * .22);
        const progress = pinnedProgress(about, aboutPin, rectOf, fallback);
        const panel = ease(ramp(progress, .19, .93));
        const mark = ease(ramp(progress, .12, .75));
        const portrait = ease(ramp(progress, .24, .58)) * (1 - ease(ramp(progress, .66, .98)));
        effects(about, {
          "--paper-x": ease(ramp(progress, .12, .62)),
          "--paper-y": `${mix(2, 50, panel)}%`,
          "--about-portrait-mix": .53 * portrait,
          "--mark-scale": mix(1, .36, mark),
          "--mark-alpha": 1 - mark,
        });
      }

      if (animate && ticker) {
        const scene = rectOf(ticker);
        const progress = ramp(scene.top, viewport, -scene.height);
        effects(ticker, { "--ticker-x": `${-Math.min(620, ticker.clientWidth * .73) * progress}px` });
      }

      if (animate && seam) {
        const scene = rectOf(seam);
        const progress = ease(ramp(scene.top, viewport * .94, viewport * .38));
        const drift = ramp(scene.top, viewport, -scene.height);
        effects(seam, {
          "--seam-edge": `${mix(44, 0, progress)}%`,
          "--seam-frame": mix(.18, 1, progress),
          "--seam-scale": mix(1.22, 1.07, drift),
          "--seam-y": `${mix(-24, 14, drift)}px`,
        });
      }

      if (animate && portal) {
        const scene = rectOf(portal);
        const progress = ease(ramp(scene.top, viewport * .93, viewport * .10));
        effects(portal, {
          "--portal-seam-left": `${mix(18, 0, progress)}%`,
          "--portal-seam-right": `${mix(37, 0, progress)}%`,
          "--portal-scale": mix(.78, 1, progress),
          "--portal-turn": `${mix(-91, 18, progress)}deg`,
          "--portal-photo-zoom": mix(1.19, 1.02, progress),
          "--portal-glow-x": `${mix(-110, 25, progress)}px`,
          "--portal-type-cut": `${mix(53, 0, progress)}%`,
          "--portal-type-y": `${mix(45, 0, progress)}px`,
        });
      }

      if (animate) {
        const focused = document.activeElement;
        for (const element of reveals) {
          const top = untransformedTop(element, rectOf);
          const visible = element.contains(focused) ? 1 : ease(ramp(top, viewport * .99, viewport * .49));
          effects(element, { "--reveal-progress": visible });
        }
        for (const element of parallax) {
          const top = untransformedTop(element, rectOf);
          const height = element.offsetHeight;
          const travel = clamp((viewport - top) / (viewport + height)) * 2 - 1;
          effects(element, { "--offset-y": `${travel * Math.min(55, height * .058)}px` });
        }
      }

      if (currentAnchor !== activeSection) {
        currentAnchor?.removeAttribute("aria-current");
        activeSection?.setAttribute("aria-current", "location");
        currentAnchor = activeSection;
      }
      if (header) {
        write(header, "--progress", height > 0 ? clamp(window.scrollY / height) : 0);
        write(header, "--header-tint", headerTint.map(Math.round).join(" "));
        header.classList.toggle("is-solid", window.scrollY > 36);
      }

      if (!animate) {
        for (const [element, names] of motionProperties) {
          for (const name of names) element.style.removeProperty(name);
        }
        motionProperties.clear();
        return;
      }
      for (const [element, values] of queued) {
        if (!motionProperties.has(element)) motionProperties.set(element, new Set());
        const names = motionProperties.get(element);
        for (const [name, value] of Object.entries(values)) {
          write(element, name, value);
          names.add(name);
        }
      }
    }

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate, { passive: true });
    window.addEventListener("pageshow", (event) => {
      requestUpdate();
      const navigation = performance.getEntriesByType("navigation")[0]?.type;
      const keepPosition = navigation === "back_forward" || (navigation === "reload" && window.scrollY > 2);
      if (!event.persisted && !keepPosition) checkFragment("instant");
    });
    window.addEventListener("hashchange", () => {
      requestUpdate();
      checkFragment("smooth");
    });
    document.addEventListener("click", (event) => {
      const anchor = event.target.closest?.('a[href^="#"]');
      if (anchor && !event.defaultPrevented && anchor.hash === window.location.hash && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) checkFragment("smooth");
    });
    document.addEventListener("focusin", requestUpdate);
    document.addEventListener("focusout", requestUpdate);
    all("[data-side]").forEach((button) => button.addEventListener("click", requestUpdate));
    if ("ResizeObserver" in window) new ResizeObserver(requestUpdate).observe(one("main") || document.body);
    document.fonts?.ready.then(requestUpdate);
    reduced.addEventListener("change", requestUpdate);
    render();
  }

  setupDialogs();
  setupSides();
  setupRails();
  setupDeck();
  setupScroll();
})();
