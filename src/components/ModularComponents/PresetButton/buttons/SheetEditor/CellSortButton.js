import React, { forwardRef } from 'react';
import ActionButton from 'components/ActionButton';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import selectors from 'selectors';
import useCore from 'hooks/useCore';
import getColumnLetter from 'src/helpers/spreadsheetEditor/getColumnLetter';
import FlyoutItemContainer from '../../../FlyoutItemContainer';
import { menuItems } from '../../../Helpers/menuItems';
import { CELL_SORT_BUTTONS } from 'constants/customizationVariables';
import sortCellRange from 'src/helpers/spreadsheetEditor/sortCellRange';

const propTypes = {
  type: PropTypes.string,
  isFlyoutItem: PropTypes.bool,
  dataElement: PropTypes.string,
  buttonStyle: PropTypes.object,
  /** @deprecated Use buttonStyle instead. */
  style: PropTypes.object,
  className: PropTypes.string,
  img: PropTypes.string,
  title: PropTypes.string,
  sortType: PropTypes.string,
};

const CellSortButton = forwardRef((props, ref) => {
  const {
    isFlyoutItem,
    type,
    buttonStyle,
    className,
    sortType,
    dataElement = menuItems[sortType].dataElement,
    img: icon = menuItems[sortType].icon,
    title: titleProp,
  } = props;
  const { t } = useTranslation();
  // The viewer is bound to this button's instance, so a click sorts this instance's sheet even if another instance is current.
  const { documentViewer } = useCore();
  const topLeftColumn = useSelector(selectors.getActiveCellRangeTopLeftColumn);
  const columnLetter = getColumnLetter(topLeftColumn);
  const menuItem = menuItems[sortType];
  const sortByColumnKey = sortType === CELL_SORT_BUTTONS.ASCENDING
    ? 'spreadsheetEditor.sortByColumnAscending'
    : 'spreadsheetEditor.sortByColumnDescending';
  // Name the column being sorted by, e.g. "Sort by column E (Ascending)". Flyout items always arrive with the preset's static
  // label key, so a default parameter (as the other buttons use) would never apply; the label is built here instead.
  const dynamicLabel = columnLetter ? t(sortByColumnKey, { column: columnLetter }) : t(menuItem.label);
  const title = titleProp ?? dynamicLabel;
  const resolvedButtonStyle = buttonStyle ?? props.style;

  const handleClick = () => {
    sortCellRange(sortType, documentViewer);
  };

  return (
    isFlyoutItem ?
      <FlyoutItemContainer
        {...props}
        ref={ref}
        label={dynamicLabel}
        onClick={handleClick}
      />
      : (
        <ActionButton
          key={type}
          isActive={false}
          onClick={handleClick}
          dataElement={dataElement}
          title={title}
          img={icon}
          buttonStyle={resolvedButtonStyle}
          className={className}
        />
      )
  );
});

CellSortButton.propTypes = propTypes;
CellSortButton.displayName = 'CellSortButton';

export default CellSortButton;
