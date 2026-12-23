import { useEffect } from 'react';
import selectors from 'selectors';
import { useSelector } from 'react-redux';
import { focusableElementDomString } from 'constants/focusableElementDomString';
import getRootNode from 'helpers/getRootNode';
import { useInstanceCore } from 'hooks/useCore/useCore';

export default function useTabFocus(enabled = true) {
  const core = useInstanceCore();
  const pageNumber = useSelector(selectors.getCurrentPage);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const getNextFocusableElement = (currentElement, direction) => {
      const focusable = getRootNode().querySelectorAll(focusableElementDomString);
      const focusableArray = Array.from(focusable);
      const currentIndex = focusableArray.indexOf(currentElement);
      const arrayLength = focusableArray.length;

      let nextIndex = (currentIndex + direction + arrayLength) % arrayLength;

      while (nextIndex !== currentIndex) {
        const nextElement = focusableArray[nextIndex];
        if (isElementVisible(nextElement)) {
          return nextElement;
        }
        nextIndex = (nextIndex + direction + arrayLength) % arrayLength;
      }

      return null;
    };

    const isElementVisible = (element) => {
      const computedStyle = window.getComputedStyle(element);
      return element && (element.offsetParent !== null || computedStyle.position === 'fixed');
    };

    const keydownListener = (e) => {
      // This redirect only corrects forward Tab landing on the wrong reading-order node. Shift+Tab must
      // always be able to leave the viewer, so it skips this redirect entirely, before computing anything.
      if (e.key === 'Tab' && !e.shiftKey) {
        const documentViewer = core.getDocumentViewer();
        const viewerElement = documentViewer.getViewerElement();
        if (!viewerElement || !viewerElement.isConnected) {
          return;
        }

        const activeElement = getRootNode().activeElement;
        const nextElement = getNextFocusableElement(activeElement, 1);
        const isNextElementInViewer = nextElement && viewerElement.contains(nextElement);
        if (!isNextElementInViewer) {
          return;
        }

        const displayMode = documentViewer.getDisplayModeManager().getDisplayMode();
        const visiblePages = displayMode.getVisiblePages();
        const currentPageContainers = visiblePages.map((page) => getRootNode().querySelector(`#pageContainer${page}`));
        const isActiveElementInContainers = currentPageContainers.some((container) => container?.contains(activeElement));
        // get the correct page if the last selected element was outside of the visible page containers or if the active element is the document
        if ((nextElement.id.includes('pageText') && !isActiveElementInContainers) || activeElement?.className === 'document') {
          e.preventDefault();
          const activePageText = getRootNode().querySelector(`#pageText${pageNumber}`);
          activePageText.focus();
        }
      }
    };

    window.addEventListener('keydown', keydownListener);
    return () => window.removeEventListener('keydown', keydownListener);
  }, [enabled, pageNumber]);
}
