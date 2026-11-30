import createInstanceCore from './createInstanceCore';

describe('createInstanceCore', () => {
  let warnSpy;

  beforeEach(() => {
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  const buildCore = () => {
    const Core = { Annotations: {} };
    Object.defineProperty(Core, 'ContentBoxEditor', {
      get: () => console.warn('Core.ContentBoxEditor is deprecated. Use Core.ContentEditSession instead.'),
      configurable: true,
      enumerable: true,
    });
    return Core;
  };

  it('does not read getters on the source Core', () => {
    createInstanceCore({}, buildCore(), {});
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('keeps the getter so it runs when the property is read', () => {
    const instanceCore = createInstanceCore({}, buildCore(), {});
    instanceCore.ContentBoxEditor;
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  it('merges base, Core and overrides in that order', () => {
    const instanceCore = createInstanceCore({ a: 'base', b: 'base' }, { b: 'core', c: 'core' }, { c: 'override' });
    expect(instanceCore).toEqual({ a: 'base', b: 'core', c: 'override' });
  });
});
