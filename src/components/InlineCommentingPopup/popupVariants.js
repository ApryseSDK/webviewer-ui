import actions from 'actions';
import DataElements from 'constants/dataElement';
import { annotationMapKeys } from 'constants/map';
import { getSpreadsheetEditorRoot } from 'helpers/getRootNode';

import InlineCommentingPopup from './InlineCommentingPopup';
import InlineCommentingOfficeEditorPopupContainer from './InlineCommentingOfficeEditorPopupContainer';
import InlineCommentingSpreadsheetEditorPopupContainer from './InlineCommentingSpreadsheetEditorPopupContainer';

export const POPUP_VARIANT_KEYS = Object.freeze({
  OFFICE_EDITOR: 'officeEditor',
  SPREADSHEET_EDITOR: 'spreadsheetEditor',
  DEFAULT: 'default',
});

/**
 * Picks which popup variant to render. Add a branch here, and an entry in POPUP_VARIANTS, for each new editor mode
 * so InlineCommentingPopupContainer itself stays editor-agnostic.
 * @ignore
 * @param {object} params
 * @param {boolean} params.isOfficeEditorMode
 * @param {string|null} [params.annotationKey] The key from mapAnnotationToKey for the commenting annotation.
 * @returns {string} One of POPUP_VARIANT_KEYS.
 */
export const getPopupVariantKey = ({ isOfficeEditorMode, annotationKey }) => {
  const isOfficeEditorAnnotation =
    annotationKey === annotationMapKeys.TRACKED_CHANGE ||
    annotationKey === annotationMapKeys.OFFICE_EDITOR_COMMENT;

  if (isOfficeEditorMode && isOfficeEditorAnnotation) {
    return POPUP_VARIANT_KEYS.OFFICE_EDITOR;
  }
  if (annotationKey === annotationMapKeys.SPREADSHEET_EDITOR_COMMENT) {
    return POPUP_VARIANT_KEYS.SPREADSHEET_EDITOR;
  }
  return POPUP_VARIANT_KEYS.DEFAULT;
};

/**
 * What each variant renders. `getProps` receives the container's render-time values and returns the props that variant
 * needs on top of (or instead of) the ones shared by every popup.
 * This is a constant table of components and pure functions, so it holds no per-instance state and is safe to share
 * between WebViewer instances.
 * @ignore
 */
export const POPUP_VARIANTS = Object.freeze({
  [POPUP_VARIANT_KEYS.OFFICE_EDITOR]: {
    Component: InlineCommentingOfficeEditorPopupContainer,
    getProps: ({ lastAnnotationsUnderMouse }) => ({ annotationsUnderMouse: lastAnnotationsUnderMouse }),
  },
  [POPUP_VARIANT_KEYS.SPREADSHEET_EDITOR]: {
    Component: InlineCommentingSpreadsheetEditorPopupContainer,
    // Several WebViewer instances can share a page, so the sheet is looked up by this instance's id.
    getProps: ({ dispatch, instanceId }) => ({
      // Keep the annotation (unlike closeAndReset) so clicking the still-selected cell can reopen the popup, and
      // hand keyboard focus back to the sheet since the popup held it when it closed.
      closeAndReset: () => {
        dispatch(actions.closeElement(DataElements.INLINE_COMMENT_POPUP));
        getSpreadsheetEditorRoot(instanceId)?.querySelector('#leadsheetTableContent + table')?.focus({ preventScroll: true });
      },
    }),
  },
  [POPUP_VARIANT_KEYS.DEFAULT]: {
    Component: InlineCommentingPopup,
    getProps: () => ({}),
  },
});
