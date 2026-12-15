const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const HOLD_SHARE = 0.05;
const STAGE_OVERSHOOT = 1.2;
const WINDOW_HEIGHT_FACTOR = 1.45;
const PHONE_FADE_DISTANCE = 300;

const smootherstep = (value: number) =>
  value * value * value * (value * (value * 6 - 15) + 10);

class FeaturedReveal extends HTMLElement {
  private frame: HTMLElement | null = null;
  private sticky: HTMLElement | null = null;
  private windowElement: HTMLElement | null = null;
  private stage: HTMLElement | null = null;
  private hero: HTMLElement | null = null;
  private desktopHero = matchMedia('(width >= 48rem)');
  private headlineObserver: IntersectionObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private frameRequest = 0;
  private enabled = false;
  private mode: 'desktop' | 'phone' | 'none' = 'none';
  private measurements = {
    cardWidth: 0,
    cardHeight: 0,
    peakWidth: 0,
    peakHeight: 0,
    peakScale: 1,
    radius: 0,
    runway: 0,
    stickyTop: 0,
    growDistance: 1,
  };

  connectedCallback() {
    this.frame = this.querySelector<HTMLElement>('[data-featured-frame]');
    this.sticky = this.querySelector<HTMLElement>('[data-featured-sticky]');
    this.windowElement = this.querySelector<HTMLElement>(
      '[data-featured-window]',
    );
    this.stage = this.querySelector<HTMLElement>('[data-featured-stage]');
    this.hero = document.querySelector<HTMLElement>('.hero');
    this.dataset.progress = '0.000';

    const moment = this.hero?.querySelector<HTMLElement>('.accent-moment');
    if (!matchMedia(REDUCED_MOTION_QUERY).matches) {
      this.headlineObserver = new IntersectionObserver(([entry]) => {
        const isOffscreen = entry?.isIntersecting === false;
        moment?.toggleAttribute('data-headline-offscreen', isOffscreen);
        this.hero?.toggleAttribute('data-ambient-paused', isOffscreen);
      });
      this.observeHeadline();
      this.desktopHero.addEventListener('change', this.observeHeadline);
    }

    if (
      !this.frame ||
      !this.sticky ||
      !this.windowElement ||
      !this.stage ||
      matchMedia(REDUCED_MOTION_QUERY).matches
    ) {
      return;
    }

    this.enabled = true;
    this.resizeObserver = new ResizeObserver(this.handleResize);
    this.resizeObserver.observe(this.frame);
    this.desktopHero.addEventListener('change', this.handleResize);
    window.addEventListener('scroll', this.queueRender, { passive: true });
    window.addEventListener('resize', this.handleResize);

    this.measure();
  }

  disconnectedCallback() {
    this.enabled = false;
    this.mode = 'none';
    cancelAnimationFrame(this.frameRequest);
    this.resizeObserver?.disconnect();
    this.headlineObserver?.disconnect();
    this.desktopHero.removeEventListener('change', this.observeHeadline);
    this.desktopHero.removeEventListener('change', this.handleResize);
    window.removeEventListener('scroll', this.queueRender);
    window.removeEventListener('resize', this.handleResize);
    this.clearPhoneStyles();
    this.clearGrowStyles();
    this.hero?.removeAttribute('data-ambient-paused');
  }

  private observeHeadline = () => {
    const headlines = this.hero?.querySelectorAll<HTMLElement>(
      '[data-hero-headline]',
    );
    const headline =
      headlines &&
      Array.from(headlines).find(
        (candidate) => candidate.getClientRects().length > 0,
      );
    this.headlineObserver?.disconnect();
    if (headline) this.headlineObserver?.observe(headline);
  };

  private clearPhoneStyles() {
    this.hero?.style.removeProperty('opacity');
    this.hero?.removeAttribute('data-hero-hidden');
    this.windowElement?.style.removeProperty('opacity');
  }

  private clearGrowStyles() {
    this.removeAttribute('data-ready');
    this.dataset.progress = '0.000';
    this.sticky?.style.removeProperty('--featured-sticky-top');
    this.windowElement?.style.removeProperty('width');
    this.windowElement?.style.removeProperty('height');
    this.windowElement?.style.removeProperty('border-radius');
    this.windowElement?.style.removeProperty('clip-path');
    this.stage?.style.removeProperty('width');
    this.stage?.style.removeProperty('height');
    this.stage?.style.removeProperty('transform');
    this.hero?.style.removeProperty('transform');
  }

  private handleResize = () => {
    this.measure();
  };

  private measure() {
    if (
      !this.enabled ||
      !this.frame ||
      !this.sticky ||
      !this.windowElement ||
      !this.stage
    ) {
      return;
    }

    if (!this.desktopHero.matches) {
      if (this.mode === 'desktop') this.clearGrowStyles();
      this.mode = 'phone';
      this.renderPhone();
      return;
    }

    if (this.mode === 'phone') this.clearPhoneStyles();

    const cardWidth = this.frame.clientWidth;
    const cardHeight = this.frame.clientHeight;
    const peakWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;
    const runway = this.clientHeight - cardHeight;

    // The CSS-only runway is the enhancement gate. If it is absent, the
    // element must behave exactly like the unenhanced card.
    if (runway <= 1) {
      this.clearPhoneStyles();
      this.clearGrowStyles();
      this.mode = 'none';
      return;
    }

    this.mode = 'desktop';

    const peakScale = (peakWidth / cardWidth) * STAGE_OVERSHOOT;
    const peakHeight = Math.max(
      cardHeight,
      Math.min(
        cardHeight * peakScale * WINDOW_HEIGHT_FACTOR,
        viewportHeight * 0.9,
      ),
    );
    const rootStyles = getComputedStyle(document.documentElement);
    const headerHeightToken = rootStyles
      .getPropertyValue('--header-height')
      .trim();
    const headerHeight = headerHeightToken.endsWith('rem')
      ? Number.parseFloat(headerHeightToken) *
        Number.parseFloat(rootStyles.fontSize)
      : Number.parseFloat(headerHeightToken);
    const stickyTop = Math.max(
      headerHeight + 24,
      (viewportHeight - cardHeight) / 2,
    );
    const documentTop = this.getBoundingClientRect().top + window.scrollY;
    const growDistance = Math.max(
      1,
      Math.min(documentTop, viewportHeight * 0.9) - stickyTop,
    );
    const radius =
      this.measurements.radius ||
      Number.parseFloat(
        getComputedStyle(this.windowElement).borderTopLeftRadius,
      );

    this.measurements = {
      cardWidth,
      cardHeight,
      peakWidth,
      peakHeight,
      peakScale,
      radius,
      runway,
      stickyTop,
      growDistance,
    };

    this.sticky.style.setProperty('--featured-sticky-top', `${stickyTop}px`);
  }

  private queueRender = () => {
    if (this.frameRequest) return;
    this.frameRequest = requestAnimationFrame(() => {
      this.frameRequest = 0;
      if (this.mode === 'phone') {
        this.renderPhone();
        return;
      }
      if (this.mode !== 'desktop') return;
      this.activate();
      this.render();
    });
  };

  private renderPhone() {
    if (!this.enabled || !this.windowElement || !this.hero) return;
    const progress = Math.min(
      1,
      Math.max(0, window.scrollY / PHONE_FADE_DISTANCE),
    );
    this.hero.style.opacity = String(1 - progress);
    this.windowElement.style.opacity = String(progress);
    const hidden = progress === 1;
    if (hidden !== this.hero.hasAttribute('data-hero-hidden')) {
      this.hero.toggleAttribute('data-hero-hidden', hidden);
    }
  }

  private activate() {
    if (this.hasAttribute('data-ready') || !this.windowElement || !this.stage) {
      return;
    }

    const { peakWidth, peakHeight, cardWidth, cardHeight } = this.measurements;
    this.windowElement.style.width = `${peakWidth}px`;
    this.windowElement.style.height = `${peakHeight}px`;
    this.windowElement.style.borderRadius = '0';
    this.stage.style.width = `${cardWidth}px`;
    this.stage.style.height = `${cardHeight}px`;
    this.dataset.ready = '';
  }

  private getProgress(offset: number) {
    const { growDistance, runway } = this.measurements;
    if (offset <= -growDistance) return 0;
    if (offset < 0) return smootherstep((offset + growDistance) / growDistance);
    if (offset <= HOLD_SHARE * runway) return 1;
    if (offset <= runway) {
      return (
        1 -
        smootherstep(
          (offset - HOLD_SHARE * runway) / ((1 - HOLD_SHARE) * runway),
        )
      );
    }
    return 0;
  }

  private render() {
    if (
      !this.enabled ||
      !this.hasAttribute('data-ready') ||
      !this.windowElement ||
      !this.stage ||
      !this.hero
    ) {
      return;
    }

    const {
      cardWidth,
      cardHeight,
      peakWidth,
      peakHeight,
      peakScale,
      radius,
      runway,
      stickyTop,
    } = this.measurements;
    const offset = stickyTop - this.getBoundingClientRect().top;
    const progress = this.getProgress(offset);
    const width = cardWidth + (peakWidth - cardWidth) * progress;
    const height = cardHeight + (peakHeight - cardHeight) * progress;
    const horizontalInset = (peakWidth - width) / 2;
    const verticalInset = (peakHeight - height) / 2;
    const currentRadius = radius * (1 - progress);
    const scale = 1 + (peakScale - 1) * progress;

    this.dataset.progress = progress.toFixed(3);
    this.windowElement.style.clipPath = `inset(${verticalInset}px ${horizontalInset}px round ${currentRadius}px)`;
    this.stage.style.transform = `translate(-50%, -50%) scale(${scale})`;

    const heroProgress = offset < 0 ? progress : 1;
    this.hero.style.opacity = String(1 - 0.55 * heroProgress);
    this.hero.style.transform = `translateY(${-28 * heroProgress}px)`;

    if (offset > runway) this.dataset.progress = '0.000';
  }
}

if (!customElements.get('featured-reveal')) {
  customElements.define('featured-reveal', FeaturedReveal);
}
