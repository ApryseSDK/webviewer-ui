import React, { useEffect, useRef } from 'react';
import classNames from 'classnames';
import { useSelector, useDispatch, shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';
import actions from 'actions';
import selectors from 'selectors';
import DataElements from 'constants/dataElement';
import { MODALS_CLOSED_ON_DOCUMENT_LOAD } from 'actions/internalActions';

import './ProgressModal.scss';

const ProgressModal = () => {
  const { t } = useTranslation();
  const [isDisabled, isOpen, loadingProgress] = useSelector(
    (state) => [
      selectors.isElementDisabled(state, DataElements.PROGRESS_MODAL),
      selectors.isElementOpen(state, DataElements.PROGRESS_MODAL),
      selectors.getLoadingProgress(state),
    ],
    shallowEqual,
  );
  const dispatch = useDispatch();
  const progressCircle = useRef(null);

  useEffect(() => {
    if (isOpen) {
      dispatch(
        actions.closeElements(MODALS_CLOSED_ON_DOCUMENT_LOAD),
      );
    }
  }, [dispatch, isOpen]);

  useEffect(() => {
    const circle = progressCircle.current;

    if (circle) {
      const radius = circle.r.baseVal.value;
      const circumference = radius * 2 * Math.PI;
      const offset = circumference - loadingProgress * circumference;
      circle.style.strokeDasharray = `${circumference} ${circumference}`;
      circle.style.strokeDashoffset = offset;
    }
  }, [loadingProgress]);

  return isDisabled ? null : (
    <div
      className={classNames({
        Modal: true,
        ProgressModal: true,
        open: isOpen,
        closed: !isOpen,
      })}
      data-element={DataElements.PROGRESS_MODAL}
    >
      <div className="container">
        <progress
          aria-label={t('message.loadingDocument')}
          className="visually-hidden"
          max="100"
          value={Math.round(loadingProgress * 100)}
        />
        <svg
          aria-hidden="true"
          className="progress-ring"
          width="54"
          height="54"
        >
          <circle
            className="progress-ring__fill"
            r="25"
            cx="27"
            cy="27"
          />
          <circle
            ref={progressCircle}
            className="progress-ring__circle"
            r="25"
            cx="27"
            cy="27"
          />
        </svg>
      </div>
    </div>
  );
};

export default ProgressModal;
