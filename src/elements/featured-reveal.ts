const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const HOLD_SHARE = 0.05;
const STAGE_OVERSHOOT = 1.2;
const WINDOW_HEIGHT_FACTOR = 1.45;
const FAN_CHROME_FADE_DISTANCE = 160;
const FAN_OTHER_FADE_SHARE = 0.45;
const FAN_LOCK_SHARE = 0.1;
const VIDEO_PLAY_IDLE_MS = 200;

type LoopVideoControl = HTMLElement & {
  play?: () => Promise<void>;
  pause?: () => void;
};

const clampRange = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

const lerp = (from: number, to: number, t: number) => from + (to - from) * t;

const easeInOutCubic = (value: number) =>
  value < 0.5 ? 4 * value * value * value : 1 - (-2 * value + 2) ** 3 / 2;

const smootherstep = (value: number) =>
  value * value * value * (value * (value * 6 - 15) + 10);

class FeaturedReveal extends HTMLElement {
  private frame: HTMLElement | null = null;
  private sticky: HTMLElement | null = null;
  private windowElement: HTMLElement | null = null;
  private stage: HTMLElement | null = null;
  private hero: HTMLElement | null = null;
  private workFan: HTMLElement | null = null;
  private fanCards: HTMLElement[] = [];
  private morph: HTMLElement | null = null;
  private morphShadow: HTMLElement | null = null;
  private morphCard: HTMLElement | null = null;
  private morphInner: HTMLElement | null = null;
  private morphFan: HTMLImageElement | null = null;
  private morphFeatured: HTMLElement | null = null;
  private morphBg: HTMLImageElement | null = null;
  private morphStage: HTMLElement | null = null;
  private morphPc: HTMLImageElement | null = null;
  private morphPhone: HTMLImageElement | null = null;
  private sourceBg: HTMLImageElement | null = null;
  private sourcePc: HTMLImageElement | null = null;
  private sourcePhone: HTMLImageElement | null = null;
  private loopVideo: LoopVideoControl | null = null;
  private pendingFanImg: HTMLImageElement | null = null;
  private desktopHero = matchMedia('(width >= 48rem)');
  private headlineObserver: IntersectionObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private frameRequest = 0;
  private warmupIdleId = 0;
  private warmupTimerId = 0;
  private prewarmFrame1 = 0;
  private prewarmFrame2 = 0;
  private videoPlayTimerId = 0;
  private morphActive = false;
  private morphCompleted = false;
  private morphPrewarmed = false;
  private enabled = false;
  private heroShift = 0;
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
    morphDistance: 1,
    frameCenterX: 0,
    fanWidth: 300,
    fanHeight: 152,
    fanLeft: 0,
    fanDocTop: 368,
  };

  connectedCallback() {
    this.frame = this.querySelector<HTMLElement>('[data-featured-frame]');
    this.sticky = this.querySelector<HTMLElement>('[data-featured-sticky]');
    this.windowElement = this.querySelector<HTMLElement>(
      '[data-featured-window]',
    );
    this.stage = this.querySelector<HTMLElement>('[data-featured-stage]');
    this.hero = document.querySelector<HTMLElement>('.hero');
    this.workFan = document.querySelector<HTMLElement>('work-fan');
    this.fanCards = this.workFan
      ? Array.from(
          this.workFan.querySelectorAll<HTMLElement>('[data-fan-card]'),
        )
      : [];
    this.morph = document.querySelector<HTMLElement>('[data-fan-morph]');
    this.morphShadow =
      this.morph?.querySelector<HTMLElement>('[data-fan-morph-shadow]') ?? null;
    this.morphCard =
      this.morph?.querySelector<HTMLElement>('[data-fan-morph-card]') ?? null;
    this.morphInner =
      this.morph?.querySelector<HTMLElement>('[data-fan-morph-inner]') ?? null;
    this.morphFan =
      this.morph?.querySelector<HTMLImageElement>('[data-fan-morph-fan]') ??
      null;
    this.morphFeatured =
      this.morph?.querySelector<HTMLElement>('[data-fan-morph-featured]') ??
      null;
    this.morphBg =
      this.morph?.querySelector<HTMLImageElement>('[data-fan-morph-bg]') ??
      null;
    this.morphStage =
      this.morph?.querySelector<HTMLElement>('[data-fan-morph-stage]') ?? null;
    this.morphPc =
      this.morph?.querySelector<HTMLImageElement>('[data-fan-morph-pc]') ??
      null;
    this.morphPhone =
      this.morph?.querySelector<HTMLImageElement>('[data-fan-morph-phone]') ??
      null;
    this.sourceBg =
      this.windowElement?.querySelector<HTMLImageElement>(
        'img.composite-background',
      ) ?? null;
    this.sourcePc =
      this.windowElement?.querySelector<HTMLImageElement>(
        'img.composite-pc.composite-poster',
      ) ?? null;
    this.sourcePhone =
      this.windowElement?.querySelector<HTMLImageElement>(
        'img.composite-phone.composite-poster',
      ) ?? null;
    this.loopVideo =
      this.windowElement?.querySelector<LoopVideoControl>('loop-video') ?? null;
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
    this.workFan?.addEventListener('fan-change', this.onFanChange);
    window.addEventListener('scroll', this.queueRender, { passive: true });
    window.addEventListener('resize', this.handleResize);

    this.measure();
    this.syncVideoPlaybackMode();
    if (!this.desktopHero.matches) {
      this.queueWarmupOnLoad();
    }
  }

  disconnectedCallback() {
    this.enabled = false;
    cancelAnimationFrame(this.frameRequest);
    this.cancelWarmup();
    this.cancelDeferredVideoPlay();
    this.resizeObserver?.disconnect();
    this.headlineObserver?.disconnect();
    this.desktopHero.removeEventListener('change', this.observeHeadline);
    this.workFan?.removeEventListener('fan-change', this.onFanChange);
    window.removeEventListener('scroll', this.queueRender);
    window.removeEventListener('resize', this.handleResize);
    this.resetMorph();
    if (this.loopVideo?.dataset.playback === 'managed') {
      delete this.loopVideo.dataset.playback;
    }
    this.heroShift = 0;
    this.hero?.style.removeProperty('opacity');
    this.hero?.style.removeProperty('transform');
    this.hero?.removeAttribute('data-ambient-paused');
    this.windowElement?.style.removeProperty('border-radius');
    this.removeAttribute('data-ready');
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

  private getActiveFanIndex() {
    return Number(
      this.workFan?.dataset.targetIndex ?? this.workFan?.dataset.index ?? 0,
    );
  }

  private queueWarmupOnLoad() {
    if (document.readyState === 'complete') {
      this.scheduleWarmup();
    } else {
      window.addEventListener('load', this.scheduleWarmup, { once: true });
    }
  }

  private scheduleWarmup = () => {
    if (
      !this.enabled ||
      this.desktopHero.matches ||
      this.warmupIdleId ||
      this.warmupTimerId
    ) {
      return;
    }
    if (typeof window.requestIdleCallback === 'function') {
      this.warmupIdleId = window.requestIdleCallback(
        () => {
          this.warmupIdleId = 0;
          this.warmMorphSources();
        },
        { timeout: 1000 },
      );
    } else {
      this.warmupTimerId = window.setTimeout(() => {
        this.warmupTimerId = 0;
        this.warmMorphSources();
      }, 0);
    }
  };

  private cancelPrewarmFrame() {
    if (this.prewarmFrame1) {
      cancelAnimationFrame(this.prewarmFrame1);
      this.prewarmFrame1 = 0;
    }
    if (this.prewarmFrame2) {
      cancelAnimationFrame(this.prewarmFrame2);
      this.prewarmFrame2 = 0;
    }
    this.morph?.removeAttribute('data-morph-prewarm');
  }

  private cancelWarmup() {
    window.removeEventListener('load', this.scheduleWarmup);
    if (this.warmupIdleId && typeof window.cancelIdleCallback === 'function') {
      window.cancelIdleCallback(this.warmupIdleId);
      this.warmupIdleId = 0;
    }
    if (this.warmupTimerId) {
      clearTimeout(this.warmupTimerId);
      this.warmupTimerId = 0;
    }
    this.cancelPrewarmFrame();
  }

  private prewarmMorphLayer() {
    if (
      !this.enabled ||
      this.desktopHero.matches ||
      this.morphActive ||
      this.morphPrewarmed ||
      !this.morph
    ) {
      return;
    }
    this.applyMorphGeometry();
    this.morph.setAttribute('data-morph-prewarm', '');
    this.prewarmFrame1 = requestAnimationFrame(() => {
      this.prewarmFrame1 = 0;
      this.prewarmFrame2 = requestAnimationFrame(() => {
        this.prewarmFrame2 = 0;
        this.morphPrewarmed = true;
        this.morph?.removeAttribute('data-morph-prewarm');
      });
    });
  }

  private warmMorphSources() {
    if (!this.enabled || this.desktopHero.matches || !this.workFan) return;
    const decodes = this.syncMorphSources(this.getActiveFanIndex());
    void Promise.allSettled(decodes).then(() => {
      this.prewarmMorphLayer();
    });
  }

  private syncVideoPlaybackMode() {
    if (!this.loopVideo) return;
    if (this.desktopHero.matches) {
      this.cancelDeferredVideoPlay();
      if (this.loopVideo.dataset.playback === 'managed') {
        delete this.loopVideo.dataset.playback;
      }
    } else if (this.enabled) {
      this.loopVideo.dataset.playback = 'managed';
    }
  }

  private cancelDeferredVideoPlay() {
    if (this.videoPlayTimerId) {
      clearTimeout(this.videoPlayTimerId);
      this.videoPlayTimerId = 0;
    }
  }

  private pauseFeaturedVideo() {
    if (this.loopVideo?.dataset.state === 'playing') {
      this.loopVideo.pause?.();
    }
  }

  private canAutoplayFeaturedVideo() {
    const connection = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;
    return (
      !matchMedia(REDUCED_MOTION_QUERY).matches && connection?.saveData !== true
    );
  }

  private isLoopVideoInView() {
    if (!this.loopVideo) return false;
    const rect = this.loopVideo.getBoundingClientRect();
    if (rect.height <= 0 || rect.width <= 0) return false;
    const visibleHeight =
      Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0);
    return visibleHeight >= rect.height * 0.5;
  }

  private scheduleDeferredVideoPlay() {
    this.cancelDeferredVideoPlay();
    this.videoPlayTimerId = window.setTimeout(() => {
      this.videoPlayTimerId = 0;
      if (
        !this.enabled ||
        this.desktopHero.matches ||
        this.morphActive ||
        !this.morphCompleted ||
        !this.loopVideo ||
        !this.canAutoplayFeaturedVideo() ||
        !this.isLoopVideoInView()
      ) {
        return;
      }
      const state = this.loopVideo.dataset.state;
      if (state === 'playing' || state === 'ended') return;
      void this.loopVideo.play?.();
    }, VIDEO_PLAY_IDLE_MS);
  }

  private onFanChange = () => {
    if (this.desktopHero.matches) return;
    this.syncMorphSources(this.getActiveFanIndex());
    if (window.scrollY > 0) {
      this.queueRender();
    }
  };

  private handleResize = () => {
    this.measure();
    this.syncVideoPlaybackMode();
    if (this.desktopHero.matches) {
      this.resetMorph();
    } else {
      this.queueWarmupOnLoad();
    }
    if (this.hasAttribute('data-ready')) {
      this.applyReadyGeometry();
      this.render();
    }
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

    const frameRect = this.frame.getBoundingClientRect();
    const cardWidth = this.frame.clientWidth;
    const cardHeight = this.frame.clientHeight;
    const peakWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;
    const runway = this.clientHeight - cardHeight;

    // The CSS-only runway is the enhancement gate. If it is absent, the
    // element must behave exactly like the unenhanced card.
    if (runway <= 1) {
      this.enabled = false;
      return;
    }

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
    const morphDistance = Math.max(1, documentTop - stickyTop);
    const radius =
      this.measurements.radius ||
      Number.parseFloat(
        getComputedStyle(this.windowElement).borderTopLeftRadius,
      );

    let { fanWidth, fanHeight, fanLeft, fanDocTop } = this.measurements;
    if (!this.desktopHero.matches && this.workFan) {
      const mainCard =
        this.workFan.querySelector<HTMLElement>(
          '[data-fan-card][tabindex="0"]',
        ) ?? this.fanCards[0];
      if (mainCard && mainCard.offsetWidth > 0 && mainCard.offsetHeight > 0) {
        fanWidth = mainCard.offsetWidth;
        fanHeight = mainCard.offsetHeight;
        fanLeft = (peakWidth - fanWidth) / 2;
        if (!this.workFan.hasAttribute('data-moving')) {
          fanDocTop =
            mainCard.getBoundingClientRect().top +
            window.scrollY -
            this.heroShift;
        }
      }
    }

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
      morphDistance,
      frameCenterX: frameRect.left + frameRect.width / 2,
      fanWidth,
      fanHeight,
      fanLeft,
      fanDocTop,
    };

    this.sticky.style.setProperty('--featured-sticky-top', `${stickyTop}px`);
  }

  private queueRender = () => {
    if (!this.desktopHero.matches) {
      this.scheduleDeferredVideoPlay();
    }
    if (this.frameRequest) return;
    this.frameRequest = requestAnimationFrame(() => {
      this.frameRequest = 0;
      this.activate();
      this.render();
    });
  };

  private applyMorphGeometry() {
    const { peakWidth, peakHeight, cardWidth, cardHeight } = this.measurements;
    if (this.morphCard && this.morphStage) {
      this.morphCard.style.width = `${peakWidth}px`;
      this.morphCard.style.height = `${peakHeight}px`;
      this.morphStage.style.width = `${cardWidth}px`;
      this.morphStage.style.height = `${cardHeight}px`;
    }
  }

  private applyReadyGeometry() {
    if (!this.windowElement || !this.stage) return;
    const { peakWidth, peakHeight, cardWidth, cardHeight } = this.measurements;
    this.windowElement.style.width = `${peakWidth}px`;
    this.windowElement.style.height = `${peakHeight}px`;
    this.windowElement.style.borderRadius = '0';
    this.stage.style.width = `${cardWidth}px`;
    this.stage.style.height = `${cardHeight}px`;
    this.applyMorphGeometry();
  }

  private activate() {
    if (this.hasAttribute('data-ready') || !this.windowElement || !this.stage) {
      return;
    }

    this.applyReadyGeometry();
    this.dataset.ready = '';
  }

  private setMorphActive(active: boolean) {
    if (this.morphActive === active) return;
    this.morphActive = active;
    if (active) {
      this.cancelPrewarmFrame();
    }
    if (this.morph) {
      this.morph.toggleAttribute('data-morph-active', active);
      this.morph.hidden = !active;
    }
    if (active) {
      if (this.morphCard) this.morphCard.style.willChange = 'transform';
      if (this.morphFan) this.morphFan.style.willChange = 'transform, opacity';
      if (this.morphFeatured) {
        this.morphFeatured.style.willChange = 'transform, opacity';
      }
      if (this.morphStage) this.morphStage.style.willChange = 'transform';
    } else {
      this.morphCard?.style.removeProperty('will-change');
      this.morphFan?.style.removeProperty('will-change');
      this.morphFeatured?.style.removeProperty('will-change');
      this.morphStage?.style.removeProperty('will-change');
    }
  }

  private resetMorph() {
    this.morphCompleted = false;
    this.cancelDeferredVideoPlay();
    this.pauseFeaturedVideo();
    this.setMorphActive(false);
    this.windowElement?.style.removeProperty('opacity');
    if (this.workFan) {
      this.workFan.removeAttribute('data-scroll-morph');
      this.workFan.removeAttribute('data-scroll-locked');
      this.workFan.style.removeProperty('--fan-other-fade');
      this.workFan.style.removeProperty('--fan-main-fade');
      this.workFan.style.removeProperty('--fan-chrome-fade');
    }
  }

  private decodeImage(img: HTMLImageElement) {
    if (typeof img.decode === 'function') {
      return img.decode().catch(() => {});
    }
    return Promise.resolve();
  }

  private syncImageSource(
    target: HTMLImageElement | null,
    source: HTMLImageElement | null,
  ) {
    if (!target || !source) return Promise.resolve();
    const src = source.currentSrc || source.getAttribute('src');
    if (src && !src.startsWith('data:') && target.getAttribute('src') !== src) {
      target.src = src;
      return this.decodeImage(target);
    }
    return Promise.resolve();
  }

  private syncMorphSources(activeIndex: number) {
    const decodes: Promise<void>[] = [];
    const cardImg =
      this.fanCards[activeIndex]?.querySelector<HTMLImageElement>('img') ??
      null;
    if (cardImg && this.morphFan) {
      const src = cardImg.currentSrc;
      if (src && !src.startsWith('data:')) {
        if (this.morphFan.getAttribute('src') !== src) {
          this.morphFan.src = src;
          decodes.push(this.decodeImage(this.morphFan));
        }
      } else if (this.pendingFanImg !== cardImg) {
        this.pendingFanImg = cardImg;
        cardImg.addEventListener(
          'load',
          () => {
            if (this.pendingFanImg === cardImg) this.pendingFanImg = null;
            if (!this.enabled || this.desktopHero.matches) return;
            this.syncMorphSources(this.getActiveFanIndex());
            if (window.scrollY > 0) this.queueRender();
          },
          { once: true },
        );
      }
    }

    decodes.push(this.syncImageSource(this.morphBg, this.sourceBg));
    decodes.push(this.syncImageSource(this.morphPc, this.sourcePc));
    decodes.push(this.syncImageSource(this.morphPhone, this.sourcePhone));
    return decodes;
  }

  private renderMorph(
    revealTop: number,
    endWidth: number,
    endHeight: number,
    stageScale: number,
  ) {
    if (
      this.desktopHero.matches ||
      !this.workFan ||
      !this.morph ||
      !this.morphCard ||
      !this.morphInner ||
      !this.morphShadow ||
      !this.morphFan ||
      !this.morphFeatured ||
      !this.morphStage ||
      !this.windowElement
    ) {
      this.resetMorph();
      return;
    }

    const scrollY = Math.max(0, window.scrollY);
    const {
      morphDistance,
      fanWidth,
      fanHeight,
      fanLeft,
      fanDocTop,
      frameCenterX,
      cardWidth,
      cardHeight,
      peakWidth,
      peakHeight,
      stickyTop,
    } = this.measurements;
    const p =
      scrollY >= morphDistance - 1
        ? 1
        : clampRange(scrollY / morphDistance, 0, 1);

    if (p <= 0) {
      this.resetMorph();
      return;
    }

    const otherFade =
      1 -
      smootherstep(
        clampRange(scrollY / (FAN_OTHER_FADE_SHARE * morphDistance), 0, 1),
      );
    const chromeFade =
      1 - smootherstep(clampRange(scrollY / FAN_CHROME_FADE_DISTANCE, 0, 1));
    this.workFan.setAttribute('data-scroll-morph', '');
    this.workFan.toggleAttribute(
      'data-scroll-locked',
      scrollY > FAN_LOCK_SHARE * morphDistance,
    );
    this.workFan.style.setProperty('--fan-other-fade', String(otherFade));
    this.workFan.style.setProperty('--fan-chrome-fade', String(chromeFade));

    if (p >= 1) {
      this.morphCompleted = true;
      this.workFan.style.setProperty('--fan-main-fade', '1');
      this.setMorphActive(false);
      this.windowElement.style.removeProperty('opacity');
      return;
    }

    this.morphCompleted = false;
    this.cancelDeferredVideoPlay();
    this.pauseFeaturedVideo();
    this.workFan.style.setProperty('--fan-main-fade', '0');
    this.windowElement.style.opacity = '0';

    this.syncMorphSources(this.getActiveFanIndex());

    const e = easeInOutCubic(p);

    const startLeft = fanLeft;
    const startTop = fanDocTop - scrollY + this.heroShift;
    const startWidth = fanWidth;
    const startHeight = fanHeight;

    const endLeft = frameCenterX - endWidth / 2;
    const endTop =
      Math.max(revealTop, stickyTop) + (cardHeight - endHeight) / 2;

    const rectLeft = lerp(startLeft, endLeft, e);
    const rectTop = lerp(startTop, endTop, e);
    const rectWidth = lerp(startWidth, endWidth, e);
    const rectHeight = lerp(startHeight, endHeight, e);

    const rectCenterX = rectLeft + rectWidth / 2;
    const rectCenterY = rectTop + rectHeight / 2;
    const cardTx = rectCenterX - peakWidth / 2;
    const cardTy = rectCenterY - peakHeight / 2;
    const scaleX = Math.max(0.001, rectWidth / peakWidth);
    const scaleY = Math.max(0.001, rectHeight / peakHeight);
    const vInset = Math.max(0, (peakHeight - rectHeight) / 2);

    this.setMorphActive(true);
    this.morphCard.style.transform = `translate3d(${cardTx}px, ${cardTy}px, 0) scale(${scaleX}, ${scaleY})`;
    this.morphInner.style.transform = `scale(${1 / scaleX}, ${1 / scaleY})`;

    this.morphShadow.style.transform = `translate3d(${rectCenterX - startWidth / 2}px, ${rectCenterY - startHeight / 2}px, 0)`;
    this.morphShadow.style.opacity = String(1 - e);

    const fanScale = Math.max(rectWidth / startWidth, rectHeight / startHeight);
    const layer1Opacity =
      e <= 0.8 ? 1 : 1 - smootherstep(clampRange((e - 0.8) / 0.2, 0, 1));
    this.morphFan.style.transform = `translate3d(-50%, ${vInset}px, 0) scale(${fanScale})`;
    this.morphFan.style.opacity = String(layer1Opacity);

    const featuredScale = lerp(rectWidth / cardWidth, stageScale, e);
    const layer2Opacity = smootherstep(clampRange((e - 0.3) / 0.45, 0, 1));
    this.morphStage.style.transform = `translate(-50%, -50%) scale(${featuredScale})`;
    this.morphFeatured.style.opacity = String(layer2Opacity);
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
    const revealTop = this.getBoundingClientRect().top;
    const offset = stickyTop - revealTop;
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
    this.heroShift = -28 * heroProgress;
    if (heroProgress === 0) {
      this.hero.style.removeProperty('opacity');
      this.hero.style.removeProperty('transform');
    } else {
      this.hero.style.opacity = String(1 - 0.55 * heroProgress);
      this.hero.style.transform = `translateY(${this.heroShift}px)`;
    }

    if (offset > runway) this.dataset.progress = '0.000';

    this.renderMorph(revealTop, width, height, scale);
  }
}

if (!customElements.get('featured-reveal')) {
  customElements.define('featured-reveal', FeaturedReveal);
}
