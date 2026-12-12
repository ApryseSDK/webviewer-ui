import React, { useEffect, useState, useRef } from 'react';
import { useSelector, useDispatch, shallowEqual } from 'react-redux';
import selectors from 'selectors';
import actions from 'actions';
import useCore from 'hooks/useCore';
import DataElementWrapper from '../DataElementWrapper';
import Icon from 'components/Icon';
import TextEditingPanel from './TextEditingPanel';
import DataElements from 'constants/dataElement';
import { COLOR_PALETTE_STYLES } from 'src/constants/commonColors';
import useDidUpdate from 'hooks/useDidUpdate';
import { isMobileSize } from 'helpers/getDeviceSize';
import useOnContentEditHistoryUndoRedoChanged from 'hooks/useOnContentEditHistoryUndoRedoChanged';
import { COMMON_COLORS } from 'constants/commonColors';
import { getInstanceNode }  from 'src/helpers/getRootNode';
import { contentEditUtils } from './TextEditingPanelHelpers';
import { css } from '@emotion/react';

const TextEditingPanelContainer = ({ dataElement = 'textEditingPanel' }) => {
  const { core } = useCore();
  const [isOpen, isDisabled, textEditingPanelWidth, isInDesktopOnlyMode] = useSelector(
    (state) => [
      selectors.isElementOpen(state, dataElement),
      selectors.isElementDisabled(state, dataElement),
      selectors.getTextEditingPanelWidth(state),
      selectors.isInDesktopOnlyMode(state),
    ],
    shallowEqual,
  );

  const customColors = useSelector((state) => selectors.getCustomColors(state, COLOR_PALETTE_STYLES.TextColor.type));
  const undoRedoProperties = useOnContentEditHistoryUndoRedoChanged();
  const isMobile = isMobileSize();
  const dispatch = useDispatch();
  const instance = getInstanceNode().instance;

  // selection modes used are 'object' and 'text'
  const [selectionMode, setSelectionMode] = useState(null);
  const [fonts, setFonts] = useState([]);

  const annotationRef = useRef(null);
  const contentEditorRef = useRef(null);
  const [selectedContentBox, setSelectedContentBox] = useState(null);
  const [textEditProperties, setTextEditProperties] = useState({});
  const [format, setFormat] = useState({});
  const DEFAULT_COLOR = new instance.Core.Annotations.Color(COMMON_COLORS['black']);

  useDidUpdate(async () => {
    const isInContentEditMode = core.getContentEditManager().isInContentEditMode();
    if (!isInContentEditMode) {
      return;
    }

    try {
      const supportedFonts = await contentEditUtils.fetchContentEditingFonts(instance);
      setFonts((prevFonts) => contentEditUtils.mergeFonts(prevFonts, supportedFonts));
    } catch (error) {
      console.error('Failed to update content editing fonts: ', error);
    }
  }, [selectionMode]);

  useEffect(() => {
    const handleSelectionChangeWrapper = async () => {
      const isInContentEditMode = contentEditorRef.current && core.getContentEditManager().isInContentEditMode();
      if (!isInContentEditMode) {
        return;
      }

      try {
        const {
          fontObject,
          color,
          format: selectionFormat,
          isNewFont,
          selectionMode: nextSelectionMode,
        } = await contentEditUtils.resolveSelectionChange({
          instance,
          contentEditor: contentEditorRef.current,
          fonts,
        });

        if (isNewFont) {
          setFonts(contentEditUtils.mergeFonts(fonts, [fontObject.Font]));
          // We do this to prevent spamming the handleColorChange with same color, but we need a better approach.
          void handleColorChange(null, color);
        }

        setTextEditProperties(fontObject);
        setFormat(selectionFormat);
        setSelectionMode(nextSelectionMode);
      } catch (error) {
        console.error('Failed to handle content edit selection change: ', error);
      }
    };
    core.addEventListener('contentEditSelectionChange', handleSelectionChangeWrapper);
    return () => core.removeEventListener('contentEditSelectionChange', handleSelectionChangeWrapper);
  }, [fonts]);

  useEffect(() => {
    const handleEditorStarted = (payload) => {
      const editor = contentEditUtils.resolveContentBoxEditorFromPayload(payload);
      contentEditorRef.current = editor;
      dispatch(actions.setContentBoxEditor(editor));
    };
    core.addEventListener('contentBoxEditStarted', handleEditorStarted);
    return () => core.removeEventListener('contentBoxEditStarted', handleEditorStarted);
  }, []);

  useEffect(() => {
    const handleEditorEnd = () => {
      if (core.getContentEditManager().isInContentEditMode()) {
        contentEditorRef.current = null;
        dispatch(actions.setContentBoxEditor(null));
      }
    };

    core.addEventListener('contentBoxEditEnded', handleEditorEnd);
    return () => core.removeEventListener('contentBoxEditEnded', handleEditorEnd);
  }, []);

  useEffect(() => {
    const handleContentEditModeStart = () => {
      dispatch(actions.closeElements(['searchPanel', 'notesPanel', 'redactionPanel']));
    };

    const handleContentEditModeEnd = () => {
      dispatch(actions.closeElement(dataElement));
    };

    core.addEventListener('contentEditModeStarted', handleContentEditModeStart);
    core.addEventListener('contentEditModeEnded', handleContentEditModeEnd);
    return () => {
      core.removeEventListener('contentEditModeStarted', handleContentEditModeStart);
      core.removeEventListener('contentEditModeEnded', handleContentEditModeEnd);
    };
  }, []);

  async function setContentEditPanelProperties(annotation) {
    setSelectedContentBox(annotation);
    let textAttributes;
    try {
      // Editor to Editor focus causes
      // getTextEditPropertiesFromContentEditPlaceHolder to hang
      // no errors are thrown, fix in v4.
      textAttributes = await getTextEditPropertiesFromContentEditPlaceHolder(annotation);
    } catch (error) {
      // Still show the newly selected box (mode and panel) with empty properties, so the panel
      // never mixes the new box with the previous box's values.
      console.error('Failed to read content box attributes: ', error);
      textAttributes = {};
    }
    setFormat(textAttributes);
    setTextEditProperties(textAttributes);
    setSelectionMode(contentEditUtils.getContentEditSelectionMode(annotation));
    annotationRef.current = null;
    if (!isDisabled && !isOpen) {
      dispatch(actions.toggleElement(dataElement));
    }
  }

  useEffect(() => {
    const handleAnnotationSelected = (annotations, action) => {
      if (!core.getContentEditManager().isInContentEditMode()) {
        return;
      }
      const annotation = annotations[0];
      if (action === 'selected') {
        if (annotation.isContentEditPlaceholder()) {
          void setContentEditPanelProperties(annotation);
        }
      } else if (action === 'deselected') {
        if (selectedContentBox !== undefined) {
          setSelectedContentBox(null);
          if (!annotationRef.current) {
            setSelectionMode(null);
          }
        }
      }
    };

    core.addEventListener('annotationSelected', handleAnnotationSelected);
    return () => {
      core.removeEventListener('annotationSelected', handleAnnotationSelected);
    };
  }, [isDisabled, isOpen]);

  useEffect(() => {
    // Undo/redo doesn't reselect the annotation, so when there is no active content box editor
    // session the panel must re-fetch the selected annotation's attributes itself.
    const handleUndoRedoStatusChanged = () => {
      if (!contentEditorRef.current && selectedContentBox && core.getContentEditManager().isInContentEditMode()) {
        void setContentEditPanelProperties(selectedContentBox);
      }
    };

    instance.Core.ContentEdit.addEventListener('undoRedoStatusChanged', handleUndoRedoStatusChanged);
    return () => {
      instance.Core.ContentEdit.removeEventListener('undoRedoStatusChanged', handleUndoRedoStatusChanged);
    };
  }, [selectedContentBox, isDisabled, isOpen]);

  const handlePropertyChange = (property, value) => {
    if (annotationRef.current) {
      core.setAnnotationStyles(annotationRef.current, {
        [property]: value,
      });
    } else {
      setTextEditProperties({
        ...textEditProperties,
        [property]: value,
      });
    }

    try {
      contentEditUtils.applyPropertyChange({ instance, selectedContentBox, property, value });
    } catch (error) {
      console.error(`Failed to apply content edit property ${property}: `, error);
      return;
    }

    if (property === 'TextAlign') {
      setFormat((format) => contentEditUtils.setFormatValue(format, 'textAlign', value));
    }
  };

  const handleTextFormatChange = (updatedDecorator) => () => {
    if (!selectedContentBox) {
      return;
    }

    try {
      contentEditUtils.toggleTextFormat({
        instance,
        selectedContentBox,
        decorator: updatedDecorator,
      });
      setFormat((format) => contentEditUtils.toggleFormatValue(format, updatedDecorator));
    } catch (error) {
      console.error(`Failed to toggle ${updatedDecorator}: `, error);
    }
  };

  const handleAddLinkToText = async () => {
    if (contentEditorRef.current) {
      dispatch(actions.openElement(DataElements.LINK_MODAL));
    }
  };

  const handlePrepareAddLinkToText = async (e) => {
    if (e?.type !== 'touchstart') {
      e?.preventDefault();
    }

    try {
      await contentEditUtils.prepareHyperlinkSelection(contentEditorRef.current);
    } catch (error) {
      console.error('Failed to prepare the hyperlink selection: ', error);
    }
  };

  const handleColorChange = async (_, color) => {
    const textColor = color?.toHexString?.() || color;

    const selection = window.getSelection();
    try {
      contentEditUtils.applyTextColor({
        instance,
        selectedContentBox,
        contentEditor: contentEditorRef.current,
        textColor,
        hasDomSelection: selection.rangeCount > 0,
      });
      applyFormat('color', textColor);
    } catch (error) {
      console.error('Failed to apply text color: ', error);
    }
  };

  const handleAddActiveColor = () => {
    if (rgbColor?.toHexString) {
      dispatch(actions.setCustomColors(
        COLOR_PALETTE_STYLES.TextColor.type,
        contentEditUtils.mergeCustomColors(customColors, rgbColor.toHexString()),
      ));
    }
  };

  const handleZOrderChange = (direction) => {
    try {
      contentEditUtils.changeZOrder({ core, selectedContentBox, direction });
    } catch (error) {
      console.error(`Failed to change z-order (${direction}): `, error);
    }
  };

  const applyFormat = (formatKey, value) => {
    if (formatKey === 'color') {
      value = new instance.Core.Annotations.Color(value);
    }

    // format the entire editor doesn't trigger the editorTextChanged event, so we set the format state here
    setFormat(contentEditUtils.setFormatValue(format, formatKey, value));
  };

  const getTextEditPropertiesFromContentEditPlaceHolder = async (annotation) => {
    const properties = await contentEditUtils.getTextPropertiesFromPlaceholder({
      instance,
      core,
      annotation,
      defaultColor: DEFAULT_COLOR,
    });

    if (properties && !fonts.includes(properties.Font)) {
      setFonts(contentEditUtils.mergeFonts(fonts, [properties.Font]));
    }

    return properties;
  };

  const closeTextEditingPanel = () => {
    dispatch(actions.closeElement(dataElement));
  };

  const renderMobileCloseButton = () => {
    return (
      <div className="close-container">
        <div className="close-icon-container" onClick={closeTextEditingPanel}>
          <Icon glyph="ic_close_black_24px" className="close-icon" />
        </div>
      </div>
    );
  };

  const style =
    !isInDesktopOnlyMode && isMobile
      ? {}
      : css({ width: `${textEditingPanelWidth}px`, minWidth: `${textEditingPanelWidth}px` });

  const [renderNull, setRenderNull] = useState(false);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setRenderNull(!isOpen);
    }, 500);
    return () => {
      clearTimeout(timeout);
    };
  }, [isOpen]);

  if (isDisabled || (!isOpen && renderNull)) {
    return null;
  }

  const rgbColor = format?.color || DEFAULT_COLOR;

  return (
    <DataElementWrapper dataElement={dataElement} className="Panel TextEditingPanel" css={ style }>
      {!isInDesktopOnlyMode && isMobile && renderMobileCloseButton()}
      <TextEditingPanel
        undoRedoProperties={undoRedoProperties}
        contentSelectMode={selectionMode === instance.Core.ContentEdit.Types.TEXT}
        imageSelectMode={selectionMode === instance.Core.ContentEdit.Types.OBJECT}
        textEditProperties={textEditProperties}
        handlePropertyChange={handlePropertyChange}
        handleZOrderChange={handleZOrderChange}
        format={format}
        handleTextFormatChange={handleTextFormatChange}
        handleColorChange={handleColorChange}
        fonts={fonts}
        getFontDisplayValue={contentEditUtils.getFontDisplayValue}
        handleAddLinkToText={handleAddLinkToText}
        handlePrepareAddLinkToText={handlePrepareAddLinkToText}
        disableLinkButton={!contentEditorRef.current}
        addActiveColor={handleAddActiveColor}
        rgbColor={rgbColor}
        customColors={customColors}
      />
    </DataElementWrapper>
  );
};

export default TextEditingPanelContainer;
