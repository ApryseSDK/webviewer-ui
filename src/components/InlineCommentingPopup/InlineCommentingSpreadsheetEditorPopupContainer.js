import React from 'react';
import PropTypes from 'prop-types';

import InlineCommentingPopup from './InlineCommentingPopup';

const propTypes = {
  isMobile: PropTypes.bool,
  isUndraggable: PropTypes.bool,
  isNotesPanelClosed: PropTypes.bool,
  popupRef: PropTypes.any,
  position: PropTypes.object,
  closeAndReset: PropTypes.func,
  commentingAnnotation: PropTypes.object,
  contextValue: PropTypes.object,
  annotationForAttachment: PropTypes.string,
  addAttachments: PropTypes.func,
};

// The stylesheet's max-height is more specific than the css prop, so the height limit is passed as a variable it reads.
const toPopupStyle = (position) => {
  if (!Number.isFinite(position?.maxHeight)) {
    return position;
  }
  const { maxHeight, ...rest } = position;
  return { ...rest, '--spreadsheet-comment-popup-max-height': `${maxHeight}px` };
};

// The popup follows its cell, so dragging is off: a drag offset would be added on top of every new position.
const InlineCommentingSpreadsheetEditorPopupContainer = ({ position, ...props }) => (
  <InlineCommentingPopup
    {...props}
    position={toPopupStyle(position)}
    isUndraggable
    containerClassName="InlineCommentingSpreadsheetEditorPopup"
  />
);

InlineCommentingSpreadsheetEditorPopupContainer.propTypes = propTypes;

export default InlineCommentingSpreadsheetEditorPopupContainer;
