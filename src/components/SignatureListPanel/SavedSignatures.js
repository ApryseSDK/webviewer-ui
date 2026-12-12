import React from 'react';
import { useTranslation } from 'react-i18next';
import classNames from 'classnames';
import SignatureModes from 'constants/signatureModes';
import { isMobileSize } from 'helpers/getDeviceSize';
import { PANEL_SIZES } from 'constants/panel';
import PropTypes from 'prop-types';
import Button from 'components/Button';

const ESTIMATED_SIGNATURE_ITEM_HEIGHT = 56; // 48px row height plus 8px inter-row spacing.
const SIGNATURE_LIST_BOTTOM_PADDING = 16; // Matches the Virtuoso scroller's bottom padding.
const VirtualizedSignatureList = React.lazy(() => import('./VirtualizedSignatureList'));

const SignatureRowContent = React.memo(({
  index,
  onFullSignatureSetHandler,
  onInitialsSetHandler,
  isActive,
  altText,
  fullSignature,
  initials,
  isHoveredForDeletion,
  signatureMode,
}) => {
  const creatSignatureButton = (handler, imgSrc, signatureType) => (
    <button
      className={classNames('signature-row-content', {
        'interactable': handler,
        'active': isActive && signatureType === signatureMode,
        'removal-hovered': isHoveredForDeletion,
      }, `${signatureType === SignatureModes.FULL_SIGNATURE ? 'full-signature' : 'initials'}`)}
      onClick={() => handler(index)}
    >
      <img alt={altText} src={imgSrc} />
    </button>
  );

  return (
    <div className='signature-row-container'>
      {creatSignatureButton(onFullSignatureSetHandler, fullSignature?.imgSrc, SignatureModes.FULL_SIGNATURE)}
      {initials && creatSignatureButton(onInitialsSetHandler, initials.imgSrc, SignatureModes.INITIALS)}
    </div>
  );
});

SignatureRowContent.displayName = 'SignatureRowContent';


const SavedSignatures = (props) => {
  const {
    savedSignatures,
    onFullSignatureSetHandler,
    onInitialsSetHandler,
    deleteHandler,
    currentlySelectedSignature,
    isDeleteDisabled,
    signatureMode,
    panelSize,
    isFlyout,
  } = props;

  const { t } = useTranslation();
  const [hoveredIndexToDelete, setHoveredIndexToDelete] = React.useState(null);

  const renderSignatureListHeader = () => {
    const renderInitialsHeader = savedSignatures.some(({ initials }) => initials);
    return (
      <div className='signature-list-header'>
        <div className='signature-title'>{t('signatureListPanel.signatureList.signature')}</div>
        {renderInitialsHeader && <div className='initials-title'>{t('signatureListPanel.signatureList.initials')}</div>}
        <div className='delete-spacer'></div>
      </div>
    );
  };

  const isMobile = isMobileSize();

  const visibleSignatures = React.useMemo(() => savedSignatures
    // Need to keep the index information from the original signature list
    .map((signatureObject, index) => [signatureObject, index])
    .filter((_, savedSignatureIndex) => {
      const isPanelSizeLarge = !panelSize || panelSize !== PANEL_SIZES.SMALL_SIZE;
      const isMobileSizeWithSmallPanel = isMobile && panelSize === PANEL_SIZES.SMALL_SIZE;
      return isPanelSizeLarge || (isMobileSizeWithSmallPanel && currentlySelectedSignature === savedSignatureIndex);
    }),
  [savedSignatures, panelSize, isMobile, currentlySelectedSignature]);

  const renderSignatureRow = React.useCallback((_, signatureData) => {
    if (!signatureData) {
      return null;
    }
    const [{ fullSignature, initials }, savedSignatureIndex] = signatureData;
    return (
      <div
        key={savedSignatureIndex}
        className="signature-row"
      >
        <SignatureRowContent
          index={savedSignatureIndex}
          fullSignature={fullSignature}
          initials={initials}
          onFullSignatureSetHandler={onFullSignatureSetHandler}
          onInitialsSetHandler={onInitialsSetHandler}
          isActive={currentlySelectedSignature === savedSignatureIndex}
          altText={`${t('option.toolsOverlay.signatureAltText')} ${savedSignatureIndex + 1}`}
          isHoveredForDeletion={hoveredIndexToDelete === savedSignatureIndex}
          signatureMode={signatureMode}
        />
        {!isDeleteDisabled && (
          <Button
            className="icon-button"
            img="icon-delete-line"
            ariaLabel={t('action.delete')}
            dataElement="defaultSignatureDeleteButton"
            onMouseOver={() => setHoveredIndexToDelete(savedSignatureIndex)}
            onMouseLeave={() => setHoveredIndexToDelete(null)}
            onClick={() => {
              deleteHandler(savedSignatureIndex);
              setHoveredIndexToDelete(null);
            }}
          />
        )}
      </div>
    );
  }, [onFullSignatureSetHandler, onInitialsSetHandler, currentlySelectedSignature, hoveredIndexToDelete, signatureMode, isDeleteDisabled, t, deleteHandler]);

  const testModeProps = process.env.NODE_ENV === 'test' ? { initialItemCount: 10 } : {};
  const virtuosoContainerRef = React.useRef(null);
  const visibleSignaturesLengthRef = React.useRef(visibleSignatures.length);
  visibleSignaturesLengthRef.current = visibleSignatures.length;
  const setVirtuosoContainerRef = React.useCallback((element) => {
    virtuosoContainerRef.current = element;
    if (isFlyout && element && !element.style.getPropertyValue('--saved-signatures-virtuoso-height')) {
      // Estimate the first viewport from row heights and scroller padding until Virtuoso reports its measurement.
      const estimatedHeight = visibleSignaturesLengthRef.current * ESTIMATED_SIGNATURE_ITEM_HEIGHT + SIGNATURE_LIST_BOTTOM_PADDING;
      element.style.setProperty('--saved-signatures-virtuoso-height', `${estimatedHeight}px`);
    }
  }, [isFlyout]);
  const onTotalListHeightChanged = React.useCallback((height) => {
    if (isFlyout && virtuosoContainerRef.current) {
      virtuosoContainerRef.current.style.setProperty('--saved-signatures-virtuoso-height', `${height}px`);
    }
  }, [isFlyout]);

  if (savedSignatures.length > 0) {
    return (<div className='signature-list'>
      {renderSignatureListHeader()}
      <div className={classNames('saved-signatures-virtuoso-container', { 'saved-signatures-virtuoso-container-flyout': isFlyout })} ref={setVirtuosoContainerRef}>
        <React.Suspense fallback={null}>
          <VirtualizedSignatureList
            visibleSignatures={visibleSignatures}
            renderSignatureRow={renderSignatureRow}
            testModeProps={testModeProps}
            isFlyout={isFlyout}
            onTotalListHeightChanged={onTotalListHeightChanged}
          />
        </React.Suspense>
      </div>
    </div>);
  }
  return null;
};

SavedSignatures.displayName = 'SavedSignatures';
SavedSignatures.propTypes = {
  panelSize: PropTypes.oneOf(Object.values(PANEL_SIZES)),
  isFlyout: PropTypes.bool,
};

export default React.memo(SavedSignatures);