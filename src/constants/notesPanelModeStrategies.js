import { OfficeEditorEditMode } from 'constants/officeEditor';
import { SpreadsheetEditorEditMode } from 'constants/spreadsheetEditor';
import DataElements from 'constants/dataElement';
import { mapAnnotationToKey, annotationMapKeys } from 'constants/map';
import {
  BASE_SORT_STRATEGIES,
  getCustomSortStrategyKeys,
  NotesPanelSortStrategy,
  OFFICE_EDITOR_SORT_STRATEGIES,
  SPREADSHEET_EDITOR_SORT_STRATEGIES,
} from 'constants/sortStrategies';
import core from 'core';
import { postOfficeEditorCommentReply } from 'helpers/officeEditorCommentHelper';

/**
 * Enum of NotesPanel modes used to resolve a mode strategy.
 * @ignore
 */
export const NotesPanelMode = {
  DEFAULT: 'default',
  OFFICE_EDITOR: 'officeEditor',
  SPREADSHEET: 'spreadsheet',
};

// Precomputed so the returned array identity is stable across renders.
const BASE_SORT_STRATEGIES_WITH_NUMBER = [...BASE_SORT_STRATEGIES, NotesPanelSortStrategy.NUMBER];

const areKeyListsEqual = (a, b) => a.length === b.length && a.every((key, i) => key === b[i]);

// Maps a mode's built-in keys array to the last merged result:
//   { customKeysUsed: the custom keys that were appended, mergedKeys: [...builtInKeys, ...customKeysUsed] }
// This lets withCustomKeys return the same array identity across renders while the custom keys are unchanged.
const mergedSortStrategyKeysCache = new WeakMap();
const withCustomKeys = (builtInKeys) => {
  const currentCustomKeys = getCustomSortStrategyKeys();
  if (!currentCustomKeys || currentCustomKeys.length === 0) {
    return builtInKeys;
  }

  const cachedMerge = mergedSortStrategyKeysCache.get(builtInKeys);
  if (cachedMerge && areKeyListsEqual(cachedMerge.customKeysUsed, currentCustomKeys)) {
    return cachedMerge.mergedKeys;
  }

  const mergedKeys = [...builtInKeys, ...currentCustomKeys];
  mergedSortStrategyKeysCache.set(builtInKeys, { customKeysUsed: [...currentCustomKeys], mergedKeys });
  return mergedKeys;
};

// Neutral defaults so every mode satisfies the full contract. Call sites invoke
// these methods unconditionally, so keeping the contract total guarantees they
// never hit an undefined method and a mode that does not care about a concern
// inherits an explicit default instead of an accidental missing key.
const baseModeStrategy = {
  // Whether the review-changes footer should be shown.
  showReviewFooter: () => false,
  // Whether the comment footer should be shown.
  showCommentFooter: () => false,
  // Whether the review "preview all changes" toggle is on.
  isReviewPreviewOn: () => false,
  // Applies the review "preview all changes" toggle state.
  setReviewPreview: () => {},
  // Whether the header search input is disabled.
  isSearchDisabled: () => false,
  // Whether the header sort dropdown is disabled.
  isSortDisabled: () => false,
  // Whether the header multi-select button may be shown.
  showMultiSelectButton: () => true,
  // Sort strategy keys offered by the header sort dropdown.
  getSortStrategyKeys: ({ isAnnotationNumberingEnabled } = {}) =>
    withCustomKeys(isAnnotationNumberingEnabled ? BASE_SORT_STRATEGIES_WITH_NUMBER : BASE_SORT_STRATEGIES),
  // Whether the annotation's annotationMapKeys key (see mapAnnotationToKey) may be listed as a note in the given panel.
  // Generic eligibility rules live in notesPanelAnnotationEligibility.
  isAnnotationKeyEligible: () => true,
  // Whether an editor's current mode prevents replying to this annotation.
  isReplyViewOnly: () => false,
  // Whether the local autosave workflow applies to this reply.
  supportsReplyAutosave: () => true,
  // Whether submitting a reply should temporarily suppress autosave.
  shouldLockReplyAutosave: () => true,
  // Dispatches replies to editor-managed comment APIs or to the default reply path.
  postReply: async ({ postDefaultReply } = {}) => {
    await postDefaultReply();
    return true;
  },
};

// "default" (PDF/viewer) mode only overrides where it diverges from the base.
const defaultModeStrategy = {
  ...baseModeStrategy,
};

// "officeEditor" mode overrides only the methods it actually cares about.
const officeEditorModeStrategy = {
  ...baseModeStrategy,
  // The comment panel lists only Office comments and the review panel only tracked changes.
  isAnnotationKeyEligible: ({ annotation, dataElement } = {}) => {
    const isCommentPanel = dataElement === DataElements.OFFICE_EDITOR_COMMENT_PANEL;
    const isReviewPanel = dataElement === DataElements.OFFICE_EDITOR_REVIEW_PANEL;
    if (!isCommentPanel && !isReviewPanel) {
      return false;
    }
    const annotationKey = mapAnnotationToKey(annotation);
    return isCommentPanel
      ? annotationKey === annotationMapKeys.OFFICE_EDITOR_COMMENT
      : annotationKey === annotationMapKeys.TRACKED_CHANGE;
  },
  isReplyViewOnly: ({ isOfficeEditorCommentAnnotation, officeEditorEditMode } = {}) =>
    isOfficeEditorCommentAnnotation && (
      officeEditorEditMode === OfficeEditorEditMode.VIEW_ONLY || officeEditorEditMode === OfficeEditorEditMode.PREVIEW
    ),
  supportsReplyAutosave: ({ isOfficeEditorCommentAnnotation } = {}) => !isOfficeEditorCommentAnnotation,
  shouldLockReplyAutosave: ({ isOfficeEditorCommentAnnotation } = {}) => !isOfficeEditorCommentAnnotation,
  postReply: async ({ isOfficeEditorCommentAnnotation, annotation, text, core: replyCore, onEditorReplyPosted, postDefaultReply } = {}) => {
    if (!isOfficeEditorCommentAnnotation) {
      await postDefaultReply();
      return true;
    }
    const didPost = await postOfficeEditorCommentReply({ annotation, text, core: replyCore });
    if (didPost) {
      onEditorReplyPosted?.();
    }
    return didPost;
  },
  showReviewFooter: ({ isMultiSelectMode, dataElement, notesCount } = {}) =>
    !isMultiSelectMode
    && dataElement === DataElements.OFFICE_EDITOR_REVIEW_PANEL
    && notesCount > 0,
  showCommentFooter: ({ isMultiSelectMode, dataElement, officeEditorEditMode, documentViewerKey } = {}) =>
    !isMultiSelectMode
    && !core.getIsReadOnly(documentViewerKey)
    && officeEditorEditMode !== OfficeEditorEditMode.VIEW_ONLY
    && officeEditorEditMode !== OfficeEditorEditMode.PREVIEW
    && dataElement === DataElements.OFFICE_EDITOR_COMMENT_PANEL,
  isReviewPreviewOn: ({ officeEditorEditMode } = {}) =>
    officeEditorEditMode === OfficeEditorEditMode.PREVIEW,
  setReviewPreview: ({ enabled } = {}) =>
    core.getOfficeEditor().setEditMode(enabled ? OfficeEditorEditMode.PREVIEW : OfficeEditorEditMode.REVIEWING),
  // Search and sort are not meaningful while previewing tracked changes.
  isSearchDisabled: ({ officeEditorEditMode } = {}) =>
    officeEditorModeStrategy.isReviewPreviewOn({ officeEditorEditMode }),
  isSortDisabled: ({ officeEditorEditMode } = {}) =>
    officeEditorModeStrategy.isReviewPreviewOn({ officeEditorEditMode }),
  showMultiSelectButton: () => false,
  getSortStrategyKeys: () => withCustomKeys(OFFICE_EDITOR_SORT_STRATEGIES),
};

// "spreadsheet" mode overrides its own footer and view-only behavior.
const spreadsheetEditorModeStrategy = {
  ...baseModeStrategy,
  isReplyViewOnly: ({ isSpreadsheetEditorCommentAnnotation, spreadsheetEditorEditMode } = {}) =>
    isSpreadsheetEditorCommentAnnotation && spreadsheetEditorEditMode === SpreadsheetEditorEditMode.VIEW_ONLY,
  postReply: async ({ isSpreadsheetEditorCommentAnnotation, annotation, text, core: replyCore, documentViewerKey, onEditorReplyPosted, postDefaultReply } = {}) => {
    if (!isSpreadsheetEditorCommentAnnotation) {
      await postDefaultReply();
      return true;
    }
    const commentManager = replyCore
      ?.getDocumentViewer?.(documentViewerKey)
      ?.getSpreadsheetEditorManager?.()
      ?.getCommentManager?.();
    if (typeof commentManager?.addReply !== 'function') {
      console.warn('Spreadsheet comment manager is unavailable; failed to post reply');
      return false;
    }
    await commentManager.addReply(annotation.Id, text);
    onEditorReplyPosted?.();
    return true;
  },
  showCommentFooter: ({ isMultiSelectMode, dataElement, spreadsheetEditorEditMode } = {}) =>
    !isMultiSelectMode
    && spreadsheetEditorEditMode !== SpreadsheetEditorEditMode.VIEW_ONLY
    && dataElement === DataElements.SPREADSHEET_EDITOR_COMMENT_PANEL,
  getSortStrategyKeys: () => withCustomKeys(SPREADSHEET_EDITOR_SORT_STRATEGIES),
};

const notesPanelModeStrategies = {
  [NotesPanelMode.DEFAULT]: defaultModeStrategy,
  [NotesPanelMode.OFFICE_EDITOR]: officeEditorModeStrategy,
  [NotesPanelMode.SPREADSHEET]: spreadsheetEditorModeStrategy,
};

export const getNotesPanelModeStrategies = () => notesPanelModeStrategies;
