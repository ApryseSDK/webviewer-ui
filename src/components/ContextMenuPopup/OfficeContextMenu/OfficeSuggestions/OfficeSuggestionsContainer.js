import React, { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { useSelector, useDispatch } from 'react-redux';
import OfficeSuggestions from './OfficeSuggestions';
import actions from 'actions';
import selectors from 'selectors';
import useCore from 'hooks/useCore';
import DataElements from 'constants/dataElement';

const OfficeSuggestionsContainer = ({
  spellingErrorId,
  misspelledWord,
}) => {
  const { core } = useCore();
  const dispatch = useDispatch();
  const officeEditor = core.getOfficeEditor();
  const spellCheckManager = officeEditor?.getSpellCheckManager();
  const hasSpellingError = !!misspelledWord;

  const [suggestions, setSuggestions] = useState(null);

  const isSpellCheckSuggestionsDisabled = useSelector(
    (state) => selectors.isElementDisabled(state, DataElements.OFFICE_EDITOR_SPELL_CHECK_SUGGESTIONS),
  );

  const canShowSuggestions = !isSpellCheckSuggestionsDisabled &&
  hasSpellingError &&
  !!spellCheckManager?.isSpellCheckEnabled();
  // A misspelling outside the part being edited, such as a header one while editing the body, can't be corrected
  // until the user switches to that part, so its suggestions are shown disabled, as Add Comment is outside the body.
  const isApplyDisabled = canShowSuggestions && !spellCheckManager.canApplySuggestion(spellingErrorId);
  const isLoadingSuggestions = suggestions === null;

  const getSpellCheckSuggestions = async () => {
    const suggestions = await spellCheckManager.suggest(misspelledWord);
    return suggestions;
  };

  const replaceSpellingError = async (suggestion) => {
    try {
      await spellCheckManager.applySuggestion(spellingErrorId, suggestion);
    } catch (e) {
      console.warn('Failed to apply spell check suggestion', e);
    }
  };

  useEffect(() => {
    setSuggestions(null);
    if (!canShowSuggestions) {
      return;
    }
    // Ignore results from a previous right-click that resolve after the menu has moved to another word
    let isCancelled = false;
    const loadSuggestions = async () => {
      const newSuggestions = await getSpellCheckSuggestions();
      if (!isCancelled) {
        setSuggestions(newSuggestions ?? []);
      }
    };
    loadSuggestions().catch((e) => {
      console.warn('Failed to load spell check suggestions', e);
    });
    return () => {
      isCancelled = true;
    };
  }, [spellingErrorId, misspelledWord, canShowSuggestions]);

  const handleSuggestionClick = async (suggestion) => {
    dispatch(actions.closeElement(DataElements.CONTEXT_MENU_POPUP));
    await replaceSpellingError(suggestion);
    officeEditor.focusContent();
  };

  if (!canShowSuggestions || isLoadingSuggestions) {
    return null;
  }

  return (
    <OfficeSuggestions
      suggestions={suggestions}
      handleSuggestionClick={handleSuggestionClick}
      disabled={isApplyDisabled}
    />
  );
};

OfficeSuggestionsContainer.propTypes = {
  spellingErrorId: PropTypes.number,
  misspelledWord: PropTypes.string,
};

export default OfficeSuggestionsContainer;
