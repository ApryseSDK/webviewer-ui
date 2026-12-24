import { saveAs } from 'file-saver';

import actions from 'actions';
import applyRedactions from 'helpers/applyRedactions';
import getGroupedLinkAnnotations from 'helpers/getGroupedLinkAnnotations';
import getHashParameters from 'helpers/getHashParameters';
import DataElements from 'constants/dataElement';
import { toolsThatCantHaveLinks, toolsWithNoStyling } from 'constants/annotationPopupButtons';

const { ToolNames } = window.Core.Tools;
const { Annotations } = window.Core;

/*
 * This file stores all the visibility (canShow_Button) and click handlers (on_ButtonClick) for the AnnotationPopup buttons.
 * All receive the shared context built by getAnnotationPopupButtons.
 */

// ── View file ─────────────────────────────────────────────────────────────
const canShowViewFile = ({ focusedAnnotation, isMultiTab }) => {
  const acceptFormats = getHashParameters('webviewerServerURL', null)
    ? window.Core.SupportedFileFormats.SERVER
    : window.Core.SupportedFileFormats.CLIENT;
  return focusedAnnotation instanceof Annotations.FileAttachmentAnnotation
    && isMultiTab
    && acceptFormats.includes(window.Core.mimeTypeToExtension[focusedAnnotation.getFileMetadata().mimeType]);
};

const onViewFile = async ({ focusedAnnotation, isMultiTab, tabManager, tabs }) => {
  if (!tabManager || !isMultiTab) {
    return console.warn('Can\'t open file in non-multi-tab mode');
  }
  const metaData = focusedAnnotation.getFileMetadata();
  const fileAttachmentTab = tabs.find((tab) => tab.options.filename === metaData.filename);
  if (fileAttachmentTab) {
    await tabManager.setActiveTab(fileAttachmentTab.id, true);
    return;
  }
  await tabManager.addTab(await focusedAnnotation.getFileData(), {
    extension: window.Core.mimeTypeToExtension[metaData.mimeType],
    filename: metaData.filename,
    saveCurrentActiveTabState: true,
    setActive: true,
  });
};

// ── Comment (or "change date" for an editable date free text) ─────────────
const canShowComment = ({
  focusedAnnotation,
  areMultipleAnnotationsSelected,
  isFocusedAnnotationSelected,
  includesFormFieldAnnotation,
  isNotesPanelDisabled,
  isInlineCommentingDisabled,
  isAppearanceSignature,
}) => (
  (!isNotesPanelDisabled || !isInlineCommentingDisabled)
  && (!areMultipleAnnotationsSelected || !isFocusedAnnotationSelected)
  && focusedAnnotation.ToolName !== ToolNames.CROP
  && !includesFormFieldAnnotation
  && !focusedAnnotation.isContentEditPlaceholder()
  && !isAppearanceSignature
);

const onComment = ({
  core,
  dispatch,
  closePopup,
  setDatePickerOpen,
  activeDocumentViewerKey,
  isDateFreeTextCanEdit,
  isInlineCommentingDisabled,
  isNotesPanelOpen,
}) => {
  if (isDateFreeTextCanEdit) {
    setDatePickerOpen(true);
    return;
  }
  dispatch(actions.closeElement('searchPanel'));
  dispatch(actions.closeElement('redactionPanel'));
  const contentEditManager = core.getContentEditManager(activeDocumentViewerKey);
  if (contentEditManager.isInContentEditMode()) {
    dispatch(actions.closeElement('textEditingPanel'));
    contentEditManager.endContentEditMode();
  }
  dispatch(actions.triggerNoteEditing());
  if (isInlineCommentingDisabled) {
    dispatch(actions.openElement(DataElements.NOTES_PANEL));
    dispatch(actions.closeElement(DataElements.ANNOTATION_POPUP));
  } else {
    if (!isNotesPanelOpen) {
      dispatch(actions.openElement(DataElements.INLINE_COMMENT_POPUP));
    }
    closePopup();
  }
};

// ── Edit style ────────────────────────────────────────────────────────────
const canShowEditStyle = ({
  focusedAnnotation,
  canModify,
  hasStyle,
  areMultipleAnnotationsSelected,
  isFocusedAnnotationSelected,
  canUngroup,
  isStylePanelDisabled,
  stylePanelInFlyout,
  isAppearanceSignature,
}) => (
  canModify
  && hasStyle
  && (stylePanelInFlyout || !isStylePanelDisabled)
  && (!areMultipleAnnotationsSelected || canUngroup || !isFocusedAnnotationSelected)
  && !toolsWithNoStyling.has(focusedAnnotation.ToolName)
  && !focusedAnnotation.isContentEditPlaceholder()
  && !isAppearanceSignature
  && !(focusedAnnotation instanceof Annotations.PushButtonWidgetAnnotation)
);

const onEditStyle = ({ dispatch, closePopupForStylePanel, isStylePanelOpen, isStylePanelDisabled, stylePanelInFlyout, isStylePanelFlyoutOpen }) => {
  if (!isStylePanelOpen && !isStylePanelDisabled && !stylePanelInFlyout) {
    dispatch(actions.openElement(DataElements.STYLE_PANEL));
  }
  if (stylePanelInFlyout) {
    if (isStylePanelFlyoutOpen) {
      dispatch(actions.closeElement(stylePanelInFlyout.dataElement));
    } else {
      dispatch(actions.openFlyout(stylePanelInFlyout.dataElement, 'annotationStyleEditButton'));
    }
  } else {
    closePopupForStylePanel();
  }
};

// ── Content edit ──────────────────────────────────────────────────────────
const canShowContentEdit = ({ focusedAnnotation }) => focusedAnnotation.isContentEditPlaceholder()
  && focusedAnnotation.getContentEditType() === window.Core.ContentEdit.Types.TEXT;

const onContentEdit = ({ annotManager, focusedAnnotation, dispatch }) => {
  annotManager.trigger('annotationDoubleClicked', focusedAnnotation);
  dispatch(actions.closeElement(DataElements.ANNOTATION_POPUP));
};

// ── Clear signature (hidden while Form field edit is shown) ───────────────
const canShowClearSignature = (ctx) => ctx.canModify
  && ctx.isAppearanceSignature
  && !canShowFormField(ctx);

const onClearSignature = ({ focusedAnnotation, annotManager, resetFocusStackToAnnotation, closePopup }) => {
  focusedAnnotation.clearSignature(annotManager);
  resetFocusStackToAnnotation(focusedAnnotation);
  closePopup();
};

// ── Redact ────────────────────────────────────────────────────────────────
const canShowRedact = ({ core, focusedAnnotation, activeDocumentViewerKey, areMultipleAnnotationsSelected, includesFormFieldAnnotation }) => core.isAnnotationRedactable(focusedAnnotation, activeDocumentViewerKey)
  && !areMultipleAnnotationsSelected
  && !includesFormFieldAnnotation;

const onRedact = ({ dispatch, focusedAnnotation, activeDocumentViewerKey }) => {
  dispatch(applyRedactions(focusedAnnotation, undefined, activeDocumentViewerKey));
  dispatch(actions.closeElement(DataElements.ANNOTATION_POPUP));
};

// ── Group ─────────────────────────────────────────────────────────────────
const canShowGroup = ({ canModify, isFocusedAnnotationSelected, canGroup, includesFormFieldAnnotation }) => canModify
  && isFocusedAnnotationSelected
  && canGroup
  && !includesFormFieldAnnotation;

const onGroup = ({ core, selectedAnnotations, activeDocumentViewerKey }) => {
  const primaryAnnotation = selectedAnnotations.find((annotation) => !annotation.InReplyTo);
  core.groupAnnotations(primaryAnnotation, selectedAnnotations, activeDocumentViewerKey);
};

// ── Ungroup ───────────────────────────────────────────────────────────────
const canShowUngroup = ({ canUngroup }) => canUngroup;

const onUngroup = ({ core, selectedAnnotations, activeDocumentViewerKey }) => {
  core.ungroupAnnotations(selectedAnnotations, activeDocumentViewerKey);
};

// ── Align ─────────────────────────────────────────────────────────────────
const canShowAlign = ({ canModify, areMultipleAnnotationsSelected }) => canModify
  && areMultipleAnnotationsSelected;

const onAlign = ({ dispatch, closePopup }) => {
  dispatch(actions.openElement(DataElements.ANNOTATION_ALIGNMENT_POPUP));
  closePopup();
};

// ── Form field edit ───────────────────────────────────────────────────────
const canShowFormField = ({ focusedAnnotation, includesFormFieldAnnotation, isInFormFieldCreationMode }) => includesFormFieldAnnotation
  && isInFormFieldCreationMode
  && !(focusedAnnotation instanceof Annotations.PushButtonWidgetAnnotation);

const onFormField = ({ dispatch, closePopup }) => {
  closePopup();
  dispatch(actions.openElement(DataElements.FORM_FIELD_PANEL));
};

// ── Delete (hidden while Clear signature is shown) ────────────────────────
const canShowDelete = (ctx) => ctx.canModify
  && !canShowClearSignature(ctx);

const onDelete = ({ core, focusedAnnotation, isFocusedAnnotationSelected, activeDocumentViewerKey, closePopup }) => {
  const toDelete = isFocusedAnnotationSelected ? core.getSelectedAnnotations(activeDocumentViewerKey) : [focusedAnnotation];
  core.deleteAnnotations(toDelete, undefined, activeDocumentViewerKey);
  closePopup();
};

// ── Calibrate ─────────────────────────────────────────────────────────────
const canShowCalibrate = ({ focusedAnnotation, canModify }) => canModify
  && focusedAnnotation.Measure
  && focusedAnnotation instanceof Annotations.LineAnnotation;

const onCalibrate = ({ dispatch }) => {
  dispatch(actions.closeElement(DataElements.ANNOTATION_POPUP));
  dispatch(actions.openElement(DataElements.CALIBRATION_MODAL));
};

// ── Link / unlink ─────────────────────────────────────────────────────────
const canShowLink = ({ focusedAnnotation, canModify, includesFormFieldAnnotation, isAppearanceSignature }) => (
  canModify
  && !toolsThatCantHaveLinks.has(focusedAnnotation.ToolName)
  && !includesFormFieldAnnotation
  && !focusedAnnotation.isContentEditPlaceholder()
  // TODO(Adam): Update this once SoundAnnotation tool is created.
  && !(focusedAnnotation instanceof Annotations.SoundAnnotation)
  && !isAppearanceSignature
);

const onLink = ({ dispatch, closePopup, annotManager, focusedAnnotation, selectedAnnotations, isFocusedAnnotationSelected, hasAssociatedLink }) => {
  if (!hasAssociatedLink) {
    dispatch(actions.openElement(DataElements.LINK_MODAL));
    return;
  }
  const annotationsToUnlink = isFocusedAnnotationSelected ? selectedAnnotations : [focusedAnnotation];
  annotationsToUnlink.forEach((annot) => {
    getGroupedLinkAnnotations(annot).forEach((linkAnnot, index) => {
      annotManager.ungroupAnnotations([linkAnnot]);
      if (annot instanceof Annotations.TextHighlightAnnotation && annot.Opacity === 0 && index === 0) {
        annotManager.deleteAnnotations([annot, linkAnnot], null, true);
      } else {
        annotManager.deleteAnnotation(linkAnnot, null, true);
      }
    });
  });
  closePopup();
};

// ── File attachment download ──────────────────────────────────────────────
const canShowFileDownload = ({ focusedAnnotation }) => focusedAnnotation instanceof Annotations.FileAttachmentAnnotation;

const onFileDownload = async ({ focusedAnnotation }) => {
  const { fileData, fileName } = await focusedAnnotation.getFullFileMetadata();
  saveAs(fileData, fileName);
};

// ── Play sound ────────────────────────────────────────────────────────────
const canShowPlaySound = ({ focusedAnnotation, areMultipleAnnotationsSelected }) => !areMultipleAnnotationsSelected
  && focusedAnnotation instanceof Annotations.SoundAnnotation
  && focusedAnnotation.hasAudioData();

const onPlaySound = ({ dispatch, focusedAnnotation }) => {
  dispatch(actions.setActiveSoundAnnotation(focusedAnnotation));
  dispatch(actions.triggerResetAudioPlaybackPosition(true));
  dispatch(actions.openElement('audioPlaybackPopup'));
};

export {
  canShowViewFile, onViewFile,
  canShowComment, onComment,
  canShowEditStyle, onEditStyle,
  canShowContentEdit, onContentEdit,
  canShowClearSignature, onClearSignature,
  canShowRedact, onRedact,
  canShowGroup, onGroup,
  canShowUngroup, onUngroup,
  canShowAlign, onAlign,
  canShowFormField, onFormField,
  canShowDelete, onDelete,
  canShowCalibrate, onCalibrate,
  canShowLink, onLink,
  canShowFileDownload, onFileDownload,
  canShowPlaySound, onPlaySound,
};
