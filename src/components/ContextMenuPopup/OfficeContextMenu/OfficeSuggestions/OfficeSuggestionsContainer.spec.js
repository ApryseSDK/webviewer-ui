import React from 'react';
import i18next from 'i18next';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { render, screen, act, fireEvent, waitFor } from '@testing-library/react';
import useCore from 'hooks/useCore';
import DataElements from 'constants/dataElement';
import actions from 'actions';
import OfficeSuggestionsContainer from './OfficeSuggestionsContainer';

jest.mock('hooks/useCore');

jest.mock('actions', () => ({
  __esModule: true,
  default: {
    closeElement: jest.fn((element) => ({ type: 'CLOSE_ELEMENT', payload: element })),
  },
}));

const createSpellCheckManagerMock = (overrides = {}) => ({
  isSpellCheckEnabled: jest.fn(() => true),
  canApplySuggestion: jest.fn(() => true),
  suggest: jest.fn().mockResolvedValue([]),
  applySuggestion: jest.fn().mockResolvedValue(undefined),
  ...overrides,
});

const createState = ({ disabledElements = {} } = {}) => ({
  viewer: {
    disabledElements,
  },
});

const createSpellingError = (id) => ({ spellingErrorId: id, misspelledWord: `misspelling${id}` });

const renderWithState = async (state, props = {}) => {
  const store = configureStore({ reducer: () => state });
  const { container } = render(
    <Provider store={store}>
      <OfficeSuggestionsContainer {...props} />
    </Provider>,
  );
  await act(async () => {});
  return { container };
};

const getSuggestionsSection = (container) => container.querySelector(
  `[data-element="${DataElements.OFFICE_EDITOR_SPELL_CHECK_SUGGESTIONS}"]`,
);

describe('OfficeSuggestionsContainer', () => {
  const setSpellCheckManager = (overrides = {}) => {
    const spellCheckManager = createSpellCheckManagerMock(overrides);
    const officeEditor = {
      getSpellCheckManager: jest.fn(() => spellCheckManager),
      focusContent: jest.fn(),
    };
    useCore.mockReturnValue({ core: { getOfficeEditor: () => officeEditor } });
    return { spellCheckManager, officeEditor };
  };

  beforeEach(() => {
    setSpellCheckManager();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should render the suggestions section for the misspelled word under the cursor', async () => {
    const { container } = await renderWithState(createState(), createSpellingError(1));

    expect(await screen.findByText(i18next.t('officeEditor.spellCheck.noSuggestions'))).toBeInTheDocument();
    expect(getSuggestionsSection(container)).not.toBeNull();
  });

  it('should not render suggestions when spell check is disabled', async () => {
    setSpellCheckManager({ isSpellCheckEnabled: jest.fn(() => false) });

    const { container } = await renderWithState(createState(), createSpellingError(1));

    expect(getSuggestionsSection(container)).toBeNull();
  });

  it('should show the suggestions disabled for a misspelling outside the part of the document being edited', async () => {
    const { spellCheckManager } = setSpellCheckManager({
      canApplySuggestion: jest.fn(() => false),
      suggest: jest.fn().mockResolvedValue(['world']),
    });

    await renderWithState(createState(), createSpellingError(1));
    const suggestion = await screen.findByRole('button', { name: 'world' });
    fireEvent.click(suggestion);

    expect(suggestion).toBeDisabled();
    expect(spellCheckManager.applySuggestion).not.toHaveBeenCalled();
    expect(actions.closeElement).not.toHaveBeenCalled();
  });

  it('should not render suggestions when the right-click was not on a misspelling', async () => {
    const { container } = await renderWithState(createState(), { spellingErrorId: null, misspelledWord: null });

    expect(getSuggestionsSection(container)).toBeNull();
  });

  it('should hide suggestions when officeEditorSpellCheckSuggestions is disabled via the API', async () => {
    const state = createState({
      disabledElements: { [DataElements.OFFICE_EDITOR_SPELL_CHECK_SUGGESTIONS]: { disabled: true } },
    });

    const { container } = await renderWithState(state, createSpellingError(1));

    expect(getSuggestionsSection(container)).toBeNull();
  });

  describe('applying a suggestion', () => {
    let warn;

    const clickSuggestion = async (overrides = {}) => {
      const mocks = setSpellCheckManager({ suggest: jest.fn().mockResolvedValue(['world']), ...overrides });
      await renderWithState(createState(), createSpellingError(7));
      fireEvent.click(await screen.findByText('world'));
      return mocks;
    };

    afterEach(() => {
      warn?.mockRestore();
    });

    it('should apply the clicked suggestion to the spelling error, close the popup and refocus the editor', async () => {
      const { spellCheckManager, officeEditor } = await clickSuggestion();

      await waitFor(() => expect(officeEditor.focusContent).toHaveBeenCalled());
      expect(spellCheckManager.applySuggestion).toHaveBeenCalledWith(7, 'world');
      expect(actions.closeElement).toHaveBeenCalledWith(DataElements.CONTEXT_MENU_POPUP);
    });

    it('should warn and still refocus the editor when applying the suggestion fails', async () => {
      warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      const { officeEditor } = await clickSuggestion({ applySuggestion: jest.fn().mockRejectedValue(new Error('stale')) });

      await waitFor(() => expect(officeEditor.focusContent).toHaveBeenCalled());
      expect(warn).toHaveBeenCalledWith(expect.any(String), expect.any(Error));
    });
  });
});
