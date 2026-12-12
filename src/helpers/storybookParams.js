import { allModes } from '../../.storybook/modes';

export const storybookViewports = {
  Mobile: {
    name: 'Mobile',
    styles: {
      width: '360px',
      height: '800px',
    },
    type: 'mobile',
  },
};

export const mobileStoryParameters = {
  viewport: {
    options: storybookViewports,
    defaultViewport: 'Mobile',
  },
  chromatic: {
    disableSnapshot: true,
    modes: {
      'Mobile light theme': allModes['light mobile'],
      'Mobile dark theme': allModes['dark mobile'],
    },
    delay: 1000,
  },
};

export const mobileStoryGlobals = {
  viewport: {
    value: 'Mobile',
    isRotated: false,
  },
};

export const disableRtlModeParameters = {
  chromatic: {
    modes: {
      'Light theme RTL': { disable: true },
    },
  },
};

export const disableRtlAndDarkModeParameters = {
  chromatic: {
    modes: {
      'Light theme RTL': { disable: true },
      'Dark theme': { disable: true },
    },
  },
};

export const disableChromaticParameters = {
  chromatic: {
    disableSnapshot: true,
  },
};

// A 1280×1024 screen at 400% browser zoom leaves a 320×256 CSS-pixel viewport (WCAG 1.4.10 Reflow).
export const tinyViewportStoryParameters = {
  layout: 'fullscreen',
  viewport: {
    options: { TinyViewport: { name: 'Tiny viewport (320×256)', styles: { width: '320px', height: '256px' } } },
  },
  chromatic: {
    disableSnapshot: false,
    modes: {
      'Light theme': { disable: true },
      'Dark theme': { disable: true },
      'Light theme RTL': { disable: true },
      'Mobile light theme': { disable: true },
      'Mobile dark theme': { disable: true },
      'Tiny viewport': { ...allModes.light, viewport: { width: 320, height: 256 } },
    },
  },
};

export const tinyViewportStoryGlobals = {
  viewport: { value: 'TinyViewport', isRotated: false },
};
