import getAppRect from './getAppRect';

describe('getAppRect', () => {
  let originalStorybook;
  let hadStorybookProperty;

  beforeEach(() => {
    hadStorybookProperty = Object.prototype.hasOwnProperty.call(window, 'storybook');
    originalStorybook = window.storybook;
  });

  afterEach(() => {
    if (hadStorybookProperty) {
      window.storybook = originalStorybook;
    } else {
      delete window.storybook;
    }
    jest.restoreAllMocks();
  });

  it('should return the app element rect from the default root in the normal viewer', () => {
    window.storybook = false;
    const appElement = document.getElementById('app');
    const appRect = { width: 640, height: 480 };
    jest.spyOn(appElement, 'getBoundingClientRect').mockReturnValue(appRect);

    expect(getAppRect()).toBe(appRect);
  });

  it('should use the provided root and returns undefined when the normal app element is missing', () => {
    window.storybook = false;
    const root = { getElementById: jest.fn(() => null) };

    expect(getAppRect(root)).toBeUndefined();
    expect(root.getElementById).toHaveBeenCalledWith('app');
  });

  it('should look up the Storybook root on the provided root', () => {
    window.storybook = true;
    const appRect = { width: 800, height: 600 };
    const appElement = { getBoundingClientRect: jest.fn(() => appRect) };
    const root = { getElementById: jest.fn(() => appElement) };

    expect(getAppRect(root)).toBe(appRect);
    expect(root.getElementById).toHaveBeenCalledWith('storybook-root');
  });

  it('should fall back to the document element rect when Storybook root is missing', () => {
    window.storybook = true;
    const documentRect = { width: 1024, height: 768 };
    const root = {
      getElementById: jest.fn(() => null),
      documentElement: { getBoundingClientRect: jest.fn(() => documentRect) },
    };

    expect(getAppRect(root)).toBe(documentRect);
    expect(root.documentElement.getBoundingClientRect).toHaveBeenCalledTimes(1);
  });
});
