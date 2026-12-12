import React, { useEffect, useRef } from 'react';
import useCore from 'hooks/useCore';
import { useSelector, useDispatch, shallowEqual } from 'react-redux';
import Draggable from 'react-draggable';
import selectors from 'selectors';
import actions from 'actions';
import classNames from 'classnames';
import useOnClickPrepareSoundAnnotation from 'src/hooks/useOnClickPrepareSoundAnnotation';
import DataElementWrapper from '../DataElementWrapper';
import AudioPlaybackPopup from './AudioPlaybackPopup';
import { isMobileSize } from 'helpers/getDeviceSize';

function AudioPlaybackPopupContainer() {
  const { core } = useCore();
  const [isOpen, shouldResetAudioPlaybackPosition, activeSoundAnnotation] = useSelector(
    (state) => [
      selectors.isElementOpen(state, 'audioPlaybackPopup'),
      selectors.shouldResetAudioPlaybackPosition(state),
      selectors.getActiveSoundAnnotation(state),
    ],
    shallowEqual,
  );

  const dispatch = useDispatch();
  const draggableRef = useRef();
  const popupRef = useRef(null);
  const isMobile = isMobileSize();

  useOnClickPrepareSoundAnnotation();

  useEffect(() => {
    resetAudioPlaybackPosition();
  }, [shouldResetAudioPlaybackPosition]);

  useEffect(() => {
    function onSoundAnnotationDeleted(annotations, action) {
      if (action === 'delete') {
        const shouldClosePopup = annotations.some((annotation) => {
          return (
            !activeSoundAnnotation ||
            (annotation instanceof window.Core.Annotations.SoundAnnotation &&
              annotation.Id === activeSoundAnnotation.Id)
          );
        });

        if (shouldClosePopup) {
          closeAudioPlaybackPopup();
        }
      }
    }

    core.addEventListener('annotationChanged', onSoundAnnotationDeleted);
    return () => {
      core.removeEventListener('annotationChanged', onSoundAnnotationDeleted);
    };
  }, [activeSoundAnnotation]);

  function resetAudioPlaybackPosition() {
    if (shouldResetAudioPlaybackPosition && draggableRef.current) {
      dispatch(actions.triggerResetAudioPlaybackPosition(false));
      draggableRef.current.state.x = 0;
      draggableRef.current.state.y = 0;
    }
  }

  function closeAudioPlaybackPopup() {
    dispatch(actions.closeElement('audioPlaybackPopup'));
  }

  function handleAudioPlaybackError(error) {
    if (error.toString().includes('no supported source')) {
      console.error('Error playing annotation audio. The audio type is not supported in this browser.');
    } else {
      console.error('Error playing annotation audio.');
    }
  }

  function handleAudioInitializeError(error) {
    console.error(error);
    closeAudioPlaybackPopup();
  }

  const renderAudioPlaybackPopup = () => (
    <DataElementWrapper
      ref={popupRef}
      data-element="audioPlaybackPopup"
      className={classNames({
        Popup: true,
        AudioPlaybackPopupContainer: true,
        open: isOpen,
        closed: !isOpen,
      })}
    >
      <AudioPlaybackPopup
        autoplay
        annotation={activeSoundAnnotation}
        handleAudioPlaybackError={handleAudioPlaybackError}
        handleAudioInitializeError={handleAudioInitializeError}
        handleCloseAudioPlaybackPopup={closeAudioPlaybackPopup}
      ></AudioPlaybackPopup>
    </DataElementWrapper>
  );

  if (!isOpen) {
    return null;
  }

  if (isMobile) {
    return renderAudioPlaybackPopup();
  }

  return (
    <Draggable ref={draggableRef} nodeRef={popupRef} cancel=".Button, .audio-playback-progress">
      {renderAudioPlaybackPopup()}
    </Draggable>
  );
}

export default AudioPlaybackPopupContainer;