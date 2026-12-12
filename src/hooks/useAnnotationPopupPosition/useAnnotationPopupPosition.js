import { useState, useEffect, useLayoutEffect } from 'react';

import useCore from 'hooks/useCore';
import useInstanceDebouncedCallback from 'hooks/useInstanceDebouncedCallback';
import { getAnnotationPopupPositionBasedOn } from 'helpers/getPopupPosition';
import { isAnnotationRenderedInDisplayMode } from 'src/helpers/isAnnotationRenderedInDisplayMode';

const { Annotations } = window.Core;

const sixtyFramesPerSecondIncrement = 16;

/**
 * Owns the position of the annotation popup and keeps it up to date.
 * @ignore
 */
const useAnnotationPopupPosition = ({
  focusedAnnotation,
  popupRef,
  activeDocumentViewerKey,
  isNotesPanelDisabled,
  isDatePickerMount,
  canModify,
}) => {
  const { core } = useCore();
  const [position, setPosition] = useState({ left: 0, top: 0 });

  const setPopupPosition = () => {
    const visiblePages = core.getDisplayModeObject().getVisiblePages();
    const isFocusableInCurrentDisplayMode = isAnnotationRenderedInDisplayMode(core, focusedAnnotation);
    if (popupRef.current && isFocusableInCurrentDisplayMode && focusedAnnotation) {
      setPosition(getAnnotationPopupPositionBasedOn(focusedAnnotation, popupRef, activeDocumentViewerKey));
    } else if (!isNotesPanelDisabled && !isFocusableInCurrentDisplayMode) {
      const annotations = core.getSelectedAnnotations();
      const annotationInPage = annotations.find(
        (annotation) => visiblePages.includes(annotation.PageNumber)
      );
      setPosition(getAnnotationPopupPositionBasedOn(annotationInPage, popupRef, activeDocumentViewerKey));
    }
  };

  const handleResize = useInstanceDebouncedCallback(
    setPopupPosition,
    sixtyFramesPerSecondIncrement,
    { 'trailing': true, 'leading': false }
  );

  useEffect(() => {
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // useLayoutEffect here to avoid flashing issue when popup is close and open on scroll
  useLayoutEffect(() => {
    if (focusedAnnotation || isDatePickerMount) {
      handleResize();
    }
    // canModify is needed here because the effect from useOnAnnotationPopupOpen hook will run again and determine which button to show, which in turn change the popup size and will need to recalculate position
  }, [focusedAnnotation, isDatePickerMount, canModify, activeDocumentViewerKey]);

  // The FreeText box grows while typing, so the popup has to follow it to avoid covering the text
  useEffect(() => {
    if (!(focusedAnnotation instanceof Annotations.FreeTextAnnotation)) {
      return;
    }

    core.addEventListener('editorTextChanged', handleResize, null, activeDocumentViewerKey);

    return () => {
      core.removeEventListener('editorTextChanged', handleResize, activeDocumentViewerKey);
    };
  }, [focusedAnnotation, activeDocumentViewerKey]);

  return { position };
};

export default useAnnotationPopupPosition;
