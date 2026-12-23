import core from 'core';
import {
  calcPopupLeft,
  calcPopupTop,
  getAnnotationPopupPositionBasedOn,
  getAnnotationPosition,
  getContainingBlockDocOffset,
  getTextPopupPositionBasedOn,
  isAnnotationInView,
} from './getPopupPosition';
import { getWebComponentScale } from './getWebComponentScale';

jest.mock('core');
jest.mock('./getWebComponentScale', () => ({
  getWebComponentScale: jest.fn(() => ({ scaleX: 1, scaleY: 1 })),
}));

describe('getPopupPosition', () => {
  const originalCore = global.window && global.window.Core;
  const createAnnotation = (overrides = {}) => ({
    NoZoom: true,
    PageNumber: 1,
    getPageNumber: () => 1,
    getRect: () => ({
      x1: 10,
      y1: 20,
      x2: 40,
      y2: 60,
      getWidth: () => 30,
      getHeight: () => 40,
    }),
    ...overrides,
  });

  beforeAll(() => {
    window.Core = window.Core || {};
    window.Core.Annotations = window.Core.Annotations || {};
    window.Core.Annotations.StickyAnnotation = window.Core.Annotations.StickyAnnotation || function StickyAnnotation() {};
    window.Core.Annotations.WidgetAnnotation = window.Core.Annotations.WidgetAnnotation || function WidgetAnnotation() {};
  });

  afterAll(() => {
    if (originalCore === undefined) {
      delete window.Core;
    } else {
      window.Core = originalCore;
    }
  });

  beforeEach(() => {
    jest.clearAllMocks();
    window.innerWidth = 1200;
  });

  it('returns null bounds when converted coordinates are invalid for no-zoom annotation', () => {
    const annotation = createAnnotation();

    core.getDocumentViewer.mockReturnValue({ getPageCount: () => 1 });
    core.getDisplayModeObject.mockReturnValue({
      pageToWindow: jest.fn()
        .mockReturnValueOnce(undefined)
        .mockReturnValueOnce({ x: 200, y: 250 }),
    });
    core.getCompleteRotation.mockReturnValue(0);

    expect(getAnnotationPosition(annotation)).toEqual({ topLeft: null, bottomRight: null });
  });

  it('returns fallback position when annotation bounds are invalid', () => {
    const annotation = createAnnotation();

    core.getDocumentViewer.mockReturnValue({ getPageCount: () => 1 });
    core.getDisplayModeObject.mockReturnValue({
      pageToWindow: jest.fn().mockReturnValue(undefined),
    });
    core.getCompleteRotation.mockReturnValue(0);

    const position = getAnnotationPopupPositionBasedOn(annotation, {
      current: { getBoundingClientRect: jest.fn() },
    });

    expect(position).toEqual({ left: 0, top: 0 });
  });

  it('calcPopupLeft returns fallback left for invalid bounds', () => {
    const left = calcPopupLeft({ topLeft: null, bottomRight: { x: 10, y: 20 } }, { width: 100 }, 1);
    expect(left).toBe(0);
  });

  it('calcPopupTop returns fallback top for invalid bounds', () => {
    const top = calcPopupTop({ topLeft: null, bottomRight: { x: 10, y: 20 } }, { height: 80 }, 1);
    expect(top).toBe(0);
  });

  it('returns null bounds when document viewer is unavailable', () => {
    core.getDocumentViewer.mockReturnValue(null);
    const bounds = getAnnotationPosition(createAnnotation());
    expect(bounds).toEqual({ topLeft: null, bottomRight: null });
  });

  it('returns fallback position for malformed text quads', () => {
    const position = getTextPopupPositionBasedOn(undefined, {
      current: { getBoundingClientRect: jest.fn() },
    });
    expect(position).toEqual({ left: 0, top: 0 });
  });

  it('uses fallback popup dimensions when popup ref is missing', () => {
    const annotation = createAnnotation({ NoZoom: false });
    core.getDocumentViewer.mockReturnValue({ getPageCount: () => 1 });
    core.getDisplayModeObject.mockReturnValue({
      pageToWindow: jest.fn()
        .mockReturnValueOnce({ x: 100, y: 200 })
        .mockReturnValueOnce({ x: 200, y: 260 }),
    });
    core.getCompleteRotation.mockReturnValue(0);
    core.getScrollViewElement.mockReturnValue({
      scrollLeft: 0,
      scrollTop: 0,
      getBoundingClientRect: () => ({
        left: 0,
        top: 0,
        width: 800,
        height: 600,
      }),
    });

    const position = getAnnotationPopupPositionBasedOn(annotation, undefined);
    expect(position).toEqual({ left: 150, top: 277 });
  });

  it('should anchor a NoRotate annotation with the full page rotation but size its box directly from the zoomed rect', () => {
    const annotation = createAnnotation({ NoZoom: false, NoRotate: true });

    // The anchor corner (x1,y1) follows the page's full rotation, landing at (100, 200).
    const pageToWindow = jest.fn((point) => {
      if (point.x === 10 && point.y === 20) {
        return { x: 100, y: 200 };
      }
      throw new Error(`unexpected pageToWindow call with ${JSON.stringify(point)}`);
    });

    core.getDocumentViewer.mockReturnValue({ getPageCount: () => 1 });
    core.getDisplayModeObject.mockReturnValue({ pageToWindow });
    core.getCompleteRotation.mockReturnValue(1);
    core.getZoom.mockReturnValue(2);

    const bounds = getAnnotationPosition(annotation);

    // The box is (x2 - x1, y2 - y1) = (30, 40) in page space, scaled by zoom (2), regardless of rotation.
    expect(pageToWindow).toHaveBeenCalledTimes(1);
    expect(bounds).toEqual({ topLeft: { x: 100, y: 200 }, bottomRight: { x: 160, y: 280 } });
  });

  it('should return null bounds for a NoRotate annotation when the anchor conversion or the zoom is invalid', () => {
    const annotation = createAnnotation({ NoZoom: false, NoRotate: true });

    core.getDocumentViewer.mockReturnValue({ getPageCount: () => 1 });
    core.getCompleteRotation.mockReturnValue(1);

    // Anchor conversion fails (e.g. the page isn't laid out yet).
    core.getDisplayModeObject.mockReturnValue({ pageToWindow: jest.fn().mockReturnValue(undefined) });
    core.getZoom.mockReturnValue(1);
    expect(getAnnotationPosition(annotation)).toEqual({ topLeft: null, bottomRight: null });

    // Anchor conversion succeeds but zoom is unavailable.
    core.getDisplayModeObject.mockReturnValue({ pageToWindow: jest.fn().mockReturnValue({ x: 100, y: 200 }) });
    core.getZoom.mockReturnValue(undefined);
    expect(getAnnotationPosition(annotation)).toEqual({ topLeft: null, bottomRight: null });
  });

  it('should size a NoRotate annotation box the same way regardless of the complete rotation value', () => {
    // getCompleteRotation covers both the document's own page rotation and any rotation the viewer
    // applies on top of it (e.g. docViewer.rotateClockwise()); the box extent must not depend on it.
    const annotation = createAnnotation({ NoZoom: false, NoRotate: true });

    core.getDocumentViewer.mockReturnValue({ getPageCount: () => 1 });
    core.getDisplayModeObject.mockReturnValue({ pageToWindow: jest.fn().mockReturnValue({ x: 50, y: 60 }) });
    core.getZoom.mockReturnValue(1);

    core.getCompleteRotation.mockReturnValue(0);
    const boundsAtRotation0 = getAnnotationPosition(annotation);

    core.getCompleteRotation.mockReturnValue(1);
    const boundsAtRotation1 = getAnnotationPosition(annotation);

    expect(boundsAtRotation0).toEqual({ topLeft: { x: 50, y: 60 }, bottomRight: { x: 80, y: 100 } });
    expect(boundsAtRotation1).toEqual(boundsAtRotation0);
  });

  it('should keep a NoRotate NoZoom annotation screen-aligned instead of swapping its box for the page rotation', () => {
    const annotation = createAnnotation({ NoZoom: true, NoRotate: true });

    const pageToWindow = jest.fn().mockReturnValue({ x: 100, y: 200 });
    core.getDocumentViewer.mockReturnValue({ getPageCount: () => 1 });
    core.getDisplayModeObject.mockReturnValue({ pageToWindow });
    core.getCompleteRotation.mockReturnValue(1);
    core.getZoom.mockReturnValue(1);

    const bounds = getAnnotationPosition(annotation);

    // NoZoom annotations keep a fixed pixel size (30x40 here); a rotated page should not swap width/height.
    expect(bounds).toEqual({ topLeft: { x: 100, y: 200 }, bottomRight: { x: 130, y: 240 } });
  });

  it('should size a sticky note using the fixed NoZoom SIZE on an unrotated page', () => {
    const originalSize = window.Core.Annotations.StickyAnnotation['SIZE'];
    window.Core.Annotations.StickyAnnotation['SIZE'] = 20;

    const annotation = createAnnotation({ NoZoom: true, NoRotate: true });
    Object.setPrototypeOf(annotation, window.Core.Annotations.StickyAnnotation.prototype);

    const pageToWindow = jest.fn()
      .mockReturnValueOnce({ x: 100, y: 200 })
      .mockReturnValueOnce({ x: 400, y: 600 });

    core.getDocumentViewer.mockReturnValue({ getPageCount: () => 1 });
    core.getDisplayModeObject.mockReturnValue({ pageToWindow });
    core.getCompleteRotation.mockReturnValue(0);

    let bounds;
    try {
      bounds = getAnnotationPosition(annotation);
    } finally {
      window.Core.Annotations.StickyAnnotation['SIZE'] = originalSize;
    }

    // Notes use a fixed SIZE x SIZE box, with 20% extra width, when rotation === 0.
    expect(bounds).toEqual({ topLeft: { x: 100, y: 200 }, bottomRight: { x: 124, y: 220 } });
  });

  it('should not apply the NoRotate box-extent handling to a sticky note even though notes are always NoRotate', () => {
    const originalSize = window.Core.Annotations.StickyAnnotation['SIZE'];
    window.Core.Annotations.StickyAnnotation['SIZE'] = 20;

    const annotation = createAnnotation({
      NoZoom: true,
      NoRotate: true,
      getRect: () => ({
        x1: 10, y1: 20, x2: 40, y2: 60, getWidth: () => 30, getHeight: () => 40,
      }),
    });
    Object.setPrototypeOf(annotation, window.Core.Annotations.StickyAnnotation.prototype);

    const pageToWindow = jest.fn()
      .mockReturnValueOnce({ x: 100, y: 200 })
      .mockReturnValueOnce({ x: 400, y: 600 });

    core.getDocumentViewer.mockReturnValue({ getPageCount: () => 1 });
    core.getDisplayModeObject.mockReturnValue({ pageToWindow });
    core.getCompleteRotation.mockReturnValue(1);

    let bounds;
    try {
      bounds = getAnnotationPosition(annotation);
    } finally {
      window.Core.Annotations.StickyAnnotation['SIZE'] = originalSize;
    }

    expect(core.getZoom).not.toHaveBeenCalled();
    expect(pageToWindow).toHaveBeenCalledTimes(2);
    // Notes keep their existing rotation-aware sizing (SIZE * 1.2 wide, SIZE tall) for rotation !== 0.
    expect(bounds).toEqual({ topLeft: { x: 100, y: 200 }, bottomRight: { x: 124, y: 220 } });
  });

  it('calcPopupTop returns fallback top when scroll container is unavailable', () => {
    core.getScrollViewElement.mockReturnValue(null);
    const top = calcPopupTop({ topLeft: { x: 10, y: 20 }, bottomRight: { x: 30, y: 40 } }, { height: 80 }, 1);
    expect(top).toBe(0);
  });

  it('calcPopupTop uses the anchor node Web Component host offset', () => {
    const originalIsWebComponent = window.isApryseWebViewerWebComponent;
    window.isApryseWebViewerWebComponent = true;
    core.getScrollViewElement.mockReturnValue({
      scrollLeft: 0,
      scrollTop: 0,
      getBoundingClientRect: () => ({ top: 0, left: 0, width: 800, height: 600 }),
    });
    const anchorNode = {
      getRootNode: () => ({
        host: {
          getBoundingClientRect: () => ({ top: 30, left: 40 }),
        },
      }),
    };

    try {
      const top = calcPopupTop(
        { topLeft: { x: 10, y: 100 }, bottomRight: { x: 30, y: 120 } },
        { height: 20 },
        1,
        anchorNode,
        17,
      );

      expect(top).toBe(107);
    } finally {
      window.isApryseWebViewerWebComponent = originalIsWebComponent;
    }
  });

  it('returns the Web Component containing block document offset', () => {
    window.isApryseWebViewerWebComponent = true;
    Object.defineProperty(window, 'pageXOffset', { configurable: true, value: 15 });
    Object.defineProperty(window, 'pageYOffset', { configurable: true, value: 25 });
    const anchorNode = {
      getRootNode: () => ({
        host: {
          getBoundingClientRect: () => ({ top: 30, left: 40 }),
        },
      }),
    };

    expect(getContainingBlockDocOffset(anchorNode)).toEqual({ top: 55, left: 55 });

    window.isApryseWebViewerWebComponent = false;
    Object.defineProperty(window, 'pageXOffset', { configurable: true, value: 0 });
    Object.defineProperty(window, 'pageYOffset', { configurable: true, value: 0 });
  });

  it('calcPopupLeft tolerates invalid scaleX values', () => {
    core.getScrollViewElement.mockReturnValue({ scrollLeft: 0 });
    getWebComponentScale.mockReturnValue({ scaleX: 0, scaleY: 1 });

    const left = calcPopupLeft({ topLeft: { x: 100, y: 20 }, bottomRight: { x: 300, y: 40 } }, { width: 100 }, 1);
    expect(left).toBe(150);
  });

  it('calcPopupLeft uses Core.getScrollLeft to handle RTL scroll positions', () => {
    const originalGetScrollLeft = window.Core.getScrollLeft;
    window.Core.getScrollLeft = jest.fn().mockReturnValue(-200);
    core.getScrollViewElement.mockReturnValue({ scrollLeft: 200 });

    const left = calcPopupLeft(
      { topLeft: { x: 100, y: 20 }, bottomRight: { x: 300, y: 40 } },
      { width: 100 },
      1,
    );
    // annotCenter (200) - scrollLeft (-200) - scaledWidth/2 (50) = 350
    expect(left).toBe(350);

    window.Core.getScrollLeft = originalGetScrollLeft;
  });

  it('calcPopupLeft preserves a Core.getScrollLeft return value of 0 (RTL rightmost)', () => {
    const originalGetScrollLeft = window.Core.getScrollLeft;
    window.Core.getScrollLeft = jest.fn().mockReturnValue(0);
    core.getScrollViewElement.mockReturnValue({ scrollLeft: 500 });

    const left = calcPopupLeft(
      { topLeft: { x: 100, y: 20 }, bottomRight: { x: 300, y: 40 } },
      { width: 100 },
      1,
    );
    // annotCenter (200) - scrollLeft (0) - scaledWidth/2 (50) = 150
    expect(left).toBe(150);

    window.Core.getScrollLeft = originalGetScrollLeft;
  });

  describe('isAnnotationInView', () => {
    const createScrollContainer = ({ scrollTop = 0, scrollLeft = 0 } = {}) => ({
      getBoundingClientRect: () => ({
        top: 0,
        bottom: 600,
        left: 0,
        right: 800,
        width: 800,
        height: 600,
      }),
      scrollTop,
      scrollLeft,
    });

    const setupAnnotationPosition = (topLeft, bottomRight) => {
      core.getDocumentViewer.mockReturnValue({ getPageCount: () => 5 });
      core.getDisplayModeObject.mockReturnValue({
        pageToWindow: jest.fn()
          .mockReturnValueOnce(topLeft)
          .mockReturnValueOnce(bottomRight),
      });
      core.getCompleteRotation.mockReturnValue(0);
    };

    it('returns true when annotation is fully within the visible area', () => {
      setupAnnotationPosition({ x: 100, y: 200 }, { x: 200, y: 300 });
      const scrollContainer = createScrollContainer();
      const annotation = createAnnotation({ NoZoom: false });
      expect(isAnnotationInView(annotation, scrollContainer)).toBe(true);
    });

    it('returns true when annotation is partially visible', () => {
      const scrollContainer = createScrollContainer();
      const annotation = createAnnotation({ NoZoom: false });

      // Partially visible at the bottom
      setupAnnotationPosition({ x: 100, y: 550 }, { x: 200, y: 650 });
      expect(isAnnotationInView(annotation, scrollContainer)).toBe(true);

      // Partially visible at the top
      setupAnnotationPosition({ x: 100, y: -50 }, { x: 200, y: 50 });
      expect(isAnnotationInView(annotation, scrollContainer)).toBe(true);

      // Partially visible at the right
      setupAnnotationPosition({ x: 750, y: 200 }, { x: 850, y: 300 });
      expect(isAnnotationInView(annotation, scrollContainer)).toBe(true);

      // Partially visible at the left
      setupAnnotationPosition({ x: -50, y: 200 }, { x: 50, y: 300 });
      expect(isAnnotationInView(annotation, scrollContainer)).toBe(true);
    });

    it('returns false when annotation is completely outside the visible area', () => {
      const scrollContainer = createScrollContainer();
      const annotation = createAnnotation({ NoZoom: false });

      // Completely above
      setupAnnotationPosition({ x: 100, y: -200 }, { x: 100, y: -100 });
      expect(isAnnotationInView(annotation, scrollContainer)).toBe(false);

      // Completely below
      setupAnnotationPosition({ x: 100, y: 700 }, { x: 100, y: 800 });
      expect(isAnnotationInView(annotation, scrollContainer)).toBe(false);

      // Completely to the right
      setupAnnotationPosition({ x: 900, y: 200 }, { x: 1000, y: 300 });
      expect(isAnnotationInView(annotation, scrollContainer)).toBe(false);

      // Completely to the left
      setupAnnotationPosition({ x: -200, y: 200 }, { x: -100, y: 300 });
      expect(isAnnotationInView(annotation, scrollContainer)).toBe(false);
    });

    it('accounts for scroll offsets', () => {
      const annotation = createAnnotation({ NoZoom: false });

      // Scrolled down — annotation above visible area
      const scrolledDown = createScrollContainer({ scrollTop: 500 });
      setupAnnotationPosition({ x: 100, y: 200 }, { x: 200, y: 300 });
      expect(isAnnotationInView(annotation, scrolledDown)).toBe(false);

      // Scrolled right — annotation to the left of visible area
      const scrolledRight = createScrollContainer({ scrollLeft: 500 });
      setupAnnotationPosition({ x: 100, y: 200 }, { x: 200, y: 300 });
      expect(isAnnotationInView(annotation, scrolledRight)).toBe(false);
    });

    it('returns false for invalid inputs', () => {
      // getAnnotationPosition returns invalid bounds
      const scrollContainer = createScrollContainer();
      const annotation = createAnnotation({ NoZoom: false });
      expect(isAnnotationInView(annotation, scrollContainer)).toBe(false);

      // Null scrollContainer
      setupAnnotationPosition({ x: 100, y: 200 }, { x: 200, y: 300 });
      expect(isAnnotationInView(annotation, null)).toBe(false);
    });
  });
});
