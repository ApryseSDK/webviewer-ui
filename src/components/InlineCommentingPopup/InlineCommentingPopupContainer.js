import React, { useState, useRef, useCallback, useContext, useEffect, useLayoutEffect } from 'react';
import { useSelector, useDispatch, shallowEqual } from 'react-redux';
import { POPUP_VARIANTS, getPopupVariantKey } from './popupVariants';
import useCore from 'hooks/useCore';
import useInstanceDebouncedCallback from 'hooks/useInstanceDebouncedCallback';
import { getAnnotationPopupPositionBasedOn as getPopupPosition } from 'helpers/getPopupPosition';
import { getOpenedWarningModal, getOpenedColorPicker, getDatePicker } from 'helpers/getElements';
import useOnClickOutside from 'hooks/useOnClickOutside';
import actions from 'actions';
import selectors from 'selectors';
import { isMobile as isPhone, isIE, isMobileDevice } from 'helpers/device';
import DataElements from 'constants/dataElement';
import getRootNode, { getSpreadsheetEditorRoot, isEventWithinElement } from 'helpers/getRootNode';
import getSpreadsheetCommentPopupPosition from 'helpers/spreadsheetEditor/getSpreadsheetCommentPopupPosition';
import PropTypes from 'prop-types';
import InstanceIdContext from 'src/context/InstanceIdContext';
import { workerTypes } from 'constants/types';
import { mapAnnotationToKey, annotationMapKeys } from 'constants/map';

const propTypes = {
  annotation: PropTypes.object,
  closeAndReset: PropTypes.func,
  lastAnnotationsUnderMouse: PropTypes.arrayOf(PropTypes.object),
};


const InlineCommentingPopupContainer = ({ annotation, closeAndReset, lastAnnotationsUnderMouse }) => {
  const { core } = useCore();
  const [
    isNotesPanelOpen,
    notesInLeftPanel,
    isLeftPanelOpen,
    activeLeftPanel,
    showAnnotationNumbering,
    sortStrategy,
    isDocumentReadOnly,
    activeDocumentViewerKey,
    isOfficeEditorMode,
    isSpreadsheetEditorMode,
  ] = useSelector(
    (state) => [
      selectors.isElementOpen(state, DataElements.NOTES_PANEL),
      selectors.getNotesInLeftPanel(state),
      selectors.isElementOpen(state, DataElements.LEFT_PANEL),
      selectors.getActiveLeftPanel(state),
      selectors.isAnnotationNumberingEnabled(state),
      selectors.getSortStrategy(state),
      selectors.isDocumentReadOnly(state),
      selectors.getActiveDocumentViewerKey(state),
      selectors.getIsOfficeEditorMode(state),
      selectors.isSpreadsheetEditorModeEnabled(state),
    ],
    shallowEqual,
  );
  const dispatch = useDispatch();
  // Several WebViewer instances can share a page, so DOM lookups pass this instance's id to find this viewer's sheet,
  // not another viewer's.
  const instanceId = useContext(InstanceIdContext);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const popupRef = useRef();
  // on tablet, the behaviour will be like on desktop, except being draggable
  const isMobile = isPhone();
  const isUndraggable = isMobile || !!isMobileDevice || isIE;
  const isNotesPanelOpenOrActive = isNotesPanelOpen || (notesInLeftPanel && isLeftPanelOpen && activeLeftPanel === 'notesPanel');
  const sixtyFramesPerSecondIncrement = 16;

  const buildFlyoutSelector = (prefix, suffix) => `[data-element^="${prefix}-"][data-element$="-${suffix}"]`;
  const noteFlyoutIdSuffix = 'inlineCommentPopup';

  useOnClickOutside(popupRef, (e) => {
    const root = getRootNode();
    const notesPanel = root.querySelector('[data-element="notesPanel"]');
    const reviewPanel = root.querySelector('[data-element="officeEditorReviewPanel"]');
    const commentPanel = root.querySelector('[data-element="officeEditorCommentPanel"]');
    const clickedInNotesPanel = notesPanel?.contains(e.target);
    const clickedInReviewPanel = reviewPanel?.contains(e.target);
    const clickedInCommentPanel = commentPanel?.contains(e.target);
    const clickedInNoteStateFlyout = !!e.target?.closest(
      buildFlyoutSelector('noteStateFlyout', noteFlyoutIdSuffix),
    );
    const clickedInNotePopupFlyout = !!e.target?.closest(
      buildFlyoutSelector('notePopupFlyout', noteFlyoutIdSuffix),
    );

    const hasOpenModal = getOpenedWarningModal();
    const hasOpenColorPicker = getOpenedColorPicker();
    const hasOpenDatePicker = getDatePicker();

    // The popup follows the selected cell, so clicking the sheet must not close it. Selecting a cell
    // without a comment closes it through the annotation deselection instead.
    const clickedInSpreadsheet = isSpreadsheetEditorMode && isEventWithinElement(e, core.getViewerElement());

    const clickedInProtectedArea =
      clickedInSpreadsheet ||
      clickedInNotesPanel ||
      clickedInReviewPanel ||
      clickedInCommentPanel ||
      clickedInNoteStateFlyout ||
      clickedInNotePopupFlyout ||
      hasOpenModal ||
      hasOpenColorPicker ||
      hasOpenDatePicker;

    // Avoid closing when interacting with panels/flyouts that manage this popup state themselves (e.g., notes panel mousedown handlers)
    if (!clickedInProtectedArea) {
      dispatch(actions.closeElement(DataElements.INLINE_COMMENT_POPUP));
    }
  });

  const isNotesPanelClosed = !isNotesPanelOpenOrActive;

  const annotationKey = annotation ? mapAnnotationToKey(annotation) : null;

  const setPopupPosition = () => {
    if (!annotation) {
      return;
    }
    if (isNotesPanelClosed && popupRef.current && !isMobile) {
      if (annotationKey === annotationMapKeys.SPREADSHEET_EDITOR_COMMENT) {
        const spreadsheetPosition = getSpreadsheetCommentPopupPosition(core, annotation, popupRef.current, instanceId);
        if (spreadsheetPosition) {
          // Pointer drags and resizes re-run this often, so keep the state (and the render) unchanged when nothing moved.
          setPosition((previous) => (
            ['left', 'top', 'maxHeight'].every((key) => previous[key] === spreadsheetPosition[key]) ? previous : spreadsheetPosition
          ));
        } else {
          // The commented cell is hidden, on another sheet or scrolled out of view, so there is nothing to anchor to.
          dispatch(actions.closeElement(DataElements.INLINE_COMMENT_POPUP));
        }
        return;
      }
      setPosition(getPopupPosition(annotation, popupRef, activeDocumentViewerKey));
    }
  };

  useLayoutEffect(() => {
    setPopupPosition();
  }, [activeDocumentViewerKey, annotation]);

  const handleResize = useInstanceDebouncedCallback(() => {
    setPopupPosition();
  }, sixtyFramesPerSecondIncrement, { 'trailing': true, 'leading': false });

  // The popup follows its cell, so it also moves when the sheet scrolls, zooms, switches or changes size.
  useEffect(() => {
    if (!isSpreadsheetEditorMode) {
      return;
    }

    const editorRoot = getSpreadsheetEditorRoot(instanceId);
    const scrollbars = ['.leadsheet-scrollbar-x', '.leadsheet-scrollbar-y']
      .map((selector) => editorRoot?.querySelector(selector))
      .filter(Boolean);
    const coreEvents = ['zoomUpdated', 'activeSheetChanged', 'sheetChanged'];

    // The editor has no event for row/column resizing, which is a pointer drag, so follow the drag and its release.
    const onPointerMove = (e) => e.buttons && handleResize();

    scrollbars.forEach((scrollbar) => scrollbar.addEventListener('scroll', handleResize));
    coreEvents.forEach((eventName) => core.addEventListener(eventName, handleResize, null, activeDocumentViewerKey));
    window.addEventListener('pointermove', onPointerMove, true);
    window.addEventListener('pointerup', handleResize, true);

    return () => {
      window.removeEventListener('pointermove', onPointerMove, true);
      window.removeEventListener('pointerup', handleResize, true);
      scrollbars.forEach((scrollbar) => scrollbar.removeEventListener('scroll', handleResize));
      coreEvents.forEach((eventName) => core.removeEventListener(eventName, handleResize, activeDocumentViewerKey));
    };
  }, [isSpreadsheetEditorMode, activeDocumentViewerKey, instanceId]);

  // Adding replies or opening the reply box changes the popup's height, so re-clamp it to the grid when it resizes.
  // ResizeObserver callbacks run after layout but before paint, so repositioning right away (not debounced) keeps a
  // grown popup from being painted past the grid for a frame before it moves up.
  useEffect(() => {
    const popupElement = popupRef.current;
    if (!isSpreadsheetEditorMode || !popupElement || typeof ResizeObserver === 'undefined') {
      return;
    }
    const resizeObserver = new ResizeObserver(() => {
      handleResize();
      handleResize.flush();
    });
    resizeObserver.observe(popupElement);
    return () => resizeObserver.disconnect();
  }, [isSpreadsheetEditorMode, annotation]);

  useLayoutEffect(() => {
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // TO-DO refactor: Lines 189-239 was copied from NotesPanel 228-275
  const [pendingAttachmentMap, setPendingAttachmentMap] = useState({});
  const addAttachments = (annotationID, attachments) => {
    setPendingAttachmentMap((map) => ({
      ...map,
      [annotationID]: [...(map[annotationID] || []), ...attachments]
    }));
  };

  const [annotationForAttachment, setAnnotationForAttachment] = useState(undefined);

  const [pendingEditTextMap, setPendingEditTextMap] = useState({});
  const setPendingEditText = useCallback(
    (pendingText, annotationID) => {
      setPendingEditTextMap((map) => ({
        ...map,
        [annotationID]: pendingText,
      }));
    },
    [setPendingEditTextMap],
  );

  const [pendingReplyMap, setPendingReplyMap] = useState({});
  const setPendingReply = useCallback(
    (pendingReply, annotationID) => {
      setPendingReplyMap((map) => ({
        ...map,
        [annotationID]: pendingReply,
      }));
    },
    [setPendingReplyMap],
  );
  const clearAttachments = (annotationID) => {
    setPendingAttachmentMap((map) => ({
      ...map,
      [annotationID]: []
    }));
  };
  const deleteAttachment = (annotationID, attachment) => {
    const attachmentList = pendingAttachmentMap[annotationID];
    if (attachmentList?.length > 0) {
      const index = attachmentList.indexOf(attachment);
      if (index > -1) {
        attachmentList.splice(index, 1);
        setPendingAttachmentMap((map) => ({
          ...map,
          [annotationID]: [...attachmentList]
        }));
      }
    }
  };

  if (!annotation) {
    return null;
  }

  const isOfficeEditorCommentAnnotation = annotationKey === annotationMapKeys.OFFICE_EDITOR_COMMENT;
  const isSpreadsheetEditorCommentAnnotation = annotationKey === annotationMapKeys.SPREADSHEET_EDITOR_COMMENT;

  const contextValue = {
    searchInput: '',
    noteFlyoutIdSuffix,
    resize: () => {
      if (core.getDocument()?.getType() === workerTypes.OFFICE_EDITOR) {
        setPosition(getPopupPosition(annotation, popupRef, activeDocumentViewerKey));
      }
    },
    isSelected: true,
    isContentEditable: core.canModifyContents(annotation) && !annotation.getContents(),
    isOfficeEditorCommentAnnotation,
    isSpreadsheetEditorCommentAnnotation,
    pendingEditTextMap,
    setPendingEditText,
    pendingReplyMap,
    setPendingReply,
    isDocumentReadOnly,
    onTopNoteContentClicked: () => { },
    isExpandedFromSearch: false,
    scrollToSelectedAnnot: false,
    sortStrategy,
    showAnnotationNumbering,
    setCurAnnotId: setAnnotationForAttachment,
    pendingAttachmentMap,
    addAttachments,
    clearAttachments,
    deleteAttachment,
  };

  const popupProps = {
    isMobile,
    isUndraggable,
    isNotesPanelClosed,
    popupRef,
    position,
    closeAndReset,
    commentingAnnotation: annotation,
    contextValue,
    annotationForAttachment,
    addAttachments,
  };

  const { Component: PopupVariant, getProps: getVariantProps } = POPUP_VARIANTS[
    getPopupVariantKey({ isOfficeEditorMode, annotationKey })
  ];

  return (
    <PopupVariant
      {...popupProps}
      {...getVariantProps({ lastAnnotationsUnderMouse, dispatch, instanceId })}
    />
  );
};

InlineCommentingPopupContainer.propTypes = propTypes;

export default InlineCommentingPopupContainer;
