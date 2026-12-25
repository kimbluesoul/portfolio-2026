import './work-fan';
import './loop-video';
import type { LoopVideoElement } from './loop-video';
import type { WorkFan } from './work-fan';

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - 4 * (1 - t) ** 3);
const HOLD = 0.34;

function settle(raw: number) {
  const i = Math.floor(raw);
  const hold = i < 0 ? 0.04 : HOLD;
  return i + ease(clamp((raw - i - hold) / (1 - hold)));
}

// Catmull-Rom tangents at the thirteen samples give a continuous edge.
function wave(
  width: number,
  height: number,
  y: number,
  amplitude: number,
  time: number,
) {
  const step = width / 12;
  const at = (k: number) =>
    y +
    amplitude *
      (Math.sin(0.75 * k + 1.7 * time) + 0.5 * Math.sin(1.35 * k - 1.1 * time));
  let path = `M0 ${height + 4}L0 ${at(0)}`;
  for (let i = 0; i < 12; i++) {
    const a = at(i),
      b = at(i + 1);
    path += `C${(i + 1 / 3) * step} ${a + (b - at(i - 1)) / 6} ${(i + 2 / 3) * step} ${b - (at(i + 2) - a) / 6} ${(i + 1) * step} ${b}`;
  }
  const heightAt = (x: number) => {
    const k = Math.floor(x / step);
    const t = x / step - k;
    const a = at(k),
      b = at(k + 1);
    return (
      (1 - t) ** 3 * a +
      3 * t * (1 - t) ** 2 * (a + (b - at(k - 1)) / 6) +
      3 * t * t * (1 - t) * (b - (at(k + 2) - a) / 6) +
      t ** 3 * b
    );
  };
  return { heightAt, path: `path("${path}L${width} ${height + 4}Z")` };
}

class WorkStage extends HTMLElement {
  private enabled = matchMedia(
    '(width >= 48rem) and (orientation: landscape) and (scripting: enabled) and (prefers-reduced-motion: no-preference)',
  );
  private snap = matchMedia(
    '(width >= 48rem) and (orientation: landscape) and (scripting: enabled) and (prefers-reduced-motion: no-preference) and (hover: none) and (pointer: coarse)',
  );
  private portrait = matchMedia('(width >= 40rem) and (orientation: portrait)');
  private fine = matchMedia('(hover:hover) and (pointer:fine)');
  private fan = this.querySelector<WorkFan>('work-fan')!;
  private fanStill = this.fan.querySelector<HTMLSourceElement>(
    'source[media="(width >= 48rem) and (orientation: landscape)"][type="image/avif"]',
  )!;
  private pin = this.querySelector<HTMLElement>('.pin')!;
  private work = this.querySelector<HTMLElement>('#work')!;
  private about = this.querySelector<HTMLElement>('.about-wave')!;
  private index = this.querySelector('nav')!;
  private works = [...this.querySelectorAll('article')].map((article) => ({
    article,
    panel: article.querySelector<HTMLElement>('.panel')!,
    card: article.querySelector<LoopVideoElement>('.media')!,
    placeholder: article.querySelector('source[data-placeholder]'),
    still: article.querySelector<HTMLSourceElement>('source[sizes]')!,
    letters: article.querySelectorAll<HTMLElement>('.letter'),
    link: article.querySelector('a')!,
    item: this.index.querySelector<HTMLAnchorElement>(
      `[href="#${article.id}"]`,
    )!,
  }));
  private header = document.querySelector<HTMLElement>('.site-header')!;
  private aboutSection = document.querySelector<HTMLElement>('#about')!;
  private footer = document.querySelector<HTMLElement>('#contact')!;
  private wasPinned?: boolean;
  private wasPortrait = false;
  private section = '';
  private logoY = 0;
  private logoX = 0;
  private actionX = 0;
  private actionY = 0;
  private openingWork = false;
  private reloadPosition: number | null = null;
  private travel: { from: number; to: number; since: number } | null = null;
  private ready = document.readyState === 'complete';
  private reduce = matchMedia('(prefers-reduced-motion: reduce)');
  private get still() {
    return (
      this.reduce.matches ||
      (navigator as Navigator & { connection?: { saveData?: boolean } })
        .connection?.saveData
    );
  }
  private listeners?: AbortController;
  private frame = 0;
  private last = 0;
  private pos = -1;
  private velocity = 0;
  private layoutHeight = 0;
  private paintHeight = 0;
  private width = 0;
  private unit = 0;
  private cardWidth = 0;
  private progress = 0;
  private tx = 0;
  private ty = 0;
  private mx = 0;
  private my = 0;

  connectedCallback() {
    this.listeners = new AbortController();
    const { signal } = this.listeners;
    this.enabled.addEventListener('change', this.layout, { signal });
    this.snap.addEventListener('change', this.cancel, { signal });
    this.portrait.addEventListener('change', this.layout, { signal });
    this.fine.addEventListener('change', this.layout, { signal });
    window.addEventListener('resize', this.resize, { signal });
    window.addEventListener(
      'load',
      () => {
        this.ready = true;
        this.layout();
      },
      { signal, once: true },
    );
    window.addEventListener('pagehide', this.remember, { signal });
    // Some reloads snapshot the history entry before pagehide.
    window.addEventListener(
      'scrollend',
      () => {
        if (this.ready && !this.travel) this.remember();
      },
      { signal },
    );
    window.addEventListener('popstate', this.restore, { signal });
    window.addEventListener('hashchange', this.restore, { signal });
    window.addEventListener('click', this.handleClick, { signal });
    this.addEventListener(
      'mousedown',
      (event) => {
        if (event.button || !this.enabled.matches) return;
        const link = (event.target as Element).closest('a[tabindex="-1"]');
        if (link?.closest('#work article, work-fan[aria-hidden="true"]'))
          event.preventDefault();
      },
      { signal },
    );
    window.addEventListener('keydown', this.key, { signal });
    window.addEventListener('pointerdown', this.cancel, { signal });
    window.addEventListener('touchstart', this.cancel, {
      signal,
      passive: true,
    });
    window.addEventListener('wheel', this.cancel, { signal, passive: true });
    this.reduce.addEventListener('change', this.layout, { signal });
    window.addEventListener(
      'pageshow',
      (event) => {
        if (event.persisted) {
          this.openingWork = false;
          this.reloadPosition = null;
          this.restore();
        } else if (this.reloadPosition !== null) {
          requestAnimationFrame(this.finishReload);
        }
      },
      { signal },
    );
    window.addEventListener('scroll', this.queue, { signal, passive: true });
    window.addEventListener('pointermove', this.pointer, {
      signal,
      passive: true,
    });
    this.querySelector('[data-preview]')?.removeAttribute('data-preview');
    delete document.documentElement.dataset.stageStart;
    this.layout();
  }

  disconnectedCallback() {
    this.listeners?.abort();
    this.reloadPosition = null;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private tone(slug?: string) {
    if (this.header.dataset.stageTone === slug) return;
    if (slug === undefined) delete this.header.dataset.stageTone;
    else this.header.dataset.stageTone = slug;
  }

  private blocks() {
    const work = this.works.find(({ article }) => {
      const { top, bottom } = article.getBoundingClientRect();
      return top <= this.logoY && bottom > this.logoY;
    });
    this.tone(work?.article.dataset.stageTone);
    this.section =
      work?.article.id ??
      (this.aboutSection.parentElement!.getBoundingClientRect().top <=
      this.logoY
        ? 'about'
        : '');
    this.rememberFooter();
    this.header.toggleAttribute(
      'data-about',
      this.portrait.matches && this.section === 'about',
    );
  }

  private rememberFooter() {
    if (this.section !== 'about') return;
    const { top, bottom } = this.footer.getBoundingClientRect();
    // A tall viewport can reach the scroll limit at the About anchor.
    // In that case About remains the destination even with the footer in view.
    if (
      bottom <= innerHeight + 1 &&
      top < innerHeight &&
      (location.hash !== '#about' || top < innerHeight / 2)
    )
      this.section = 'contact';
  }

  private sectionTop(id: string) {
    if (id === 'about' && this.portrait.matches) {
      // Align the wrapper itself. WebKit can truncate a fractional scroll
      // target and leave the last pixel of HUIFA under the sticky header.
      return Math.ceil(
        scrollY + this.aboutSection.parentElement!.getBoundingClientRect().top,
      );
    }
    const section = document.getElementById(id)!;
    return (
      scrollY +
      section.getBoundingClientRect().top -
      parseFloat(getComputedStyle(section).scrollMarginTop)
    );
  }

  private destination(hash: string) {
    if (hash === '#work') return 0;
    return this.works.findIndex(({ article }) => '#' + article.id === hash);
  }

  private hold(index: number) {
    return (index + 1 + HOLD / 2) * this.step;
  }

  private restore = () => {
    if (!this.enabled.matches) return;
    const index = this.destination(location.hash);
    const saved = history.state?.stageScroll;
    if (typeof saved === 'number') this.place(saved);
    else if (index >= 0) this.place(this.hold(index));
    else this.draw(performance.now(), true);
  };

  private restoreInitial() {
    const saved = history.state?.stageScroll;
    const navigation = performance.getEntriesByType('navigation')[0] as
      PerformanceNavigationTiming | undefined;
    if (
      navigation?.type === 'reload' &&
      this.snap.matches &&
      typeof saved === 'number' &&
      saved > (this.works.length + HOLD) * this.step + this.paintHeight
    ) {
      this.reloadPosition = saved;
    }
    this.restore();
  }

  private finishReload = () => {
    // WebKit can snap back to the About edge between the initial placement
    // and load. Correct it once after pageshow, unless input has cancelled it.
    const top = this.reloadPosition;
    this.reloadPosition = null;
    if (
      top !== null &&
      this.snap.matches &&
      Math.abs(scrollY - this.limit(top)) > 1
    )
      this.place(top);
  };

  private remember = () => {
    if (
      !this.enabled.matches ||
      this.openingWork ||
      this.reloadPosition !== null
    )
      return;
    const raw = scrollY / this.step - 1;
    const work = this.works[Math.round(settle(raw))];
    this.savePosition(scrollY, work?.article.id ?? '');
  };

  private savePosition(top: number, id: string) {
    if (history.state?.stageScroll === top && history.state.stageWork === id)
      return;
    history.replaceState(
      { ...history.state, stageScroll: top, stageWork: id },
      '',
    );
  }

  private rememberOpening(anchor: HTMLAnchorElement) {
    const index = this.works.findIndex(({ link }) => link === anchor);
    const fanCard =
      this.fan.contains(anchor) && anchor.hasAttribute('data-fan-card');
    if (index < 0 && !fanCard) return;
    if (fanCard && !this.fan.hasAttribute('aria-hidden')) {
      this.remember();
      return;
    }
    const work =
      index < 0
        ? this.works.findIndex(({ link }) => link.pathname === anchor.pathname)
        : index;
    if (work < 0) return;
    const article = this.works[work]!.article;
    const raw = scrollY / this.step - 1;
    const standing =
      article.hasAttribute('data-standing') && settle(raw) === work;
    this.savePosition(standing ? scrollY : this.hold(work), article.id);
    // Navigation can deliver scrollend and pagehide before the next page loads.
    this.openingWork = true;
  }

  private limit(top: number) {
    return Math.max(
      0,
      Math.min(top, document.documentElement.scrollHeight - innerHeight),
    );
  }

  private place(top: number) {
    window.scrollTo({ top: this.limit(top), behavior: 'instant' });
    if (this.enabled.matches) this.draw(performance.now(), true);
    else this.blocks();
  }

  private cancel = () => {
    this.travel = null;
    this.reloadPosition = null;
  };

  private handleClick = (event: MouseEvent) => {
    if (
      (!this.enabled.matches && !this.portrait.matches) ||
      event.defaultPrevented ||
      event.button ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const anchor = (event.target as Element).closest('a');
    if (!anchor || anchor.origin !== location.origin || anchor.target) return;
    if (anchor.pathname !== '/') {
      if (this.enabled.matches && anchor.pathname.startsWith('/work/'))
        this.rememberOpening(anchor);
      return;
    }
    const hash = anchor.hash;
    if (!this.enabled.matches) {
      if (hash !== '#about') return;
      event.preventDefault();
      if (location.hash !== hash) history.pushState(null, '', hash);
      this.place(this.sectionTop('about'));
      this.header.dataset.scrolled = '';
      this.aboutSection.tabIndex = -1;
      this.aboutSection.focus({ preventScroll: true });
      return;
    }
    const k = this.destination(hash);
    const top = !hash || hash === '#top' || hash === '#main-content';
    const section = document.getElementById(hash.slice(1));
    if (k < 0 && !top && !section) return;
    event.preventDefault();
    this.cancel();
    this.remember();
    if (location.hash !== hash) history.pushState(null, '', hash || '/');
    const to = this.limit(
      k >= 0 ? this.hold(k) : top ? 0 : this.sectionTop(section!.id),
    );
    if (
      this.index.contains(anchor) &&
      Math.abs(Math.round(this.pos) - k) === 1
    ) {
      if (this.snap.matches) window.scrollTo({ top: to, behavior: 'smooth' });
      else {
        this.travel = { from: scrollY, to, since: performance.now() };
        this.queue();
      }
      return;
    }
    const jump = () => {
      this.place(to);
      const focus = this.works[k]?.link ?? section;
      if (focus) {
        if (k < 0) focus.tabIndex = -1;
        focus.focus({ preventScroll: true });
      }
    };
    if (!document.startViewTransition || Math.abs(scrollY - to) <= this.step)
      return jump();
    const root = document.documentElement;
    root.dataset.stageJump = '';
    const done = () => delete root.dataset.stageJump;
    document.startViewTransition(jump).finished.then(done, done);
  };

  private key = (event: KeyboardEvent) => {
    this.cancel();
    if (
      !this.enabled.matches ||
      event.key !== 'Tab' ||
      event.shiftKey ||
      event.target !== this.fan.querySelector('.fan-arrow--next')
    )
      return;
    event.preventDefault();
    this.place(this.hold(0));
    this.works[0]!.link.focus({ preventScroll: true });
  };

  private resize = () => {
    // Safari can resize the visible viewport without changing stage geometry.
    if (
      this.wasPinned &&
      this.enabled.matches &&
      this.pin.clientWidth === this.width &&
      this.pin.getBoundingClientRect().height === this.paintHeight &&
      this.work.getBoundingClientRect().height === this.layoutHeight
    )
      return;
    this.layout();
  };

  private layout = () => {
    this.travel = null;
    const logo = this.header
      .querySelector('.brand svg')!
      .getBoundingClientRect();
    this.logoY = logo.top + logo.height / 2;
    this.logoX = logo.left + logo.width / 2;

    const pinned = this.enabled.matches;
    const portrait = this.portrait.matches;
    // CSS has already reflowed at resize. Use the section recorded in
    // the previous layout, before reading any of the new geometry.
    const switching =
      this.wasPinned !== undefined && this.wasPortrait !== portrait;
    const section = this.section;
    this.wasPinned = pinned;
    this.wasPortrait = portrait;
    if (switching && !pinned && history.state?.stageScroll != null) {
      const state = { ...history.state };
      delete state.stageScroll;
      delete state.stageWork;
      history.replaceState(state, '');
    }

    const previousHeight = this.layoutHeight;
    this.layoutHeight = this.work.getBoundingClientRect().height;
    this.paintHeight = this.pin.getBoundingClientRect().height;
    this.width = this.pin.clientWidth;
    this.unit = Math.min(innerWidth / 1920, this.layoutHeight / 1000);
    this.tx = this.ty = this.mx = this.my = 0;
    if (pinned) {
      this.header.removeAttribute('data-about');
      const action =
        this.works[0]!.article.querySelector(
          '.action',
        )!.getBoundingClientRect();
      const pin = this.pin.getBoundingClientRect();
      this.actionX = action.left - pin.left + action.width / 2;
      this.actionY = action.top - pin.top + action.height / 2;
      const width = getComputedStyle(this.works[0]!.card).width;
      this.cardWidth = parseFloat(width);
      for (const { still } of this.works) still.sizes = width;
      if (this.fanStill.srcset === this.works[0]!.still.srcset)
        this.fanStill.sizes = width;
      if (switching) {
        const index = this.destination('#' + section);
        this.place(
          index >= 0
            ? this.hold(index)
            : section
              ? this.sectionTop(section)
              : 0,
        );
      } else if (!previousHeight) this.restoreInitial();
      else if (
        previousHeight !== this.layoutHeight &&
        this.progress > 0.04 &&
        this.progress <= this.works.length + HOLD
      )
        this.place(this.progress * this.step);
      else this.draw(performance.now(), true);
    } else {
      this.progress = 0;
      for (const { article, panel, letters, card, item, still, link } of this
        .works) {
        still.sizes = 'auto, min(1000px, 100vw - 48px)';
        if (this.ready) card.setStageMode(this.still ? 'idle' : 'block');
        article.inert = false;
        article.removeAttribute('data-standing');
        article.removeAttribute('data-action-owner');
        link.removeAttribute('tabindex');
        article.style.visibility = '';
        panel.style.clipPath = '';
        card.style.transform = card.style.visibility = '';
        letters.forEach((letter) => (letter.style.transform = ''));
        item.removeAttribute('aria-current');
        item.className = 'label';
      }
      this.index.style.visibility = this.about.style.visibility = '';
      this.index.inert = false;
      delete this.index.dataset.stageTone;
      this.about.style.clipPath = '';
      if (switching) this.place(section ? this.sectionTop(section) : 0);
      else this.blocks();
    }
  };

  private pointer = (event: PointerEvent) => {
    if (
      !this.enabled.matches ||
      !this.fine.matches ||
      event.pointerType === 'touch'
    )
      return;
    this.mx = 2 * clamp(event.clientX / this.width) - 1;
    this.my = 2 * clamp(event.clientY / this.layoutHeight) - 1;
    this.queue();
  };

  private queue = () => {
    if (!this.frame) this.frame = requestAnimationFrame(this.tick);
  };

  private tick = (now: number) => {
    this.frame = 0;
    if (
      this.wasPinned !== this.enabled.matches ||
      this.wasPortrait !== this.portrait.matches
    )
      return this.layout();
    if (!this.enabled.matches) return this.blocks();
    if (this.travel) {
      const { from, to, since } = this.travel;
      const t = clamp((now - since) / 800);
      this.place(from + (to - from) * t);
      if (t < 1) this.queue();
      else this.cancel();
    } else this.draw(now);
  };

  private pose = (d: number) => {
    const width = this.cardWidth;
    const half = (width * 384) / 1520;
    const centre = this.layoutHeight * 0.585;
    const gap =
      d > 0
        ? half + this.layoutHeight / 2 + 120 * this.unit
        : centre + half + 0.16 * width;
    return {
      x: this.width / 2 + (d > 0 ? -24 : 26) * this.unit * Math.abs(d),
      y: centre + d * gap,
      angle: -13 * d,
      width,
    };
  };

  private get step() {
    return 1.15 * this.layoutHeight;
  }

  private draw(now: number, snap = false) {
    this.progress = scrollY / this.step;
    const raw = Math.max(
      -1,
      Math.min(this.works.length - 1, this.progress - 1),
    );
    const target = settle(raw);
    const before = this.pos;
    const frames = this.last ? Math.max(0.01, (now - this.last) / 16.67) : 1;
    this.last = now;
    this.pos += (target - this.pos) * (1 - 0.84 ** frames);
    if (
      snap ||
      scrollY >= (this.works.length + HOLD) * this.step ||
      Math.abs(target - this.pos) < 0.0004
    )
      this.pos = target;
    this.velocity = snap
      ? 0
      : this.velocity +
        (Math.abs(this.pos - before) / frames - this.velocity) *
          (1 - 0.8 ** frames);
    const follow = (from: number, to: number) =>
      Math.abs(from - to) < 0.001 ? to : to + (from - to) * 0.92 ** frames;
    this.tx = follow(this.tx, this.mx);
    this.ty = follow(this.ty, this.my);
    const i = Math.floor(this.pos);
    const f = this.pos - i;
    const s = this.unit;
    const h = ease(clamp(this.pos + 1));
    // Upgrade the 760px hero image only as it grows into the first card.
    const first = this.works[0]!.still;
    if (h > 0 && h < 1 && this.fanStill.srcset !== first.srcset) {
      this.fanStill.sizes = first.sizes;
      this.fanStill.srcset = first.srcset;
    }
    if (snap || before < 0 || this.pos < 0)
      this.fan.renderDesktop(h, this.pose, this.tx, this.ty);
    const cover = scrollY - (this.works.length + HOLD) * this.step;
    // scrollY may round the fractional end of the pin to a whole pixel.
    const visible = cover < this.paintHeight - 0.5;
    const covering = cover > 0 && visible;
    const amplitude =
      Math.sin(Math.PI * f) * s * (26 + Math.min(80, 2600 * this.velocity));
    const edge = this.paintHeight * (1 - f) + 1.6 * amplitude * (1 - 2 * f);
    const time = now / 1000;
    this.about.style.visibility = covering ? 'visible' : '';
    const aboutWave = covering
      ? wave(
          this.width,
          this.paintHeight,
          this.paintHeight - cover - 1.6 * 26 * s,
          26 * s,
          time,
        )
      : null;
    this.about.style.clipPath = aboutWave?.path ?? '';
    const incomingWave = f
      ? wave(this.width, this.paintHeight, edge, amplitude, time)
      : null;
    const behind =
      incomingWave && incomingWave.heightAt(this.logoX) <= this.logoY
        ? i + 1
        : i;
    const actionOwner =
      incomingWave && incomingWave.heightAt(this.actionX) <= this.actionY
        ? i + 1
        : i;
    this.tone(
      !visible
        ? undefined
        : aboutWave && aboutWave.heightAt(this.logoX) <= this.logoY
          ? ''
          : (this.works[behind]?.article.dataset.stageTone ?? ''),
    );
    const current = Math.round(this.pos);
    this.section =
      cover >= 0 ? 'about' : (this.works[current]?.article.id ?? '');
    this.rememberFooter();
    this.index.inert = cover > 0;
    this.index.style.visibility = current >= 0 && visible ? 'visible' : '';
    this.index.dataset.stageTone =
      this.works[current]?.article.dataset.stageTone ?? '';
    this.works.forEach(
      ({ article, panel, card, letters, item, placeholder, link }, k) => {
        if (this.ready) {
          const play =
            k === target && Math.abs(target - this.pos) < 0.002 && cover <= 0;
          const load = visible && (k === current || k === current + 1);
          card.setStageMode(
            this.still ? 'idle' : play ? 'play' : load ? 'load' : 'idle',
          );
        }
        const show = visible && (k === i || (k === i + 1 && f > 0));
        if (
          placeholder?.isConnected &&
          (show || (this.ready && visible && k === current + 1))
        )
          placeholder.remove();
        article.style.visibility = show ? 'visible' : '';
        article.inert = !show;
        const standing = show && f === 0 && cover <= 0;
        article.toggleAttribute('data-standing', standing);
        article.toggleAttribute('data-action-owner', show && k === actionOwner);
        const moving = show && !standing;
        if (moving) {
          if (link.tabIndex !== -1) link.tabIndex = -1;
          if (document.activeElement === link) link.blur();
        } else if (link.hasAttribute('tabindex'))
          link.removeAttribute('tabindex');
        if ((current === k) !== item.hasAttribute('aria-current')) {
          item.className = current === k ? 'fan-title' : 'label';
          if (current === k) item.setAttribute('aria-current', 'true');
          else item.removeAttribute('aria-current');
        }
        if (!show) {
          panel.style.clipPath = '';
          return;
        }
        const incoming = k !== i;
        panel.style.clipPath = incoming ? incomingWave!.path : '';
        const d = k - this.pos;
        const near = clamp(1 - Math.abs(d) / 0.6);
        letters.forEach((letter, j) => {
          const rise = incoming
            ? 170 * (1 - ease(clamp((f - 0.25 - 0.035 * j) / 0.5)))
            : -90 * f;
          letter.style.transform = `translate(${-10 * this.tx * near}px,${rise * s - 6 * this.ty * near}px)`;
        });
        card.style.visibility = this.pos < 0 ? 'hidden' : '';
        const pose = this.pose(d);
        card.style.transform = `translate(${pose.x - this.width / 2}px,${pose.y - this.layoutHeight * 0.585}px) rotate(${pose.angle}deg) perspective(1500px) rotateX(${-7 * this.ty * near}deg) rotateY(${9 * this.tx * near}deg)`;
      },
    );
    if (
      this.pos !== target ||
      f ||
      covering ||
      this.tx !== this.mx ||
      this.ty !== this.my
    )
      this.queue();
    else this.last = 0;
  }
}

if (!customElements.get('work-stage'))
  customElements.define('work-stage', WorkStage);
