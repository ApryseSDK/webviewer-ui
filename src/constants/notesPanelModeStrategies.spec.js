import core from 'core';
import { getNotesPanelModeStrategies, NotesPanelMode } from 'constants/notesPanelModeStrategies';
import { OfficeEditorEditMode, OFFICE_EDITOR_COMMENT_KEY, OFFICE_EDITOR_TRACKED_CHANGE_KEY } from 'constants/officeEditor';
import { SpreadsheetEditorEditMode, SPREADSHEET_THREAD_ID_KEY } from 'constants/spreadsheetEditor';
import DataElements from 'constants/dataElement';
import {
  BASE_SORT_STRATEGIES,
  NotesPanelSortStrategy,
  OFFICE_EDITOR_SORT_STRATEGIES,
  SPREADSHEET_EDITOR_SORT_STRATEGIES,
} from 'constants/sortStrategies';

const createTaggedAnnotation = (Type, customDataKey) => {
  const annotation = new Type();
  annotation.setCustomData(customDataKey, '1');
  return annotation;
};

const annotationFactories = {
  officeComment: () => createTaggedAnnotation(window.Core.Annotations.StickyAnnotation, OFFICE_EDITOR_COMMENT_KEY),
  trackedChange: () => createTaggedAnnotation(window.Core.Annotations.TextHighlightAnnotation, OFFICE_EDITOR_TRACKED_CHANGE_KEY),
  spreadsheetComment: () => createTaggedAnnotation(window.Core.Annotations.StickyAnnotation, SPREADSHEET_THREAD_ID_KEY),
  plain: () => new window.Core.Annotations.FreeTextAnnotation(),
};

describe('notesPanelModeStrategies', () => {
  const strategies = getNotesPanelModeStrategies();

  describe('default mode', () => {
    const strategy = strategies[NotesPanelMode.DEFAULT];

    it('never shows the review or comment footer', () => {
      expect(strategy.showReviewFooter({})).toBe(false);
      expect(strategy.showCommentFooter({})).toBe(false);
    });

    it('should support local reply autosave and lock autosave during submit', () => {
      expect(strategy.supportsReplyAutosave()).toBe(true);
      expect(strategy.shouldLockReplyAutosave()).toBe(true);
    });

    it('should allow reply submission unless general permissions block it', async () => {
      const postDefaultReply = jest.fn();
      const didPost = await strategy.postReply({ postDefaultReply });

      expect(didPost).toBe(true);
      expect(postDefaultReply).toHaveBeenCalledTimes(1);
      expect(strategy.isReplyViewOnly()).toBe(false);
    });
  });

  describe('office editor mode', () => {
    const strategy = strategies[NotesPanelMode.OFFICE_EDITOR];

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('should route ordinary annotations through the default reply path', async () => {
      const postDefaultReply = jest.fn();
      const onEditorReplyPosted = jest.fn();

      const didPost = await strategy.postReply({
        isOfficeEditorCommentAnnotation: false,
        postDefaultReply,
        onEditorReplyPosted,
      });

      expect(didPost).toBe(true);
      expect(postDefaultReply).toHaveBeenCalledTimes(1);
      expect(onEditorReplyPosted).not.toHaveBeenCalled();
    });

    it('should post Office replies and clean up drafts only after success', async () => {
      const addCommentReply = jest.fn().mockResolvedValue(undefined);
      const onEditorReplyPosted = jest.fn();
      const replyCore = {
        getOfficeEditor: () => ({ getCommentManager: () => ({ addCommentReply }) }),
      };

      const didPost = await strategy.postReply({
        isOfficeEditorCommentAnnotation: true,
        annotation: { getCustomData: () => '42' },
        text: 'Reply',
        core: replyCore,
        onEditorReplyPosted,
      });

      expect(didPost).toBe(true);
      expect(addCommentReply).toHaveBeenCalledWith(42, 'Reply');
      expect(onEditorReplyPosted).toHaveBeenCalledTimes(1);

      addCommentReply.mockRejectedValueOnce(new Error('posting failed'));
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      await expect(strategy.postReply({
        isOfficeEditorCommentAnnotation: true,
        annotation: { getCustomData: () => '42' },
        text: 'Reply',
        core: replyCore,
        onEditorReplyPosted,
      })).resolves.toBe(false);
      expect(onEditorReplyPosted).toHaveBeenCalledTimes(1);
    });

    it('should support local autosave for ordinary annotations but not Office comments', () => {
      expect(strategy.supportsReplyAutosave({ isOfficeEditorCommentAnnotation: false })).toBe(true);
      expect(strategy.supportsReplyAutosave({ isOfficeEditorCommentAnnotation: true })).toBe(false);
    });

    it('should skip the autosave submit lock only for Office comment replies', () => {
      expect(strategy.shouldLockReplyAutosave({ isOfficeEditorCommentAnnotation: true })).toBe(false);
      expect(strategy.shouldLockReplyAutosave({ isOfficeEditorCommentAnnotation: false })).toBe(true);
    });

    it('should use Office reply policy only for Office comments', () => {
      expect(strategy.isReplyViewOnly({ isOfficeEditorCommentAnnotation: true, officeEditorEditMode: OfficeEditorEditMode.VIEW_ONLY })).toBe(true);
      expect(strategy.isReplyViewOnly({ isOfficeEditorCommentAnnotation: true, officeEditorEditMode: OfficeEditorEditMode.PREVIEW })).toBe(true);
      expect(strategy.isReplyViewOnly({ isOfficeEditorCommentAnnotation: false, officeEditorEditMode: OfficeEditorEditMode.VIEW_ONLY })).toBe(false);
    });

    describe('showReviewFooter', () => {
      it('is shown on the review panel when not multi-selecting and there are notes', () => {
        expect(strategy.showReviewFooter({
          isMultiSelectMode: false,
          dataElement: DataElements.OFFICE_EDITOR_REVIEW_PANEL,
          notesCount: 1,
        })).toBe(true);
      });

      it('is hidden while multi-selecting, with no notes, or on another panel', () => {
        expect(strategy.showReviewFooter({
          isMultiSelectMode: true,
          dataElement: DataElements.OFFICE_EDITOR_REVIEW_PANEL,
          notesCount: 1,
        })).toBe(false);
        expect(strategy.showReviewFooter({
          isMultiSelectMode: false,
          dataElement: DataElements.OFFICE_EDITOR_REVIEW_PANEL,
          notesCount: 0,
        })).toBe(false);
        expect(strategy.showReviewFooter({
          isMultiSelectMode: false,
          dataElement: DataElements.OFFICE_EDITOR_COMMENT_PANEL,
          notesCount: 1,
        })).toBe(false);
      });
    });

    describe('showCommentFooter', () => {
      it('is shown on the comment panel when editable and not view-only', () => {
        jest.spyOn(core, 'getIsReadOnly').mockReturnValue(false);
        expect(strategy.showCommentFooter({
          isMultiSelectMode: false,
          dataElement: DataElements.OFFICE_EDITOR_COMMENT_PANEL,
          officeEditorEditMode: OfficeEditorEditMode.EDITING,
          documentViewerKey: 1,
        })).toBe(true);
      });

      it('is hidden when read-only, view-only, multi-selecting, or on another panel', () => {
        jest.spyOn(core, 'getIsReadOnly').mockReturnValue(true);
        expect(strategy.showCommentFooter({
          isMultiSelectMode: false,
          dataElement: DataElements.OFFICE_EDITOR_COMMENT_PANEL,
          officeEditorEditMode: OfficeEditorEditMode.EDITING,
          documentViewerKey: 1,
        })).toBe(false);

        jest.spyOn(core, 'getIsReadOnly').mockReturnValue(false);
        expect(strategy.showCommentFooter({
          isMultiSelectMode: false,
          dataElement: DataElements.OFFICE_EDITOR_COMMENT_PANEL,
          officeEditorEditMode: OfficeEditorEditMode.VIEW_ONLY,
          documentViewerKey: 1,
        })).toBe(false);
        expect(strategy.showCommentFooter({
          isMultiSelectMode: false,
          dataElement: DataElements.OFFICE_EDITOR_COMMENT_PANEL,
          officeEditorEditMode: OfficeEditorEditMode.PREVIEW,
          documentViewerKey: 1,
        })).toBe(false);
        expect(strategy.showCommentFooter({
          isMultiSelectMode: true,
          dataElement: DataElements.OFFICE_EDITOR_COMMENT_PANEL,
          officeEditorEditMode: OfficeEditorEditMode.EDITING,
          documentViewerKey: 1,
        })).toBe(false);
        expect(strategy.showCommentFooter({
          isMultiSelectMode: false,
          dataElement: DataElements.OFFICE_EDITOR_REVIEW_PANEL,
          officeEditorEditMode: OfficeEditorEditMode.EDITING,
          documentViewerKey: 1,
        })).toBe(false);
      });
    });

    describe('isReviewPreviewOn', () => {
      it('is on when the edit mode is PREVIEW', () => {
        expect(strategy.isReviewPreviewOn({ officeEditorEditMode: OfficeEditorEditMode.PREVIEW })).toBe(true);
      });

      it('is off for any other edit mode', () => {
        expect(strategy.isReviewPreviewOn({ officeEditorEditMode: OfficeEditorEditMode.REVIEWING })).toBe(false);
        expect(strategy.isReviewPreviewOn({})).toBe(false);
      });
    });

    describe('setReviewPreview', () => {
      it('enables PREVIEW mode when enabled', () => {
        const setEditMode = jest.fn();
        jest.spyOn(core, 'getOfficeEditor').mockReturnValue({ setEditMode });
        strategy.setReviewPreview({ enabled: true });
        expect(setEditMode).toHaveBeenCalledWith(OfficeEditorEditMode.PREVIEW);
      });

      it('restores REVIEWING mode when disabled', () => {
        const setEditMode = jest.fn();
        jest.spyOn(core, 'getOfficeEditor').mockReturnValue({ setEditMode });
        strategy.setReviewPreview({ enabled: false });
        expect(setEditMode).toHaveBeenCalledWith(OfficeEditorEditMode.REVIEWING);
      });
    });
  });

  describe('spreadsheet mode', () => {
    const strategy = strategies[NotesPanelMode.SPREADSHEET];

    it('should support local reply autosave by default', () => {
      expect(strategy.supportsReplyAutosave()).toBe(true);
    });

    it('should lock autosave during explicit reply submission', () => {
      expect(strategy.shouldLockReplyAutosave()).toBe(true);
    });

    it('never shows the review footer', () => {
      expect(strategy.showReviewFooter({
        isMultiSelectMode: false,
        dataElement: DataElements.SPREADSHEET_EDITOR_COMMENT_PANEL,
        notesCount: 1,
      })).toBe(false);
    });

    it('should route ordinary annotations through the default reply path', async () => {
      const postDefaultReply = jest.fn();
      const didPost = await strategy.postReply({
        isSpreadsheetEditorCommentAnnotation: false,
        postDefaultReply,
      });

      expect(didPost).toBe(true);
      expect(postDefaultReply).toHaveBeenCalledTimes(1);
    });

    it('should use Spreadsheet reply policy only for Spreadsheet comments', () => {
      expect(strategy.isReplyViewOnly({ isSpreadsheetEditorCommentAnnotation: true, spreadsheetEditorEditMode: SpreadsheetEditorEditMode.VIEW_ONLY })).toBe(true);
      expect(strategy.isReplyViewOnly({ isSpreadsheetEditorCommentAnnotation: false, spreadsheetEditorEditMode: SpreadsheetEditorEditMode.VIEW_ONLY })).toBe(false);
    });

    it('should route replies to the viewer-specific Spreadsheet comment manager', async () => {
      const addReply = jest.fn().mockResolvedValue(undefined);
      const replyCore = {
        getDocumentViewer: jest.fn(() => ({
          getSpreadsheetEditorManager: () => ({ getCommentManager: () => ({ addReply }) }),
        })),
      };
      const annotation = { Id: 'comment-1' };
      const onEditorReplyPosted = jest.fn();

      const didPost = await strategy.postReply({
        isSpreadsheetEditorCommentAnnotation: true,
        annotation,
        text: 'Reply',
        core: replyCore,
        documentViewerKey: 2,
        onEditorReplyPosted,
      });

      expect(didPost).toBe(true);
      expect(replyCore.getDocumentViewer).toHaveBeenCalledWith(2);
      expect(addReply).toHaveBeenCalledWith('comment-1', 'Reply');
      expect(onEditorReplyPosted).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['Core is unavailable', undefined],
      ['the document viewer is unavailable', { getDocumentViewer: () => undefined }],
      ['the Spreadsheet editor manager is unavailable', { getDocumentViewer: () => ({}) }],
      ['the comment manager is unavailable', { getDocumentViewer: () => ({ getSpreadsheetEditorManager: () => ({}) }) }],
      ['the comment manager cannot add replies', { getDocumentViewer: () => ({ getSpreadsheetEditorManager: () => ({ getCommentManager: () => ({}) }) }) }],
    ])('should return false without falling back when %s', async (_description, replyCore) => {
      const postDefaultReply = jest.fn();
      const onEditorReplyPosted = jest.fn();
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

      const didPost = await strategy.postReply({
        isSpreadsheetEditorCommentAnnotation: true,
        annotation: { Id: 'comment-1' },
        text: 'Reply',
        core: replyCore,
        documentViewerKey: 2,
        postDefaultReply,
        onEditorReplyPosted,
      });

      expect(didPost).toBe(false);
      expect(postDefaultReply).not.toHaveBeenCalled();
      expect(onEditorReplyPosted).not.toHaveBeenCalled();
      warn.mockRestore();
    });

    describe('showCommentFooter', () => {
      it('is shown on the comment panel when not view-only and not multi-selecting', () => {
        expect(strategy.showCommentFooter({
          isMultiSelectMode: false,
          dataElement: DataElements.SPREADSHEET_EDITOR_COMMENT_PANEL,
          spreadsheetEditorEditMode: SpreadsheetEditorEditMode.EDITING,
        })).toBe(true);
      });

      it('is hidden when view-only, multi-selecting, or on another panel', () => {
        expect(strategy.showCommentFooter({
          isMultiSelectMode: false,
          dataElement: DataElements.SPREADSHEET_EDITOR_COMMENT_PANEL,
          spreadsheetEditorEditMode: SpreadsheetEditorEditMode.VIEW_ONLY,
        })).toBe(false);
        expect(strategy.showCommentFooter({
          isMultiSelectMode: true,
          dataElement: DataElements.SPREADSHEET_EDITOR_COMMENT_PANEL,
          spreadsheetEditorEditMode: SpreadsheetEditorEditMode.EDITING,
        })).toBe(false);
        expect(strategy.showCommentFooter({
          isMultiSelectMode: false,
          dataElement: DataElements.OFFICE_EDITOR_COMMENT_PANEL,
          spreadsheetEditorEditMode: SpreadsheetEditorEditMode.EDITING,
        })).toBe(false);
      });
    });
  });

  describe('header affordances', () => {
    const defaultStrategy = strategies[NotesPanelMode.DEFAULT];
    const officeStrategy = strategies[NotesPanelMode.OFFICE_EDITOR];
    const spreadsheetStrategy = strategies[NotesPanelMode.SPREADSHEET];

    it('should never disable search or sort outside Office preview', () => {
      [defaultStrategy, spreadsheetStrategy].forEach((strategy) => {
        expect(strategy.isSearchDisabled({ officeEditorEditMode: OfficeEditorEditMode.PREVIEW })).toBe(false);
        expect(strategy.isSortDisabled({ officeEditorEditMode: OfficeEditorEditMode.PREVIEW })).toBe(false);
      });
    });

    it('should disable search and sort only in Office preview', () => {
      expect(officeStrategy.isSearchDisabled({ officeEditorEditMode: OfficeEditorEditMode.PREVIEW })).toBe(true);
      expect(officeStrategy.isSortDisabled({ officeEditorEditMode: OfficeEditorEditMode.PREVIEW })).toBe(true);
      expect(officeStrategy.isSearchDisabled({ officeEditorEditMode: OfficeEditorEditMode.REVIEWING })).toBe(false);
      expect(officeStrategy.isSortDisabled({ officeEditorEditMode: OfficeEditorEditMode.REVIEWING })).toBe(false);
      expect(officeStrategy.isSearchDisabled()).toBe(false);
    });

    it('should hide multi-select only in Office mode', () => {
      expect(defaultStrategy.showMultiSelectButton()).toBe(true);
      expect(spreadsheetStrategy.showMultiSelectButton()).toBe(true);
      expect(officeStrategy.showMultiSelectButton()).toBe(false);
    });

    it('should return the sort strategy keys for each mode', () => {
      expect(defaultStrategy.getSortStrategyKeys()).toBe(BASE_SORT_STRATEGIES);
      expect(defaultStrategy.getSortStrategyKeys({ isAnnotationNumberingEnabled: true }))
        .toEqual([...BASE_SORT_STRATEGIES, NotesPanelSortStrategy.NUMBER]);
      expect(officeStrategy.getSortStrategyKeys({ isAnnotationNumberingEnabled: true })).toBe(OFFICE_EDITOR_SORT_STRATEGIES);
      expect(spreadsheetStrategy.getSortStrategyKeys({ isAnnotationNumberingEnabled: true })).toBe(SPREADSHEET_EDITOR_SORT_STRATEGIES);
    });

    it('should return a stable array identity when numbering is enabled', () => {
      const a = defaultStrategy.getSortStrategyKeys({ isAnnotationNumberingEnabled: true });
      const b = defaultStrategy.getSortStrategyKeys({ isAnnotationNumberingEnabled: true });
      expect(a).toBe(b);
    });

    it('should include custom strategies added via addSortStrategy in every mode', () => {
      jest.isolateModules(() => {
        const { addSortStrategy } = require('constants/sortStrategies');
        const { getNotesPanelModeStrategies } = require('constants/notesPanelModeStrategies');
        addSortStrategy({ name: 'myCustom', getSortedNotes: (n) => n, shouldRenderSeparator: () => false, getSeparatorContent: () => '' });
        addSortStrategy({ name: 'myCustom', getSortedNotes: (n) => n }); // re-adding must not duplicate
        addSortStrategy({ name: NotesPanelSortStrategy.AUTHOR, getSortedNotes: (n) => n }); // overriding a built-in must not duplicate

        const isolatedDefault = getNotesPanelModeStrategies()[NotesPanelMode.DEFAULT];
        const keys = isolatedDefault.getSortStrategyKeys();
        expect(keys).toEqual([...BASE_SORT_STRATEGIES, 'myCustom']);
        expect(isolatedDefault.getSortStrategyKeys()).toBe(keys);
        expect(getNotesPanelModeStrategies()[NotesPanelMode.OFFICE_EDITOR].getSortStrategyKeys())
          .toEqual([...OFFICE_EDITOR_SORT_STRATEGIES, 'myCustom']);
        expect(getNotesPanelModeStrategies()[NotesPanelMode.SPREADSHEET].getSortStrategyKeys())
          .toEqual([...SPREADSHEET_EDITOR_SORT_STRATEGIES, 'myCustom']);
      });
    });
  });

  describe('isAnnotationKeyEligible', () => {
    const { NOTES_PANEL, OFFICE_EDITOR_COMMENT_PANEL, OFFICE_EDITOR_REVIEW_PANEL } = DataElements;

    it.each([NotesPanelMode.DEFAULT, NotesPanelMode.SPREADSHEET])('should accept every annotation key in %s mode', (mode) => {
      const { isAnnotationKeyEligible } = strategies[mode];

      Object.values(annotationFactories).forEach((createAnnotation) => {
        expect(isAnnotationKeyEligible({ annotation: createAnnotation(), dataElement: NOTES_PANEL })).toBe(true);
      });
    });

    it.each([
      { description: 'an Office comment in the comment panel', annotation: 'officeComment', dataElement: OFFICE_EDITOR_COMMENT_PANEL, expected: true },
      { description: 'a tracked change in the comment panel', annotation: 'trackedChange', dataElement: OFFICE_EDITOR_COMMENT_PANEL, expected: false },
      { description: 'a tracked change in the review panel', annotation: 'trackedChange', dataElement: OFFICE_EDITOR_REVIEW_PANEL, expected: true },
      { description: 'an Office comment in the review panel', annotation: 'officeComment', dataElement: OFFICE_EDITOR_REVIEW_PANEL, expected: false },
      { description: 'a plain annotation in the comment panel', annotation: 'plain', dataElement: OFFICE_EDITOR_COMMENT_PANEL, expected: false },
      { description: 'a plain annotation in the review panel', annotation: 'plain', dataElement: OFFICE_EDITOR_REVIEW_PANEL, expected: false },
      { description: 'an Office comment in the default notes panel', annotation: 'officeComment', dataElement: NOTES_PANEL, expected: false },
      { description: 'a tracked change when no dataElement is given', annotation: 'trackedChange', dataElement: undefined, expected: false },
    ])('should return $expected in office editor mode for $description', ({ annotation, dataElement, expected }) => {
      const { isAnnotationKeyEligible } = strategies[NotesPanelMode.OFFICE_EDITOR];

      expect(isAnnotationKeyEligible({ annotation: annotationFactories[annotation](), dataElement })).toBe(expected);
    });
  });
});
