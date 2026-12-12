import React from 'react';
import { Virtuoso } from 'react-virtuoso';
import classNames from 'classnames';
import PropTypes from 'prop-types';

const VirtualizedSignatureList = ({ visibleSignatures, renderSignatureRow, testModeProps, isFlyout, onTotalListHeightChanged }) => (
  <Virtuoso
    className={classNames('saved-signatures-virtuoso', {
      'saved-signatures-virtuoso-test-height': process.env.NODE_ENV === 'test' && !isFlyout,
      'saved-signatures-virtuoso-fill-height': process.env.NODE_ENV !== 'test' && !isFlyout,
      'saved-signatures-virtuoso-flyout': isFlyout,
    })}
    data={visibleSignatures}
    itemContent={renderSignatureRow}
    totalListHeightChanged={onTotalListHeightChanged}
    {...testModeProps}
  />
);

VirtualizedSignatureList.propTypes = {
  visibleSignatures: PropTypes.arrayOf(PropTypes.array).isRequired,
  renderSignatureRow: PropTypes.func.isRequired,
  testModeProps: PropTypes.object,
  isFlyout: PropTypes.bool,
  onTotalListHeightChanged: PropTypes.func,
};

export default VirtualizedSignatureList;
