import debounce from 'lodash/debounce';
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { shallowEqual, useDispatch, useSelector } from 'react-redux';
import { List } from 'react-virtualized';
import Measure from 'react-measure';
import classNames from 'classnames';
import { isIE11 } from 'helpers/device';

import Thumbnail from 'components/Thumbnail';
import DocumentControls from 'components/DocumentControls';
import Button from 'components/Button';
import Slider from 'components/Slider';

import useCore from 'hooks/useCore';
import { extractPagesToMerge, mergeDocument, mergeExternalWebViewerDocument } from 'helpers/pageManipulation';
import selectors from 'selectors';
import actions from 'actions';
import Events from 'constants/events';
import DataElements from 'constants/dataElement';
import fireEvent from 'helpers/fireEvent';

import './ThumbnailsPanel.scss';
import { useTranslation } from 'react-i18next';
import useIsRTL from 'hooks/useIsRTL';
import useDidUpdate from 'src/hooks/useDidUpdate';

import { css } from '@emotion/react';

const dataTransferWebViewerFrameKey = 'dataTransferWebViewerFrame';

const ZOOM_RANGE_MIN = '100';
const ZOOM_RANGE_MAX = '1000';
const ZOOM_RANGE_STEP = '50';
const MAX_COLUMNS = 16;

const hoverAreaHeight = 25;

const ThumbnailsPanel = ({ dataElement, panelSelector = dataElement, parentDataElement }) => {
  const { core } = useCore();
  const activeDocumentViewerKey = useSelector(selectors.getActiveDocumentViewerKey);
  const isDisabled = useSelector((state) => selectors.isElementDisabled(state, 'thumbnailsPanel'));
  const totalPages = useSelector((state) => selectors.getTotalPages(state, activeDocumentViewerKey));
  const currentPage = useSelector((state) => selectors.getCurrentPage(state, activeDocumentViewerKey));
  const selectedPageIndexes = useSelector((state) => selectors.getSelectedThumbnailPageIndexes(state), shallowEqual);
  const isThumbnailMergingEnabled = useSelector(selectors.getIsThumbnailMergingEnabled);
  const isThumbnailReorderingEnabled = useSelector(selectors.getIsThumbnailReorderingEnabled);
  const isMultipleViewerMerging = useSelector(selectors.getIsMultipleViewerMerging);
  const isThumbnailControlDisabled = useSelector((state) => selectors.isElementDisabled(state, 'thumbnailControl'));
  const isThumbnailSliderDisabled = useSelector((state) => selectors.isElementDisabled(state, 'thumbnailsSizeSlider'));
  const isReaderMode = useSelector(selectors.isReaderMode);
  const isViewOnly = useSelector(selectors.isViewOnly);
  const isDocumentReadOnly = useSelector(selectors.isDocumentReadOnly);
  const isRightClickEnabled = useSelector(selectors.openingPageManipulationOverlayByRightClickEnabled);
  const isContentEditingEnabled = useSelector(selectors.isContentEditingEnabled);

  const [t] = useTranslation();
  const isRightToLeft = useIsRTL();

  const listRef = useRef();
  const panelRootRef = useRef(null);
  const pendingThumbs = useRef([]);
  const thumbs = useRef([]);
  const afterMovePageNumber = useRef(null);

  const [isOfficeEditor, setIsOfficeEditor] = useState(false);
  const [canLoad, setCanLoad] = useState(true);
  const [height, setHeight] = useState(0);
  const [width, setWidth] = useState(0);
  const [draggingOverPageIndex, setDraggingOverPageIndex] = useState(null);
  const [isDraggingToPreviousPage, setDraggingToPreviousPage] = useState(false);
  const [numberOfColumns, setNumberOfColumns] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const thumbnailContainerRefs = useRef([]);
  const thumbnailRefs = useRef([]);
  const focusedThumbnailRef = useRef(null);

  const [thumbnailSize, setThumbnailSize] = useState(150);
  const [lastTimeTriggered, setLastTimeTriggered] = useState(0);
  const [globalIndex, setGlobalIndex] = useState(0);
  const shouldShowControls = !(isReaderMode || isDocumentReadOnly || isViewOnly || isContentEditingEnabled);

  const dispatch = useDispatch();

  const activeThumbRendersRef = useRef({});

  const cancelAllAnnotationRenders = () => {
    Object.values(activeThumbRendersRef.current).forEach((debouncedFn) => {
      debouncedFn.cancel();
    });
    activeThumbRendersRef.current = {};
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (focusedThumbnailRef.current && !focusedThumbnailRef.current.contains(event.target)) {
        removeOutline(focusedThumbnailRef.current);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleKeyDown = useCallback((e, currentIndex, columnCount) => {
    e.stopPropagation();
    let newIndex;
    const arrowActions = {
      ArrowLeft: () => handleArrowKey(e, currentIndex, -1),
      ArrowRight: () => handleArrowKey(e, currentIndex, 1),
      ArrowUp: () => handleArrowKey(e, currentIndex, -columnCount),
      ArrowDown: () => handleArrowKey(e, currentIndex, columnCount),
    };
    const keyActions = {
      Enter: () => handleEnterKey(e, currentIndex),
      Tab: () => handleTabOutKey(currentIndex),
    };

    if (arrowActions[e.key]) {
      newIndex = arrowActions[e.key]();
    }
    if (keyActions[e.key]) {
      keyActions[e.key]();
    }

    if (newIndex !== undefined && newIndex !== currentIndex) {
      setFocusedIndex(newIndex);
      selectElement(thumbnailContainerRefs.current[newIndex]);
      deselectElement(thumbnailContainerRefs.current[currentIndex]);
    }
  }, [thumbnailRefs, thumbnailContainerRefs]);

  const selectElement = (element) => {
    element.tabIndex = 0;
    element.ariaCurrent = 'page';
    element.style.outline = 'var(--focus-visible-outline)';
    element.focus();
    focusedThumbnailRef.current = element;
  };

  const deselectElement = (element) => {
    element.tabIndex = -1;
    element.ariaCurrent = undefined;
    removeOutline(element);
  };

  const removeOutline = (element) => {
    element.style.outline = 'none';
  };

  const handleTabOutKey = (index) => {
    removeOutline(thumbnailContainerRefs.current[index]);
  };

  const handleArrowKey = (e, currentIndex, direction) => {
    let newIndex = currentIndex + direction;
    if (newIndex < 0 || newIndex >= totalPages) {
      return currentIndex;
    }
    return newIndex;
  };

  const handleEnterKey = (e, index) => {
    e.preventDefault();
    selectElement(thumbnailContainerRefs.current[index]);
    core.setCurrentPage(index + 1);
    thumbnailRefs.current[index].focusInput();
  };

  const handleThumbnailKeyDown = useCallback((e, index) => {
    e.stopPropagation();
    const keyActions = {
      Tab: () => handleTabKey(e, index),
      Escape: () => handleEscapeKey(e, index)
    };
    if (keyActions[e.key]) {
      keyActions[e.key]?.();
    }
  }, [thumbnailContainerRefs]);

  const handleEscapeKey = (e, index) => {
    e.preventDefault();
    selectElement(thumbnailContainerRefs.current[index]);
  };

  const handleTabKey = (e, index) => {
    let direction = e.shiftKey ? -1 : 1;
    let newIndex = index + direction;
    if (newIndex < 0 || newIndex >= totalPages) {
      newIndex = index;
    }
    setFocusedIndex(newIndex);
    selectElement(thumbnailContainerRefs.current[newIndex]);
    if (newIndex !== index) {
      deselectElement(thumbnailContainerRefs.current[index]);
    }
  };

  const getThumbnailSize = (pageWidth, pageHeight) => {
    let width;
    let height;
    let ratio;

    if (pageWidth > pageHeight) {
      ratio = pageWidth / thumbnailSize;
      width = thumbnailSize;
      height = Math.round(pageHeight / ratio);
    } else {
      ratio = pageHeight / thumbnailSize;
      width = Math.round(pageWidth / ratio); // Chrome has trouble displaying borders of non integer width canvases.
      height = thumbnailSize;
    }

    return {
      width,
      height,
    };
  };

  const updateAnnotations = (pageIndex) => {
    const thumbContainer = thumbs.current && thumbs.current[pageIndex] && thumbs.current[pageIndex].element;
    if (!thumbContainer) {
      return;
    }

    const pageNumber = pageIndex + 1;
    const pageWidth = core.getPageWidth(pageNumber);
    const pageHeight = core.getPageHeight(pageNumber);

    const { width, height } = getThumbnailSize(pageWidth, pageHeight);

    const annotCanvas = thumbContainer.querySelector('.annotation-image') || document.createElement('canvas');
    annotCanvas.className = `annotation-image ${isRightToLeft ? 'right-to-left' : ''}`;
    annotCanvas.role = 'img';
    annotCanvas.ariaLabel = `${t('action.page')} ${pageNumber}`;
    annotCanvas.style.maxWidth = `${thumbnailSize}px`;
    annotCanvas.style.maxHeight = `${thumbnailSize}px`;
    annotCanvas.style['transform'] = `${isRightToLeft ? 'translate(50%, -50%)' : 'translate(-50%, -50%)'}`;
    const ctx = annotCanvas.getContext('2d');

    let zoom = 1;
    let rotation = core.getCompleteRotation(pageNumber);
    if (rotation < 0) {
      rotation += 4;
    }
    const multiplier = window.Core.getCanvasMultiplier();

    if (rotation % 2 === 0) {
      annotCanvas.width = width;
      annotCanvas.height = height;
      zoom = annotCanvas.width / pageWidth;
      zoom /= multiplier;
    } else {
      annotCanvas.width = height;
      annotCanvas.height = width;

      zoom = annotCanvas.height / pageWidth;
      zoom /= multiplier;
    }

    thumbContainer.appendChild(annotCanvas);
    core.setAnnotationCanvasTransform(ctx, zoom, rotation);

    let options = {
      pageNumber,
      overrideCanvas: annotCanvas,
    };

    const thumb = thumbContainer.querySelector('.page-image');

    if (thumb) {
      options = {
        ...options,
        overridePageRotation: rotation,
        overridePageCanvas: thumb,
      };
    } else {
      return;
    }

    if (!activeThumbRendersRef.current[pageNumber]) {
      activeThumbRendersRef.current[pageNumber] = debounce(core.drawAnnotations, 112);
    }
    const debouncedDraw = activeThumbRendersRef.current[pageNumber];
    debouncedDraw(options);
  };

  useEffect(() => {
    const onBeginRendering = () => {
      setCanLoad(false);
    };

    const onFinishedRendering = (needsMoreRendering) => {
      if (!needsMoreRendering) {
        setCanLoad(true);
      }
    };

    const onDocumentLoaded = () => {
      if (core.getDocument()?.getType() === 'officeEditor') {
        setIsOfficeEditor(true);
      } else {
        setIsOfficeEditor(false);
      }
      cancelAllAnnotationRenders();
      dispatch(actions.setSelectedPageThumbnails([], activeDocumentViewerKey));
    };

    const onPageComplete = () => {
      if (afterMovePageNumber.current) {
        core.setCurrentPage(afterMovePageNumber.current);
        afterMovePageNumber.current = null;
      }
    };

    // Reset canLoad when switching viewers — the previous viewer may have left
    // canLoad=false (from beginRendering) and the new viewer may never fire
    // finishedRendering if it has already finished rendering its pages.
    setCanLoad(true);

    core.addEventListener('beginRendering', onBeginRendering);
    core.addEventListener('finishedRendering', onFinishedRendering);
    core.addEventListener('documentLoaded', onDocumentLoaded);
    core.addEventListener('pageComplete', onPageComplete);

    // The document might have already been loaded before this component is mounted.
    // If document is already loaded, call 'onDocumentLoaded()' manually to update the state properly.
    if (core.getDocument()) {
      onDocumentLoaded();
    }

    return () => {
      cancelAllAnnotationRenders();
      core.removeEventListener('beginRendering', onBeginRendering);
      core.removeEventListener('finishedRendering', onFinishedRendering);
      core.removeEventListener('documentLoaded', onDocumentLoaded);
      core.removeEventListener('pageComplete', onPageComplete);
    };
  }, [core]);

  useDidUpdate(() => {
    dispatch(actions.setThumbnailSelectingPages(false));
  }, [core]);

  useEffect(() => {
    const onPagesUpdated = (changes) => {
      if (!changes) {
        return;
      }
      let updatedPagesIndexes = Array.from(selectedPageIndexes);

      if (changes.removed) {
        updatedPagesIndexes = updatedPagesIndexes.filter((pageIndex) => changes.removed.indexOf(pageIndex + 1) === -1);
      }

      if (changes.moved) {
        updatedPagesIndexes = updatedPagesIndexes.map((pageIndex) => (changes.moved[pageIndex + 1] ? changes.moved[pageIndex + 1] - 1 : pageIndex),
        );
      }

      const isPageAddedBefore = changes.added && (changes.added[0] - 1) <= updatedPagesIndexes[0];
      if (updatedPagesIndexes.length === 1 && isPageAddedBefore) {
        updatedPagesIndexes = changes.added.map((pageNumber) => pageNumber - 1);
      }

      dispatch(actions.setSelectedPageThumbnails(updatedPagesIndexes, activeDocumentViewerKey));
    };

    core.addEventListener('pagesUpdated', onPagesUpdated);

    return () => core.removeEventListener('pagesUpdated', onPagesUpdated);
  }, [core, selectedPageIndexes]);

  useEffect(() => {
    listRef.current?.scrollToRow(Math.floor((currentPage - 1) / numberOfColumns));
    const onAnnotationChanged = (annots) => {
      const indices = [];

      annots.forEach((annot) => {
        const pageIndex = annot.PageNumber - 1;
        if (!annot.Listable || indices.indexOf(pageIndex) > -1) {
          return;
        }
        indices.push(pageIndex);

        updateAnnotations(pageIndex);
      });
    };

    const onPageNumberUpdated = (pageNumber) => {
      const pageIndex = pageNumber - 1;
      listRef.current?.scrollToRow(Math.floor(pageIndex / numberOfColumns));
    };

    core.addEventListener('pageNumberUpdated', onPageNumberUpdated);
    core.addEventListener('annotationChanged', onAnnotationChanged);
    core.addEventListener('annotationHidden', onAnnotationChanged);

    return () => {
      cancelAllAnnotationRenders();
      core.removeEventListener('pageNumberUpdated', onPageNumberUpdated);
      core.removeEventListener('annotationChanged', onAnnotationChanged);
      core.removeEventListener('annotationHidden', onAnnotationChanged);
    };
  }, [core, thumbnailSize, numberOfColumns]);

  useEffect(() => {
    if (isReaderMode || isDocumentReadOnly) {
      dispatch(actions.setSelectedPageThumbnails([], activeDocumentViewerKey));
      dispatch(actions.setThumbnailSelectingPages(false));
    }
  }, [isReaderMode, isDocumentReadOnly]);

  if (isDisabled || isOfficeEditor) {
    return null;
  }
  const onDragEnd = () => {
    setIsDragging(false);
    setDraggingOverPageIndex(null);
  };

  const scrollToRowHelper = (index, change, time) => {
    const now = new Date().getTime();
    if (index < totalPages - 1 && index > 0 && now - lastTimeTriggered >= time) {
      listRef.current?.scrollToRow(Math.floor((index + change) / numberOfColumns));
      setLastTimeTriggered(now);
      return index + change;
    }
    return index;
  };

  const onDragOver = (e, index) => {
    // 'preventDefault' to prevent opening pdf dropped in and 'stopPropagation' to keep parent from opening pdf
    e.preventDefault();
    e.stopPropagation();
    if (!isThumbnailReorderingEnabled && !isThumbnailMergingEnabled) {
      return;
    }

    const thumbnail = e.target.getBoundingClientRect();
    if (numberOfColumns > 1) {
      // row with more than 1 thumbnail so user are dragging to the left and right
      setDraggingToPreviousPage(!(e.pageX > thumbnail.x + thumbnail.width / 2));
    } else {
      setDraggingToPreviousPage(!(e.pageY > thumbnail.y + thumbnail.height / 2));
    }

    setDraggingOverPageIndex(index);
    const virtualizedThumbnailContainerElement = panelRootRef.current;
    if (!virtualizedThumbnailContainerElement) {
      return;
    }
    const { y, bottom } = virtualizedThumbnailContainerElement.getBoundingClientRect();

    if (e.pageY < y + hoverAreaHeight * 4) {
      setGlobalIndex(scrollToRowHelper(index, -1, 400));
    } else if (e.pageY > bottom - hoverAreaHeight * 4) {
      setGlobalIndex(scrollToRowHelper(index, 1, 400));
    }
  };

  const scrollDown = () => {
    setGlobalIndex(scrollToRowHelper(globalIndex, 1, 200));
  };
  const scrollUp = () => {
    setGlobalIndex(scrollToRowHelper(globalIndex, -1, 200));
  };

  const getContextElementId = () => {
    if (window.isApryseWebViewerWebComponent) {
      return panelRootRef.current?.getRootNode?.().host?.id;
    } else {
      return window.frameElement.id;
    }
  };

  const onDragStart = (e, index) => {
    setGlobalIndex(index);
    setIsDragging(true);
    const draggingSelectedPage = selectedPageIndexes.some((i) => i === index);
    const pagesToMove = draggingSelectedPage ? selectedPageIndexes.map((index) => index + 1) : [index + 1];
    fireEvent(Events.THUMBNAIL_DRAGGED);
    // need to set 'text' to empty for drag to work in FireFox and mobile
    e.dataTransfer.setData('text', '');

    if (pagesToMove.length > 1) {
      // can't set to null so set to new instance of an image
      e.dataTransfer.setDragImage(new Image(), 0, 0);
    }

    if (isThumbnailMergingEnabled && isMultipleViewerMerging) {
      e.dataTransfer.dropEffect = 'move';
      e.dataTransfer.effectAllowed = 'all';
      e.dataTransfer.setData(dataTransferWebViewerFrameKey, getContextElementId());
      extractPagesToMerge(pagesToMove, activeDocumentViewerKey);
    }

    if (!draggingSelectedPage) {
      dispatch(actions.setSelectedPageThumbnails([index]));
    }

    core.setCurrentPage(index + 1);
  };

  const onDrop = (e) => {
    e.preventDefault();
    const { files } = e.dataTransfer;
    const insertTo = isDraggingToPreviousPage ? draggingOverPageIndex + 1 : draggingOverPageIndex + 2;
    let externalPageWebViewerFrameId;
    if (!isIE11) {
      // at this time of writing, IE11 does not really have support for getData
      externalPageWebViewerFrameId = e.dataTransfer.getData(dataTransferWebViewerFrameKey);
    }
    const mergingDocument =
      (externalPageWebViewerFrameId && getContextElementId() !== externalPageWebViewerFrameId) || files.length;
    const currentPageIndex = currentPage - 1;

    if (isThumbnailMergingEnabled && mergingDocument) {
      if (externalPageWebViewerFrameId && getContextElementId() !== externalPageWebViewerFrameId) {
        dispatch(mergeExternalWebViewerDocument(externalPageWebViewerFrameId, insertTo, activeDocumentViewerKey));
      } else if (files.length) {
        Array.from(files).forEach((file) => {
          dispatch(mergeDocument(file, insertTo, true, activeDocumentViewerKey));
        });
      }
    } else if (isThumbnailReorderingEnabled && !mergingDocument) {
      if (draggingOverPageIndex !== null) {
        const targetPageNumber = isDraggingToPreviousPage ? draggingOverPageIndex + 1 : draggingOverPageIndex + 2;
        const draggingSelectedPage = selectedPageIndexes.some((i) => i === currentPageIndex);
        const pageNumbersToMove = draggingSelectedPage ? selectedPageIndexes.map((i) => i + 1) : [currentPage];
        afterMovePageNumber.current = targetPageNumber - pageNumbersToMove.filter((p) => p < targetPageNumber).length;
        core.movePages(pageNumbersToMove, targetPageNumber);
        const updatedPagesNumbers = [];
        for (let offset = 0; offset < pageNumbersToMove.length; offset++) {
          updatedPagesNumbers.push(afterMovePageNumber.current + offset);
        }
        fireEvent(Events.THUMBNAIL_DROPPED, [pageNumbersToMove, updatedPagesNumbers, updatedPagesNumbers.length]);
      }
    }
    setDraggingOverPageIndex(null);
    setIsDragging(false);
  };

  const onLoad = (pageIndex, element, id) => {
    if (!thumbIsLoaded(pageIndex) && !thumbIsPending(pageIndex)) {
      thumbs.current[pageIndex] = {
        element,
        loaded: false,
      };

      pendingThumbs.current.push({
        pageIndex,
        id,
      });
    }
  };

  const removeFromPendingThumbs = (pageIndex) => {
    const index = getPendingThumbIndex(pageIndex);
    if (index !== -1) {
      pendingThumbs.current.splice(index, 1);
    }
  };

  const thumbIsLoaded = (pageIndex) => thumbs.current[pageIndex]?.loaded;

  const thumbIsPending = (pageIndex) => getPendingThumbIndex(pageIndex) !== -1;

  const onCancel = (pageIndex) => {
    const index = getPendingThumbIndex(pageIndex);
    if (index !== -1) {
      core.cancelLoadThumbnail(pendingThumbs.current[index].id);
      pendingThumbs.current.splice(index, 1);
    }
  };

  const onRightClick = (event, pageIndex) => {
    // Page manipulation is unsupported for WebViewer Server documents without client-side rendering
    if (core.getDocument()?.isWebViewerServerDocument()) {
      return;
    }

    event.preventDefault();
    core.setCurrentPage(pageIndex + 1);
    if (!selectedPageIndexes.includes(pageIndex)) {
      dispatch(actions.setSelectedPageThumbnails([pageIndex], activeDocumentViewerKey));
    }

    if (!shouldShowControls) {
      return;
    }

    dispatch(actions.setFlyoutPosition({ x: event.pageX, y: event.pageY }));
    dispatch(actions.openElements([DataElements.PAGE_MANIPULATION]));
  };

  const getPendingThumbIndex = (pageIndex) => pendingThumbs.current.findIndex((thumbStatus) => thumbStatus.pageIndex === pageIndex);

  const onRemove = (pageIndex) => {
    onCancel(pageIndex);
    const thumbElement = thumbs.current[pageIndex]?.element;
    if (thumbElement) {
      // Remove annotation canvases from the DOM so that any in-flight
      // drawAnnotations promises (which are async and uncancellable)
      // draw to a detached, invisible canvas instead of the live one.
      const annotCanvases = thumbElement.querySelectorAll('canvas.annotation-image');
      annotCanvases.forEach((c) => c.remove());

      const pageCanvases = thumbElement.querySelectorAll('canvas.page-image');
      pageCanvases.forEach((c) => {
        c.height = 0;
        c.width = 0;
      });
    }

    const pageNumber = pageIndex + 1;
    if (activeThumbRendersRef.current[pageNumber]) {
      activeThumbRendersRef.current[pageNumber].cancel();
      delete activeThumbRendersRef.current[pageNumber];
    }
    thumbs.current[pageIndex] = null;
  };

  const handleFocus = (e, index) => {
    if (thumbnailContainerRefs.current && thumbnailContainerRefs.current.includes(e.target)) {
      selectElement(thumbnailContainerRefs.current[index]);
    }
  };

  const renderThumbnails = ({ index, key, style }) => {
    const className = classNames({
      columnsOfThumbnails: numberOfColumns > 1,
      row: true,
    });
    const allowPageOperationsUI = !(isReaderMode || isDocumentReadOnly || isViewOnly || isContentEditingEnabled);
    return (
      <div role="row" aria-label="row" className={className} key={key} css={style}>
        {new Array(numberOfColumns).fill().map((_, columnIndex) => {
          const thumbIndex = index * numberOfColumns + columnIndex;
          const allowDragAndDrop = allowPageOperationsUI && (isThumbnailMergingEnabled || isThumbnailReorderingEnabled);
          const showPlaceHolder = allowDragAndDrop && draggingOverPageIndex === thumbIndex;

          return thumbIndex < totalPages ? (
            <React.Fragment key={thumbIndex}>
              {(numberOfColumns > 1 || thumbIndex === 0) && showPlaceHolder && isDraggingToPreviousPage && <div key={`placeholder1-${thumbIndex}`} className="thumbnailPlaceholder" />}
              <td
                ref={(el) => (thumbnailContainerRefs.current[thumbIndex] = el)}
                key={thumbIndex}
                role="gridcell"
                tabIndex={focusedIndex === thumbIndex ? 0 : -1}
                aria-current={focusedIndex === thumbIndex ? 'page' : undefined}
                onDragEnd={onDragEnd}
                className="cellThumbContainer"
                onKeyDown={(e) => handleKeyDown(e, thumbIndex, numberOfColumns)}
                onContextMenu={(e) => isRightClickEnabled && onRightClick(e, thumbIndex)}
                onFocus={(e) => handleFocus(e, thumbIndex)}
              >
                <Thumbnail
                  ref={(el) => (thumbnailRefs.current[thumbIndex] = el)}
                  isDraggable={allowDragAndDrop}
                  isSelected={selectedPageIndexes.includes(thumbIndex)}
                  index={thumbIndex}
                  canLoad={canLoad}
                  onLoad={onLoad}
                  onRemove={onRemove}
                  onDragStart={onDragStart}
                  onDragOver={onDragOver}
                  onFinishLoading={removeFromPendingThumbs}
                  updateAnnotations={updateAnnotations}
                  shouldShowControls={allowPageOperationsUI}
                  thumbnailSize={thumbnailSize}
                  panelSelector={panelSelector}
                  parentKeyListener={(e) => handleThumbnailKeyDown(e, thumbIndex)}
                />
              </td>
              {showPlaceHolder && !isDraggingToPreviousPage && <div key={`placeholder2-${thumbIndex}`} className="thumbnailPlaceholder" />}
            </React.Fragment>
          ) : null;
        })}
      </div>
    );
  };

  const onPanelResize = ({ bounds }) => {
    setHeight(bounds.height);
    setWidth(bounds.width);
    setNumberOfColumns(Math.min(MAX_COLUMNS, Math.max(1, Math.floor(bounds.width / thumbnailSize))));
  };

  const updateNumberOfColumns = () => {
    setNumberOfColumns(Math.min(MAX_COLUMNS, Math.max(1, Math.floor(width / thumbnailSize))));
  };

  const canZoomOut = thumbnailSize > Number(ZOOM_RANGE_MIN);
  const canZoomIn = thumbnailSize < Number(ZOOM_RANGE_MAX);
  const zoomOutSize = Math.max(thumbnailSize - Number(ZOOM_RANGE_STEP), Number(ZOOM_RANGE_MIN));
  const zoomInSize = Math.min(thumbnailSize + Number(ZOOM_RANGE_STEP), Number(ZOOM_RANGE_MAX));

  const thumbnailHeight = isThumbnailControlDisabled ? Number(thumbnailSize) + 50 : Number(thumbnailSize) + 80;
  const thumbnailAutoScrollAreaStyle = css({
    'height': `${hoverAreaHeight}px`,
  });

  const onSliderChange = (_, value) => {
    // Round to avoid floating point artifacts (e.g. 0.57 * 1000 = 570.0000000000001) in the size and its announcement
    let zoomValue = Math.round(Number(value) * Number(ZOOM_RANGE_MAX));
    if (zoomValue < Number(ZOOM_RANGE_MIN)) {
      zoomValue = Number(ZOOM_RANGE_MIN);
    }
    if (zoomValue > Number(ZOOM_RANGE_MAX)) {
      zoomValue = Number(ZOOM_RANGE_MAX);
    }

    setThumbnailSize(zoomValue);
    updateNumberOfColumns();
  };

  return (
    <React.Fragment>
      {!isThumbnailSliderDisabled && <div data-element="thumbnailsSizeSlider" className="thumbnail-slider-container">
        <Button
          img="icon-zoom-thumb-out"
          title="action.zoomOut"
          hideTooltipShortcut
          onClick={() => {
            if (canZoomOut) {
              setThumbnailSize(zoomOutSize);
              updateNumberOfColumns();
            }
          }}
          onClickAnnouncement={`${t('action.zoom')} ${canZoomOut ? zoomOutSize : thumbnailSize}`}
          dataElement="zoomThumbOutButton"
        />
        {
          <Slider
            dataElement={'thumbnailsSizeSlider'}
            property={'zoom'}
            displayProperty={'zoom'}
            min={0}
            max={1}
            step={0.01}
            value={thumbnailSize / Number(ZOOM_RANGE_MAX)}
            getDisplayValue={() => thumbnailSize}
            onSliderChange={onSliderChange}
            shouldHideSliderTitle={true}
            shouldHideSliderValue={true}
          />
        }
        <Button
          img="icon-zoom-thumb-in"
          title="action.zoomIn"
          hideTooltipShortcut
          onClick={() => {
            if (canZoomIn) {
              setThumbnailSize(zoomInSize);
              updateNumberOfColumns();
            }
          }}
          onClickAnnouncement={`${t('action.zoom')} ${canZoomIn ? zoomInSize : thumbnailSize}`}
          dataElement="zoomThumbInButton"
        />
      </div>}
      <Measure bounds onResize={onPanelResize} key={thumbnailSize}>
        {({ measureRef }) => (
          <div
            className={`Panel ThumbnailsPanel ${panelSelector}`}
            id="virtualized-thumbnails-container"
            data-element="thumbnailsPanel"
            onDrop={onDrop}
            ref={(element) => {
              panelRootRef.current = element;
              measureRef(element);
            }}
          >
            <div className="virtualized-thumbnails-container">
              {isDragging ?
                <div className="thumbnailAutoScrollArea" onDragOver={scrollUp} css={ thumbnailAutoScrollAreaStyle }></div> : ''
              }
              <List
                ref={listRef}
                height={height}
                width={width}
                rowHeight={thumbnailHeight}
                // Round it to a whole number because React-Virtualized list library doesn't round it for us and throws errors when rendering non whole number rows
                // use ceiling rather than floor so that an extra row can be created in case the items can't be evenly distributed between rows
                rowCount={Math.ceil(totalPages / numberOfColumns)}
                rowRenderer={renderThumbnails}
                overscanRowCount={3}
                className={classNames({
                  'thumbnailsList': true,
                  'right-to-left': isRightToLeft,
                })}
                // Ensure we show the current page in the thumbnails when we open the panel
                scrollToIndex={Math.floor((currentPage - 1) / numberOfColumns)}
                role='grid'
                // react-virtualized 9.22.6 changed this default to 'row'; keep the previous markup.
                containerRole='rowgroup'
                aria-label={t('component.thumbnailsPanel')}
                tabIndex={-1}
              />
              {isDragging ?
                <div className="thumbnailAutoScrollArea" onDragOver={scrollDown} css={ thumbnailAutoScrollAreaStyle }></div> : ''
              }
            </div>
          </div>
        )}
      </Measure>
      <DocumentControls shouldShowControls={shouldShowControls} parentElement={parentDataElement || panelSelector} />
    </React.Fragment>
  );
};

export default ThumbnailsPanel;
