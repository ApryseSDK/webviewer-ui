import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector, useDispatch, shallowEqual } from 'react-redux';
import selectors from 'selectors';
import actions from 'actions';
import { useInstanceCore } from 'hooks/useCore/useCore';
import debounce from 'lodash/debounce';
import useOnRightClick from 'hooks/useOnRightClick';
import { isMac } from 'helpers/device';
import getGroupedLinkAnnotations from 'helpers/getGroupedLinkAnnotations';
import getAnnotationStyles from 'helpers/getAnnotationStyles';
import DataElements from 'constants/dataElement';
import getRootNode from 'helpers/getRootNode';
import FocusStackManager from 'helpers/focusStackManager';
import useFocusOnClose from 'hooks/useFocusOnClose';

const { ToolNames } = window.Core.Tools;
const { Annotations } = window.Core;

export const SCROLL_REPOSITION_DEBOUNCE_MS = 100;

export default function useOnAnnotationPopupOpen() {
  const core = useInstanceCore();
  const popupItems = useSelector((state) => selectors.getPopupItems(state, DataElements.ANNOTATION_POPUP), shallowEqual);
  const isRightClickAnnotationPopupEnabled = useSelector(selectors.isRightClickAnnotationPopupEnabled);
  const isNotesPanelOpen = useSelector((state) => selectors.isElementOpen(state, DataElements.NOTES_PANEL));
  const isScaleOverlayContainerOpen = useSelector((state) => selectors.isElementOpen(state, DataElements.SCALE_OVERLAY_CONTAINER));
  const isAnnotationPopupOpen = useSelector((state) => selectors.isElementOpen(state, DataElements.ANNOTATION_POPUP));
  const isOfficeEditorMode = useSelector(selectors.getIsOfficeEditorMode);
  const activeDocumentViewerKey = useSelector(selectors.getActiveDocumentViewerKey);

  const dispatch = useDispatch();

  // focusedAnnotation is selectedAnnotation by default and right-clicked annotation (even when there're multiple annotations selected) when API is on
  const [focusedAnnotation, setFocusedAnnotation] = useState(null);
  const [selectedMultipleAnnotations, setSelectedMultipleAnnotations] = useState(false);
  const [canModify, setCanModify] = useState(false);
  const [focusedAnnotationStyle, setFocusedAnnotationStyle] = useState(null);
  const [isDatePickerOpen, setDatePickerOpen] = useState(false);
  const [isDatePickerMount, setDatePickerMount] = useState(false);
  const [hasAssociatedLink, setHasAssociatedLink] = useState(true);
  const [includesFormFieldAnnotation, setIncludesFormFieldAnnotation] = useState(false);
  const [stylePopupRepositionFlag, setStylePopupRepositionFlag] = useState(false);

  const widgetThatOpenedPopupRef = useRef(null);
  // Set when the Style button closes the popup so the popup stays closed on modify and scroll until it is opened again
  const closedForStylePanelRef = useRef(false);

  // calling this function will always rerender this component because the position state always has a new object reference
  const openPopup = () => {
    if (popupItems.length > 0) {
      dispatch(actions.openElement(DataElements.ANNOTATION_POPUP));
    }
  };

  const closePopup = useFocusOnClose(() => {
    dispatch(actions.closeElement(DataElements.ANNOTATION_POPUP));
    setFocusedAnnotation(null);
    setSelectedMultipleAnnotations(false);
    setCanModify(false);
    setDatePickerOpen(false);
    setDatePickerMount(false);
    setHasAssociatedLink(false);
    setIncludesFormFieldAnnotation(false);
    if (widgetThatOpenedPopupRef.current) {
      widgetThatOpenedPopupRef.current = null;
    }
  });

  const closePopupForStylePanel = () => {
    closedForStylePanelRef.current = true;
    dispatch(actions.closeElement(DataElements.ANNOTATION_POPUP));
  };

  const groupedLinkAnnotations = (annotation) => getGroupedLinkAnnotations(annotation);

  const isInContentEditFocusMode = (annotation) => {
    const contentEditManager = core.getContentEditManager();
    return contentEditManager?.isContentBoxEditorActive(annotation);
  };

  useEffect(() => {
    if (focusedAnnotation) {
      setFocusedAnnotationStyle(getAnnotationStyles(focusedAnnotation));
      if (!isInContentEditFocusMode(focusedAnnotation)) {
        openPopup();
        dispatch(actions.openElement(DataElements.ANNOTATION_NOTE_CONNECTOR_LINE));
      }
    }
    // stylePopupRepositionFlag is needed here in order to re-open the popup on scroll
  }, [focusedAnnotation, stylePopupRepositionFlag]);

  useEffect(() => {
    if (focusedAnnotation) {
      setHasAssociatedLink(!!groupedLinkAnnotations(focusedAnnotation).length);
    }
  }, [focusedAnnotation, groupedLinkAnnotations]);

  // Use this to store isRightClickAnnotationPopupEnabled value to avoid stale closure
  const isRightClickAnnotationPopupEnabledRef = useRef();

  useEffect(() => {
    isRightClickAnnotationPopupEnabledRef.current = isRightClickAnnotationPopupEnabled;
  }, [isRightClickAnnotationPopupEnabled]);

  useEffect(() => {
    if (isAnnotationPopupOpen) {
      closedForStylePanelRef.current = false;
    }
  }, [isAnnotationPopupOpen]);

  const isSignatureWidget = (annotation) => {
    return annotation instanceof Annotations.SignatureWidgetAnnotation;
  };

  const isAssociatedSignatureAnnotation = (annotation) => {
    return (
      annotation instanceof Annotations.FreeHandAnnotation ||
      annotation instanceof Annotations.StampAnnotation) &&
      annotation.Subject === 'Signature';
  };

  const handleSignatureWidget = async (annotation) => {
    const signatureWidget = isSignatureWidget(annotation);
    const annotationSignature = isAssociatedSignatureAnnotation(annotation);

    if (signatureWidget && (annotation.getAssociatedSignatureAnnotation() || annotation.isSignedByAppearance())) {
      widgetThatOpenedPopupRef.current = annotation;
      const innerElement = annotation.getInnerElement().dataset.element;
      if (innerElement) {
        FocusStackManager.push(innerElement);
      }
      await autoFocusFirstButton();
    } else if (annotationSignature) {
      const allAnnotations = core.getAnnotationsList();
      const associatedWidget = allAnnotations.find(
        (a) => a instanceof Annotations.SignatureWidgetAnnotation && a.getAssociatedSignatureAnnotation() === annotation
      );
      if (associatedWidget) {
        widgetThatOpenedPopupRef.current = associatedWidget;
        const innerElement = associatedWidget.getInnerElement().dataset.element;
        if (innerElement) {
          FocusStackManager.push(innerElement);
        }
      }
      await autoFocusFirstButton();
    }
  };

  const focusFirstPopupButton = () => {
    const popup = getRootNode().querySelector(`[data-element=${DataElements.ANNOTATION_POPUP}]`);
    if (popup) {
      const firstButton = popup.querySelector('button:not([disabled])');
      if (firstButton) {
        firstButton.focus();
      }
      return true;
    }
    return false;
  };

  const autoFocusFirstButton = () => {
    if (focusFirstPopupButton()) {
      return;
    }

    // Otherwise wait for React to render the popup.
    const root = getRootNode();
    const observer = new MutationObserver(() => {
      if (focusFirstPopupButton()) {
        observer.disconnect();
      }
    });
    observer.observe(root, { childList: true, subtree: true });

    // Safety: don't leak the observer if for any reason the popup never appears.
    setTimeout(() => observer.disconnect(), 2000);
  };

  useEffect(() => {
    const onAnnotationSelected = (annotations, action) => {
      if (annotations.length === 0 || annotations[0].ToolName === ToolNames.CROP || annotations[0].ToolName === ToolNames.SNIPPING) {
        return;
      }

      if (action === 'selected') {
        if (isOfficeEditorMode) {
          // In Office Editor, we don't always want opened comment to steal focus from document
          dispatch(actions.finishNoteEditing());
        }
        if (!isRightClickAnnotationPopupEnabledRef.current) {
          setFocusedAnnotation(annotations[0]);
        }

        const selectedAnnotations = core.getSelectedAnnotations();
        setSelectedMultipleAnnotations(selectedAnnotations.length > 1);

        const canModifyAll = selectedAnnotations.every((annotation) => core.canModify(annotation));
        setCanModify(canModifyAll);

        const hasFormFieldAnnotation = selectedAnnotations.some((annotation) => annotation instanceof Annotations.WidgetAnnotation);
        setIncludesFormFieldAnnotation(hasFormFieldAnnotation);

        if (isNotesPanelOpen) {
          setTimeout(() => dispatch(actions.openElement(DataElements.ANNOTATION_NOTE_CONNECTOR_LINE)), 300);
        }

        const isAnnotationSelectedWithDatePickerOpen = annotations[0] === focusedAnnotation && isDatePickerOpen;
        if (isAnnotationSelectedWithDatePickerOpen) {
          closePopup();
        }

        if (isSignatureWidget(annotations[0]) || isAssociatedSignatureAnnotation(annotations[0])) {
          handleSignatureWidget(annotations[0]);
        }
      }

      const actionOnOtherAnnotation = focusedAnnotation && !annotations.includes(focusedAnnotation);
      if (action === 'deselected' && !actionOnOtherAnnotation) {
        closePopup();
      }
    };

    core.addEventListener('annotationSelected', onAnnotationSelected, null, activeDocumentViewerKey);
    core.addEventListener('documentUnloaded', closePopup, null, activeDocumentViewerKey);

    return () => {
      core.removeEventListener('annotationSelected', onAnnotationSelected, activeDocumentViewerKey);
      core.removeEventListener('documentUnloaded', closePopup, activeDocumentViewerKey);
    };
  }, [focusedAnnotation, isNotesPanelOpen, isDatePickerOpen, activeDocumentViewerKey]);

  useEffect(() => {
    const onAnnotationChanged = (annotations, action) => {
      if (!core.isAnnotationSelected(focusedAnnotation) || annotations.length === 0) {
        return;
      }

      if (action === 'modify') {
        setFocusedAnnotationStyle(getAnnotationStyles(annotations[0]));
        if (!isScaleOverlayContainerOpen && !closedForStylePanelRef.current) {
          openPopup();
        }
      }

      const hasLinkAnnotation = annotations.some((annotation) => annotation instanceof Annotations.Link);
      if (!hasLinkAnnotation) {
        return;
      }
      if (action === 'add') {
        setHasAssociatedLink(true);
      }
      if (action === 'delete') {
        setHasAssociatedLink(false);
      }
    };

    const onUpdateAnnotationPermission = () => {
      // Read the selection from core: this can fire before the render that sets focusedAnnotation
      // (for example selectAnnotations() followed by enableReadOnlyMode() in the same task).
      const selectedAnnotations = core.getSelectedAnnotations(activeDocumentViewerKey);
      if (selectedAnnotations.length > 0) {
        setCanModify(selectedAnnotations.every((annotation) => core.canModify(annotation)));
      } else if (focusedAnnotation) {
        setCanModify(core.canModify(focusedAnnotation));
      }
    };

    core.addEventListener('annotationChanged', onAnnotationChanged, null, activeDocumentViewerKey);
    core.addEventListener('updateAnnotationPermission', onUpdateAnnotationPermission, null, activeDocumentViewerKey);

    return () => {
      core.removeEventListener('annotationChanged', onAnnotationChanged, activeDocumentViewerKey);
      core.removeEventListener('updateAnnotationPermission', onUpdateAnnotationPermission, activeDocumentViewerKey);
    };
  }, [canModify, focusedAnnotation, isScaleOverlayContainerOpen, activeDocumentViewerKey]);

  useEffect(() => {
    const onMouseLeftUp = (e) => {
      // clicking on the selected annotation is considered clicking outside of this component
      // so this component will close due to useOnClickOutside
      // this handler is used to make sure that if we click on the selected annotation, this component will show up again
      if (focusedAnnotation) {
        const annotUnderMouse = core.getAnnotationByMouseEvent(e, activeDocumentViewerKey);

        const shouldShowPopup =
          !isRightClickAnnotationPopupEnabledRef.current
          && annotUnderMouse === focusedAnnotation
          && !isInContentEditFocusMode(focusedAnnotation);
        if (shouldShowPopup) {
          openPopup();
        }

      }
    };

    core.addEventListener('mouseLeftUp', onMouseLeftUp, null, activeDocumentViewerKey);
    return () => core.removeEventListener('mouseLeftUp', onMouseLeftUp, activeDocumentViewerKey);
  }, [focusedAnnotation, activeDocumentViewerKey]);

  useEffect(() => {
    const scrollViewElement = core.getScrollViewElement(activeDocumentViewerKey);
    const onScroll = debounce(() => {
      // The Style button closed the popup on purpose, so there is nothing to reposition or reopen
      if (closedForStylePanelRef.current) {
        return;
      }
      setStylePopupRepositionFlag((flag) => !flag);
    }, SCROLL_REPOSITION_DEBOUNCE_MS);

    scrollViewElement?.addEventListener('scroll', onScroll);
    return () => {
      scrollViewElement?.removeEventListener('scroll', onScroll);
      onScroll.cancel();
    };
  }, [activeDocumentViewerKey]);

  useOnRightClick(
    useCallback((e) => {
      if (!isRightClickAnnotationPopupEnabledRef.current) {
        return;
      }

      const annotUnderMouse = core.getAnnotationByMouseEvent(e, activeDocumentViewerKey);
      if (annotUnderMouse && annotUnderMouse.ToolName !== ToolNames.CROP) {
        if (e.ctrlKey && isMac) {
          return;
        }

        if (annotUnderMouse !== focusedAnnotation) {
          if (!core.isAnnotationSelected(annotUnderMouse, activeDocumentViewerKey)) {
            core.deselectAllAnnotations();
          }
          core.selectAnnotation(annotUnderMouse, activeDocumentViewerKey);
          setFocusedAnnotation(annotUnderMouse);
        }
        if (annotUnderMouse === focusedAnnotation && !isInContentEditFocusMode(focusedAnnotation)) {
          openPopup();
        }
      } else {
        closePopup();
      }
    }, [focusedAnnotation, activeDocumentViewerKey])
  );

  return {
    focusedAnnotation,
    selectedMultipleAnnotations,
    canModify,
    focusedAnnotationStyle,
    isDatePickerOpen,
    setDatePickerOpen,
    isDatePickerMount,
    setDatePickerMount,
    hasAssociatedLink,
    includesFormFieldAnnotation,
    stylePopupRepositionFlag,
    setStylePopupRepositionFlag,
    closePopup,
    widgetThatOpenedPopupRef,
    closePopupForStylePanel,
  };
}
