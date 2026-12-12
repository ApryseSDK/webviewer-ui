import React from 'react';
import { render, act, screen, fireEvent } from '@testing-library/react';
import ThumbnailsPanel from './ThumbnailsPanel';
import useCore from 'hooks/useCore';
import actions from 'actions';
import { getTranslatedText } from 'helpers/testTranslationHelper';

import { createAnnouncement } from 'helpers/accessibility';

jest.mock('helpers/accessibility', () => ({
  ...jest.requireActual('helpers/accessibility'),
  createAnnouncement: jest.fn(),
}));

// --- Event system mock ---
// Simulates key-scoped addEventListener/removeEventListener like the real useCore wrapper.
// Tests can fire events via fireViewerEvent(key, event, ...args).
const listenersByKey = {};

function addListener(key, event, handler) {
  if (!listenersByKey[key]) {
    listenersByKey[key] = {};
  }
  if (!listenersByKey[key][event]) {
    listenersByKey[key][event] = [];
  }
  listenersByKey[key][event].push(handler);
}

function removeListener(key, event, handler) {
  if (!listenersByKey[key]?.[event]) {
    return;
  }
  listenersByKey[key][event] = listenersByKey[key][event].filter((h) => h !== handler);
}

function fireViewerEvent(key, event, ...args) {
  (listenersByKey[key]?.[event] || []).forEach((h) => h(...args));
}

function clearAllListeners() {
  Object.keys(listenersByKey).forEach((k) => delete listenersByKey[k]);
}

// --- Core mock ---
const mockDrawAnnotations = jest.fn();
const mockSetAnnotationCanvasTransform = jest.fn();

function createMockCoreForKey(key) {
  return {
    addEventListener: jest.fn((event, handler) => addListener(key, event, handler)),
    removeEventListener: jest.fn((event, handler) => removeListener(key, event, handler)),
    getDocument: jest.fn(() => ({
      getType: () => 'pdf',
      getPageInfo: () => ({ width: 100, height: 100 }),
      isWebViewerServerDocument: () => false,
    })),
    getPageWidth: jest.fn(() => 100),
    getPageHeight: jest.fn(() => 100),
    getRotation: jest.fn(() => 0),
    getCompleteRotation: jest.fn(() => 0),
    getTotalPages: jest.fn(() => 3),
    getCurrentPage: jest.fn(() => 1),
    setCurrentPage: jest.fn(),
    cancelLoadThumbnail: jest.fn(),
    drawAnnotations: mockDrawAnnotations,
    setAnnotationCanvasTransform: mockSetAnnotationCanvasTransform,
    movePages: jest.fn(),
  };
}

let activeMockKey = 1;
let mockCoresByKey = {};

function getMockCore(key) {
  if (!mockCoresByKey[key]) {
    mockCoresByKey[key] = createMockCoreForKey(key);
  }
  return mockCoresByKey[key];
}

jest.mock('hooks/useCore', () => ({
  __esModule: true,
  default: jest.fn(),
}));

// --- Component mocks ---
jest.mock('components/Thumbnail', () => {
  const React = require('react');
  return React.forwardRef(function MockThumbnail(props, ref) {
    React.useEffect(() => {
      const containerId = `pageThumb${  props.index}`;
      const container = global.document.getElementById(containerId);
      if (container && props.onLoad) {
        props.onLoad(props.index, container, props.index + 100);
      }
      return () => {
        if (props.onRemove) {
          props.onRemove(props.index);
        }
      };
    }, []);

    const thumbId = `pageThumb${  props.index}`;
    return (
      <div data-testid={`thumbnail-${  props.index}`} data-is-draggable={props.isDraggable}>
        <div id={thumbId} className="thumbnail">
          <canvas className="page-image" width="100" height="100" />
        </div>
      </div>
    );
  });
});

jest.mock('react-virtualized', () => {
  const R = require('react');
  return {
    List: R.forwardRef(function MockList({ rowCount, rowRenderer }, ref) {
      R.useImperativeHandle(ref, () => ({ scrollToRow: jest.fn() }));
      const children = Array.from({ length: rowCount }, (_, i) =>
        R.createElement('div', { key: i }, rowRenderer({ index: i, key: i, style: {} }))
      );
      return R.createElement('div', { 'data-testid': 'virtual-list' }, ...children);
    }),
  };
});

jest.mock('react-measure', () => {
  return {
    __esModule: true,
    default: ({ children, onResize }) => {
      if (onResize) {
        setTimeout(() => onResize({ bounds: { width: 200, height: 600 } }), 0);
      }
      return children({ measureRef: jest.fn() });
    },
  };
});

jest.mock('helpers/device', () => ({ isIE11: false, isMobile: () => false }));
jest.mock('helpers/fireEvent', () => jest.fn());
jest.mock('helpers/pageManipulation', () => ({
  extractPagesToMerge: jest.fn(),
  mergeDocument: jest.fn(),
  mergeExternalWebViewerDocument: jest.fn(),
}));

jest.mock('helpers/getRootNode', () => ({
  __esModule: true,
  default: jest.fn(() => global.document),
}));

const mockInitialState = {
  viewer: {
    openElements: { leftPanel: true },
    disabledElements: {},
    selectedThumbnailPageIndexes: [],
    thumbnailSelectingPages: false,
    shiftKeyThumbnailsPivotIndex: null,
    thumbnailSelectionMode: 'thumbnail',
  },
};

const TestThumbnailsPanel = withProviders(ThumbnailsPanel, mockInitialState);
const StandaloneTestThumbnailsPanel = withProviders(ThumbnailsPanel, {
  viewer: {
    ...mockInitialState.viewer,
    panelWidths: {
      leftPanel: 264,
      standalonePanel: 400,
    },
    selectedThumbnailPageIndexes: [0],
    thumbnailSelectingPages: true,
    customPanels: [],
    multiPageManipulationControls: [
      { dataElement: 'leftPanelPageTabsRotate' },
      { type: 'divider' },
      { dataElement: 'leftPanelPageTabsMove' },
      { type: 'divider' },
      { dataElement: 'leftPanelPageTabsMore' },
    ],
  },
});
const ContentEditThumbnailsPanel = withProviders(ThumbnailsPanel, {
  ...mockInitialState,
  viewer: {
    ...mockInitialState.viewer,
    isContentEditingEnabled: true,
  },
});

describe('ThumbnailsPanel page operations', () => {
  beforeEach(() => {
    createAnnouncement.mockClear();
    useCore.mockReturnValue({ core: getMockCore(activeMockKey) });
  });

  const renderPanel = () => {
    const { container } = render(<TestThumbnailsPanel panelSelector="panel1" />);
    return {
      slider: container.querySelector('input[type="range"]'),
      zoomInButton: container.querySelector('[data-element="zoomThumbInButton"]'),
      zoomOutButton: container.querySelector('[data-element="zoomThumbOutButton"]'),
    };
  };

  it('should disable thumbnail dragging in content edit mode', () => {
    render(<ContentEditThumbnailsPanel panelSelector="panel1" />);

    expect(screen.getByTestId('thumbnail-0')).toHaveAttribute('data-is-draggable', 'false');
  });

  it('should announce the new thumbnail size when zooming in with the + button', () => {
    const { zoomInButton } = renderPanel();

    act(() => {
      zoomInButton.click();
    });

    expect(createAnnouncement).toHaveBeenLastCalledWith('Zoom 200');
  });

  it('should announce the new thumbnail size when zooming out with the - button', () => {
    const { zoomOutButton } = renderPanel();

    act(() => {
      zoomOutButton.click();
    });

    expect(createAnnouncement).toHaveBeenLastCalledWith('Zoom 100');
  });

  it('should not zoom past 1000 with the + button and announce the unchanged size', () => {
    const { slider, zoomInButton } = renderPanel();

    act(() => {
      fireEvent.change(slider, { target: { value: '1' } });
    });
    act(() => {
      zoomInButton.click();
    });

    expect(Number(slider.value)).toBeCloseTo(1);
    expect(createAnnouncement).toHaveBeenLastCalledWith('Zoom 1000');
  });

  it('should zoom in to the 1000 maximum from an off-step slider position', () => {
    const { slider, zoomInButton } = renderPanel();

    act(() => {
      fireEvent.change(slider, { target: { value: '0.975' } });
    });
    act(() => {
      zoomInButton.click();
    });

    expect(createAnnouncement).toHaveBeenLastCalledWith('Zoom 1000');
  });

  it('should clamp to 100 when zooming out from an off-step size near the minimum', () => {
    const { slider, zoomOutButton } = renderPanel();

    act(() => {
      fireEvent.change(slider, { target: { value: '0.12' } });
    });
    act(() => {
      zoomOutButton.click();
    });

    expect(createAnnouncement).toHaveBeenLastCalledWith('Zoom 100');
  });

  it('should keep the slider thumb and announced size at 100 when dragged below the minimum', () => {
    const { slider } = renderPanel();

    act(() => {
      fireEvent.change(slider, { target: { value: '0' } });
    });

    expect(slider.getAttribute('aria-valuetext')).toMatch(/100$/);
  });

  it('should announce a whole-number size when the slider is dragged to a fractional position', () => {
    const { slider } = renderPanel();

    act(() => {
      fireEvent.change(slider, { target: { value: '0.57' } });
    });

    expect(slider.getAttribute('aria-valuetext')).toMatch(/570$/);
  });
});

describe('ThumbnailsPanel right click', () => {
  const RightClickThumbnailsPanel = withProviders(ThumbnailsPanel, {
    viewer: {
      ...mockInitialState.viewer,
      pageManipulationOverlayOpenByRightClick: true,
    },
  });
  let openElementsSpy;

  const rightClickFirstThumbnail = () => {
    render(<RightClickThumbnailsPanel panelSelector="panel1" />);
    fireEvent.contextMenu(screen.getByTestId('thumbnail-0'));
  };

  beforeEach(() => {
    mockCoresByKey = {};
    useCore.mockReturnValue({ core: getMockCore(activeMockKey) });
    openElementsSpy = jest.spyOn(actions, 'openElements').mockReturnValue({ type: 'MOCK_OPEN_ELEMENTS' });
  });

  afterEach(() => {
    openElementsSpy.mockRestore();
  });

  it('opens the page manipulation flyout for a regular document', () => {
    rightClickFirstThumbnail();

    expect(openElementsSpy).toHaveBeenCalledWith(['pageManipulationFlyout']);
  });

  it('does not open the page manipulation flyout for a WebViewer Server document', () => {
    getMockCore(activeMockKey).getDocument.mockReturnValue({
      getType: () => 'webviewerServer',
      getPageInfo: () => ({ width: 100, height: 100 }),
      isWebViewerServerDocument: () => true,
    });

    rightClickFirstThumbnail();

    expect(openElementsSpy).not.toHaveBeenCalled();
  });
});

describe('ThumbnailsPanel annotation rendering', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    clearAllListeners();
    mockDrawAnnotations.mockClear();
    mockSetAnnotationCanvasTransform.mockClear();
    activeMockKey = 1;
    mockCoresByKey = {};

    useCore.mockImplementation(() => ({
      core: getMockCore(activeMockKey),
    }));

    // Provide getCanvasMultiplier
    window.Core = { getCanvasMultiplier: () => 1 };
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows expanded page controls based on the standalone panel width', () => {
    render(<StandaloneTestThumbnailsPanel dataElement="standalonePanel" />);

    expect(screen.getByRole('button', { name: getTranslatedText('action.insert') })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: getTranslatedText('action.more') })).not.toBeInTheDocument();
  });

  it('should cancel debounced annotation renders on viewer switch (core change)', () => {
    const { rerender } = render(<TestThumbnailsPanel panelSelector="panel1" />);
    act(() => jest.advanceTimersByTime(0));

    // Simulate annotationChanged on viewer 1 to trigger annotation rendering
    const annot = { PageNumber: 1, Listable: true };
    act(() => fireViewerEvent(1, 'annotationChanged', [annot]));

    // drawAnnotations should NOT have been called yet (debounced by 112ms)
    expect(mockDrawAnnotations).not.toHaveBeenCalled();

    // Switch viewers before debounce fires
    activeMockKey = 2;
    useCore.mockImplementation(() => ({
      core: getMockCore(activeMockKey),
    }));
    rerender(<TestThumbnailsPanel panelSelector="panel1" />);

    // Advance past the debounce window
    act(() => jest.advanceTimersByTime(200));

    // The old debounced drawAnnotations should have been cancelled,
    // so drawAnnotations should NOT have been called with viewer 1's annotations
    expect(mockDrawAnnotations).not.toHaveBeenCalled();
  });

  it('should remove annotation canvases from DOM on thumbnail removal', () => {
    const { unmount } = render(<TestThumbnailsPanel panelSelector="panel1" />);
    act(() => jest.advanceTimersByTime(0));

    // Add an annotation canvas to the thumbnail container (simulating what updateAnnotations does)
    const thumbContainer = document.getElementById('pageThumb0');
    expect(thumbContainer).toBeTruthy();

    const annotCanvas = document.createElement('canvas');
    annotCanvas.className = 'annotation-image';
    thumbContainer.appendChild(annotCanvas);

    expect(thumbContainer.querySelector('.annotation-image')).toBeTruthy();

    // Unmount triggers Thumbnail cleanup → onRemove → removes annotation canvases from DOM
    unmount();
    expect(thumbContainer.querySelector('.annotation-image')).toBeFalsy();
  });

  it('should use pageNumber (1-based) not pageIndex (0-based) for debounce map keying', () => {
    render(<TestThumbnailsPanel panelSelector="panel1" />);
    act(() => jest.advanceTimersByTime(0));

    // Fire annotationChanged for page 1 (pageIndex 0)
    const annot = { PageNumber: 1, Listable: true };
    act(() => fireViewerEvent(1, 'annotationChanged', [annot]));

    // Let debounce fire
    act(() => jest.advanceTimersByTime(200));

    // drawAnnotations should have been called (verifies the debounce map works)
    // The key thing is that it doesn't crash — previously the onRemove
    // used pageIndex=0 to look up the debounce map which was keyed by pageNumber=1
    expect(mockDrawAnnotations).toHaveBeenCalled();
  });

  it('should cancel all annotation renders when annotation listener effect re-runs', () => {
    const { rerender } = render(<TestThumbnailsPanel panelSelector="panel1" />);
    act(() => jest.advanceTimersByTime(0));

    // Fire annotationChanged to create a debounced entry
    const annot = { PageNumber: 1, Listable: true };
    act(() => fireViewerEvent(1, 'annotationChanged', [annot]));

    // Switch viewers which causes the [core, thumbnailSize, numberOfColumns] effect to re-run
    activeMockKey = 2;
    useCore.mockImplementation(() => ({
      core: getMockCore(activeMockKey),
    }));
    rerender(<TestThumbnailsPanel panelSelector="panel1" />);

    // Advance past debounce — old debounce should have been cancelled
    act(() => jest.advanceTimersByTime(200));

    // Old viewer's drawAnnotations should not have been called
    expect(mockDrawAnnotations).not.toHaveBeenCalled();
  });

  it('should skip non-Listable annotations in annotationChanged handler', () => {
    render(<TestThumbnailsPanel panelSelector="panel1" />);
    act(() => jest.advanceTimersByTime(0));

    // Fire annotationChanged with a non-Listable annotation
    const nonListableAnnot = { PageNumber: 1, Listable: false };
    act(() => fireViewerEvent(1, 'annotationChanged', [nonListableAnnot]));

    // Let debounce fire
    act(() => jest.advanceTimersByTime(200));

    // drawAnnotations should NOT have been called for non-listable annotations
    expect(mockDrawAnnotations).not.toHaveBeenCalled();
  });

  it('should deduplicate annotations for the same page in annotationChanged', () => {
    render(<TestThumbnailsPanel panelSelector="panel1" />);
    act(() => jest.advanceTimersByTime(0));

    // Fire annotationChanged with multiple annotations on the same page
    const annots = [
      { PageNumber: 1, Listable: true },
      { PageNumber: 1, Listable: true },
      { PageNumber: 1, Listable: true },
    ];
    act(() => fireViewerEvent(1, 'annotationChanged', annots));

    // Let debounce fire
    act(() => jest.advanceTimersByTime(200));

    // drawAnnotations should be called once (deduped + debounced), not three times
    expect(mockDrawAnnotations).toHaveBeenCalledTimes(1);
  });

  it('should not fire old viewer annotation events after viewer switch', () => {
    const { rerender } = render(<TestThumbnailsPanel panelSelector="panel1" />);
    act(() => jest.advanceTimersByTime(0));

    // Switch to viewer 2
    activeMockKey = 2;
    useCore.mockImplementation(() => ({
      core: getMockCore(activeMockKey),
    }));
    rerender(<TestThumbnailsPanel panelSelector="panel1" />);
    act(() => jest.advanceTimersByTime(0));

    // Fire annotationChanged on the OLD viewer (key 1) — should not trigger updateAnnotations
    const annot = { PageNumber: 1, Listable: true };
    act(() => fireViewerEvent(1, 'annotationChanged', [annot]));
    act(() => jest.advanceTimersByTime(200));

    // No draw should have happened since the listener was removed from viewer 1
    expect(mockDrawAnnotations).not.toHaveBeenCalled();
  });

  it('should clear debounce map on document loaded', () => {
    render(<TestThumbnailsPanel panelSelector="panel1" />);
    act(() => jest.advanceTimersByTime(0));

    // Fire annotationChanged to populate the debounce map
    const annot = { PageNumber: 1, Listable: true };
    act(() => fireViewerEvent(1, 'annotationChanged', [annot]));

    // Now fire documentLoaded which should clear the map
    act(() => fireViewerEvent(1, 'documentLoaded'));

    // Advance past debounce — the old debounced call should have been cancelled
    act(() => jest.advanceTimersByTime(200));

    // drawAnnotations should not have been called (debounce was cancelled on documentLoaded)
    expect(mockDrawAnnotations).not.toHaveBeenCalled();
  });
});
