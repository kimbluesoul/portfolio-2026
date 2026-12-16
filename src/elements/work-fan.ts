const SLOT_DISTANCE = 130;
const AXIS_THRESHOLD = 10;
const RELEASE_DISTANCE = SLOT_DISTANCE / 4;
const RELEASE_SPEED = 0.3;
const VELOCITY_WINDOW = 80;
const STEP_DURATION = 800;
const CAPTION_FADE = 140;
const PRESS_DURATION = 120;
const WHEEL_IDLE = 180;

// Offsets from the viewport centre, page y, clockwise degrees, opacity.
const KEYFRAMES = [
  [105, 99, 38, 0],
  [57.2, 231.7, 24, 0.03],
  [10, 364, 10, 0.1],
  [0, 444, 0, 1],
  [5, 564, -5, 0.08],
  [20, 664, -10, 0.03],
  [35, 764, -15, 0],
] as const;

// Absolute centres in the 1920px design. Higher slots paint last.
const DESKTOP = [
  [1520, -130, 39, 0],
  [1430, 130, 26, 1],
  [1370, 380, 13, 1],
  [1330, 630, 0, 1],
  [1360, 880, -13, 1],
  [1420, 1130, -26, 1],
  [1510, 1390, -39, 0],
] as const;

const CARD_WIDTH = 760;
const CARD_HEIGHT = 384;
const SCROLL_DISTANCE = 1100;

interface MediaTarget {
  x: number;
  y: number;
  scale: number;
  side: number;
  bottom: number;
}

interface Gesture {
  id: number;
  x: number;
  y: number;
  axis: 'pending' | 'horizontal' | 'vertical';
  start: number;
  anchor: number;
  displacement: number;
  samples: { x: number; time: number }[];
}

const wrap = (value: number, count: number) =>
  ((value % count) + count) % count;

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

class WorkFan extends HTMLElement {
  private cards: HTMLAnchorElement[] = [];
  private dots: HTMLElement[] = [];
  private arrows: HTMLButtonElement[] = [];
  private stage: HTMLElement | null = null;
  private caption: HTMLAnchorElement | null = null;
  private listeners?: AbortController;
  private motion = matchMedia('(prefers-reduced-motion: reduce)');
  private desktop = matchMedia('(width >= 48rem)');
  private list: HTMLElement | null = null;
  private links: HTMLAnchorElement[] = [];
  private targets: MediaTarget[] = [];
  private resize?: ResizeObserver;
  private needsMeasure = false;
  private hero: HTMLElement | null = null;
  private copy: HTMLElement | null = null;
  private live: HTMLElement | null = null;
  private observer?: IntersectionObserver;
  private position = 0;
  private index = 0;
  private captionIndex = 0;
  private captionTimer = 0;
  private pressTimers = new Map<HTMLButtonElement, number>();
  private frame = 0;
  private wheelTime = -Infinity;
  private aboutScroll: {
    from: number;
    distance: number;
    last: number;
    elapsed: number;
  } | null = null;
  private gesture: Gesture | null = null;
  private step: { from: number; to: number; since: number } | null = null;
  private suppressClick = false;
  private followFocus = false;

  connectedCallback() {
    this.stage = this.querySelector('.fan-cards');
    this.cards = Array.from(this.querySelectorAll('[data-fan-card]'));
    this.dots = Array.from(this.querySelectorAll('[data-fan-dot]'));
    this.arrows = Array.from(this.querySelectorAll('[data-fan-step]'));
    this.caption = this.querySelector('[data-fan-caption]');
    if (!this.stage || !this.cards.length) return;

    this.hero = this.closest('.phone-hero');
    this.copy = this.hero?.querySelector('.phone-copy') ?? null;
    this.live = this.querySelector('.desktop-caption');
    this.list = document.getElementById('work');
    this.links = Array.from(document.querySelectorAll('#work .project-card a'));
    const headline = this.copy?.querySelector('h1');
    if (headline) {
      this.observer = new IntersectionObserver(([entry]) => {
        this.closest('.hero')?.toggleAttribute(
          'data-ambient-paused',
          !entry?.isIntersecting,
        );
      });
    }

    this.listeners = new AbortController();
    const { signal } = this.listeners;
    this.arrows.forEach((button) => {
      button.hidden = false;
      button.addEventListener('click', this.onArrowClick, { signal });
    });
    this.addEventListener('pointerdown', this.onPointerDown, { signal });
    window.addEventListener('pointermove', this.onPointerMove, { signal });
    window.addEventListener('pointerup', this.onPointerEnd, { signal });
    window.addEventListener('pointercancel', this.onPointerEnd, { signal });
    this.stage.addEventListener('lostpointercapture', this.onPointerEnd, {
      signal,
    });
    this.stage.addEventListener(
      'dragstart',
      (event) => event.preventDefault(),
      { signal },
    );
    this.addEventListener('click', this.onClick, { capture: true, signal });
    this.addEventListener('keydown', this.onKeyDown, { signal });
    this.stage.addEventListener('wheel', this.onWheel, {
      passive: false,
      signal,
    });
    this.motion.addEventListener('change', this.onMotionChange, { signal });

    this.desktop.addEventListener('change', this.onLayout, { signal });
    this.resize = new ResizeObserver(this.onResize);
    window.addEventListener('resize', this.onResize, { signal });
    window.addEventListener('scroll', this.onScroll, { signal, passive: true });
    document
      .querySelector<HTMLAnchorElement>('.site-header a[href="/#about"]')
      ?.addEventListener('click', this.onAboutClick, { signal });
    for (const type of [
      'wheel',
      'pointerdown',
      'keydown',
      'popstate',
      'resize',
    ]) {
      window.addEventListener(type, this.cancelAbout, {
        signal,
        passive: true,
      });
    }
    this.onLayout();
  }

  disconnectedCallback() {
    this.listeners?.abort();
    this.resize?.disconnect();
    this.observer?.disconnect();
    this.cancelAbout();
    this.restoreList();
    cancelAnimationFrame(this.frame);
    clearTimeout(this.captionTimer);
    this.pressTimers.forEach((timer, button) => {
      clearTimeout(timer);
      button.removeAttribute('data-pressed');
    });
    this.pressTimers.clear();
    this.arrows.forEach((button) => {
      button.hidden = true;
    });
    this.frame = 0;
    this.gesture = null;
    this.step = null;
    this.followFocus = false;
    this.suppressClick = false;
    this.removeAttribute('data-moving');
    this.caption?.removeAttribute('data-fading');
    this.live?.removeAttribute('data-fading');
    this.showCaption(this.index);
  }

  private slotFor(index: number) {
    const half = this.cards.length / 2;
    return half - wrap(this.position - index + half, this.cards.length);
  }

  private cancelAbout = () => {
    this.aboutScroll = null;
  };

  // WebKit can jump straight to the fragment across the pinned layer.
  // Drive that navigation in the same frame as the cards and yield to input.
  private onAboutClick = (event: MouseEvent) => {
    const about = document.getElementById('about');
    if (
      !about ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey ||
      this.progress === 1 ||
      !this.hasAttribute('data-morph')
    )
      return;
    event.preventDefault();
    if (location.hash !== '#about') history.pushState(null, '', '#about');
    const margin = Number.parseFloat(getComputedStyle(about).scrollMarginTop);
    this.aboutScroll = {
      from: scrollY,
      distance: about.getBoundingClientRect().top - margin,
      last: performance.now(),
      elapsed: 0,
    };
    this.queueFrame();
  };

  private onResize = () => {
    if (!this.hasAttribute('data-morph')) return;
    this.needsMeasure = true;
    this.queueFrame();
  };

  // Cache resting document coordinates, independent of scroll and fan order.
  // A hovered or focused list link may be lifted when the viewport changes.
  private measureTargets() {
    this.needsMeasure = false;
    const unit = innerWidth / 1920;
    this.targets = this.links.map((link) => {
      const box = link
        .querySelector('[data-vt-media]')!
        .getBoundingClientRect();
      const transform = getComputedStyle(link).transform;
      const lift =
        transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42;
      const width = box.width / unit;
      const height = box.height / unit;
      const scale = Math.max(width / CARD_WIDTH, height / CARD_HEIGHT);
      return {
        x: (box.left + box.width / 2) / unit,
        y: (box.top + scrollY - lift) / unit + height / 2,
        scale,
        side: Math.max(0, (CARD_WIDTH - width / scale) / 2),
        bottom: Math.max(0, CARD_HEIGHT - height / scale),
      };
    });
  }

  private onScroll = () => {
    if (!this.desktop.matches || this.motion.matches) return;
    if (this.progress === 1 && !this.list?.hasAttribute('data-pending')) {
      return;
    }
    this.queueFrame();
  };

  private restoreList() {
    if (!this.list) return;
    this.list.removeAttribute('data-pending');
    this.links.forEach((link) => {
      link.removeAttribute('aria-hidden');
      link.removeAttribute('tabindex');
    });
    this.list.style.removeProperty('opacity');
  }

  private onLayout = () => {
    this.cancelAbout();
    this.gesture = null;
    this.suppressClick = false;
    this.inert = false;
    this.toggleAttribute(
      'data-morph',
      this.desktop.matches && !this.motion.matches,
    );
    this.observer?.disconnect();
    this.resize?.disconnect();
    this.targets = [];
    this.needsMeasure = this.hasAttribute('data-morph');
    if (this.needsMeasure && this.list) {
      this.resize?.observe(this.list);
      for (const link of this.links) this.resize?.observe(link);
    }
    const headline = this.copy?.querySelector('h1');
    if (headline && !this.hasAttribute('data-morph')) {
      this.observer?.observe(headline);
    }
    this.hero?.style.removeProperty('--hero-opacity');
    this.copy?.style.removeProperty('transform');
    this.restoreList();
    for (const card of this.cards) {
      card.removeAttribute('style');
      card.removeAttribute('aria-hidden');
      if (this.desktop.matches && this.motion.matches) {
        card.setAttribute('role', 'button');
      } else {
        card.removeAttribute('role');
      }
      card.removeAttribute('data-vt-slug');
      card.querySelector('.media-frame')?.removeAttribute('data-vt-media');
    }
    this.render();
  };

  private get progress() {
    return this.desktop.matches && !this.motion.matches
      ? clamp(scrollY / ((SCROLL_DISTANCE * innerWidth) / 1920), 0, 1)
      : 0;
  }

  private renderDesktop(p: number) {
    if (this.needsMeasure) this.measureTargets();
    const unit = innerWidth / 1920;
    const e = p < 0.5 ? 4 * p ** 3 : 1 - 4 * (1 - p) ** 3;
    const reveal = clamp(5 * p - 4, 0, 1);
    const morph = !this.motion.matches;
    const showList = !morph || p === 1;
    if (morph) {
      this.closest('.hero')?.toggleAttribute('data-ambient-paused', p >= 0.45);
    }
    const active = document.activeElement;
    // Park focus on the section, never on a disappearing or travelling link.
    if (
      (p > 0 && this.contains(active)) ||
      (!showList && this.list?.contains(active))
    ) {
      this.hero?.focus({ preventScroll: true });
    }
    this.inert = p > 0;
    if (this.list) {
      this.list.toggleAttribute('data-pending', !showList);
      this.list.style.opacity = showList ? '1' : String(reveal);
    }
    this.hero?.style.setProperty(
      '--hero-opacity',
      String(Math.max(0, 1 - p / 0.45)),
    );
    if (this.copy)
      this.copy.style.transform = `translateY(${-40 * p * unit}px)`;

    this.cards.forEach((card, index) => {
      const slot = this.slotFor(index);
      const key = clamp(slot, -3, 3) + 3;
      const a = DESKTOP[Math.floor(key)]!;
      const b = DESKTOP[Math.ceil(key)]!;
      const mix = (axis: 0 | 1 | 2 | 3, end: number) =>
        (a[axis] + (b[axis] - a[axis]) * (key % 1)) * (1 - e) + end * e;
      const target = this.targets[index];
      const x = mix(0, target?.x ?? 0);
      const y = mix(1, (target?.y ?? 0) - p * SCROLL_DISTANCE);
      const scale = 1 + ((target?.scale ?? 1) - 1) * e;
      const side = (target?.side ?? 0) * e * unit;
      const bottom = (target?.bottom ?? 0) * e * unit;
      // Keep the visible centre on the path as the bottom is clipped away.
      const tx = (x - CARD_WIDTH / 2) * unit;
      const ty = (y - CARD_HEIGHT / 2) * unit + (bottom * scale) / 2;
      const opacity = mix(3, 1) * (1 - reveal);
      card.style.transform = `translate(${tx}px, ${ty}px) rotate(${mix(2, 0)}deg) scale(${scale})`;
      card.style.opacity = String(opacity);
      card.style.clipPath = p
        ? `inset(0 ${side}px ${bottom}px round ${(20 * unit) / scale}px)`
        : '';
      const layer = String(Math.floor(slot + 3.5) + 1);
      if (card.style.zIndex !== layer) card.style.zIndex = layer;
      const hidden = Math.abs(slot) > 2.5 || !opacity;
      const silent = hidden || p > 0;
      if (silent !== card.hasAttribute('aria-hidden')) {
        if (silent) card.setAttribute('aria-hidden', 'true');
        else card.removeAttribute('aria-hidden');
      }
      card.toggleAttribute('data-fan-offstage', hidden);
      // The list carries the offstage destinations and takes over the rest
      // during travel. Only settled cells join the keyboard tab order.
      const link = this.links[index];
      if (link) {
        const duplicate = morph && p === 0 && !hidden;
        if (duplicate !== link.hasAttribute('aria-hidden')) {
          if (duplicate) link.setAttribute('aria-hidden', 'true');
          else link.removeAttribute('aria-hidden');
        }
        const tab = showList ? 0 : -1;
        if (link.tabIndex !== tab) link.tabIndex = tab;
      }
      if (p === 0 && !card.hasAttribute('data-vt-slug')) {
        card.dataset.vtSlug = card.pathname.split('/')[2]!;
        card.querySelector('.media-frame')?.setAttribute('data-vt-media', '');
      } else if (p > 0 && card.hasAttribute('data-vt-slug')) {
        card.removeAttribute('data-vt-slug');
        card.querySelector('.media-frame')?.removeAttribute('data-vt-media');
      }
    });
    if (
      this.hero &&
      document.activeElement === this.hero &&
      (p === 0 || p === 1)
    ) {
      const target =
        p === 0 ? this.cards[this.index] : this.list?.querySelector('a');
      target?.focus({ preventScroll: true });
    }
  }

  private render() {
    if (this.desktop.matches) this.renderDesktop(this.progress);
    else this.renderPhone();

    const index = wrap(Math.round(this.position), this.cards.length);
    if (index === this.index) return;
    this.index = index;
    this.dataset.index = String(index);
    this.cards.forEach((card, cardIndex) => {
      card.tabIndex = cardIndex === index ? 0 : -1;
      this.dots[cardIndex]?.toggleAttribute('data-active', cardIndex === index);
    });
    if (
      (this.followFocus || this.desktop.matches) &&
      this.stage?.contains(document.activeElement)
    ) {
      this.cards[index]?.focus({ preventScroll: true });
    }
    this.fadeCaption();
  }

  private renderPhone() {
    const slots = this.cards.map((card, index) => ({
      card,
      slot: this.slotFor(index),
    }));
    // Back-to-front, with the lower card winning ties.
    slots.sort(
      (a, b) => Math.abs(b.slot) - Math.abs(a.slot) || a.slot - b.slot,
    );
    slots.forEach(({ card, slot }, layer) => {
      const key = clamp(slot, -3, 3) + 3;
      const from = KEYFRAMES[Math.floor(key)]!;
      const to = KEYFRAMES[Math.ceil(key)]!;
      const mix = (axis: 0 | 1 | 2 | 3) =>
        from[axis] + (to[axis] - from[axis]) * (key % 1);
      card.style.setProperty('--fan-x', `${mix(0)}px`);
      card.style.setProperty('--fan-y', `${mix(1)}px`);
      card.style.setProperty('--fan-angle', `${mix(2)}deg`);
      const opacity = mix(3);
      card.style.setProperty('--fan-opacity', String(opacity));
      card.style.setProperty('--fan-layer', String(layer + 1));
      card.style.setProperty('--fan-hit', opacity === 0 ? 'none' : 'auto');
      card.toggleAttribute('data-fan-offstage', opacity === 0);
    });
  }

  private showCaption(index: number) {
    const card = this.cards[index];
    if (!this.caption || !card) return;
    this.caption.setAttribute('href', card.getAttribute('href')!);
    this.caption.querySelector('[data-fan-title]')!.textContent =
      card.dataset.title!;
    this.caption.querySelector('[data-fan-label]')!.textContent =
      card.dataset.label!;
    if (this.live)
      this.live.querySelector('span')!.textContent = card.dataset.title!;
    this.captionIndex = index;
  }

  private fadeCaption() {
    clearTimeout(this.captionTimer);
    if (this.motion.matches) {
      this.showCaption(this.index);
      this.caption?.removeAttribute('data-fading');
      this.live?.removeAttribute('data-fading');
      return;
    }
    this.caption?.toggleAttribute(
      'data-fading',
      this.index !== this.captionIndex,
    );
    this.live?.toggleAttribute('data-fading', this.index !== this.captionIndex);
    if (this.index === this.captionIndex) return;
    this.captionTimer = window.setTimeout(() => {
      this.showCaption(this.index);
      this.caption?.removeAttribute('data-fading');
      this.live?.removeAttribute('data-fading');
    }, CAPTION_FADE);
  }

  private queueFrame() {
    if (!this.frame) this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.frame = 0;
    if (this.aboutScroll) {
      const { from, distance, last } = this.aboutScroll;
      // A slow first paint must not consume the entire scroll in one frame.
      this.aboutScroll.elapsed += clamp(now - last, 0, STEP_DURATION / 5);
      this.aboutScroll.last = now;
      const t = Math.min(this.aboutScroll.elapsed / STEP_DURATION, 1);
      const ease = t * t * (3 - 2 * t);
      window.scrollTo({ top: from + distance * ease, behavior: 'instant' });
      if (t < 1) this.queueFrame();
      else {
        this.cancelAbout();
        const about = document.getElementById('about');
        if (about) {
          about.tabIndex = -1;
          about.focus({ preventScroll: true });
        }
      }
    }
    if (this.step && this.progress > 0) {
      this.step.from = this.position;
      this.step.since = now;
    } else if (this.step) {
      const { from, to, since } = this.step;
      const elapsed = clamp((now - since) / STEP_DURATION, 0, 1);
      this.position = from + (to - from) * (1 - (1 - elapsed) ** 3);
      if (elapsed === 1) this.step = null;
      else this.queueFrame();
    }

    this.render();
    this.toggleAttribute(
      'data-moving',
      this.step !== null || this.gesture?.axis === 'horizontal',
    );
  };

  private moveTo(target: number, followFocus = false) {
    this.followFocus = followFocus;
    if (this.motion.matches || Math.abs(this.position - target) < 0.001) {
      this.position = target;
      this.step = null;
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.render();
      this.removeAttribute('data-moving');
      return;
    }
    this.step = { from: this.position, to: target, since: performance.now() };
    this.setAttribute('data-moving', '');
    this.queueFrame();
  }

  private onMotionChange = () => {
    if (this.desktop.matches) this.onLayout();
    if (!this.motion.matches) return;
    if (this.step) this.moveTo(this.step.to, this.followFocus);
    this.fadeCaption();
  };

  private onPointerDown = (event: PointerEvent) => {
    if (this.desktop.matches) return;
    if (event.button !== 0 || !event.isPrimary || this.gesture) return;
    this.suppressClick = false;
    if (!this.stage?.contains(event.target as Node)) return;
    this.gesture = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      axis: 'pending',
      start: this.position,
      anchor: Math.round(this.position),
      displacement: 0,
      samples: [{ x: event.clientX, time: event.timeStamp }],
    };
  };

  private onPointerMove = (event: PointerEvent) => {
    const gesture = this.gesture;
    if (
      !gesture ||
      event.pointerId !== gesture.id ||
      gesture.axis === 'vertical'
    )
      return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (gesture.axis === 'pending') {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < AXIS_THRESHOLD) return;
      gesture.axis = Math.abs(dx) > Math.abs(dy) ? 'horizontal' : 'vertical';
      this.suppressClick = true;
      if (gesture.axis === 'vertical') return;
      gesture.start = this.position;
      gesture.anchor = Math.round(this.position);
      this.step = null;
      this.followFocus = false;
      this.stage?.setPointerCapture(event.pointerId);
      this.setAttribute('data-moving', '');
    }
    gesture.samples = gesture.samples.filter(
      ({ time }) => event.timeStamp - time <= VELOCITY_WINDOW,
    );
    gesture.samples.push({ x: event.clientX, time: event.timeStamp });
    gesture.displacement = dx;
    this.position = gesture.start + clamp(dx / SLOT_DISTANCE, -1, 1);
    this.queueFrame();
  };

  private onPointerEnd = (event: PointerEvent) => {
    const gesture = this.gesture;
    if (!gesture || event.pointerId !== gesture.id) return;
    // Touch starts with implicit capture on the link. Moving capture to the
    // stage first emits lostpointercapture from that link.
    if (event.type === 'lostpointercapture' && event.target !== this.stage)
      return;
    this.gesture = null;
    const cancelled = event.type !== 'pointerup';
    if (cancelled) this.suppressClick = true;
    if (gesture.axis !== 'horizontal') return;

    const recent = gesture.samples.find(
      ({ time }) => event.timeStamp - time <= VELOCITY_WINDOW,
    );
    const speed = recent
      ? Math.abs(event.clientX - recent.x) /
        Math.max(1, event.timeStamp - recent.time)
      : 0;
    const advances =
      !cancelled &&
      (Math.abs(gesture.displacement) > RELEASE_DISTANCE ||
        speed > RELEASE_SPEED);
    this.moveTo(
      gesture.anchor + (advances ? Math.sign(gesture.displacement) : 0),
    );
  };

  private onClick = (event: MouseEvent) => {
    if (this.progress > 0) {
      event.preventDefault();
      return;
    }
    const card = (event.target as Element).closest<HTMLAnchorElement>(
      '[data-fan-card]',
    );
    // A keyboard-generated click is independent of the last pointer gesture.
    if (this.suppressClick && event.detail !== 0) {
      this.suppressClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (!card) return;
    const index = this.cards.indexOf(card);
    if (index === this.index) return;
    event.preventDefault();
    const target = this.position + this.slotFor(index);
    this.moveTo(target, this.stage?.contains(document.activeElement));
  };

  private onArrowClick = (event: MouseEvent) => {
    if (this.progress > 0) return;
    const button = event.currentTarget as HTMLButtonElement;
    const delta = Number(button.dataset.fanStep);
    if (!delta || this.gesture?.axis === 'horizontal') return;
    clearTimeout(this.pressTimers.get(button));
    if (!this.motion.matches) {
      button.setAttribute('data-pressed', '');
      this.pressTimers.set(
        button,
        window.setTimeout(() => {
          button.removeAttribute('data-pressed');
          this.pressTimers.delete(button);
        }, PRESS_DURATION),
      );
    }
    this.moveTo((this.step?.to ?? Math.round(this.position)) + delta, false);
  };

  private onKeyDown = (event: KeyboardEvent) => {
    if (this.progress > 0) return;
    if (this.desktop.matches) {
      if (
        this.motion.matches &&
        event.key === ' ' &&
        this.stage?.contains(event.target as Node)
      ) {
        event.preventDefault();
        this.cards[this.index]?.click();
        return;
      }
      if (
        event.key === 'Tab' &&
        !event.shiftKey &&
        event.target === this.arrows[1] &&
        this.list?.hasAttribute('data-pending')
      ) {
        event.preventDefault();
        this.hero?.focus({ preventScroll: true });
        window.scrollTo({
          top: Math.ceil((SCROLL_DISTANCE * innerWidth) / 1920),
          behavior: 'instant',
        });
        return;
      }
      if (
        event.key === 'ArrowUp' ||
        event.key === 'ArrowDown' ||
        (event.key === 'Enter' && event.target instanceof HTMLButtonElement)
      )
        return;
    } else if (!this.stage?.contains(event.target as Node)) return;
    const delta = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[
      event.key
    ];
    if (this.gesture?.axis === 'horizontal') return;
    if (delta) {
      event.preventDefault();
      this.moveTo((this.step?.to ?? Math.round(this.position)) + delta, true);
    } else if (
      event.key === 'Enter' &&
      event.target !== this.cards[this.index]
    ) {
      event.preventDefault();
      this.cards[this.index]?.click();
    }
  };

  private onWheel = (event: WheelEvent) => {
    if (
      this.progress > 0 ||
      event.ctrlKey ||
      Math.abs(event.deltaX) <= Math.abs(event.deltaY)
    )
      return;
    event.preventDefault();
    const fresh = event.timeStamp - this.wheelTime > WHEEL_IDLE;
    this.wheelTime = event.timeStamp;
    if (fresh && this.gesture?.axis !== 'horizontal') {
      this.moveTo(
        Math.round(this.position) +
          (this.desktop.matches ? 1 : -1) * Math.sign(event.deltaX),
      );
    }
  };
}

if (!customElements.get('work-fan')) customElements.define('work-fan', WorkFan);
