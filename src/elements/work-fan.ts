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
    this.stage.addEventListener('keydown', this.onKeyDown, { signal });
    this.stage.addEventListener('wheel', this.onWheel, {
      passive: false,
      signal,
    });
    this.motion.addEventListener('change', this.onMotionChange, { signal });

    // The server already paints position zero. Reapply a pose only if this
    // instance is reconnecting after an interaction.
    if (this.position !== 0) this.render();
  }

  disconnectedCallback() {
    this.listeners?.abort();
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
    delete this.dataset.targetIndex;
    this.caption?.removeAttribute('data-fading');
    this.showCaption(this.index);
  }

  private get scrollLocked() {
    return this.hasAttribute('data-scroll-locked');
  }

  private slotFor(index: number) {
    const half = this.cards.length / 2;
    return half - wrap(this.position - index + half, this.cards.length);
  }

  private render() {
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

    const index = wrap(Math.round(this.position), this.cards.length);
    if (index === this.index) return;
    this.index = index;
    this.dataset.index = String(index);
    this.cards.forEach((card, cardIndex) => {
      card.tabIndex = cardIndex === index ? 0 : -1;
      this.dots[cardIndex]?.toggleAttribute('data-active', cardIndex === index);
    });
    if (this.followFocus && this.stage?.contains(document.activeElement)) {
      this.cards[index]?.focus({ preventScroll: true });
    }
    this.fadeCaption();
    this.dispatchEvent(new CustomEvent('fan-change'));
  }

  private showCaption(index: number) {
    const card = this.cards[index];
    if (!this.caption || !card) return;
    this.caption.setAttribute('href', card.getAttribute('href')!);
    this.caption.querySelector('[data-fan-title]')!.textContent =
      card.dataset.title!;
    this.caption.querySelector('[data-fan-label]')!.textContent =
      card.dataset.label!;
    this.captionIndex = index;
  }

  private fadeCaption() {
    clearTimeout(this.captionTimer);
    if (this.motion.matches) {
      this.showCaption(this.index);
      this.caption?.removeAttribute('data-fading');
      return;
    }
    this.caption?.toggleAttribute(
      'data-fading',
      this.index !== this.captionIndex,
    );
    if (this.index === this.captionIndex) return;
    this.captionTimer = window.setTimeout(() => {
      this.showCaption(this.index);
      this.caption?.removeAttribute('data-fading');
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
      if (elapsed === 1) {
        this.step = null;
        delete this.dataset.targetIndex;
      } else {
        this.queueFrame();
      }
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
      delete this.dataset.targetIndex;
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.render();
      this.removeAttribute('data-moving');
      return;
    }
    this.step = { from: this.position, to: target, since: performance.now() };
    this.dataset.targetIndex = String(
      wrap(Math.round(target), this.cards.length),
    );
    this.setAttribute('data-moving', '');
    this.dispatchEvent(new CustomEvent('fan-change'));
    this.queueFrame();
  }

  private onMotionChange = () => {
    if (!this.motion.matches) return;
    if (this.step) this.moveTo(this.step.to, this.followFocus);
    this.fadeCaption();
  };

  private onPointerDown = (event: PointerEvent) => {
    if (
      this.scrollLocked ||
      event.button !== 0 ||
      !event.isPrimary ||
      this.gesture
    )
      return;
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
    if (this.scrollLocked) return;
    const target = this.position + this.slotFor(index);
    this.moveTo(target, this.stage?.contains(document.activeElement));
  };

  private onArrowClick = (event: MouseEvent) => {
    const button = event.currentTarget as HTMLButtonElement;
    const delta = Number(button.dataset.fanStep);
    if (this.scrollLocked || !delta || this.gesture?.axis === 'horizontal')
      return;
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
    if (this.scrollLocked) return;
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
      this.scrollLocked ||
      event.ctrlKey ||
      Math.abs(event.deltaX) <= Math.abs(event.deltaY)
    )
      return;
    event.preventDefault();
    const fresh = event.timeStamp - this.wheelTime > WHEEL_IDLE;
    this.wheelTime = event.timeStamp;
    if (fresh && this.gesture?.axis !== 'horizontal') {
      this.moveTo(Math.round(this.position) - Math.sign(event.deltaX));
    }
  };
}

if (!customElements.get('work-fan')) customElements.define('work-fan', WorkFan);
