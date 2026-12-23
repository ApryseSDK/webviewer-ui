/**
 * Generic (mode-independent) rules for whether an annotation can be listed as a note.
 * Mode-specific annotation-kind rules live on the NotesPanel mode strategies.
 * @ignore
 * @param {object} annot
 * @param {object} [options]
 * @param {boolean} [options.isInFormFieldCreationMode] Whether the form field creation mode is active.
 * @returns {boolean}
 */
export const isNoteEligibleAnnotation = (annot, { isInFormFieldCreationMode = false } = {}) => {
  const isWidgetAnnotation = annot instanceof window.Core.Annotations.WidgetAnnotation;
  const isListableAnnotation = annot.Listable && !isWidgetAnnotation;
  const isListedForFormCreation = isWidgetAnnotation && isInFormFieldCreationMode;

  return !!(
    (isListableAnnotation || isListedForFormCreation) &&
    !annot.isReply() &&
    !annot.Hidden &&
    !annot.isGrouped() &&
    annot.ToolName !== window.Core.Tools.ToolNames.CROP &&
    !annot.isContentEditPlaceholder()
  );
};
