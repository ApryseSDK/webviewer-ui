/**
 * Content Edit specific logic used by the TextEditingPanel.
 *
 * Content edit commands and reads used by the TextEditingPanel container: applying text formatting,
 * color, font, alignment and z-order, reading a content box's attributes, and resolving the editor.
 * These functions have no React dependencies; state updates stay in the caller.
 * @ignore
 */

const hasContentBoxEditorLinkApi = (candidate) => (
  Boolean(candidate)
  && typeof candidate.insertHyperlink === 'function'
);

/**
 * Finds the content box editor (an object exposing the hyperlink API) in an event payload.
 * @param {Object} payload The payload of the contentBoxEditStarted event.
 * @returns {Object|null} The editor, or null if none is found.
 * @ignore
 */
export const resolveContentBoxEditorFromPayload = (payload) => {
  if (hasContentBoxEditorLinkApi(payload)) {
    return payload;
  }

  if (!payload || typeof payload !== 'object') {
    return null;
  }

  for (const value of Object.values(payload)) {
    if (hasContentBoxEditorLinkApi(value)) {
      return value;
    }

    if (value && typeof value.getEditor === 'function') {
      const nestedEditor = value.getEditor();
      if (hasContentBoxEditorLinkApi(nestedEditor)) {
        return nestedEditor;
      }
    }
  }

  return null;
};

/**
 * Toggles bold/italic/underline/strike on the selected content box. Does nothing without one.
 * @ignore
 */
export const toggleTextFormat = ({ instance, selectedContentBox, decorator }) => {
  if (!selectedContentBox) {
    return;
  }

  const { ContentEdit } = instance.Core;
  switch (decorator) {
    case 'bold':
      ContentEdit.toggleBoldContents(selectedContentBox);
      break;
    case 'italic':
      ContentEdit.toggleItalicContents(selectedContentBox);
      break;
    case 'underline':
      ContentEdit.toggleUnderlineContents(selectedContentBox);
      break;
    case 'strike':
      ContentEdit.toggleStrikeContents(selectedContentBox);
      break;
  }
};

/**
 * Applies a text color to the selected content box. When a paragraph editor is active
 * without a valid text selection, only the default attributes for new text are updated.
 * @ignore
 */
export const applyTextColor = ({ instance, selectedContentBox, contentEditor, textColor, hasDomSelection }) => {
  if (!selectedContentBox) {
    return;
  }

  const { ContentEdit } = instance.Core;
  const isParagraphEdit = Boolean(hasDomSelection && contentEditor);
  if (!isParagraphEdit) {
    ContentEdit.setTextColor(selectedContentBox, textColor);
    return;
  }

  const isValidSelection = hasActiveTextSelection(contentEditor);
  if (isValidSelection) {
    ContentEdit.setTextColor(selectedContentBox, textColor);
  } else {
    ContentEdit.setTextAttributes({ 'fontColor': textColor });
  }
};

/**
 * Changes the z-order of the selected content box.
 * @ignore
 */
export const changeZOrder = ({ core, selectedContentBox, direction }) => {
  if (!selectedContentBox) {
    return;
  }

  const editManager = core.getDocumentViewer().getContentEditManager();
  const contentBoxId = selectedContentBox.getCustomData('contentEditBoxId');
  switch (direction) {
    case 'bringToFront':
      editManager.sendToFront(contentBoxId);
      break;
    case 'sendToBack':
      editManager.sendToBack(contentBoxId);
      break;
    case 'bringForward':
      editManager.bringForward(contentBoxId);
      break;
    case 'sendBackward':
      editManager.bringBackward(contentBoxId);
      break;
    default:
      break;
  }
};

/**
 * Reads the text attributes of a content edit placeholder annotation.
 * @returns {Promise<Object|undefined>} The panel text properties, or undefined if the annotation
 * is not a text content placeholder.
 * @ignore
 */
export const getTextPropertiesFromPlaceholder = async ({ instance, core, annotation, defaultColor }) => {
  const isTextContentPlaceholder = annotation.isContentEditPlaceholder()
    && annotation.getContentEditType() === instance.Core.ContentEdit.Types.TEXT;
  if (!isTextContentPlaceholder) {
    return;
  }

  const contentBoxId = annotation.getCustomData('contentEditBoxId');
  const editManager = core.getDocumentViewer().getContentEditManager();
  const attribs = await editManager.getContentBoxAttributes(contentBoxId);
  const { fontName, bold, italic, underline, fontColors, fontSize, textAlign, strike } = attribs;
  const color = fontColors?.length > 0 ? new instance.Core.Annotations.Color(fontColors[0].fontColor) : defaultColor;

  return {
    Font: fontName,
    FontSize: fontSize,
    textAlign,
    bold,
    italic,
    underline,
    color,
    strike,
  };
};

/**
 * Prepares the editor's current selection for inserting a hyperlink.
 * @ignore
 */
export const prepareHyperlinkSelection = async (contentEditor) => {
  if (contentEditor?.prepareHyperLinkSelection) {
    await contentEditor.prepareHyperLinkSelection();
    return;
  }

  if (contentEditor?.loadHyperLinkURL) {
    await contentEditor.loadHyperLinkURL();
  }
};

const getSelectionLength = (selection) => (selection ? selection.endIndex - selection.startIndex : 0);

/**
 * Whether the editor currently has (or last had) a non-empty text selection.
 * Returns false instead of throwing when the editor has been torn down.
 * @param {Object} contentEditor
 * @returns {boolean}
 * @ignore
 */
export const hasActiveTextSelection = (contentEditor) => {
  try {
    const selection = contentEditor?.getCurrentSelection?.();
    const activeSelection = getSelectionLength(selection) > 0 ? selection : contentEditor?.getLastKnownSelection?.();
    return getSelectionLength(activeSelection) > 0;
  } catch (error) {
    console.error('Failed to read the content editor selection: ', error);
    return false;
  }
};

/**
 * Strips Semi/Bold/Italic suffixes and separates a font name into words for display.
 * @param {string} fontString
 * @returns {string}
 * @ignore
 */
export const getFontDisplayValue = (fontString) => {
  if (typeof fontString !== 'string') {
    return '';
  }
  const cleanedFontString = fontString.replace(/(Semi|Bold|Italic)+$/gi, '').trim();
  const words = [];
  let currentWord = '';

  for (const char of cleanedFontString) {
    if (char.toUpperCase() === char) {
      if (currentWord) {
        words.push(currentWord.trim());
      }
      currentWord = char;
    } else {
      currentWord += char;
    }
  }

  if (currentWord) {
    words.push(currentWord.trim());
  }

  return words.join(' ') || fontString;
};

/**
 * Appends fonts that are not already in the list.
 * @param {string[]} previousFonts
 * @param {string[]} newFonts
 * @returns {string[]}
 * @ignore
 */
export const mergeFonts = (previousFonts, newFonts = []) => [
  ...previousFonts,
  ...newFonts.filter((font) => !previousFonts.includes(font)),
];

/**
 * Fetches the fonts supported for content editing. Resolves to an empty list when none are returned.
 * @returns {Promise<string[]>}
 * @ignore
 */
export const fetchContentEditingFonts = async (instance) => (
  (await instance.Core.ContentEdit.getContentEditingFonts()) ?? []
);

/**
 * Adds a color (hex string) to a custom color list, lower-cased and without duplicates.
 * @returns {string[]}
 * @ignore
 */
export const mergeCustomColors = (customColors, hexColor) => [
  ...new Set([...customColors, hexColor.toLowerCase()]),
];

/**
 * Returns a new format object with one key updated.
 * @ignore
 */
export const setFormatValue = (format, key, value) => ({ ...format, [key]: value });

/**
 * Returns a new format object with a boolean decorator (bold, italic...) flipped.
 * @ignore
 */
export const toggleFormatValue = (format, key) => setFormatValue(format, key, !format[key]);

/**
 * Maps a panel property name to the ContentEdit text attribute name.
 * @ignore
 */
const TEXT_ATTRIBUTE_BY_PROPERTY = {
  Font: 'fontName',
  FontSize: 'fontSize',
  TextAlign: 'textAlign',
};

/**
 * Applies a font/size/alignment change to the selected content box (if any) and
 * to the default text attributes used for new text.
 * @ignore
 */
export const applyPropertyChange = ({ instance, selectedContentBox, property, value }) => {
  const { ContentEdit } = instance.Core;
  if (selectedContentBox) {
    switch (property) {
      case 'Font':
        ContentEdit.setContentFont(selectedContentBox, value);
        break;
      case 'FontSize':
        ContentEdit.setContentFontSize(selectedContentBox, value);
        break;
      case 'TextAlign':
        ContentEdit.alignContents(selectedContentBox, value);
        return;
      default:
        return;
    }
  }

  const attribute = TEXT_ATTRIBUTE_BY_PROPERTY[property];
  if (!attribute) {
    return;
  }

  ContentEdit.setTextAttributes({ [attribute]: value });
};

/**
 * Whether a content edit annotation is a text box or an object (image) box.
 * @returns {string|null} the content edit type, or null when it is not a placeholder
 * @ignore
 */
export const getContentEditSelectionMode = (annotation) => (
  annotation?.isContentEditPlaceholder?.() ? annotation.getContentEditType() : null
);

/**
 * Extracts font and text attributes from the content editor. The returned Font is the
 * raw, uncleaned font name; callers clean it for display only.
 * @param {Object} instance
 * @param {Object} contentEditor
 * @returns {Promise<{fontObject: Object, color: Object, attribute: Object}>}
 * @ignore
 */
export const getFontInfo = async (instance, contentEditor) => {
  const attribute = contentEditor.getCachedTextAttributes() ?? await contentEditor.getTextAttributes();
  const color = new instance.Core.Annotations.Color(attribute.fontColor);

  const fontObject = {
    FontSize: attribute.fontSize,
    Font: typeof attribute.fontName === 'string' ? attribute.fontName : '',
    TextAlign: attribute.textAlign,
  };

  return { fontObject, color, attribute };
};

/**
 * Computes the panel state for a text selection change in the content editor.
 * Pure: the caller applies the result to its own state.
 * @returns {Promise<{fontObject: Object, color: Object, format: Object, isNewFont: boolean, selectionMode: string}>}
 * @ignore
 */
export const resolveSelectionChange = async ({ instance, contentEditor, fonts }) => {
  const { fontObject, color, attribute } = await getFontInfo(instance, contentEditor);

  return {
    fontObject,
    color,
    format: { ...attribute, color },
    isNewFont: !fonts.includes(fontObject.Font),
    selectionMode: instance.Core.ContentEdit.Types.TEXT,
  };
};
