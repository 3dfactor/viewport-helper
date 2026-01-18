/**
 * Cached bounding rectangle with update tracking.
 * @internal
 */
interface CachedRect {
  x: number;
  y: number;
  width: number;
  height: number;
  top: number;
  right: number;
  bottom: number;
  left: number;
  _needsUpdate: boolean;
}

/**
 * Custom event detail for resize events.
 */
export interface ViewportHelperResizeDetail {
  lvh: number;
  svh: number;
  innerWidth: number;
  innerHeight: number;
  changed: {
    lvh: boolean;
    svh: boolean;
    innerWidth: boolean;
    innerHeight: boolean;
  };
}

export type ResizeViewportEvent = CustomEvent<ViewportHelperResizeDetail>;

/**
 * Event map for ViewportHelper events.
 * That holds an object with string keys and Event types as values.
 */
interface ViewportHelperEventMap {
  resize: ResizeViewportEvent;
}

/**
 * ViewportHelper provides performance-optimized access to viewport dimensions and element rectangles.
 *
 * It caches viewport units (lvh, svh) and window dimensions to avoid costly reflows,
 * and provides intelligent caching for element bounding rectangles that automatically
 * invalidates on scroll, resize, or element changes.
 *
 * @example
 * ```typescript
 * import viewportHelper from 'viewport-helper';
 *
 * // Get viewport dimensions (cached, no reflow)
 * const viewportHeight = viewportHelper.lvh();
 *
 * // Get element rect (cached until scroll/resize)
 * const element = document.querySelector('.my-element');
 * const rect = viewportHelper.rect(element);
 *
 * // Listen for meaningful viewport changes (won't fire on mobile scroll)
 * viewportHelper.addEventListener("resize", (event) => {
 *   console.log('Viewport changed:', event.detail);
 * });
 * ```
 */
class ViewportHelper extends EventTarget {
  private _lvh: number = 0;
  private _svh: number = 0;
  private _width: number = 0;
  private _height: number = 0;
  private dummyDiv: HTMLDivElement | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private elementResizeObserver: ResizeObserver | null = null;
  private rectCache: Map<HTMLElement, CachedRect> = new Map();
  private scrollListener: (() => void) | null = null;
  private rafId: number | null = null;
  private measurePending: boolean = false;
  private aborter: AbortController = new AbortController();

  constructor() {
    super();

    if (typeof window === "undefined") {
      console.warn(
        "ViewportHelper: window is undefined, skipping initialization",
      );
      return;
    }

    this.init();
  }

  /**
   * Initializes the size manager by creating measurement elements and setting up observers.
   * Creates a hidden div with 100lvh and 100svh children to measure viewport units without reflow.
   * @private
   */
  private init(): void {
    // Create dummy div for measuring viewport units
    this.dummyDiv = document.createElement("div");
    this.dummyDiv.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 0;
      height: 0;
      visibility: hidden;
      pointer-events: none;
      z-index: -9999;
    `;

    // Create lvh element
    const lvhEl = document.createElement("div");
    lvhEl.style.height = "100lvh";
    lvhEl.setAttribute("data-measure", "lvh");

    // Create svh element
    const svhEl = document.createElement("div");
    svhEl.style.height = "100svh";
    svhEl.setAttribute("data-measure", "svh");

    this.dummyDiv.appendChild(lvhEl);
    this.dummyDiv.appendChild(svhEl);

    // Insert at beginning of body
    if (document.body) {
      document.body.insertBefore(this.dummyDiv, document.body.firstChild);
    } else {
      // If body doesn't exist yet, wait for DOMContentLoaded
      document.addEventListener("DOMContentLoaded", () => {
        document.body.insertBefore(this.dummyDiv!, document.body.firstChild);
        this.measure();
      });
    }

    // Initial measurement
    this.measure();

    // Set up resize observer for more efficient resize detection
    this.resizeObserver = new ResizeObserver(() => {
      this.scheduleMeasure();
    });
    this.resizeObserver.observe(document.documentElement);

    // Set up resize observer for tracked elements
    this.elementResizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const el = entry.target as HTMLElement;
        const cached = this.rectCache.get(el);
        if (cached) {
          cached._needsUpdate = true;
        }
      }
    });

    // Set up scroll listener to invalidate all rect caches
    this.scrollListener = () => {
      this.rectCache.forEach((cached) => {
        cached._needsUpdate = true;
      });
    };

    window.addEventListener("scroll", this.scrollListener, {
      passive: true,
      capture: true,
      signal: this.aborter.signal,
    });
  }

  /**
   * Schedules a measurement to happen on the next animation frame.
   * Multiple calls within the same frame will only result in one measurement.
   * This prevents thrashing when multiple resize events fire rapidly.
   * @private
   */
  private scheduleMeasure(): void {
    if (this.measurePending) return;

    this.measurePending = true;
    this.rafId = requestAnimationFrame(() => {
      this.measurePending = false;
      this.rafId = null;
      this.measure();
    });
  }

  /**
   * Measures and caches viewport dimensions from the dummy elements.
   * Dispatches a 'resize' event only when dimensions actually change.
   * Also invalidates all cached element rects when viewport changes.
   * @private
   */
  private measure(): void {
    if (!this.dummyDiv) return;

    const lvhEl = this.dummyDiv.querySelector(
      '[data-measure="lvh"]',
    ) as HTMLElement;
    const svhEl = this.dummyDiv.querySelector(
      '[data-measure="svh"]',
    ) as HTMLElement;

    const prevLvh = this._lvh;
    const prevSvh = this._svh;
    const prevWidth = this._width;
    const prevHeight = this._height;

    if (lvhEl) this._lvh = lvhEl.offsetHeight;
    if (svhEl) this._svh = svhEl.offsetHeight;

    this._width = window.innerWidth;
    this._height = window.innerHeight;

    if (
      this._width !== prevWidth ||
      this._lvh !== prevLvh ||
      this._svh !== prevSvh
    ) {
      // Invalidate all rect caches on viewport resize
      this.rectCache.forEach((cached) => {
        cached._needsUpdate = true;
      });

      const eventData: ViewportHelperResizeDetail = {
        lvh: this._lvh,
        svh: this._svh,
        innerWidth: this._width,
        innerHeight: this._height,
        changed: {
          lvh: this._lvh !== prevLvh,
          svh: this._svh !== prevSvh,
          innerWidth: this._width !== prevWidth,
          innerHeight: this._height !== prevHeight,
        },
      };

      const event: CustomEvent<ViewportHelperResizeDetail> = new CustomEvent(
        "resize",
        {
          detail: eventData,
          cancelable: true,
          bubbles: true,
          composed: true,
        },
      );

      this.dispatchEvent(event);
    }
  }

  /**
   * Removes elements from the cache that are no longer in the DOM.
   * This prevents memory leaks from tracked elements that have been removed.
   * Called automatically when tracking new elements.
   * @private
   */
  private trimTracked(): void {
    const toRemove: HTMLElement[] = [];

    this.rectCache.forEach((_, el) => {
      if (!el.isConnected) {
        toRemove.push(el);
      }
    });

    toRemove.forEach((el) => {
      this.rectCache.delete(el);
      this.elementResizeObserver?.unobserve(el);
    });
  }

  /**
   * Gets the cached bounding rectangle for an element.
   *
   * On first call for an element, measures and caches its rect.
   * Subsequent calls return cached values until the element resizes, the page scrolls,
   * or the viewport changes. This makes it safe to call in animation loops without
   * causing layout reflows.
   *
   * @param el - The HTML element to get the bounding rectangle for
   * @returns The element's bounding rectangle (x, y, width, height, top, right, bottom, left)
   *
   * @example
   * ```typescript
   * const element = document.querySelector('.box') as HTMLElement;
   *
   * // Safe to call repeatedly in animation loop - cached!
   * requestAnimationFrame(() => {
   *   const rect = viewportHelper.rect(element);
   *   console.log(`Element is at x: ${rect.x}, y: ${rect.y}`);
   * });
   * ```
   */
  rect(el: HTMLElement): Omit<CachedRect, "_needsUpdate"> {
    let cached = this.rectCache.get(el);

    // If not in cache or needs update, measure it
    if (!cached || cached._needsUpdate) {
      const rect = el.getBoundingClientRect();

      if (!cached) {
        // First time tracking this element - trim disconnected elements
        this.trimTracked();

        cached = {
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
          left: rect.left,
          _needsUpdate: false,
        };
        this.rectCache.set(el, cached);

        // Start observing this element for resizes
        this.elementResizeObserver?.observe(el);
      } else {
        // Update existing cache
        cached.x = rect.x;
        cached.y = rect.y;
        cached.width = rect.width;
        cached.height = rect.height;
        cached.top = rect.top;
        cached.right = rect.right;
        cached.bottom = rect.bottom;
        cached.left = rect.left;
        cached._needsUpdate = false;
      }
    }

    // Return rect without internal _needsUpdate flag
    const { _needsUpdate, ...rect } = cached;
    return rect;
  }

  /**
   * Stops tracking an element's bounding rectangle.
   * Removes it from the cache and stops observing it for size changes.
   *
   * @param el - The HTML element to stop tracking
   *
   * @example
   * ```typescript
   * const element = document.querySelector('.box') as HTMLElement;
   * viewportHelper.rect(element); // Start tracking
   * // ... later ...
   * viewportHelper.untrack(element); // Stop tracking
   * ```
   */
  untrack(el: HTMLElement): void {
    this.rectCache.delete(el);
    this.elementResizeObserver?.unobserve(el);
  }

  /**
   * Clears all tracked elements from the cache.
   * Stops observing all elements and removes all cached rectangles.
   * Useful for cleanup or reset scenarios.
   *
   * @example
   * ```typescript
   * // Clear all tracked elements when navigating away
   * viewportHelper.clearTracked();
   * ```
   */
  clearTracked(): void {
    this.rectCache.forEach((_, el) => {
      this.elementResizeObserver?.unobserve(el);
    });
    this.rectCache.clear();
  }

  /**
   * Gets the cached large viewport height (100lvh) in pixels.
   * This value only updates on actual viewport size changes, avoiding reflows.
   *
   * @returns The large viewport height in pixels
   *
   * @example
   * ```typescript
   * const height = viewportHelper.lvh(); // Defaults to 100
   * console.log(`Large viewport height: ${height}px`);
   * ```
   */
  lvh(size: number = 100, round: boolean = true): number {
    const lvh = (this._lvh / 100) * size;
    if (round) return Math.round(lvh);
    return lvh;
  }

  /**
   * Gets the cached small viewport height (100svh) in pixels.
   * This value only updates on actual viewport size changes, avoiding reflows.
   *
   * @returns The small viewport height in pixels
   *
   * @example
   * ```typescript
   * const height = viewportHelper.svh(50); // Defaults to 100
   * console.log(`Small viewport height: ${height}px`);
   * ```
   */
  svh(size: number = 100, round: boolean = true): number {
    const svh = (this._svh / 100) * size;
    if (round) return Math.round(svh);
    return svh;
  }

  /**
   * Gets the cached window.innerWidth value.
   * This value only updates on actual viewport size changes, avoiding reflows.
   *
   * @returns The window inner width in pixels
   *
   * @example
   * ```typescript
   * const width = viewportHelper.innerWidth();
   * console.log(`Window width: ${width}px`);
   * ```
   */
  innerWidth(): number {
    return this._width;
  }

  /**
   * Gets the cached window.innerHeight value.
   * This value only updates on actual viewport size changes, avoiding reflows.
   *
   * @returns The window inner height in pixels
   *
   * @example
   * ```typescript
   * const height = viewportHelper.innerHeight();
   * console.log(`Window height: ${height}px`);
   * ```
   */
  innerHeight(): number {
    return this._height;
  }

  /**
   * Gets all cached viewport dimensions at once.
   *
   * @returns Object containing lvh, svh, innerWidth, and innerHeight
   *
   * @example
   * ```typescript
   * const { lvh, svh, innerWidth, innerHeight } = viewportHelper.getAll();
   * console.log(`Viewport: ${innerWidth}x${innerHeight}`);
   * console.log(`LVH: ${lvh}, SVH: ${svh}`);
   * ```
   */
  getAll() {
    return {
      lvh: this._lvh,
      svh: this._svh,
      innerWidth: this._width,
      innerHeight: this._height,
    };
  }

  // Override addEventListener with proper typing
  addEventListener<K extends keyof ViewportHelperEventMap>(
    type: K,
    listener: (this: ViewportHelper, ev: ViewportHelperEventMap[K]) => any,
    options?: boolean | AddEventListenerOptions,
  ): void;
  addEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions,
  ): void;
  addEventListener(type: any, listener: any, options?: any): void {
    super.addEventListener(type, listener, options);
  }

  // Override removeEventListener with proper typing
  removeEventListener<K extends keyof ViewportHelperEventMap>(
    type: K,
    listener: (this: ViewportHelper, ev: ViewportHelperEventMap[K]) => any,
    options?: boolean | EventListenerOptions,
  ): void;
  removeEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | EventListenerOptions,
  ): void;
  removeEventListener(type: any, listener: any, options?: any): void {
    super.removeEventListener(type, listener, options);
  }

  /**
   * Cleans up all resources used by the size manager.
   *
   * Disconnects all observers, removes event listeners, removes the measurement div,
   * and clears all caches. Call this when you're done with the size manager
   * (e.g., during app teardown in SPAs).
   *
   * @example
   * ```typescript
   * // On app unmount or cleanup
   * viewportHelper.destroy();
   * ```
   */
  destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    if (this.elementResizeObserver) {
      this.elementResizeObserver.disconnect();
      this.elementResizeObserver = null;
    }

    if (this.scrollListener) {
      window.removeEventListener("scroll", this.scrollListener, true);
      this.scrollListener = null;
    }

    if (this.dummyDiv && this.dummyDiv.parentNode) {
      this.dummyDiv.parentNode.removeChild(this.dummyDiv);
      this.dummyDiv = null;
    }

    this.rectCache.clear();
    this.measurePending = false;
  }
}

/**
 * Singleton instance of ViewportHelper.
 *
 * Import and use this instance throughout your application to get consistent
 * cached viewport dimensions and element rectangles without causing layout reflows.
 *
 * @example
 * ```typescript
 * import viewportHelper from 'viewport-helper';
 *
 * // Get viewport dimensions
 * const height = viewportHelper.lvh(50);
 * const { lvh, svh, innerWidth, innerHeight } = viewportHelper.getAll();
 *
 * // Listen for viewport changes
 * viewportHelper.addEventListener("resize", (event) => {
 *   console.log('Viewport changed:', event.detail);
 * });
 *
 * // Track element rects (safe in animation loops)
 * const element = document.querySelector('.my-element') as HTMLElement;
 * requestAnimationFrame(() => {
 *   const rect = viewportHelper.rect(element); // Cached, no reflow!
 *   console.log(rect.top, rect.left);
 * });
 *
 * // Stop tracking when done
 * viewportHelper.untrack(element);
 * ```
 */
export default new ViewportHelper();
