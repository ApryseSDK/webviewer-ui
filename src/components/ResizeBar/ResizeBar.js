import React, { useContext, useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import Icon from 'components/Icon';
import fireEvent from 'helpers/fireEvent';
import selectors from 'selectors';
import Events from 'constants/events';
import PropTypes from 'prop-types';
import useIsRTL from 'hooks/useIsRTL';
import { useTranslation } from 'react-i18next';
import InstanceIdContext from 'src/context/InstanceIdContext';

import './ResizeBar.scss';
import { getInstanceRect } from 'src/helpers/getRootNode';

// Pixels moved per arrow key press. Keeps keyboard resizing a single-action alternative to dragging (WCAG 2.5.7).
const KEYBOARD_RESIZE_STEP = 10;

// Width presets (px) that Enter cycles through: small -> medium -> large -> small.
const SIZE_PRESETS = [280, 400, 560];

const ResizeBar = ({ onResize, minWidth, leftDirection, dataElement, currentWidth, width, panelName }) => {
  const { t } = useTranslation();
  const instanceId = useContext(InstanceIdContext) ?? undefined;
  const isDisabled = useSelector((state) => selectors.isElementDisabled(state, dataElement));
  const isMouseDownRef = useRef(false);
  const isTouchingRef = useRef(false);
  const didTouchMoveRef = useRef(false);
  const initialMouseXRef = useRef(0);
  const initialWidthRef = useRef(0);
  const resizeAnimationFrameRef = useRef(null);
  const pendingWidthRef = useRef(null);
  const isRTL = useIsRTL();
  const onResizeRef = useRef(onResize);
  const resizeBarRef = useRef(null);

  useEffect(() => {
    onResizeRef.current = onResize;
  }, [onResize]);

  useEffect(() => {
    const scheduleResize = (newWidth) => {
      pendingWidthRef.current = newWidth;
      if (resizeAnimationFrameRef.current !== null) {
        return;
      }
      resizeAnimationFrameRef.current = window.requestAnimationFrame(() => {
        resizeAnimationFrameRef.current = null;
        if (pendingWidthRef.current !== null) {
          onResizeRef.current(pendingWidthRef.current);
          fireEvent(Events.PANEL_RESIZED, [dataElement, pendingWidthRef.current], undefined, instanceId);
          pendingWidthRef.current = null;
        }
      });
    };
    const cancelScheduledResize = () => {
      if (resizeAnimationFrameRef.current !== null) {
        window.cancelAnimationFrame(resizeAnimationFrameRef.current);
        resizeAnimationFrameRef.current = null;
      }
      pendingWidthRef.current = null;
    };
    // Width for a pointer at clientX. Shared by mouse and touch so both drag the same way.
    const getDragWidth = (clientX) => {
      const deltaX = clientX - initialMouseXRef.current;
      let newWidth;

      if (typeof currentWidth === 'number') {
        newWidth = initialWidthRef.current + (isRTL ? -deltaX : deltaX);
      } else {
        const windowRect = getInstanceRect(resizeBarRef.current);
        if (leftDirection) {
          const elementOffset = windowRect.right;
          newWidth = Math.max(minWidth, Math.min(window.innerWidth, elementOffset - clientX));
        } else {
          const elementOffset = windowRect.left;
          newWidth = Math.max(minWidth, Math.min(window.innerWidth, clientX - elementOffset));
        }
      }
      return Math.max(minWidth, newWidth);
    };
    const dragMouseMove = ({ clientX }) => {
      if (isMouseDownRef.current) {
        scheduleResize(getDragWidth(clientX));
      }
    };
    const dragTouchMove = (e) => {
      if (isTouchingRef.current) {
        didTouchMoveRef.current = true;
        scheduleResize(getDragWidth(e.touches[0].clientX));
      }
    };
    // A touch that never moved is a tap, which cycles the presets. A touch that moved was a drag.
    const finishTouch = () => {
      if (!isTouchingRef.current) {
        return;
      }
      isTouchingRef.current = false;
      if (!didTouchMoveRef.current) {
        cyclePresetRef.current();
      }
    };
    const finishDrag = () => {
      isMouseDownRef.current = false;
      cancelScheduledResize();
    };
    // A cancelled touch (for example, the browser took over the gesture) is not a tap.
    const cancelTouch = () => {
      isTouchingRef.current = false;
      didTouchMoveRef.current = false;
    };
    document.addEventListener('mousemove', dragMouseMove);
    document.addEventListener('mouseup', finishDrag);
    document.addEventListener('touchmove', dragTouchMove);
    document.addEventListener('touchend', finishTouch);
    document.addEventListener('touchcancel', cancelTouch);
    return () => {
      cancelScheduledResize();
      document.removeEventListener('mousemove', dragMouseMove);
      document.removeEventListener('mouseup', finishDrag);
      document.removeEventListener('touchmove', dragTouchMove);
      document.removeEventListener('touchend', finishTouch);
      document.removeEventListener('touchcancel', cancelTouch);
    };
  }, [isRTL, leftDirection, minWidth, currentWidth, dataElement, instanceId]);

  const keyboardBaseWidth = typeof width === 'number' ? width : currentWidth;
  const maxWidth = Math.max(window.innerWidth, minWidth);
  // Screen readers repeat only the value text on each arrow key, so it also carries the panel name.
  let valueText;
  if (typeof keyboardBaseWidth === 'number') {
    valueText = panelName
      ? t('option.resizeNamedPanelValue', { panelName, width: keyboardBaseWidth })
      : t('option.resizePanelValue', { width: keyboardBaseWidth });
  }

  const applyWidth = (newWidth) => {
    onResizeRef.current(newWidth);
    fireEvent(Events.PANEL_RESIZED, [dataElement, newWidth], undefined, instanceId);
  };

  const cyclePreset = () => {
    if (typeof width !== 'number') {
      return;
    }
    const nextPreset = SIZE_PRESETS.find((presetWidth) => presetWidth > width) ?? SIZE_PRESETS[0];
    applyWidth(Math.max(minWidth, nextPreset));
  };

  // Effects read the latest preset logic through this ref, so the document listener never uses stale width.
  const cyclePresetRef = useRef(cyclePreset);
  useEffect(() => {
    cyclePresetRef.current = cyclePreset;
  });

  if (isDisabled) {
    return null;
  }

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && typeof width === 'number') {
      e.preventDefault();
      cyclePreset();
      return;
    }
    if (typeof keyboardBaseWidth === 'number' && (e.key === 'Home' || e.key === 'End')) {
      e.preventDefault();
      applyWidth(e.key === 'Home' ? minWidth : maxWidth);
      return;
    }
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') {
      return;
    }
    if (typeof keyboardBaseWidth !== 'number') {
      return;
    }
    e.preventDefault();

    let direction = e.key === 'ArrowRight' ? 1 : -1;
    if (leftDirection) {
      direction = -direction;
    }
    if (isRTL && typeof currentWidth === 'number') {
      direction = -direction;
    }
    applyWidth(Math.max(minWidth, keyboardBaseWidth + direction * KEYBOARD_RESIZE_STEP));
  };

  return (
    <div
      ref={resizeBarRef}
      data-element={dataElement}
      className="resize-bar"
      role="slider"
      aria-label={panelName ? t('option.resizeNamedPanel', { panelName }) : t('option.resizePanel')}
      aria-valuemin={minWidth}
      aria-valuemax={maxWidth}
      aria-valuenow={typeof keyboardBaseWidth === 'number' ? keyboardBaseWidth : undefined}
      aria-valuetext={valueText}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onMouseDown={(e) => {
        isMouseDownRef.current = true;
        initialMouseXRef.current = e.clientX;
        initialWidthRef.current = typeof currentWidth === 'number' ? currentWidth : 0;
      }}
      onTouchStart={(e) => {
        isTouchingRef.current = true;
        didTouchMoveRef.current = false;
        initialMouseXRef.current = e.touches[0].clientX;
        initialWidthRef.current = typeof currentWidth === 'number' ? currentWidth : 0;
      }}
    >
      <Icon glyph="icon-detach-toolbar" />
    </div>
  );
};

ResizeBar.propTypes = {
  onResize: PropTypes.func.isRequired,
  minWidth: PropTypes.number.isRequired,
  leftDirection: PropTypes.bool,
  dataElement: PropTypes.string.isRequired,
  currentWidth: PropTypes.number,
  width: PropTypes.number,
  panelName: PropTypes.string,
};

export default ResizeBar;
