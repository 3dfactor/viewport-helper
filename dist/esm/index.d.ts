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
declare class ViewportHelper extends EventTarget {
    private _lvh;
    private _svh;
    private _width;
    private _height;
    private dummyDiv;
    private resizeObserver;
    private elementResizeObserver;
    private rectCache;
    private scrollListener;
    private rafId;
    private measurePending;
    private aborter;
    constructor();
    /**
     * Initializes the size manager by creating measurement elements and setting up observers.
     * Creates a hidden div with 100lvh and 100svh children to measure viewport units without reflow.
     * @private
     */
    private init;
    /**
     * Schedules a measurement to happen on the next animation frame.
     * Multiple calls within the same frame will only result in one measurement.
     * This prevents thrashing when multiple resize events fire rapidly.
     * @private
     */
    private scheduleMeasure;
    /**
     * Measures and caches viewport dimensions from the dummy elements.
     * Dispatches a 'resize' event only when dimensions actually change.
     * Also invalidates all cached element rects when viewport changes.
     * @private
     */
    private measure;
    /**
     * Removes elements from the cache that are no longer in the DOM.
     * This prevents memory leaks from tracked elements that have been removed.
     * Called automatically when tracking new elements.
     * @private
     */
    private trimTracked;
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
    rect(el: HTMLElement): Omit<CachedRect, "_needsUpdate">;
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
    untrack(el: HTMLElement): void;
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
    clearTracked(): void;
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
    lvh(size?: number, round?: boolean): number;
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
    svh(size?: number, round?: boolean): number;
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
    innerWidth(): number;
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
    innerHeight(): number;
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
    getAll(): {
        lvh: number;
        svh: number;
        innerWidth: number;
        innerHeight: number;
    };
    addEventListener<K extends keyof ViewportHelperEventMap>(type: K, listener: (this: ViewportHelper, ev: ViewportHelperEventMap[K]) => any, options?: boolean | AddEventListenerOptions): void;
    addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
    removeEventListener<K extends keyof ViewportHelperEventMap>(type: K, listener: (this: ViewportHelper, ev: ViewportHelperEventMap[K]) => any, options?: boolean | EventListenerOptions): void;
    removeEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions): void;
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
    destroy(): void;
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
declare const _default: ViewportHelper;
export default _default;
