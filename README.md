# viewport-helper

A performance-optimized TypeScript library for caching viewport dimensions and element rectangles to prevent layout reflows and improve web application performance.

> [!WARNING]
> This library is still in early development and may not be suitable for production use. It is recommended to use it in a development environment and testing only. Before it reaches 1.0.0, it may undergo significant changes and deprecations.

> [!NOTE]
> This library is designed for use in web applications and is not intended for use in server-side rendering or Node.js environments.

## Features

- 🚀 **Performance-optimized** - Caches viewport units (lvh, svh) and element rects to avoid costly reflows
- 📱 **Mobile-friendly** - Handles viewport changes on mobile devices without firing on scroll
- ⚡ **Smart caching** - Automatically invalidates caches on scroll, resize, or element changes
- 🎯 **TypeScript support** - Full type safety with comprehensive TypeScript definitions
- 🔄 **Event-driven** - Listen for meaningful viewport changes with custom events
- 🧹 **Memory-safe** - Automatic cleanup of disconnected elements to prevent memory leaks
- 📦 **ESM/CJS support** - Compatible with both ES Modules and CommonJS

## Installation

```bash
npm install viewport-helper
```

## Quick Start

```typescript
import sizeManager from "viewport-helper";

// Get cached viewport dimensions (no reflow!)
const height = sizeManager.lvh(); // 100lvh in pixels
const smallHeight = sizeManager.svh(50); // 50svh in pixels
const width = sizeManager.innerWidth();

// Get all dimensions at once
const { lvh, svh, innerWidth, innerHeight } = sizeManager.getAll();

// Track element rectangles efficiently
const element = document.querySelector(".my-element") as HTMLElement;
const rect = sizeManager.rect(element); // Cached until element changes

// Listen for viewport changes
sizeManager.addEventListener("resize", (event) => {
  console.log("Viewport changed:", event.detail);
});
```

## API Reference

### Viewport Dimensions

#### `lvh(size?: number, round?: boolean): number`

Gets the cached large viewport height (lvh) in pixels.

```typescript
const fullHeight = sizeManager.lvh(); // 100lvh (default)
const halfHeight = sizeManager.lvh(50); // 50lvh
const preciseHeight = sizeManager.lvh(100, false); // Unrounded
```

#### `svh(size?: number, round?: boolean): number`

Gets the cached small viewport height (svh) in pixels.

```typescript
const fullHeight = sizeManager.svh(); // 100svh (default)
const quarterHeight = sizeManager.svh(25); // 25svh
```

#### `innerWidth(): number`

Gets the cached window.innerWidth value.

```typescript
const width = sizeManager.innerWidth();
```

#### `innerHeight(): number`

Gets the cached window.innerHeight value.

```typescript
const height = sizeManager.innerHeight();
```

#### `getAll(): object`

Gets all cached viewport dimensions at once.

```typescript
const dimensions = sizeManager.getAll();
// Returns: { lvh: number, svh: number, innerWidth: number, innerHeight: number }
```

### Element Rectangle Caching

#### `rect(element: HTMLElement): DOMRect`

Gets the cached bounding rectangle for an element. Safe to call repeatedly in animation loops.

```typescript
const element = document.querySelector(".box") as HTMLElement;

// First call measures and caches
const rect = sizeManager.rect(element);

// Subsequent calls return cached values until invalidated
requestAnimationFrame(() => {
  const cachedRect = sizeManager.rect(element); // No reflow!
  console.log(`Position: ${cachedRect.x}, ${cachedRect.y}`);
});
```

#### `untrack(element: HTMLElement): void`

Stops tracking an element's bounding rectangle and removes it from cache.

```typescript
sizeManager.untrack(element);
```

#### `clearTracked(): void`

Clears all tracked elements from the cache.

```typescript
sizeManager.clearTracked();
```

### Events

#### `resize` Event

Fired when viewport dimensions actually change (not on mobile scroll).

```typescript
sizeManager.addEventListener("resize", (event) => {
  const { lvh, svh, innerWidth, innerHeight, changed } = event.detail;

  if (changed.lvh) {
    console.log("Large viewport height changed to:", lvh);
  }

  if (changed.svh) {
    console.log("Small viewport height changed to:", svh);
  }
});
```

**Event Detail Interface:**

```typescript
interface SizeManagerResizeDetail {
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
```

### Cleanup

#### `destroy(): void`

Cleans up all resources used by the size manager.

```typescript
// Call during app teardown
sizeManager.destroy();
```

## Use Cases

### 1. Performance-Critical Animations

```typescript
import sizeManager from "viewport-helper";

const animateElement = (element: HTMLElement) => {
  requestAnimationFrame(() => {
    // No layout reflow - values are cached!
    const rect = sizeManager.rect(element);
    const viewportHeight = sizeManager.lvh();

    // Perform calculations safely
    if (rect.top > viewportHeight) {
      element.style.transform = "translateY(-100%)";
    }
  });
};
```

### 2. Responsive Design with Viewport Units

```typescript
import sizeManager from "viewport-helper";

const updateLayout = () => {
  const isMobile = sizeManager.innerWidth() < 768;
  const height = isMobile ? sizeManager.svh() : sizeManager.lvh();

  document.documentElement.style.setProperty(
    "--viewport-height",
    `${height}px`,
  );
};

sizeManager.addEventListener("resize", updateLayout);
updateLayout(); // Initial setup
```

### 3. Scroll-Based Effects

```typescript
import sizeManager from "viewport-helper";

const handleScroll = () => {
  document.querySelectorAll(".parallax").forEach((element) => {
    // Cached rect - no performance penalty!
    const rect = sizeManager.rect(element);
    const progress = rect.top / sizeManager.innerHeight();

    element.style.transform = `translateY(${progress * 50}px)`;
  });
};

window.addEventListener("scroll", handleScroll, { passive: true });
```

### 4. Dynamic Content Layout

```typescript
import sizeManager from "viewport-helper";

const positionModal = (modal: HTMLElement) => {
  const modalRect = sizeManager.rect(modal);
  const viewportHeight = sizeManager.lvh();
  const viewportWidth = sizeManager.innerWidth();

  // Center modal without causing reflow
  modal.style.left = `${(viewportWidth - modalRect.width) / 2}px`;
  modal.style.top = `${(viewportHeight - modalRect.height) / 2}px`;
};
```

## Browser Support

- Chrome/Edge 88+ (ResizeObserver, lvh/svh units)
- Firefox 89+
- Safari 13.1+

## Performance Benefits

- **Eliminates layout reflows** when accessing viewport dimensions
- **Caches element rectangles** until they actually change
- **Batches measurements** using RequestAnimationFrame
- **Automatic cleanup** of disconnected DOM elements
- **Smart invalidation** only when necessary

## License

MIT © [3dfactor](https://github.com/3dfactor)

