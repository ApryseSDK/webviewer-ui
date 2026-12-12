import React, { useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector, useStore, shallowEqual } from 'react-redux';
import DataElementWrapper from '../DataElementWrapper';
import defaultTool from 'constants/defaultTool';
import DataElements from 'constants/dataElement';
import SignatureModes from 'constants/signatureModes';
import { PANEL_SIZES, panelNames } from 'constants/panel';
import { isMobileSize } from 'helpers/getDeviceSize';
import setToolModeAndGroup from 'helpers/setToolModeAndGroup';
import selectors from 'selectors';
import actions from 'actions';
import classNames from 'classnames';
import './SignatureListPanel.scss';
import Divider from '../ModularComponents/Divider';
import SavedSignatures from './SavedSignatures';
import SignatureAddButton from './SignatureAddButton';
import useCore from 'hooks/useCore';
import PropTypes from 'prop-types';
import Events from 'constants/events';
import { useInstanceEventHandler } from 'helpers/fireEvent';

const SignatureListPanel = ({ panelSize, dataElement = DataElements.SIGNATURE_LIST_PANEL, isFlyout = false }) => {
  const eventHandler = useInstanceEventHandler();
  const { core } = useCore();
  const [t] = useTranslation();
  const isMobile = isMobileSize();

  const savedSignatures = useSelector(selectors.getSavedSignatures, shallowEqual);
  const maxSignaturesCount = useSelector(selectors.getMaxSignaturesCount);
  const displayedSignaturesFilterFunction = useSelector(selectors.getDisplayedSignaturesFilterFunction);
  const isSignatureDeleteButtonDisabled = useSelector((state) => selectors.isElementDisabled(state, 'defaultSignatureDeleteButton'));
  const savedInitials = useSelector(selectors.getSavedInitials, shallowEqual);
  const selectedSignatureIndex = useSelector(selectors.getSelectedDisplayedSignatureIndex);
  const signatureMode = useSelector(selectors.getSignatureMode);
  const mobilePanelSize = useSelector(selectors.getMobilePanelSize);

  const store = useStore();
  const TOOL_NAME = 'AnnotationCreateSignature';
  const signatureToolArray = core.getToolsFromAllDocumentViewers(TOOL_NAME);

  useEffect(() => {
    return () => {
      for (const signatureTool of signatureToolArray) {
        signatureTool.clearLocation();
        signatureTool.setSignature(null);
        signatureTool.setInitials(null);
      }
    };
  }, []);

  // Saved signatures and initials are now in a single object. Merge them
  const [savedSignaturesAndInitials, setSavedSignaturesAndInitials] = React.useState([]);
  useEffect(() => {
    const signaturesToDisplay = savedSignatures.filter((signature, index) => displayedSignaturesFilterFunction(signature, index));
    const mergedSignaturesAndInitals = signaturesToDisplay.map((signature, index) => {
      return {
        fullSignature: signature,
        initials: savedInitials[index] || null,
      };
    });
    setSavedSignaturesAndInitials(mergedSignaturesAndInitals);
  }, [savedSignatures, savedInitials, displayedSignaturesFilterFunction]);

  useEffect(() => {
    if (mobilePanelSize !== PANEL_SIZES.SMALL_SIZE && isMobile && savedSignaturesAndInitials.length > 0) {
      dispatch(actions.setMobilePanelSize(PANEL_SIZES.SMALL_SIZE));
    }
  }, [selectedSignatureIndex, savedSignaturesAndInitials]);

  useEffect(() => {
    const onVisibilityChanged = (element, isVisible) => {
      const activeTool = core.getToolMode();
      const activeToolName = activeTool?.name;
      if (element === panelNames.SIGNATURE_LIST && !isVisible) {
        if (activeToolName === TOOL_NAME || activeToolName === defaultTool) {
          setToolModeAndGroup(store, defaultTool);
        }
      }
    };

    eventHandler.addEventListener(Events.VISIBILITY_CHANGED, onVisibilityChanged);
    return () => {
      eventHandler.removeEventListener(Events.VISIBILITY_CHANGED, onVisibilityChanged);
    };
  }, []);

  const dispatch = useDispatch();

  const setSignature = useCallback(async (index) => {
    const { fullSignature } = savedSignaturesAndInitials[index];
    const { annotation } = fullSignature;
    dispatch(actions.setSelectedDisplayedSignatureIndex(index));
    core.setToolMode(TOOL_NAME);
    for (const signatureTool of signatureToolArray) {
      await signatureTool.setSignature(annotation);
      if (signatureTool.hasLocation()) {
        await signatureTool.addSignature();
      } else {
        await signatureTool.showPreview();
        dispatch(actions.setSignatureMode(SignatureModes.FULL_SIGNATURE));
      }
    }
  }, [savedSignaturesAndInitials]);

  const setInitials = useCallback((async (index) => {
    const { initials } = savedSignaturesAndInitials[index];
    const { annotation } = initials;
    dispatch(actions.setSelectedDisplayedSignatureIndex(index));
    core.setToolMode(TOOL_NAME);
    for (const signatureTool of signatureToolArray) {
      await signatureTool.setInitials(annotation);
      if (signatureTool.hasLocation()) {
        await signatureTool.addInitials();
        // Default mode is fullSignature. If we dont reset it here there can be a bug where
        // we preview the initials, but apply the full signature
        dispatch(actions.setSignatureMode(SignatureModes.FULL_SIGNATURE));
      } else {
        await signatureTool.showInitialsPreview();
        dispatch(actions.setSignatureMode(SignatureModes.INITIALS));
      }
    }
  }), [savedSignaturesAndInitials]);

  const deleteSignatureAndInitials = useCallback(async (index) => {
    signatureToolArray[0].deleteSavedInitials(index);
    signatureToolArray[0].deleteSavedSignature(index);
    const remainingSignatures = signatureToolArray[0].getSavedSignatures();
    const isDeletingSelectedSignature = selectedSignatureIndex === index;

    if (isDeletingSelectedSignature) {
      signatureToolArray.forEach((signatureTool) => {
        signatureTool.hidePreview();
        signatureTool.setSignature(null);
        signatureTool.setInitials(null);
      });
      core.setToolMode(defaultTool);
    }

    if (remainingSignatures.length === 0) {
      dispatch(actions.setSelectedDisplayedSignatureIndex(null));
    } else {
      let newIndex = selectedSignatureIndex;
      if (isDeletingSelectedSignature || index < selectedSignatureIndex) {
        newIndex = Math.max(0, selectedSignatureIndex - 1);
      }
      dispatch(actions.setSelectedDisplayedSignatureIndex(newIndex));
    }
  }, [selectedSignatureIndex]);


  return (
    <DataElementWrapper dataElement={dataElement} className={
      classNames({
        'Panel': true,
        'SignatureListPanel': true,
        'hideAddButton': savedSignatures.length && panelSize === PANEL_SIZES.SMALL_SIZE,
        [panelSize]: true,
        'isFlyout': isFlyout,
      })
    }>
      <h2 className='signature-list-panel-header'>
        {t('signatureListPanel.header')}
      </h2>
      <SignatureAddButton isDisabled={savedSignaturesAndInitials.length >= maxSignaturesCount} />
      { savedSignaturesAndInitials.length > 0 && <Divider /> }
      <SavedSignatures
        savedSignatures={savedSignaturesAndInitials}
        onFullSignatureSetHandler={setSignature}
        onInitialsSetHandler={setInitials}
        deleteHandler={deleteSignatureAndInitials}
        currentlySelectedSignature={selectedSignatureIndex}
        isDeleteDisabled={isSignatureDeleteButtonDisabled}
        signatureMode={signatureMode}
        panelSize={panelSize}
        isFlyout={isFlyout} />
    </DataElementWrapper>
  );
};

SignatureListPanel.propTypes = {
  panelSize: PropTypes.oneOf(Object.values(PANEL_SIZES)),
  dataElement: PropTypes.string,
  isFlyout: PropTypes.bool,
};

export default SignatureListPanel;