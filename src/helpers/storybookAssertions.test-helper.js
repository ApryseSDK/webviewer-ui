import { expect } from 'storybook/test';

/**
 * Scrolls an element into view and asserts a user can see and click it.
 * Hit-testing its corners and center fails if any part is off-screen,
 * clipped by a scroll container, or covered by another element.
 * @ignore
 * @param {HTMLElement} element The element that must be reachable
 */
export const expectScrolledIntoFullView = (element) => {
  element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const { top, bottom, left, right } = element.getBoundingClientRect();
  const inset = 1; // Stay inside the box despite sub-pixel rounding
  const points = [[left + inset, top + inset], [right - inset, bottom - inset], [(left + right) / 2, (top + bottom) / 2]];

  points.forEach(([x, y]) => {
    const hit = document.elementFromPoint(x, y);
    // An ancestor hit is fine: elements with `pointer-events: none` pass hit-testing through to their parent
    const isVisible = !!hit && (element.contains(hit) || hit.contains(element));
    expect(isVisible, `.${element.className} at (${x}, ${y}) is hidden behind .${hit?.className}`).toBe(true);
  });
};
