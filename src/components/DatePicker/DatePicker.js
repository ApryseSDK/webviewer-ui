import React, { useRef, useEffect } from 'react';
import PropTypes from 'prop-types';
import DataElements from 'constants/dataElement';

const DatePicker = ({ onClick, annotation, onDatePickerShow }) => {
  const dateContainerRef = useRef(null);
  useEffect(() => {
    let datePicker;
    const getDatePicker = async () => {
      datePicker = await window.Core.createDatePicker({
        onClick,
        container: dateContainerRef.current,
        format: annotation.getDateFormat(),
      });
      onDatePickerShow(true);
    };
    getDatePicker();

    return () => {
      datePicker.destroy();
      datePicker = null;
      onDatePickerShow(false);
    };
  }, []);
  return (
    <div data-element={DataElements.DATE_PICKER_CONTAINER}>
      <div ref={dateContainerRef}/>
    </div>
  );
};

DatePicker.propTypes = {
  onClick: PropTypes.func.isRequired,
  annotation: PropTypes.object.isRequired,
  onDatePickerShow: PropTypes.func.isRequired
};

export default DatePicker;
