import React from 'react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { render } from '@testing-library/react';
import NotesPanelContainer from './NotesPanelContainer';
import core from 'core';
import DataElements from 'constants/dataElement';
import { OFFICE_EDITOR_COMMENT_KEY, OFFICE_EDITOR_TRACKED_CHANGE_KEY } from 'constants/officeEditor';

const mockNotesPanel = jest.fn();
jest.mock('./NotesPanel', () => ({
  __esModule: true,
  default: (props) => {
    mockNotesPanel(props);
    return null;
  },
}));

const createTaggedAnnotation = (Type, customDataKey) => {
  const annotation = new Type();
  annotation.setCustomData(customDataKey, '1');
  return annotation;
};

const createOfficeComment = () => createTaggedAnnotation(window.Core.Annotations.StickyAnnotation, OFFICE_EDITOR_COMMENT_KEY);
const createTrackedChange = () => createTaggedAnnotation(window.Core.Annotations.TextHighlightAnnotation, OFFICE_EDITOR_TRACKED_CHANGE_KEY);
const createPlainAnnotation = () => new window.Core.Annotations.FreeTextAnnotation();

// Widgets need a form field to construct, so a prototype-only instance is enough for instanceof checks.
// Own properties are defined (not assigned) because Listable is an accessor on the prototype.
const createWidget = () => Object.create(window.Core.Annotations.WidgetAnnotation.prototype, {
  Listable: { value: true },
  Hidden: { value: false },
  isReply: { value: () => false },
  isGrouped: { value: () => false },
  isContentEditPlaceholder: { value: () => false },
});

const renderContainer = ({ dataElement, viewerState = {}, annotations }) => {
  jest.spyOn(core, 'getAnnotationsList').mockReturnValue(annotations);
  const state = {
    viewer: {
      activeDocumentViewerKey: 1,
      openElements: { [dataElement]: true },
      disabledElements: {},
      ...viewerState,
    },
  };

  render(
    <Provider store={configureStore({ reducer: () => state })}>
      <NotesPanelContainer dataElement={dataElement} />
    </Provider>,
  );

  return mockNotesPanel.mock.lastCall[0].notes;
};

describe('NotesPanelContainer annotation eligibility', () => {
  beforeEach(() => {
    jest.spyOn(core, 'getSelectedAnnotations').mockReturnValue([]);
    jest.spyOn(core, 'addEventListener').mockReturnValue(undefined);
    jest.spyOn(core, 'removeEventListener').mockReturnValue(undefined);
    jest.spyOn(core, 'getFormFieldCreationManager').mockReturnValue({ isInFormFieldCreationMode: () => false });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    mockNotesPanel.mockClear();
  });

  it.each([
    ['Office comments', DataElements.OFFICE_EDITOR_COMMENT_PANEL, 'officeComment'],
    ['tracked changes', DataElements.OFFICE_EDITOR_REVIEW_PANEL, 'trackedChange'],
  ])('should list only %s in the matching Office panel', (_description, dataElement, expectedKind) => {
    const annotations = { officeComment: createOfficeComment(), trackedChange: createTrackedChange(), plain: createPlainAnnotation() };

    const notes = renderContainer({
      dataElement,
      viewerState: { isOfficeEditorMode: true },
      annotations: Object.values(annotations),
    });

    expect(notes).toEqual([annotations[expectedKind]]);
  });

  it('should list all generically eligible annotations outside of editor modes', () => {
    const annotations = [createOfficeComment(), createTrackedChange(), createPlainAnnotation()];

    const notes = renderContainer({ dataElement: DataElements.NOTES_PANEL, annotations });

    expect(notes).toEqual(annotations);
  });

  it('should list widgets when form field creation mode is active for the viewer key', () => {
    const widget = createWidget();
    core.getFormFieldCreationManager.mockImplementation((documentViewerKey) => ({
      isInFormFieldCreationMode: () => documentViewerKey === 1,
    }));

    const notes = renderContainer({ dataElement: DataElements.NOTES_PANEL, annotations: [widget] });

    expect(notes).toEqual([widget]);
  });

  it.each([
    { activeKey: 2, expectsWidget: true },
    { activeKey: 1, expectsWidget: false },
  ])('should use each viewer key\'s own form field creation mode in multi-viewer mode (active key $activeKey lists widget: $expectsWidget)', ({ activeKey, expectsWidget }) => {
    const widget = createWidget();
    core.getFormFieldCreationManager.mockImplementation((documentViewerKey) => ({
      isInFormFieldCreationMode: () => documentViewerKey === 2,
    }));

    const notes = renderContainer({
      dataElement: DataElements.NOTES_PANEL,
      viewerState: { isMultiViewerMode: true, isMultiViewerReady: true, activeDocumentViewerKey: activeKey },
      annotations: [widget],
    });

    expect(notes).toEqual(expectsWidget ? [widget] : []);
  });
});
