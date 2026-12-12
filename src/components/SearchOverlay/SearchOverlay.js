import React, { useEffect, useCallback, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import useCore from 'hooks/useCore';
import { useTranslation } from 'react-i18next';
import debounce from 'lodash.debounce';
import throttle from 'lodash/throttle';
import { useSelector, useDispatch } from 'react-redux';
import actions from 'actions';
import selectors from 'selectors';
import DataElements from 'constants/dataElement';

import Icon from 'components/Icon';
import Button from 'components/Button';
import ToggleElementButton from 'components/ModularComponents/ToggleElementButton';
import Spinner from '../Spinner';
import SearchOptionsFlyout from './SearchOptionsFlyout';
import useDirectionalChevronIcons from 'hooks/useDirectionalChevronIcons';
import { isOfficeEditorMode } from 'helpers/officeEditor';
import isSpreadsheetEditorMode from 'src/helpers/spreadsheetEditor/isSpreadsheetEditorMode';
import './SearchOverlay.scss';
import '../Button/Button.scss';

const propTypes = {
  isPanelOpen: PropTypes.bool,
  isSearchOverlayDisabled: PropTypes.bool,
  searchValue: PropTypes.string,
  searchStatus: PropTypes.oneOf(['SEARCH_NOT_INITIATED', 'SEARCH_IN_PROGRESS', 'SEARCH_DONE']),
  isCaseSensitive: PropTypes.bool,
  isWholeWord: PropTypes.bool,
  isWildcard: PropTypes.bool,
  searchResults: PropTypes.arrayOf(PropTypes.object),
  activeResultIndex: PropTypes.number,
  setSearchValue: PropTypes.func.isRequired,
  setCaseSensitive: PropTypes.func.isRequired,
  setSearchStatus: PropTypes.func.isRequired,
  setWholeWord: PropTypes.func.isRequired,
  setWildcard: PropTypes.func.isRequired,
  executeSearch: PropTypes.func.isRequired,
  selectNextResult: PropTypes.func,
  selectPreviousResult: PropTypes.func,
  isProcessingSearchResults: PropTypes.bool,
  activeDocumentViewerKey: PropTypes.number,
  showReplaceSpinner: PropTypes.bool,
  setShowReplaceSpinner: PropTypes.func,
  // Only SearchPanel currently wires this up for spreadsheet mode. If SearchOverlay is ever mounted
  // somewhere else in spreadsheet mode, replace will silently stop refreshing results without this.
  refreshSpreadsheetSearch: PropTypes.func,
};

function SearchOverlay(props) {
  const { core } = useCore();
  const { t } = useTranslation();
  const { isSearchOverlayDisabled, searchResults, activeResultIndex, selectNextResult, selectPreviousResult, isProcessingSearchResults, activeDocumentViewerKey } = props;
  const { searchValue, setSearchValue, executeSearch, replaceValue, nextResultValue, setReplaceValue } = props;
  const { isCaseSensitive, setCaseSensitive, isWholeWord, setWholeWord, isWildcard, setWildcard, setSearchStatus } = props;
  const { refreshSpreadsheetSearch } = props;
  const { searchStatus, isPanelOpen } = props;
  const { showReplaceSpinner, setShowReplaceSpinner } = props;
  const [isReplaceBtnDisabled, setReplaceBtnDisabled] = useState(true);
  const [isReplaceAllBtnDisabled, setReplaceAllBtnDisabled] = useState(true);
  const [isReplacementRegexValid, setReplacementRegexValid] = useState(true);
  const [allowInitialSearch, setAllowInitialSearch] = useState(false);
  const [isReplaceInputActive, setisReplaceInputActive] = useState(false);
  const [isSearchOptionsFlyoutKeyboardTriggered, setSearchOptionsFlyoutKeyboardTriggered] = useState(false);
  const isSearchAndReplaceDisabled = useSelector((state) => selectors.isElementDisabled(state, 'searchAndReplace'));
  const isSpreadsheetEditorModeEnabled = useSelector(selectors.isSpreadsheetEditorModeEnabled);
  const searchTextInputRef = useRef();
  const waitTime = 300; // Wait time in milliseconds
  const dispatch = useDispatch();
  const isSearchInProgress = useSelector((state) => selectors.isSearchInProgress(state));
  const officeEditorIsReplaceInProgress = useSelector((state) => selectors.getOfficeEditorIsReplaceInProgress(state));
  const { startChevronIcon, endChevronIcon } = useDirectionalChevronIcons(isSpreadsheetEditorModeEnabled);

  useEffect(() => {
    try {
      // eslint-disable-next-line no-unused-vars
      const replacementRegex = new RegExp('(?<!<\/?[^>]*|&[^;]*)');
    } catch (error) {
      setReplacementRegexValid(false);
    }
  }, []);

  useEffect(() => {
    if (numberOfResultsFound > 0) {
      setSearchStatus('SEARCH_DONE');
    }

    setReplaceBtnDisabled(numberOfResultsFound === 0);
    setReplaceAllBtnDisabled(numberOfResultsFound === 0);
  }, [searchResults]);

  useEffect(() => {
    if (searchTextInputRef.current && isPanelOpen) {
      // give time for the search panel to open before focusing on the input
      setTimeout(() => {
        if (searchTextInputRef.current) {
          searchTextInputRef.current.focus();
          setAllowInitialSearch(true);
        }
      }, waitTime);
    }

    if (!isSearchAndReplaceDisabled && !isReplacementRegexValid && isPanelOpen) {
      console.warn('Search and Replace is not supported in this browser');
    }
  }, [isPanelOpen]);

  useEffect(() => {
    if (searchValue && searchValue.length > 0) {
      if (allowInitialSearch) {
        executeSearch(searchValue, {
          caseSensitive: isCaseSensitive,
          wholeWord: isWholeWord,
          wildcard: isWildcard,
        });
      }
    } else {
      clearSearchResult();
    }
  }, [isCaseSensitive, isWholeWord, isWildcard, activeDocumentViewerKey]);

  const search = async (searchValue) => {
    if (searchValue && searchValue.length > 0) {
      setSearchStatus('SEARCH_IN_PROGRESS');

      executeSearch(searchValue, {
        caseSensitive: isCaseSensitive,
        wholeWord: isWholeWord,
        wildcard: isWildcard,
      });
    } else {
      clearSearchResult();
    }
  };

  const debouncedSearch = useCallback(
    debounce(search, waitTime),
    [isCaseSensitive, isWholeWord, isWildcard]
  );

  const throttleSearch = throttle(search, waitTime);
  const searchParamsRef = useRef({
    searchValue,
    throttleSearch,
    officeEditorIsReplaceInProgress,
    refreshSpreadsheetSearch,
  });

  useEffect(() => {
    searchParamsRef.current = {
      searchValue,
      throttleSearch,
      officeEditorIsReplaceInProgress,
      refreshSpreadsheetSearch,
    };
  }, [searchValue, throttleSearch, officeEditorIsReplaceInProgress, isCaseSensitive, isWholeWord, isWildcard, refreshSpreadsheetSearch]);

  useEffect(() => {
    core.addEventListener('pagesUpdated', onPagesUpdated);
    return () => {
      core.removeEventListener('pagesUpdated', onPagesUpdated);
    };
  });

  const onPagesUpdated = (e) => {
    if (e.linearizedUpdate || isOfficeEditorMode()) {
      return;
    }
    const { searchValue } = searchParamsRef.current;
    search(searchValue);
  };

  useEffect(() => {
    const onOfficeDocumentEdited = () => {
      const { searchValue, throttleSearch, officeEditorIsReplaceInProgress } = searchParamsRef.current;
      if (officeEditorIsReplaceInProgress) {
        return;
      }
      if (searchValue && searchValue.length > 0) {
        throttleSearch(searchValue);
      }
    };

    core.getDocument()?.addEventListener('officeDocumentEdited', onOfficeDocumentEdited);

    return () => {
      core.getDocument()?.removeEventListener('officeDocumentEdited', onOfficeDocumentEdited);
    };
  }, []);

  const textInputOnChange = (event) => {
    setSearchValue(event.target.value);
    debouncedSearch(event.target.value);

    if (event.target.value && numberOfResultsFound > 0) {
      setReplaceBtnDisabled(false);
      setReplaceAllBtnDisabled(false);
    }
  };

  const replaceTextInputOnChange = (event) => {
    setReplaceValue(event.target.value);
    if (event.target.value && searchValue && numberOfResultsFound > 0) {
      setReplaceBtnDisabled(false);
      setReplaceAllBtnDisabled(false);
    }
  };

  function clearSearchResult() {
    core.clearSearchResults();
    setSearchValue('');
    setSearchStatus('SEARCH_NOT_INITIATED');
    setReplaceValue('');
    setReplaceBtnDisabled(true);
    setReplaceAllBtnDisabled(true);
  }

  const caseSensitiveSearchOptionOnChange = useCallback(
    function caseSensitiveSearchOptionOnChangeCallback(event) {
      const isChecked = event.target.checked;
      setCaseSensitive(isChecked);
      setSearchStatus('SEARCH_IN_PROGRESS');
    }, [],
  );

  const wholeWordSearchOptionOnChange = useCallback(
    function wholeWordSearchOptionOnChangeCallback(event) {
      const isChecked = event.target.checked;
      setWholeWord(isChecked);
      setSearchStatus('SEARCH_IN_PROGRESS');
    }, [],
  );

  const wildcardOptionOnChange = useCallback(
    function wildcardOptionOnChangeCallback(event) {
      const isChecked = event.target.checked;
      setWildcard(isChecked);
    }, [],
  );

  const nextButtonOnClick = useCallback(
    function nextButtonOnClickCallback() {
      if (selectNextResult) {
        selectNextResult(searchResults, activeResultIndex);
      }
    },
    [selectNextResult, searchResults, activeResultIndex],
  );

  const previousButtonOnClick = useCallback(
    function previousButtonOnClickCallback() {
      if (selectPreviousResult) {
        selectPreviousResult(searchResults, activeResultIndex);
      }
    },
    [selectPreviousResult, searchResults, activeResultIndex],
  );

  const toggleReplaceInput = () => {
    setisReplaceInputActive(!isReplaceInputActive);
  };

  const onSearchOptionsButtonKeyDown = useCallback((event) => {
    if (event.key === 'Enter' || event.code === 'Space') {
      setSearchOptionsFlyoutKeyboardTriggered(true);
    }
  }, []);

  const onSearchOptionsButtonMouseUp = useCallback(() => {
    setSearchOptionsFlyoutKeyboardTriggered(false);
  }, []);

  const retriggerSearch = () => {
    if (isOfficeEditorMode()) {
      search(searchParamsRef.current.searchValue);
      return;
    }

    if (isSpreadsheetEditorMode()) {
      // Ask the owner of the spreadsheet results to search again. Clearing and restoring searchValue used to
      // trigger that through a re-render, but React 18+ batches both updates so the value never changes.
      // Read through the ref (rather than close over the prop) because searchAndReplaceAll/searchAndReplaceOne
      // are memoized with deps that don't include refreshSpreadsheetSearch, so a stale closure would call an
      // old refresh function captured with stale search options. The refreshed results themselves land later
      // (debounced), so disable the replace buttons here using the already-updated core results, rather than
      // waiting on that debounce to resolve.
      searchParamsRef.current.refreshSpreadsheetSearch?.();
      const shouldEnableReplaceButtons = core.getPageSearchResults()?.length > 0;
      setReplaceBtnDisabled(!shouldEnableReplaceButtons);
      setReplaceAllBtnDisabled(!shouldEnableReplaceButtons);
    }
  };

  const searchAndReplaceAll = useCallback(
    async function searchAndReplaceAllCallback() {
      if (isReplaceAllBtnDisabled && nextResultValue) {
        return;
      }

      setShowReplaceSpinner(true);
      const results = core.getPageSearchResults();
      const documentViewer = core.getDocumentViewer();
      await documentViewer.replace(results, replaceValue);
      retriggerSearch();
      setShowReplaceSpinner(false);
    },
    [replaceValue, isReplaceAllBtnDisabled, nextResultValue]
  );

  const searchAndReplaceOne = useCallback(
    async function searchAndReplaceOneCallback() {
      if (isReplaceBtnDisabled && nextResultValue) {
        return;
      }

      setShowReplaceSpinner(true);
      const activeSearchResult = core.getActiveSearchResult();
      const documentViewer = core.getDocumentViewer();
      await documentViewer.replace([activeSearchResult], replaceValue);
      retriggerSearch();
      setShowReplaceSpinner(false);
    },
    [replaceValue, nextResultValue, isReplaceBtnDisabled]
  );

  const replaceAllConfirmationWarning = () => {
    const title = t('option.searchPanel.replaceText');
    const message = t('option.searchPanel.confirmMessageReplaceAll');
    const confirmationWarning = {
      message,
      title,
      confirmBtnText: t('option.searchPanel.confirm'),
      onConfirm: () => {
        searchAndReplaceAll();
      },
    };
    dispatch(actions.showWarningMessage(confirmationWarning));
  };

  const replaceOneConfirmationWarning = () => {
    const title = t('option.searchPanel.replaceText');
    const message = t('option.searchPanel.confirmMessageReplaceOne');
    const confirmationWarning = {
      message,
      title,
      confirmBtnText: t('option.searchPanel.confirm'),
      onConfirm: () => {
        searchAndReplaceOne();
      },
    };
    dispatch(actions.showWarningMessage(confirmationWarning));
  };

  if (isSearchOverlayDisabled) {
    return null;
  }
  const numberOfResultsFound = searchResults ? searchResults.length : 0;

  const isSearchDoneAndNotProcessingResults = searchStatus === 'SEARCH_DONE' && !isProcessingSearchResults;
  const showSpinner = (!isSearchDoneAndNotProcessingResults || isSearchInProgress) ? <Spinner /> : null;
  const shouldShowReplaceToggleButton = !isSearchAndReplaceDisabled && isReplacementRegexValid;
  const shouldShowReplaceInput = shouldShowReplaceToggleButton && isReplaceInputActive;
  const shouldShowDotOnFilterButton = isCaseSensitive || isWholeWord || isWildcard;

  return (
    <div className="SearchOverlay">
      <div className="search-input-row">
        <div className='input-container'>
          <Icon glyph="icon-header-search" />
          <input
            className='search-panel-input'
            ref={searchTextInputRef}
            type="text"
            autoComplete="off"
            onChange={textInputOnChange}
            value={searchValue}
            aria-label={t('message.searchDocumentPlaceholder')}
            id="SearchPanel__input"
            tabIndex={isPanelOpen ? 0 : -1}
          />
          {(searchValue !== undefined) && searchValue.length > 0 && (
            <Button
              className="clearSearch-button"
              img="icon-close"
              onClick={clearSearchResult}
              title={t('message.clearSearchResults')}
              ariaLabel={t('message.clearSearchResults')}
              onClickAnnouncement={t('message.searchResultsCleared')}
            />
          )}
        </div>
        <div className="search-option-buttons">
          <ToggleElementButton
            dataElement="searchOptionsButton"
            title={t('option.searchPanel.filter')}
            ariaLabel={t('option.searchPanel.filter')}
            tabIndex={isPanelOpen ? 0 : -1}
            img={shouldShowDotOnFilterButton ? 'ic-filter-with-dot' : 'ic-filter-alt'}
            className={'search-options-button'}
            toggleElement={DataElements.SEARCH_OPTIONS_FLYOUT}
            onKeyDownHandler={onSearchOptionsButtonKeyDown}
            onMouseUp={onSearchOptionsButtonMouseUp}
          />
          {
            shouldShowReplaceToggleButton ?
              <Button
                onClick={toggleReplaceInput}
                title={t('option.searchPanel.replaceOptions')}
                ariaLabel={t('option.searchPanel.replaceOptions')}
                tabIndex={isPanelOpen ? 0 : -1}
                img='ic_replace'
                className={'search-options-button'}
                isActive={isReplaceInputActive}
              /> : null
          }
        </div>
      </div>
      {shouldShowReplaceInput && (
        <div data-element={DataElements.SEARCH_PANEL_REPLACE_CONTAINER} className="replace-options">
          <div className="input-container with-replace-icon">
            <Icon
              disabled={false}
              glyph={'ic_replace'}
              className={'replace-icon'}
            />
            <input type={'text'}
              aria-label={t('option.searchPanel.replace')}
              onChange={replaceTextInputOnChange}
              value={replaceValue}
            />
          </div>
          <div className='replace-buttons'>
            {(showReplaceSpinner) ? <Spinner width={'25px'} height={'25px'} /> : null}
            <Button
              onClick={replaceAllConfirmationWarning}
              title={t('option.searchPanel.replaceAll')}
              ariaLabel={t('option.searchPanel.replaceAll')}
              className={'btn-replace-all'}
              disabled={isReplaceAllBtnDisabled}
            >{t('option.searchPanel.replaceAll')}</Button>

            <Button
              onClick={replaceOneConfirmationWarning}
              title={t('option.searchPanel.replace')}
              ariaLabel={t('option.searchPanel.replace')}
              className={'btn-replace'}
              disabled={isReplaceBtnDisabled || !nextResultValue || !core.getActiveSearchResult()}
            >{t('option.searchPanel.replace')}</Button>
          </div>
        </div>
      )}
      <SearchOptionsFlyout
        isCaseSensitive={isCaseSensitive}
        isWholeWord={isWholeWord}
        isWildcard={isWildcard}
        isPanelOpen={isPanelOpen}
        isKeyboardTriggered={isSearchOptionsFlyoutKeyboardTriggered}
        onCaseSensitiveSearchOptionChange={caseSensitiveSearchOptionOnChange}
        wholeWordSearchOptionOnChange={wholeWordSearchOptionOnChange}
        wildcardOptionOnChange={wildcardOptionOnChange}
      />
      <div className="divider" />
      <div className="footer">
        {searchStatus === 'SEARCH_NOT_INITIATED' || '' ? null : showSpinner}
        <p className="no-margin" aria-live="assertive">{isSearchDoneAndNotProcessingResults && !isSearchInProgress ? `${numberOfResultsFound} ${t('message.numResultsFound')}` : undefined}</p>
        {numberOfResultsFound > 0 && (
          <div className="buttons">
            <button className="button" onClick={previousButtonOnClick} title={t('action.prevResult')} aria-label={t('action.prevResult')}>
              <Icon className="arrow" glyph={startChevronIcon} />
            </button>
            <button className="button" onClick={nextButtonOnClick} title={t('action.nextResult')} aria-label={t('action.nextResult')}>
              <Icon className="arrow" glyph={endChevronIcon} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

SearchOverlay.propTypes = propTypes;

export default SearchOverlay;
