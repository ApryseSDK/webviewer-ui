import React, { useRef } from 'react';
import Draggable from 'react-draggable';
import classNames from 'classnames';
import PropTypes from 'prop-types';
import FocusTrap from 'components/FocusTrap';

import ActionButton from 'components/ActionButton';
import DatePicker from 'components/DatePicker';
import CustomizablePopup from 'components/CustomizablePopup';
import CalibrationPopup from 'components/CalibrationPopup';

import DataElements from 'constants/dataElement';

import './AnnotationPopup.scss';
const propTypes = {
  isOpen: PropTypes.bool,
  isRightClickMenu: PropTypes.bool,
  isFocusTrapLocked: PropTypes.bool,
  isVisible: PropTypes.bool,

  popupRef: PropTypes.any,
  position: PropTypes.object,

  buttons: PropTypes.arrayOf(PropTypes.object),
  activeOverlay: PropTypes.object,
};

const AnnotationPopup = ({
  isOpen,
  isRightClickMenu,
  isFocusTrapLocked,
  isVisible,

  popupRef,
  position,

  buttons = [],
  activeOverlay,
}) => {
  // Draggable needs a ref to the node it moves; fall back to a local one when the caller doesn't pass popupRef.
  const fallbackPopupRef = useRef(null);
  const draggableNodeRef = popupRef || fallbackPopupRef;

  const renderButton = (button) => (
    <ActionButton
      key={button.key}
      className="main-menu-button"
      dataElement={button.dataElement}
      label={button.label}
      title={button.title}
      img={button.img}
      onClick={button.onClick}
      disabled={button.disabled}
      isNotClickableSelector={button.isNotClickableSelector}
    />
  );

  const renderPopup = () => {
    if (activeOverlay?.type === DataElements.DATE_PICKER_CONTAINER) {
      return (
        <DatePicker onClick={activeOverlay.onChange} annotation={activeOverlay.annotation} onDatePickerShow={activeOverlay.onShow} />
      );
    }
    if (activeOverlay?.type === DataElements.CALIBRATION_POPUP) {
      return (
        <CalibrationPopup annotation={activeOverlay.annotation} />
      );
    }
    return (
      <FocusTrap
        locked={isFocusTrapLocked}
      >
        <div className="container">
          <CustomizablePopup
            dataElement={DataElements.ANNOTATION_POPUP}
            childrenClassName='main-menu-button'
          >
            {buttons.map(renderButton)}
          </CustomizablePopup>
        </div>
      </FocusTrap>
    );
  };

  const annotationPopup = (
    <div
      className={classNames({
        Popup: true,
        AnnotationPopup: true,
        open: isOpen,
        closed: !isOpen,
        'is-vertical': isRightClickMenu,
        'is-horizontal': !isRightClickMenu,
        'is-hidden': isVisible === false,
      })}
      ref={draggableNodeRef}
      data-element={DataElements.ANNOTATION_POPUP}
      css={position}
    >
      {renderPopup()}
    </div>
  );

  return <Draggable nodeRef={draggableNodeRef} cancel=".Button, .cell, .sliders-container svg, select, button, input">{annotationPopup}</Draggable>;
};

AnnotationPopup.propTypes = propTypes;

export default AnnotationPopup;
