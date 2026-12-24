import './work-fan';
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
  return `path("${path}L${width} ${height + 4}Z")`;
}

class WorkStage extends HTMLElement {
  private enabled = matchMedia(
    '(width >= 48rem) and (scripting: enabled) and (prefers-reduced-motion: no-preference)',
  );
  private fine = matchMedia('(hover:hover) and (pointer:fine)');
  private fan = this.querySelector<WorkFan>('work-fan')!;
  private pin = this.querySelector<HTMLElement>('.pin')!;
  private about = this.querySelector<HTMLElement>('.about-wave')!;
  private index = this.querySelector('nav')!;
  private works = [...this.querySelectorAll('article')].map((article) => ({
    article,
    panel: article.querySelector<HTMLElement>('.panel')!,
    card: article.querySelector<HTMLElement>('.media')!,
    letters: article.querySelectorAll<HTMLElement>('.letter'),
    link: article.querySelector('a')!,
    item: this.index.querySelector<HTMLAnchorElement>(
      `[href="#${article.id}"]`,
    )!,
  }));
  private listeners?: AbortController;
  private frame = 0;
  private last = 0;
  private pos = -1;
  private velocity = 0;
  private height = 0;
  private width = 0;
  private unit = 0;
  private tx = 0;
  private ty = 0;
  private mx = 0;
  private my = 0;

  connectedCallback() {
    this.listeners = new AbortController();
    const { signal } = this.listeners;
    this.enabled.addEventListener('change', this.layout, { signal });
    window.addEventListener('resize', this.layout, { signal });
    window.addEventListener('pageshow', this.layout, { signal });
    window.addEventListener('pagereveal', this.layout, { signal });
    window.addEventListener('scroll', this.queue, { signal, passive: true });
    window.addEventListener('pointermove', this.pointer, {
      signal,
      passive: true,
    });
    this.layout();
  }

  disconnectedCallback() {
    this.listeners?.abort();
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private layout = () => {
    this.height = this.pin.getBoundingClientRect().height;
    this.width = this.pin.clientWidth;
    this.unit = Math.min(innerWidth / 1920, this.height / 1000);
    this.tx = this.ty = this.mx = this.my = 0;
    if (this.enabled.matches) {
      this.draw(performance.now(), true);
    } else {
      for (const { article, panel, letters, card, item } of this.works) {
        article.inert = false;
        article.style.visibility = '';
        panel.style.clipPath = '';
        card.style.transform = card.style.visibility = '';
        letters.forEach((letter) => (letter.style.transform = ''));
        item.removeAttribute('aria-current');
      }
      this.index.style.visibility = this.about.style.visibility = '';
      this.about.style.clipPath = '';
    }
  };

  private pointer = (event: PointerEvent) => {
    if (!this.enabled.matches || !this.fine.matches || this.pos < 0) return;
    this.mx = 2 * clamp(event.clientX / this.width) - 1;
    this.my = 2 * clamp(event.clientY / this.height) - 1;
    this.queue();
  };

  private queue = () => {
    if (!this.frame) this.frame = requestAnimationFrame(this.tick);
  };

  private tick = (now: number) => {
    this.frame = 0;
    if (this.enabled.matches) this.draw(now);
  };

  private pose = (d: number) => {
    const width = 1000 * this.unit;
    const half = (width * 384) / 1520;
    const centre = this.height * 0.585;
    const gap =
      d > 0
        ? half + this.height / 2 + 120 * this.unit
        : centre + half + 0.16 * width;
    return {
      x: this.width / 2 + (d > 0 ? -24 : 26) * this.unit * Math.abs(d),
      y: centre + d * gap,
      angle: -13 * d,
      width,
    };
  };

  private get step() {
    return 1.15 * this.height;
  }

  private draw(now: number, snap = false) {
    const raw = Math.max(
      -1,
      Math.min(this.works.length - 1, scrollY / this.step - 1),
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
    if (snap || before < 0 || this.pos < 0)
      this.fan.renderDesktop(h, this.pose);
    const cover = scrollY - (this.works.length + HOLD) * this.step;
    const covering = cover > 0 && cover < this.height;
    const visible = cover < this.height;
    const amplitude =
      Math.sin(Math.PI * f) * s * (26 + Math.min(80, 2600 * this.velocity));
    const edge = this.height * (1 - f) + 1.6 * amplitude * (1 - 2 * f);
    const time = now / 1000;
    this.about.style.visibility = covering ? 'visible' : '';
    this.about.style.clipPath = covering
      ? wave(
          this.width,
          this.height,
          this.height - cover - 1.6 * 26 * s,
          26 * s,
          time,
        )
      : '';
    const current = Math.round(this.pos);
    this.index.style.visibility = current >= 0 && visible ? 'visible' : '';
    this.index.dataset.stageTone =
      this.works[current]?.article.dataset.stageTone ?? '';
    this.works.forEach(({ article, panel, card, letters, item }, k) => {
      const show = visible && (k === i || (k === i + 1 && f > 0));
      article.style.visibility = show ? 'visible' : '';
      article.inert = !show || f !== 0 || cover > 0;
      if (current === k) item.setAttribute('aria-current', 'true');
      else item.removeAttribute('aria-current');
      if (!show) {
        panel.style.clipPath = '';
        return;
      }
      const incoming = k !== i;
      panel.style.clipPath = incoming
        ? wave(this.width, this.height, edge, amplitude, time)
        : '';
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
      card.style.transform = `translate(${pose.x - this.width / 2}px,${pose.y - this.height * 0.585}px) rotate(${pose.angle}deg) perspective(1500px) rotateX(${-7 * this.ty * near}deg) rotateY(${9 * this.tx * near}deg)`;
    });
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
