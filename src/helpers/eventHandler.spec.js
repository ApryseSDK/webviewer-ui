import createEventHandler from './eventHandler';
import * as eventListeners from 'src/event-listeners';

const mockToolModeUpdatedListener = jest.fn();
const mockCore = new Proxy({}, {
  get: (target, prop) => {
    if (!(prop in target)) {
      target[prop] = jest.fn(() => ({ addEventListener: jest.fn(), removeEventListener: jest.fn() }));
    }
    return target[prop];
  },
});

jest.mock('src/event-listeners', () => {
  const actual = jest.requireActual('src/event-listeners');
  const listeners = Object.fromEntries(Object.keys(actual).map((name) => [name, jest.fn(() => jest.fn())]));
  listeners.onToolModeUpdated = jest.fn(() => mockToolModeUpdatedListener);
  return listeners;
});
jest.mock('helpers/hotkeysManager', () => ({ getHotkeysManager: jest.fn(() => ({ destroy: jest.fn() })) }));
jest.mock('core/documentViewers', () => ({
  ...jest.requireActual('core/documentViewers'),
  bindToInstance: (instanceId, listener) => (...args) => listener(...args),
}));
jest.mock('hooks/useCore/useCore', () => ({ getInstanceCore: jest.fn(() => mockCore) }));
jest.mock('selectors', () => ({ __esModule: true, default: { getInstanceId: jest.fn(() => 1) } }));

describe('eventHandler', () => {
  const documentViewerKey = 1;
  let eventHandler;
  let store;

  const getRegisteredToolModeListener = () =>
    mockCore.addEventListener.mock.calls.find(([event]) => event === 'toolModeUpdated')[1];

  beforeEach(() => {
    mockCore.addEventListener.mockClear();
    mockCore.removeEventListener.mockClear();
    mockToolModeUpdatedListener.mockClear();
    eventListeners.onToolModeUpdated.mockClear();
    store = { dispatch: jest.fn(), getState: jest.fn(() => ({})) };
    eventHandler = createEventHandler(store, documentViewerKey);
  });

  it('should register a toolModeUpdated listener that delegates to the created listener', () => {
    eventHandler.addEventHandlers();

    expect(eventListeners.onToolModeUpdated).toHaveBeenCalledWith(store.dispatch, store);
    expect(mockCore.addEventListener).toHaveBeenCalledWith(
      'toolModeUpdated',
      expect.any(Function),
      undefined,
      documentViewerKey,
    );

    getRegisteredToolModeListener()('a', 'b');
    expect(mockToolModeUpdatedListener).toHaveBeenCalledWith('a', 'b');
  });

  it('should remove the same toolModeUpdated listener when removing event handlers', () => {
    eventHandler.addEventHandlers();
    const added = getRegisteredToolModeListener();
    eventHandler.removeEventHandlers();

    expect(mockCore.removeEventListener).toHaveBeenCalledWith('toolModeUpdated', added, documentViewerKey);
  });
});
