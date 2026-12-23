import React from 'react';
import core from 'core';
import useOnAnnotationPopupOpen from './useOnAnnotationPopupOpen';
import getAnnotationPopupButtons from 'helpers/getAnnotationPopupButtons';
import DataElements from 'constants/dataElement';

import { useSelector, Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import initialState from 'src/redux/initialState';
import rootReducer from 'reducers/rootReducer';

import { renderHook } from '@testing-library/react-hooks';
import { act } from 'react-dom/test-utils';

const mockDispatch = jest.fn();

jest.mock('react-redux', () => ({
  ...jest.requireActual('react-redux'),
  useSelector: jest.fn(),
  useDispatch: () => mockDispatch,
}));

core.isAnnotationSelected = () => true;
core.getScrollViewElement = () => {};
core.getDocumentViewer = () => ({
  getContentEditManager: () => {},
  getAnnotationHistoryManager: () => {},
  getMeasurementManager: () => {},
  getAnnotationManager: () => ({
    deselectAllAnnotations: () => {},
    selectAnnotation: () => {},
    getEditBoxManager: () => {},
    getFormFieldCreationManager: () => {},
  }),
});

const lineAnnot = new window.Core.Annotations.LineAnnotation();

function getMockOnAnnotationChangedHandler(state) {
  const store = configureStore({
    reducer: rootReducer(),
    preloadedState: state,
  });

  useSelector.mockImplementation((callback) => callback(state));

  let onAnnotationChangedHandler;
  core.addEventListener = (event, handler) => {
    if (event === 'annotationChanged') {
      onAnnotationChangedHandler = handler;
    }
  };

  const { result } = renderHook(() => useOnAnnotationPopupOpen(), {
    wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
  });

  expect(result.error).toBeUndefined();
  return onAnnotationChangedHandler;
}

describe('useOnAnnotationPopupOpen hook', () => {
  let reduxState;

  beforeEach(() => {
    reduxState = {
      ...initialState,
      viewer: {
        ...initialState.viewer,
        openElements: {
          ...initialState.viewer.openElements,
        }
      }
    };
  });

  afterEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  it('Modify annotationChanged event opens AnnotationPopup if ScaleOverlayContainer is closed', () => {
    reduxState.viewer.openElements.scaleOverlayContainer = false;
    const onAnnotationChangedHandler = getMockOnAnnotationChangedHandler(reduxState);
    act(() => onAnnotationChangedHandler([lineAnnot], 'modify'));
    expect(mockDispatch.mock.calls.length).toBe(1);
  });

  it('cannot modify the selection when read-only mode starts in the same task as the selection', () => {
    const store = configureStore({ reducer: rootReducer(), preloadedState: reduxState });
    useSelector.mockImplementation((callback) => callback(reduxState));
    const handlers = {};
    jest.spyOn(core, 'addEventListener').mockImplementation((event, handler) => {
      handlers[event] = handler;
    });
    jest.spyOn(core, 'removeEventListener').mockImplementation(() => {});
    let isReadOnly = false;
    jest.spyOn(core, 'canModify').mockImplementation(() => !isReadOnly);
    jest.spyOn(core, 'getSelectedAnnotations').mockImplementation(() => [lineAnnot]);
    jest.spyOn(core, 'getAnnotationManager').mockImplementation(() => ({ getGroupAnnotations: () => [] }));

    const { result } = renderHook(() => useOnAnnotationPopupOpen(), {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });

    act(() => {
      handlers.annotationSelected([lineAnnot], 'selected');
      isReadOnly = true;
      handlers.updateAnnotationPermission();
    });

    expect(result.current.canModify).toBe(false);
  });

  it('Modify annotationChanged event does not open AnnotationPopup if ScaleOverlayContainer is open', () => {
    reduxState.viewer.openElements.scaleOverlayContainer = true;
    const onAnnotationChangedHandler = getMockOnAnnotationChangedHandler(reduxState);
    act(() => onAnnotationChangedHandler([lineAnnot], 'modify'));
    expect(mockDispatch.mock.calls.length).toBe(0);
  });

  describe('in multi-viewer mode', () => {
    const ACTIVE_KEY = 2;
    const { RectangleAnnotation } = window.Core.Annotations;
    let handlers;
    let selectionByViewer;
    let isReadOnly;
    let groupOf; // Maps each annotation to the group it belongs to
    let annotA;
    let annotB;

    beforeEach(() => {
      handlers = {};
      groupOf = new Map();
      isReadOnly = false;
      annotA = new RectangleAnnotation();
      annotB = new RectangleAnnotation();
      reduxState.viewer.isMultiViewerMode = true;
      reduxState.viewer.activeDocumentViewerKey = ACTIVE_KEY;
      reduxState.viewer.openElements.scaleOverlayContainer = false;

      jest.spyOn(core, 'addEventListener').mockImplementation((event, handler) => {
        handlers[event] = handler;
      });
      jest.spyOn(core, 'removeEventListener').mockImplementation(() => {});
      jest.spyOn(core, 'getAnnotationManager').mockImplementation(() => ({ getGroupAnnotations: () => [] }));
      jest.spyOn(core, 'getSelectedAnnotations').mockImplementation((key = 1) => selectionByViewer[key] || []);
      jest.spyOn(core, 'isAnnotationSelected').mockImplementation((annotation, key = 1) => (selectionByViewer[key] || []).includes(annotation));
      jest.spyOn(core, 'canModify').mockImplementation((annotation, key = 1) => key !== ACTIVE_KEY || !isReadOnly);
      jest.spyOn(core, 'getNumberOfGroups').mockImplementation((annotations) => {
        return new Set(annotations.map((annotation) => groupOf.get(annotation) || annotation)).size;
      });
      // The button helper calls this, but the stubbed document viewer above does not provide it
      jest.spyOn(core, 'isAnnotationRedactable').mockImplementation(() => false);
    });

    const renderInActiveViewer = (annotations) => {
      const store = configureStore({ reducer: rootReducer(), preloadedState: reduxState });
      useSelector.mockImplementation((callback) => callback(reduxState));
      selectionByViewer = { 1: [], [ACTIVE_KEY]: annotations };

      return renderHook(() => useOnAnnotationPopupOpen(), {
        wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
      }).result;
    };

    const selectInActiveViewer = (annotations) => {
      const result = renderInActiveViewer(annotations);
      act(() => handlers.annotationSelected([annotations[0]], 'selected'));
      return result;
    };

    const getPopupButtons = (result) => getAnnotationPopupButtons({
      core,
      dispatch: jest.fn(),
      closePopup: jest.fn(),
      focusedAnnotation: result.current.focusedAnnotation,
      focusedAnnotationStyle: {},
      selectedAnnotations: result.current.selectedAnnotations,
      canModify: result.current.canModify,
      includesFormFieldAnnotation: result.current.includesFormFieldAnnotation,
      isFocusedAnnotationSelected: true,
      activeDocumentViewerKey: ACTIVE_KEY,
    }).map(({ dataElement }) => dataElement);

    it('should show Group and Align for two ungrouped annotations selected in the second viewer', () => {
      const buttons = getPopupButtons(selectInActiveViewer([annotA, annotB]));

      expect(buttons).toContain(DataElements.GROUP_BUTTON);
      expect(buttons).toContain(DataElements.OPEN_ALIGNMENT_BUTTON);
      expect(buttons).not.toContain(DataElements.UNGROUP_BUTTON);
    });

    it('should show Ungroup instead of Group for one group selected in the second viewer', () => {
      const group = {};
      groupOf.set(annotA, group);
      groupOf.set(annotB, group);

      const buttons = getPopupButtons(selectInActiveViewer([annotA, annotB]));

      expect(buttons).toContain(DataElements.UNGROUP_BUTTON);
      expect(buttons).not.toContain(DataElements.GROUP_BUTTON);
    });

    it('should hide Group and Align when the second viewer is read-only', () => {
      isReadOnly = true;

      const buttons = getPopupButtons(selectInActiveViewer([annotA, annotB]));

      expect(buttons).not.toContain(DataElements.GROUP_BUTTON);
      expect(buttons).not.toContain(DataElements.OPEN_ALIGNMENT_BUTTON);
    });

    it('should stop allowing modification when the second viewer becomes read-only', () => {
      const result = selectInActiveViewer([annotA, annotB]);

      isReadOnly = true;
      act(() => handlers.updateAnnotationPermission());

      expect(result.current.canModify).toBe(false);
    });

    it('should stop allowing modification of the focused annotation when the second viewer becomes read-only with nothing selected', () => {
      const result = selectInActiveViewer([annotA]);

      selectionByViewer[ACTIVE_KEY] = [];
      isReadOnly = true;
      act(() => handlers.updateAnnotationPermission());

      expect(result.current.canModify).toBe(false);
    });

    it('should reopen the popup when the focused annotation is modified in the second viewer', () => {
      selectInActiveViewer([annotA]);
      mockDispatch.mockClear();

      act(() => handlers.annotationChanged([annotA], 'modify'));

      expect(mockDispatch).toHaveBeenCalledTimes(1);
    });
  });
});
