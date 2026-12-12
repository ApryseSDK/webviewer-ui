import React from 'react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import core from 'core';
import { workerTypes } from 'constants/types';
import { EditingStreamType } from 'constants/officeEditor';
import ContextMenuPopup from './ContextMenuPopup';
import { defaultPopups } from 'src/redux/modularComponents';
import { defaultOfficeEditorPopups } from 'src/redux/officeEditorModularComponents';
import { disableRtlModeParameters, disableRtlAndDarkModeParameters } from 'helpers/storybookParams';

export default {
  title: 'Components/ContextMenuPopup',
  component: ContextMenuPopup,
};

const createMockState = ({
  isRightClickAnnotationPopupEnabled = false,
  isCursorInTable = false,
  officeEditorStream = EditingStreamType.BODY,
  modularPopups = defaultPopups,
} = {}) => ({
  viewer: {
    disabledElements: {},
    customElementOverrides: {},
    modularPopups,
    customPanels: [],
    genericPanels: [],
    openElements: {
      contextMenuPopup: true,
    },
    enableRightClickAnnotationPopup: isRightClickAnnotationPopupEnabled,
  },
  featureFlags: {
    customizableUI: true,
  },
  officeEditor: {
    cursorProperties: {
      paragraphProperties: {},
      locationProperties: {
        inTable: isCursorInTable,
      },
    },
    stream: officeEditorStream,
  },
  spreadsheetEditor: {
    editMode: 'editing',
  },
});

const renderWithState = (state, popupProps = {}) => (
  <Provider store={configureStore({ reducer: () => state })}>
    <ContextMenuPopup
      clickPosition={{ left: 0, top: 0 }}
      {...popupProps}
    />
  </Provider>
);

const getOfficeEditorMock = (isTextSelected = true, spellCheckManagerOverrides = {}) => ({
  isTextSelected: () => isTextSelected,
  isImageSelected: () => false,
  focusContent: () => {},
  getSpellCheckManager: () => ({
    isSpellCheckEnabled: () => false,
    ...spellCheckManagerOverrides,
  }),
});

const getOfficeEditorModularPopups = () => ({
  ...defaultPopups,
  ...defaultOfficeEditorPopups,
});

const setDocumentType = (documentType) => {
  core.getDocument = () => ({
    getType: () => documentType,
  });
};

const MISSPELLED_WORD = 'wrold';
// Longer than maximum allowed to display.
const SUGGESTIONS = ['world', 'word', 'wold', 'would', 'weld', 'wild', 'wield'];
const SPELLING_ERROR_PROPS = { spellingErrorId: 1, misspelledWord: MISSPELLED_WORD };

// `canApplySuggestion` is false for a misspelling outside the part of the document being edited.
const renderSpellingErrorMenu = (suggestions, { canApplySuggestion = true } = {}) => {
  setDocumentType(workerTypes.OFFICE_EDITOR);
  core.getOfficeEditor = () => getOfficeEditorMock(true, {
    isSpellCheckEnabled: () => true,
    suggest: () => Promise.resolve(suggestions),
    canApplySuggestion: () => canApplySuggestion,
    applySuggestion: () => Promise.resolve(),
  });

  return renderWithState(
    createMockState({ modularPopups: getOfficeEditorModularPopups() }),
    SPELLING_ERROR_PROPS,
  );
};

export const BasicHorizontal = () => {
  setDocumentType(workerTypes.PDF);
  return renderWithState(createMockState());
};

BasicHorizontal.parameters = disableRtlModeParameters;

export const BasicVertical = () => {
  setDocumentType(workerTypes.PDF);
  return renderWithState(createMockState({ isRightClickAnnotationPopupEnabled: true }));
};

export const OfficeEditor = () => {
  setDocumentType(workerTypes.OFFICE_EDITOR);
  core.getOfficeEditor = () => getOfficeEditorMock(true);

  return renderWithState(createMockState({
    officeEditorStream: EditingStreamType.BODY,
    modularPopups: getOfficeEditorModularPopups(),
  }));
};

export const OfficeEditorTable = () => {
  setDocumentType(workerTypes.OFFICE_EDITOR);
  core.getOfficeEditor = () => getOfficeEditorMock(false);

  return renderWithState(createMockState({
    isCursorInTable: true,
    modularPopups: getOfficeEditorModularPopups(),
  }));
};

OfficeEditorTable.parameters = disableRtlModeParameters;

export const OfficeEditorHeaderStream = () => {
  setDocumentType(workerTypes.OFFICE_EDITOR);
  core.getOfficeEditor = () => getOfficeEditorMock(true);

  return renderWithState(createMockState({
    officeEditorStream: EditingStreamType.HEADER,
    modularPopups: getOfficeEditorModularPopups(),
  }));
};

OfficeEditorHeaderStream.parameters = disableRtlModeParameters;

export const OfficeEditorWithSuggestions = () => renderSpellingErrorMenu(SUGGESTIONS);

OfficeEditorWithSuggestions.parameters = disableRtlAndDarkModeParameters;

export const OfficeEditorWithNoSuggestions = () => renderSpellingErrorMenu([]);

OfficeEditorWithNoSuggestions.parameters = disableRtlAndDarkModeParameters;

export const OfficeEditorWithDisabledSuggestions = () => renderSpellingErrorMenu(SUGGESTIONS, { canApplySuggestion: false });

OfficeEditorWithDisabledSuggestions.parameters = disableRtlAndDarkModeParameters;
