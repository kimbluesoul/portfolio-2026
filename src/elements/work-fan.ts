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

// Offsets from the resting card centre, in portrait hero units.
const PORTRAIT = [
  [224, -735],
  [122, -452],
  [21, -170],
  [0, 0],
  [11, 256],
  [43, 469],
  [75, 682],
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
type StagePose = (distance: number) => {
  x: number;
  y: number;
  angle: number;
  width: number;
};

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

export class WorkFan extends HTMLElement {
  private cards: HTMLAnchorElement[] = [];
  private dots: HTMLElement[] = [];
  private arrows: HTMLButtonElement[] = [];
  private stage: HTMLElement | null = null;
  private caption: HTMLAnchorElement | null = null;
  private listeners?: AbortController;
  private motion = matchMedia('(prefers-reduced-motion: reduce)');
  private desktop = matchMedia('(width >= 48rem) and (orientation: landscape)');
  private portrait = matchMedia('(width >= 40rem) and (orientation: portrait)');
  private hero: HTMLElement | null = null;
  private copy: HTMLElement | null = null;
  private live: HTMLElement | null = null;
  private tiltX = 0;
  private tiltY = 0;
  private observer?: IntersectionObserver;
  private position = 0;
  private index = 0;
  private captionIndex = 0;
  private captionTimer = 0;
  private pressTimers = new Map<HTMLButtonElement, number>();
  private frame = 0;
  private wheelTime = -Infinity;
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
    this.portrait.addEventListener('change', this.onLayout, { signal });
    this.onLayout();
  }

  disconnectedCallback() {
    this.listeners?.abort();
    this.observer?.disconnect();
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

  private onLayout = () => {
    this.gesture = null;
    this.suppressClick = false;
    this.tiltX = this.tiltY = 0;
    this.inert = false;
    this.removeAttribute('aria-hidden');
    for (const arrow of this.arrows) arrow.disabled = false;
    this.observer?.disconnect();
    const headline = this.copy?.querySelector('h1');
    if (headline && (!this.desktop.matches || this.motion.matches))
      this.observer?.observe(headline);
    this.hero?.style.removeProperty('--hero-opacity');
    this.cards.forEach((card, index) => {
      card.removeAttribute('style');
      card.removeAttribute('aria-hidden');
      card.tabIndex = index === this.index ? 0 : -1;
      if (this.desktop.matches && this.motion.matches) {
        card.setAttribute('role', 'button');
      } else {
        card.removeAttribute('role');
      }
      card.removeAttribute('data-vt-slug');
      card.querySelector('.media-frame')?.removeAttribute('data-vt-media');
    });
    this.render();
  };

  // The stage supplies the exit for this frame. Keep the selected hero slot
  // intact so reversing the scroll returns to the visitor's selection.
  renderDesktop(h = 0, pose?: StagePose, tx = this.tiltX, ty = this.tiltY) {
    this.tiltX = tx;
    this.tiltY = ty;
    const unit = innerWidth / 1920;
    if (h && this.step) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.position = this.step.to;
      this.step = null;
      this.removeAttribute('data-moving');
      this.render();
    }
    if (!this.motion.matches)
      this.closest('.hero')?.toggleAttribute('data-ambient-paused', h === 1);
    if (h && this.contains(document.activeElement))
      this.hero?.focus({ preventScroll: true });
    const exiting = h > 0;
    if (exiting !== this.hasAttribute('aria-hidden')) {
      if (exiting) this.setAttribute('aria-hidden', 'true');
      else this.removeAttribute('aria-hidden');
      for (const arrow of this.arrows) arrow.disabled = exiting;
    }
    this.inert = h === 1;
    this.hero?.style.setProperty('--hero-opacity', String(1 - h));
    const centre = -this.slotFor(0) * (1 - h);
    const half = this.cards.length / 2;
    this.cards.forEach((card, index) => {
      const slot = half - wrap(centre - index + half, this.cards.length);
      const key = clamp(slot, -3, 3) + 3;
      const a = DESKTOP[Math.floor(key)]!;
      const b = DESKTOP[Math.ceil(key)]!;
      const mix = (axis: 0 | 1 | 2 | 3, end: number, factor = 1) =>
        (a[axis] + (b[axis] - a[axis]) * (key % 1)) * factor * (1 - h) +
        end * h;
      const target = pose?.(slot);
      const x = mix(0, target?.x ?? 0, unit) - (CARD_WIDTH * unit) / 2;
      const y = mix(1, target?.y ?? 0, unit) - (CARD_HEIGHT * unit) / 2;
      const scale = 1 + ((target?.width ?? 0) / (CARD_WIDTH * unit) - 1) * h;
      const opacity = mix(3, 1);
      const near = clamp(1 - Math.abs(slot) / 0.6, 0, 1);
      // Match the stage's perspective after the fan's scale is applied.
      const tilt =
        near && (tx || ty)
          ? ` perspective(${1500 / scale}px) rotateX(${-7 * ty * near}deg) rotateY(${9 * tx * near}deg)`
          : '';
      card.style.transform = `translate(${x}px, ${y}px) rotate(${mix(2, target?.angle ?? 0)}deg) scale(${scale})${tilt}`;
      card.style.opacity = String(opacity);
      const layer = String(Math.floor(slot + 3.5) + 1);
      if (card.style.zIndex !== layer) card.style.zIndex = layer;
      const hidden = Math.abs(slot) > 2.5 || !opacity || h === 1;
      if (hidden) card.setAttribute('aria-hidden', 'true');
      else card.removeAttribute('aria-hidden');
      card.toggleAttribute('data-fan-offstage', hidden);
      const tabIndex = !exiting && index === this.index ? 0 : -1;
      if (card.tabIndex !== tabIndex) card.tabIndex = tabIndex;
      if (h < 1 && !card.hasAttribute('data-vt-slug')) {
        card.dataset.vtSlug = card.pathname.split('/')[2]!;
        card.querySelector('.media-frame')?.setAttribute('data-vt-media', '');
      } else if (h === 1 && card.hasAttribute('data-vt-slug')) {
        card.removeAttribute('data-vt-slug');
        card.querySelector('.media-frame')?.removeAttribute('data-vt-media');
      }
    });
    if (!h && document.activeElement === this.hero)
      this.cards[this.index]?.focus({ preventScroll: true });
  }

  private render() {
    if (this.desktop.matches) this.renderDesktop();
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
      if (this.portrait.matches) {
        const start = PORTRAIT[Math.floor(key)]!;
        const end = PORTRAIT[Math.ceil(key)]!;
        card.style.setProperty(
          '--portrait-x',
          String(start[0] + (end[0] - start[0]) * (key % 1)),
        );
        card.style.setProperty(
          '--portrait-y',
          String(start[1] + (end[1] - start[1]) * (key % 1)),
        );
      }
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
    if (this.step) {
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
    if (this.inert) {
      event.preventDefault();
      return;
    }
    if (this.hasAttribute('aria-hidden')) return;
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
    const button = event.currentTarget as HTMLButtonElement;
    if (button.disabled) return;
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
    if (this.hasAttribute('aria-hidden')) return;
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
      this.hasAttribute('aria-hidden') ||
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
