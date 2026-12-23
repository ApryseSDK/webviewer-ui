import React, { useState, useEffect, useRef, useCallback, useLayoutEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import PropTypes from 'prop-types';

import useCore from 'hooks/useCore';
import useInstanceDebouncedCallback from 'hooks/useInstanceDebouncedCallback';
import useAnnotationPopupPosition from 'hooks/useAnnotationPopupPosition';
import { getOpenedWarningModal, getOpenedColorPicker, getDatePicker } from 'helpers/getElements';
import getAnnotationPopupButtons from 'helpers/getAnnotationPopupButtons';
import useOnClickOutside from 'hooks/useOnClickOutside';
import actions from 'actions';
import selectors from 'selectors';
import DataElements from 'constants/dataElement';
import getRootNode, { getShadowRootFromNode } from 'helpers/getRootNode';
import FocusStackManager from 'helpers/focusStackManager';
import { ITEM_RENDER_PREFIXES } from 'constants/customizationVariables';
import AnnotationPopup from './AnnotationPopup';

import './AnnotationPopup.scss';

const { ToolNames } = window.Core.Tools;
const { Annotations } = window.Core;

const resetFocusStackToAnnotation = (annotation) => {
  const dataElement = annotation.getInnerElement()?.dataset.element;
  FocusStackManager.clear();
  if (dataElement) {
    FocusStackManager.push(dataElement);
  }
};

const propTypes = {
  focusedAnnotation: PropTypes.object,
  selectedAnnotations: PropTypes.array,
  canModify: PropTypes.bool,
  focusedAnnotationStyle: PropTypes.object,
  isDatePickerOpen: PropTypes.bool,
  setDatePickerOpen: PropTypes.func,
  isDatePickerMount: PropTypes.bool,
  setDatePickerMount: PropTypes.func,
  hasAssociatedLink: PropTypes.bool,
  includesFormFieldAnnotation: PropTypes.bool,
  closePopup: PropTypes.func,
  widgetThatOpenedPopupRef: PropTypes.object,
  closePopupForStylePanel: PropTypes.func,
};

const AnnotationPopupContainer = ({
  focusedAnnotation,
  selectedAnnotations = [],
  canModify,
  focusedAnnotationStyle,
  isDatePickerOpen,
  setDatePickerOpen,
  isDatePickerMount,
  setDatePickerMount,
  hasAssociatedLink,
  includesFormFieldAnnotation,
  closePopup,
  widgetThatOpenedPopupRef,
  closePopupForStylePanel,
}) => {
  const { core } = useCore();
  const isDisabled = useSelector((state) => selectors.isElementDisabled(state, DataElements.ANNOTATION_POPUP));
  const isOpen = useSelector((state) => selectors.isElementOpen(state, DataElements.ANNOTATION_POPUP));
  const isContextMenuPopupOpen = useSelector((state) => selectors.isElementOpen(state, DataElements.CONTEXT_MENU_POPUP));
  const isRightClickAnnotationPopupEnabled = useSelector(selectors.isRightClickAnnotationPopupEnabled);
  const isNotesPanelDisabled = useSelector((state) => selectors.isElementDisabled(state, DataElements.NOTES_PANEL));
  const isInlineCommentingDisabled = useSelector((state) => selectors.isElementDisabled(state, DataElements.INLINE_COMMENT_POPUP));
  const isNotesPanelOpen = useSelector((state) => selectors.isElementOpen(state, DataElements.NOTES_PANEL));
  const isLinkModalOpen = useSelector((state) => selectors.isElementOpen(state, DataElements.LINK_MODAL));
  const isWarningModalOpen = useSelector((state) => selectors.isElementOpen(state, DataElements.WARNING_MODAL));
  const isRichTextPopupOpen = useSelector((state) => selectors.isElementOpen(state, 'richTextPopup'));
  const isMultiTab = useSelector(selectors.getIsMultiTab);
  const tabManager = useSelector(selectors.getTabManager);
  const tabs = useSelector(selectors.getTabs);
  const notesInLeftPanel = useSelector(selectors.getNotesInLeftPanel);
  const leftPanelOpen = useSelector((state) => selectors.isElementOpen(state, DataElements.LEFT_PANEL));
  const activeLeftPanel = useSelector(selectors.getActiveLeftPanel);
  const activeDocumentViewerKey = useSelector(selectors.getActiveDocumentViewerKey);
  const isAnyCustomPanelOpen = useSelector(selectors.isAnyCustomPanelOpen);
  const isStylePanelOpen = useSelector((state) => selectors.isElementOpen(state, DataElements.STYLE_PANEL));
  const isStylePanelDisabled = useSelector((state) => selectors.isElementDisabled(state, DataElements.STYLE_PANEL));
  const stylePanelInFlyout = useSelector((state) => selectors.getIsPanelInFlyout(state, ITEM_RENDER_PREFIXES.STYLE_PANEL, [DataElements.MULTI_SELECT_STYLE_PANEL_FLYOUT]));
  const isStylePanelFlyoutOpen = useSelector((state) => selectors.isElementOpen(state, stylePanelInFlyout?.dataElement));
  const dispatch = useDispatch();
  const [isVisible, setIsVisible] = useState(false);
  const [isCalibrationPopupOpen, setCalibrationPopupOpen] = useState(false);
  const popupRef = useRef();
  const { position } = useAnnotationPopupPosition({
    focusedAnnotation,
    popupRef,
    activeDocumentViewerKey,
    isNotesPanelDisabled,
    isDatePickerMount,
    canModify,
  });

  const isFocusedAnnotationSelected = isRightClickAnnotationPopupEnabled ? core.isAnnotationSelected(focusedAnnotation, activeDocumentViewerKey) : true;
  const annotManager = core.getAnnotationManager(activeDocumentViewerKey);
  const sixtyFramesPerSecondIncrement = 16;
  // on tablet, the behaviour will be like on desktop, including being draggable

  useOnClickOutside(
    popupRef,
    useCallback((e) => {
      const notesPanel = getRootNode().querySelector(`[data-element="${DataElements.NOTES_PANEL}"]`);
      const clickedInNotesPanel = notesPanel?.contains(e.target);
      const clickedInLinkModal = getRootNode().querySelector('.LinkModal.open')?.contains(e.target);
      const stylePanelFlyout = getRootNode().querySelector(`[data-element=${stylePanelInFlyout?.dataElement}]`);
      const clickedInStylePanelFlyout = stylePanelFlyout?.contains(e.target);
      const datePicker = getDatePicker();
      const warningModal = getOpenedWarningModal();
      const colorPicker = getOpenedColorPicker();

      // the notes panel has mousedown handlers to handle the opening/closing states of this component
      // we don't want this handler to run when clicked in the notes panel otherwise the opening/closing states may mess up
      // for example: click on a note will call core.selectAnnotation which triggers the annotationSelected event
      // and opens this component. If we don't exclude the notes panel this handler will run and close it after
      // Similarly, we don't want the popup to close when clicking on the style panel flyout or the flyout loses its anchor.
      if (!clickedInNotesPanel && !clickedInLinkModal && !clickedInStylePanelFlyout && !warningModal && !colorPicker && !datePicker) {
        if (isRightClickAnnotationPopupEnabled) {
          closePopup();
        } else {
          dispatch(actions.closeElement(DataElements.ANNOTATION_POPUP));
        }
      }
    }, [isRightClickAnnotationPopupEnabled])
  );

  const handleVisibility = useInstanceDebouncedCallback(() => {
    if (AnnotationPopupContainer) {
      setIsVisible(isFocusedAnnotationSelected);
    }
  }, sixtyFramesPerSecondIncrement * 2, { 'trailing': true, 'leading': false });

  useLayoutEffect(() => {
    if (focusedAnnotation || isDatePickerMount) {
      setIsVisible(false);
      handleVisibility();
    }
  }, [focusedAnnotation, isDatePickerMount, canModify, activeDocumentViewerKey]);

  useEffect(() => {
    if (focusedAnnotation && focusedAnnotation.ToolName === ToolNames.CALIBRATION_MEASUREMENT) {
      setCalibrationPopupOpen(true);
    }
  }, [focusedAnnotation]);

  useEffect(() => {
    if (isOpen || isRichTextPopupOpen) {
      dispatch(actions.closeElement(DataElements.INLINE_COMMENT_POPUP));
    }
  }, [isOpen, isRichTextPopupOpen]);

  useEffect(() => {
    const popup = popupRef.current;
    if (!popup) {
      return;
    }
    const signatureWidget = widgetThatOpenedPopupRef?.current
      || (focusedAnnotation instanceof Annotations.SignatureWidgetAnnotation
        ? focusedAnnotation
        : core.getAnnotationsList().find((annotation) => (
          annotation instanceof Annotations.SignatureWidgetAnnotation
          && annotation.getAssociatedSignatureAnnotation() === focusedAnnotation
        )));
    if (signatureWidget) {
      const associatedSignatureAnnotation = signatureWidget.getAssociatedSignatureAnnotation();
      const handleKeyDown = (event) => {
        if (event.key === 'Escape' && isOpen) {
          event.preventDefault();
          event.stopPropagation();
          if (associatedSignatureAnnotation === focusedAnnotation) {
            annotManager.deselectAnnotation(focusedAnnotation, activeDocumentViewerKey);
          }
          resetFocusStackToAnnotation(signatureWidget);
          closePopup();
        }
        if (canModify && (event.key === 'Delete' || event.key === 'Backspace') && isOpen) {
          event.preventDefault();
          event.stopPropagation();
          if (signatureWidget.isSignedByAppearance()) {
            signatureWidget.clearSignature(annotManager);
            resetFocusStackToAnnotation(signatureWidget);
          } else if (associatedSignatureAnnotation) {
            annotManager.deleteAnnotation(associatedSignatureAnnotation, activeDocumentViewerKey);
          }
          closePopup();
        }
      };

      popup.addEventListener('keydown', handleKeyDown, true);
      return () => popup.removeEventListener('keydown', handleKeyDown, true);
    }
  }, [popupRef,isOpen, widgetThatOpenedPopupRef, focusedAnnotation, closePopup, annotManager, activeDocumentViewerKey]);

  /* ALL REACT HOOKS NEED TO BE BEFORE RENDERING */
  if (isDisabled || !focusedAnnotation) {
    return null;
  }

  const handleDateChange = (text) => {
    annotManager.setNoteContents(focusedAnnotation, text);
    annotManager.updateAnnotation(focusedAnnotation);
  };

  const onDatePickerShow = (isDatePickerShowed) => {
    setDatePickerMount(isDatePickerShowed);
  };

  const formFieldCreationManager = core.getFormFieldCreationManager(activeDocumentViewerKey);
  const isInFormFieldCreationMode = formFieldCreationManager.isInFormFieldCreationMode();

  const isNotesPanelOpenOrActive = isNotesPanelOpen
    || (notesInLeftPanel && leftPanelOpen && activeLeftPanel === 'notesPanel')
    || isAnyCustomPanelOpen
    || isInFormFieldCreationMode;

  const isFreeText =
      focusedAnnotation instanceof window.Core.Annotations.FreeTextAnnotation &&
      (focusedAnnotation.getIntent() === window.Core.Annotations.FreeTextAnnotation.Intent.FreeText ||
        focusedAnnotation.getIntent() === window.Core.Annotations.FreeTextAnnotation.Intent.FreeTextCallout);
  const activeRoot = getShadowRootFromNode(document.activeElement);
  const popupRoot = getShadowRootFromNode(popupRef.current);
  const isInstanceActive = !window.isApryseWebViewerWebComponent || Boolean(popupRoot && activeRoot === popupRoot);
  const isFocusTrapLocked = isOpen && isInstanceActive && !isRichTextPopupOpen && !isNotesPanelOpenOrActive && !isLinkModalOpen && !isWarningModalOpen && !isFreeText && !isContextMenuPopupOpen;
  const datePickerOverlay = isDatePickerOpen ? {
    type: DataElements.DATE_PICKER_CONTAINER,
    annotation: focusedAnnotation,
    onChange: handleDateChange,
    onShow: onDatePickerShow,
  } : null;
  const calibrationPopupOverlay = isCalibrationPopupOpen ? {
    type: DataElements.CALIBRATION_POPUP,
    annotation: focusedAnnotation,
  } : null;
  const activeOverlay = datePickerOverlay || calibrationPopupOverlay;
  const buttons = getAnnotationPopupButtons({
    focusedAnnotation,
    selectedAnnotations,
    focusedAnnotationStyle,
    canModify,
    isFocusedAnnotationSelected,
    isRightClickMenu: isRightClickAnnotationPopupEnabled,
    hasAssociatedLink,
    includesFormFieldAnnotation,
    isNotesPanelDisabled,
    isInlineCommentingDisabled,
    isNotesPanelOpen,
    isMultiTab,
    tabManager,
    tabs,
    isStylePanelOpen,
    isStylePanelDisabled,
    stylePanelInFlyout,
    isStylePanelFlyoutOpen,
    isInFormFieldCreationMode,
    core,
    dispatch,
    closePopup,
    closePopupForStylePanel,
    setDatePickerOpen,
    resetFocusStackToAnnotation,
    activeDocumentViewerKey,
  });

  return (
    <AnnotationPopup
      isOpen={isOpen}
      isRightClickMenu={isRightClickAnnotationPopupEnabled}
      isFocusTrapLocked={isFocusTrapLocked}
      isVisible={isVisible}

      popupRef={popupRef}
      position={position}

      buttons={buttons}
      activeOverlay={activeOverlay}
    />
  );
};

AnnotationPopupContainer.propTypes = propTypes;

export default AnnotationPopupContainer;
