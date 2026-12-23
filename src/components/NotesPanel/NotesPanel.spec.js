/* eslint-disable no-unsanitized/property */
import React from 'react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { render, screen } from '@testing-library/react';
import NotesPanel from './NotesPanel';
import NotesPanelContainer from './NotesPanelContainer';
import core from 'core';
import selectors from 'selectors';
import userEvent from '@testing-library/user-event';
import { getExtendedSortStrategies } from 'src/constants/sortStrategies';
import onAnnotationNumberingUpdated from 'src/event-listeners/onAnnotationNumberingUpdated';
import {
  SpreadsheetEditorEditMode,
  SPREADSHEET_ROW_KEY,
  SPREADSHEET_COLUMN_KEY,
  SPREADSHEET_SHEET_INDEX_KEY,
  SPREADSHEET_SHEET_NAME_KEY,
  SPREADSHEET_THREAD_ID_KEY,
} from 'constants/spreadsheetEditor';
import DataElements from 'constants/dataElement';

jest.mock('components/MultiSelectControls', () => {
  const MockMultiSelectControls = () => <div data-testid="multi-select-controls" />;
  MockMultiSelectControls.displayName = 'MockMultiSelectControls';
  return {
    __esModule: true,
    default: MockMultiSelectControls,
  };
});


function noop() {
  // Comment needed to suppress SonarCloud code smell.
}

const DEFAULT_NOTES_PANEL_WIDTH = 293;

const initialState = {
  viewer: {
    activeDocumentViewerKey: 1,
    customElementOverrides: {},
    isNotesPanelMultiSelectEnabled: true,
    disabledElements: {},
    openElements: {
      notesPanel: true
    },
    panelWidths: {
      notesPanel: DEFAULT_NOTES_PANEL_WIDTH
    },
    pageLabels: {
      1: [],
      2: ['1'],
    },
    flyoutMap: {
      'noteStateFlyout': {}
    },
    colorMap: {},
    sortStrategy: 'position',
    annotationFilters: {
      isDocumentFilterActive: false,
      includeReplies: true,
      authorFilter: [],
      colorFilter: [],
      typeFilter: [],
      statusFilter: []
    },
    modularHeadersHeight: {
      topHeaders: 49,
      bottomHeaders: 45,
    },
  },
  officeEditor: {},
  featureFlags: {},
  spreadsheetEditor: {
    editMode: 'viewOnly',
    activeCellRange: '',
    cellProperties: {
      topLeftRow: null,
      topLeftColumn: null,
      isSingleCell: false,
    },
  },
};

const store = configureStore({ reducer: () => initialState });

jest.mock('dayjs', () => {
  const actual = jest.requireActual('dayjs');
  const formatMock = jest.fn().mockReturnValue('MOCK_DATE');
  const localeMock = jest.fn().mockReturnThis();
  const chainInstance = { locale: localeMock, format: formatMock };

  const callable = (..._arg) => chainInstance;

  Object.assign(callable, actual);

  return {
    __esModule: true,
    default: callable,
  };
});


describe('NotesPanel', () => {
  beforeEach(() => {
    core.canModify = () => true;
    core.canModifyContents = () => true;
    core.getDocumentViewer = () => ({
      addEventListener: noop,
      removeEventListener: noop,
      getAnnotationHistoryManager: noop,
      getMeasurementManager: noop,
      getContentEditManager: noop,
      getAccessibleReadingOrderManager: noop,
      getSpreadsheetEditorManager: noop,
      getDocument: noop,
      getPageCount: () => 2,
      getAnnotationManager: () => {
        return {
          getEditBoxManager: () => ({
            getEditor: () => null,
          }),
          getFormFieldCreationManager: () => ({ isInFormFieldCreationMode: () => false }),
          addEventListener: noop,
          getSelectedAnnotations: () => [],
          getAnnotationsList: () => [],
          removeEventListener: noop,
          canModify: () => true,
          canModifyContents: noop,
          getGroupAnnotations: () => [],
          getDisplayAuthor: () => 'Guest',
          getNumberOfGroups: () => 0,
        };
      },
      getDisplayModeManager: () => {
        return {
          getDisplayMode: () => {
            return {
              getVisiblePages: () => [],
              isContinuous: () => true,
            };
          },
        };
      }
    });
    core.getIsReadOnly = () => false;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('UI Tests', () => {
    const renderNotesPanel = ({
      isReadOnly = false,
      isMultiSelectMode = true,
    } = {}) => {
      const store = configureStore({
        reducer: () => ({
          ...initialState,
          viewer: {
            ...initialState.viewer,
            isReadOnly,
          },
        }),
      });

      return render(
        <Provider store={store}>
          <NotesPanel
            notes={[]}
            selectedNoteIds={{}}
            setSelectedNoteIds={jest.fn()}
            isMultiSelectMode={isMultiSelectMode}
            setMultiSelectMode={jest.fn()}
            multiSelectedMap={{}}
            setMultiSelectedMap={jest.fn()}
          />
        </Provider>
      );
    };

    it('does not crash when annotationSelected fires with an empty or missing payload', () => {
      const originalAddEventListener = core.addEventListener;
      const originalRemoveEventListener = core.removeEventListener;
      let capturedHandler;
      core.addEventListener = jest.fn((event, handler) => {
        if (event === 'annotationSelected') {
          capturedHandler = handler;
        }
        return originalAddEventListener.call(core, event, handler);
      });
      core.removeEventListener = jest.fn((event, handler) => originalRemoveEventListener.call(core, event, handler));

      try {
        renderNotesPanel();
        expect(capturedHandler).toBeInstanceOf(Function);
        expect(() => capturedHandler([], 'selected')).not.toThrow();
        expect(() => capturedHandler(undefined, 'selected')).not.toThrow();
      } finally {
        core.addEventListener = originalAddEventListener;
        core.removeEventListener = originalRemoveEventListener;
      }
    });

    it('NotesPanel should render default header and empty content', () => {
      render(
        <Provider store={store}>
          <NotesPanelContainer/>
        </Provider>
      );

      const defaultEmptyContentMessage = 'Start making annotations to leave a comment.';

      screen.getByLabelText('Search comments');
      screen.getByText('Sort:');
      screen.getByText('Comments (0)');
      screen.getByText(defaultEmptyContentMessage);
    });

    it('NotesPanel should render default header and custom empty content', () => {
      const message = 'Custom empty panel message.';

      initialState.viewer.notesPanelCustomEmptyPanel = {
        // eslint-disable-next-line custom/no-hex-colors
        icon: '<svg width="75" height="62" viewBox="0 0 75 62" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M18.8558 32.4497C18.8558 30.6273 18.8558 28.8136 18.8558 26.9912C18.8558 24.0944 18.8558 21.189 18.8558 18.2922C18.8558 17.6217 18.8558 16.9598 18.8558 16.2893C17.9632 17.1489 17.0705 18.0085 16.1779 18.8681C18.0792 18.8681 19.9895 18.8681 21.8909 18.8681C24.908 18.8681 27.9341 18.8681 30.9513 18.8681C31.6476 18.8681 32.3438 18.8681 33.0401 18.8681C34.4416 18.8681 35.7806 17.6819 35.7181 16.2893C35.6556 14.8882 34.5398 13.7105 33.0401 13.7105C31.1388 13.7105 29.2285 13.7105 27.3271 13.7105C24.3099 13.7105 21.2839 13.7105 18.2667 13.7105C17.5704 13.7105 16.8741 13.7105 16.1779 13.7105C14.7318 13.7105 13.4999 14.8882 13.4999 16.2893C13.4999 18.1116 13.4999 19.9254 13.4999 21.7477C13.4999 24.6446 13.4999 27.55 13.4999 30.4468C13.4999 31.1173 13.4999 31.7792 13.4999 32.4497C13.4999 33.7992 14.7318 35.0886 16.1779 35.0284C17.6329 34.9683 18.8558 33.8938 18.8558 32.4497Z" fill="#CFD4DA"/><path d="M55.5805 28.9452C55.5805 30.7675 55.5805 32.5812 55.5805 34.4035C55.5805 37.3004 55.5805 40.2058 55.5805 43.1026C55.5805 43.7731 55.5805 44.4349 55.5805 45.1054C56.4742 44.2458 57.3679 43.3862 58.2616 42.5267C56.3581 42.5267 54.4456 42.5267 52.542 42.5267C49.5213 42.5267 46.4917 42.5267 43.471 42.5267C42.7739 42.5267 42.0769 42.5267 41.3798 42.5267C39.9767 42.5267 38.6361 43.7129 38.6987 45.1054C38.7613 46.5065 39.8784 47.6842 41.3798 47.6842C43.2833 47.6842 45.1958 47.6842 47.0994 47.6842C50.1201 47.6842 53.1497 47.6842 56.1704 47.6842C56.8675 47.6842 57.5645 47.6842 58.2616 47.6842C59.7094 47.6842 60.9427 46.5065 60.9427 45.1054C60.9427 43.2831 60.9427 41.4694 60.9427 39.647C60.9427 36.7502 60.9427 33.8448 60.9427 30.948C60.9427 30.2775 60.9427 29.6156 60.9427 28.9452C60.9427 27.5956 59.7094 26.3062 58.2616 26.3664C56.8049 26.4266 55.5805 27.5011 55.5805 28.9452Z" fill="#CFD4DA"/><path d="M67.5 0.711227H7.5C3.36375 0.711227 0 3.95039 0 7.93345V54.1557C0 58.1387 3.36375 61.3779 7.5 61.3779H67.5C71.6362 61.3779 75 58.1387 75 54.1557L75 7.93345C75 3.95039 71.6362 0.711227 67.5 0.711227ZM7.5 54.1557V7.93345H67.5L67.5075 54.1557H7.5Z" fill="#CFD4DA"/></svg>',
        message: message
      };

      render(
        <Provider store={store}>
          <NotesPanelContainer/>
        </Provider>
      );

      screen.getByLabelText('Search comments');
      screen.getByText('Sort:');
      screen.getByText('Comments (0)');
      screen.getByText(message);
    });

    it('NotesPanel should render default header and custom render callback', () => {
      const message = 'Custom empty content goes here!';
      initialState.viewer.notesPanelCustomEmptyPanel = {
        render: () => {
          const div = document.createElement('div');
          const header = document.createElement('h2');
          header.innerHTML = message;
          div.appendChild(header);
          return div;
        }
      };

      render(
        <Provider store={store}>
          <NotesPanelContainer/>
        </Provider>
      );

      screen.getByLabelText('Search comments');
      screen.getByText('Sort:');
      screen.getByText('Comments (0)');
      screen.getByText(message);
    });

    it('setCustomEmptyPanel should ignore other properties if render callback is provided', () => {
      const thisMessageShouldRender = 'Custom empty content goes here!';
      const thisMessageShouldNotRender = 'NOT RENDERING';

      initialState.viewer.notesPanelCustomEmptyPanel = {
        message: thisMessageShouldNotRender,
        render: () => {
          const div = document.createElement('div');
          const header = document.createElement('h2');
          header.innerHTML = thisMessageShouldRender;
          div.appendChild(header);
          return div;
        }
      };

      render(
        <Provider store={store}>
          <NotesPanelContainer/>
        </Provider>
      );

      screen.getByText(thisMessageShouldRender);
      expect(screen.queryByText(thisMessageShouldNotRender)).toBeNull();
    });

    it('NotesPanel MultiSelect should select annotations with current viewer key', async () => {

      const newStore = configureStore({ reducer: () => initialState });
      const mockAnnot = new window.Core.Annotations.StickyAnnotation();
      const mockSelectAnnotations = jest.fn();
      core.selectAnnotations = mockSelectAnnotations;
      core.getGroupAnnotations = () => [mockAnnot];
      jest.spyOn(selectors, 'getUnreadAnnotationIdSet').mockReturnValue(new Set());

      render(
        <Provider store={newStore}>
          <NotesPanel
            notes={[mockAnnot]}
            selectedNoteIds={{}}
            setSelectedNoteIds={jest.fn()}
            isMultiSelectMode={true}
            searchInput={''}
            setMultiSelectMode={jest.fn()}
            multiSelectedMap={{}}
            setMultiSelectedMap={jest.fn()}
          />
        </Provider>
      );

      const checkbox = screen.getByRole('checkbox');
      await userEvent.click(checkbox);

      expect(mockSelectAnnotations).toHaveBeenCalledWith([mockAnnot], initialState.viewer.activeDocumentViewerKey);
    });

    it('NotesPanel should call sort stratgies with current viewer key', () => {
      const mockGetSortedNotes = jest.fn(() => []);
      const mockShouldRenderSeparator = jest.fn();
      const mockGetSeparatorContent = jest.fn();

      const sortStrategies = getExtendedSortStrategies();
      sortStrategies.position.getSortedNotes = mockGetSortedNotes;
      sortStrategies.position.shouldRenderSeparator = mockShouldRenderSeparator;
      sortStrategies.position.getSeparatorContent = mockGetSeparatorContent;

      const testInitialState = {
        ...initialState,
        viewer: {
          ...initialState.viewer,
          activeDocumentViewerKey: 2,
        },
      };

      jest.spyOn(selectors, 'getActiveDocumentViewerKey').mockReturnValue(2);
      jest.spyOn(selectors, 'getNotesInLeftPanel').mockReturnValue([]);

      render(
        <Provider store={configureStore({ reducer: () => testInitialState })}>
          <NotesPanelContainer/>
        </Provider>
      );

      expect(mockGetSortedNotes).toHaveBeenCalledWith([], expect.objectContaining({
        pageLabels: [],
        t: expect.any(Function),
        documentViewerKey: 2,
      }));
    });

    const createSearchableNote = ({
      id,
      dateCreated,
      content,
      associatedNumber,
    }) => {
      const note = new window.Core.Annotations.StickyAnnotation();
      note.Id = id;
      note.Author = 'Guest';
      note.DateCreated = dateCreated;
      note.getContents = () => content;
      note.getReplies = () => [];
      note.getAssociatedNumber = () => associatedNumber;
      note.getCustomData = (key) => {
        if (key === 'trn-associated-number') {
          return associatedNumber;
        }

        return '';
      };

      return note;
    };

    it('should respect annotation numbering state set before NotesPanel mount', () => {
      const noteWithPartialMatch = createSearchableNote({
        id: 'note-112',
        dateCreated: 1,
        content: 'Partial number 12 in content',
        associatedNumber: 112,
      });
      const noteWithExactMatch = createSearchableNote({
        id: 'note-12',
        dateCreated: 2,
        content: 'Exact number 12 in content',
        associatedNumber: 12,
      });

      const reducer = (state = {
        ...initialState,
        viewer: {
          ...initialState.viewer,
          isAnnotationNumberingEnabled: false,
          sortStrategy: 'createdDate',
        },
      }, action) => {
        if (action.type === 'SET_ANNOTATION_NUMBERING') {
          return {
            ...state,
            viewer: {
              ...state.viewer,
              isAnnotationNumberingEnabled: action.payload.isAnnotationNumberingEnabled,
            },
          };
        }

        return state;
      };

      const testStore = configureStore({ reducer });

      const listener = onAnnotationNumberingUpdated(testStore.dispatch);
      listener(true);

      expect(testStore.getState().viewer.isAnnotationNumberingEnabled).toBe(true);

      render(
        <Provider store={testStore}>
          <NotesPanel
            notes={[noteWithPartialMatch, noteWithExactMatch]}
            selectedNoteIds={{}}
            setSelectedNoteIds={jest.fn()}
            searchInput={'12'}
            setSearchInput={jest.fn()}
            isMultiSelectMode={false}
            setMultiSelectMode={jest.fn()}
            multiSelectedMap={{}}
            setMultiSelectedMap={jest.fn()}
          />
        </Provider>
      );

      const noteItems = screen.getAllByRole('listitem');
      expect(noteItems[0]).toHaveTextContent('Exact number 12 in content');
      expect(noteItems[1]).toHaveTextContent('Partial number 12 in content');
    });

    it('should not prioritize matching annotation number when numbering is disabled', () => {
      const noteWithEarlierDate = createSearchableNote({
        id: 'note-112',
        dateCreated: 1,
        content: 'First note contains 12',
        associatedNumber: 112,
      });
      const noteWithMatchingNumber = createSearchableNote({
        id: 'note-12',
        dateCreated: 2,
        content: 'Second note contains 12',
        associatedNumber: 12,
      });

      const testInitialState = {
        ...initialState,
        viewer: {
          ...initialState.viewer,
          isAnnotationNumberingEnabled: false,
          sortStrategy: 'createdDate',
        },
      };

      render(
        <Provider store={configureStore({ reducer: () => testInitialState })}>
          <NotesPanel
            notes={[noteWithEarlierDate, noteWithMatchingNumber]}
            selectedNoteIds={{}}
            setSelectedNoteIds={jest.fn()}
            searchInput={'12'}
            setSearchInput={jest.fn()}
            isMultiSelectMode={false}
            setMultiSelectMode={jest.fn()}
            multiSelectedMap={{}}
            setMultiSelectedMap={jest.fn()}
          />
        </Provider>
      );

      const noteItems = screen.getAllByRole('listitem');
      expect(noteItems[0]).toHaveTextContent('First note contains 12');
      expect(noteItems[1]).toHaveTextContent('Second note contains 12');
    });

    it('should not prioritize notes when search input is non-numeric', () => {
      const noteWithEarlierDate = createSearchableNote({
        id: 'note-112',
        dateCreated: 1,
        content: 'First note contains abc',
        associatedNumber: 112,
      });
      const noteWithMatchingNumber = createSearchableNote({
        id: 'note-12',
        dateCreated: 2,
        content: 'Second note contains abc',
        associatedNumber: 12,
      });

      const testInitialState = {
        ...initialState,
        viewer: {
          ...initialState.viewer,
          isAnnotationNumberingEnabled: true,
          sortStrategy: 'createdDate',
        },
      };

      render(
        <Provider store={configureStore({ reducer: () => testInitialState })}>
          <NotesPanel
            notes={[noteWithEarlierDate, noteWithMatchingNumber]}
            selectedNoteIds={{}}
            setSelectedNoteIds={jest.fn()}
            searchInput={'abc'}
            setSearchInput={jest.fn()}
            isMultiSelectMode={false}
            setMultiSelectMode={jest.fn()}
            multiSelectedMap={{}}
            setMultiSelectedMap={jest.fn()}
          />
        </Provider>
      );

      const noteItems = screen.getAllByRole('listitem');
      expect(noteItems[0]).toHaveTextContent('First note contains abc');
      expect(noteItems[1]).toHaveTextContent('Second note contains abc');
    });

    it('should not treat empty associated number as a match for numeric searches', () => {
      const noteWithAssociatedNumber = createSearchableNote({
        id: 'note-5',
        dateCreated: 1,
        content: 'First note contains 0',
        associatedNumber: 5,
      });
      const noteWithEmptyAssociatedNumber = createSearchableNote({
        id: 'note-empty',
        dateCreated: 2,
        content: 'Second note contains 0',
        associatedNumber: '',
      });

      const testInitialState = {
        ...initialState,
        viewer: {
          ...initialState.viewer,
          isAnnotationNumberingEnabled: true,
          sortStrategy: 'createdDate',
        },
      };

      render(
        <Provider store={configureStore({ reducer: () => testInitialState })}>
          <NotesPanel
            notes={[noteWithAssociatedNumber, noteWithEmptyAssociatedNumber]}
            selectedNoteIds={{}}
            setSelectedNoteIds={jest.fn()}
            searchInput={'0'}
            setSearchInput={jest.fn()}
            isMultiSelectMode={false}
            setMultiSelectMode={jest.fn()}
            multiSelectedMap={{}}
            setMultiSelectedMap={jest.fn()}
          />
        </Provider>
      );

      const noteItems = screen.getAllByRole('listitem');
      expect(noteItems[0]).toHaveTextContent('First note contains 0');
      expect(noteItems[1]).toHaveTextContent('Second note contains 0');
    });

    it('should prioritize notes with matching annotation number when searching a number and numbering is enabled', () => {
      const noteWithPartialMatch = new window.Core.Annotations.StickyAnnotation();
      noteWithPartialMatch.Id = 'partial-number-note';
      noteWithPartialMatch.Author = 'Guest';
      noteWithPartialMatch.DateCreated = 1;
      noteWithPartialMatch.getContents = () => 'Contains 12 in body';
      noteWithPartialMatch.getReplies = () => [];
      noteWithPartialMatch.getAssociatedNumber = () => 112;
      noteWithPartialMatch.getCustomData = (key) => {
        if (key === 'trn-associated-number') {
          return 112;
        }
        return '';
      };

      const noteWithExactMatch = new window.Core.Annotations.StickyAnnotation();
      noteWithExactMatch.Id = 'exact-number-note';
      noteWithExactMatch.Author = 'Guest';
      noteWithExactMatch.DateCreated = 2;
      noteWithExactMatch.getContents = () => 'Contains 12 in body';
      noteWithExactMatch.getReplies = () => [];
      noteWithExactMatch.getAssociatedNumber = () => 12;
      noteWithExactMatch.getCustomData = (key) => {
        if (key === 'trn-associated-number') {
          return 12;
        }
        return '';
      };

      const testInitialState = {
        ...initialState,
        viewer: {
          ...initialState.viewer,
          isAnnotationNumberingEnabled: true,
          sortStrategy: 'createdDate',
        },
      };

      render(
        <Provider store={configureStore({ reducer: () => testInitialState })}>
          <NotesPanel
            notes={[noteWithPartialMatch, noteWithExactMatch]}
            selectedNoteIds={{}}
            setSelectedNoteIds={jest.fn()}
            searchInput={'12'}
            setSearchInput={jest.fn()}
            isMultiSelectMode={false}
            setMultiSelectMode={jest.fn()}
            multiSelectedMap={{}}
            setMultiSelectedMap={jest.fn()}
          />
        </Provider>
      );

      const note1Number = '#12 -';
      const note2Number = `#${[1, 1, 2].join('')} -`;
      const noteItems = screen.getAllByRole('listitem');
      expect(noteItems[0]).toHaveTextContent('Contains 12 in body');
      expect(noteItems[0].querySelector('.annotation-number')).toHaveTextContent(note1Number);
      expect(noteItems[1]).toHaveTextContent('Contains 12 in body');
      expect(noteItems[1].querySelector('.annotation-number')).toHaveTextContent(note2Number);
    });

    describe('multi-select footer', () => {
      it('should show controls and placeholder when multi-select is enabled and document is editable', () => {
        const { container } = renderNotesPanel({
          isReadOnly: false,
          isMultiSelectMode: true,
        });

        expect(container.querySelector('.multi-select-place-holder')).toBeInTheDocument();
        expect(screen.getByTestId('multi-select-controls')).toBeInTheDocument();
      });

      it('should hide controls and placeholder when document is read-only', () => {
        const { container } = renderNotesPanel({
          isReadOnly: true,
          isMultiSelectMode: true,
        });

        expect(container.querySelector('.multi-select-place-holder')).not.toBeInTheDocument();
        expect(screen.queryByTestId('multi-select-controls')).not.toBeInTheDocument();
      });
    });

    it('should render the active sort strategy separator in spreadsheet mode', () => {
      const spreadsheetNote = new window.Core.Annotations.StickyAnnotation();
      spreadsheetNote.Id = 'spreadsheet-note-1';
      spreadsheetNote.Author = 'Guest';
      spreadsheetNote.DateCreated = 1;
      spreadsheetNote.setContents('Spreadsheet note');
      spreadsheetNote.getReplies = () => [];
      spreadsheetNote.getAssociatedNumber = () => 1;
      spreadsheetNote.getCustomData = (key) => {
        if (key === SPREADSHEET_SHEET_INDEX_KEY) {
          return '1';
        }
        if (key === SPREADSHEET_SHEET_NAME_KEY) {
          return '';
        }
        return '';
      };

      const spreadsheetState = {
        ...initialState,
        viewer: {
          ...initialState.viewer,
          isSpreadsheetEditorModeEnabled: true,
          sortStrategy: 'spreadsheetPosition',
        },
      };

      const { container } = render(
        <Provider store={configureStore({ reducer: () => spreadsheetState })}>
          <NotesPanel
            notes={[spreadsheetNote]}
            selectedNoteIds={{}}
            setSelectedNoteIds={jest.fn()}
            searchInput={''}
            setSearchInput={jest.fn()}
            isMultiSelectMode={false}
            setMultiSelectMode={jest.fn()}
            multiSelectedMap={{}}
            setMultiSelectedMap={jest.fn()}
          />
        </Provider>
      );

      expect(container.querySelector('h4.ListSeparator')).toHaveTextContent('Sheet 2');
    });

    it('should render the Add Comment button in SSE Editing mode for comment panel', () => {
      const sseState = {
        ...initialState,
        viewer: {
          ...initialState.viewer,
          isSpreadsheetEditorModeEnabled: true,
          openElements: {
            [DataElements.SPREADSHEET_EDITOR_COMMENT_PANEL]: true,
          },
          panelWidths: {
            [DataElements.SPREADSHEET_EDITOR_COMMENT_PANEL]: DEFAULT_NOTES_PANEL_WIDTH,
          },
        },
        spreadsheetEditor: {
          ...initialState.spreadsheetEditor,
          editMode: 'editing',
          activeCellRange: 'A1',
          cellProperties: {
            ...initialState.spreadsheetEditor.cellProperties,
            isSingleCell: true,
            topLeftRow: 0,
            topLeftColumn: 0,
          },
        },
      };

      render(
        <Provider store={configureStore({ reducer: () => sseState })}>
          <NotesPanel
            dataElement={DataElements.SPREADSHEET_EDITOR_COMMENT_PANEL}
            notes={[]}
            selectedNoteIds={{}}
            setSelectedNoteIds={jest.fn()}
            searchInput={''}
            setSearchInput={jest.fn()}
            isMultiSelectMode={false}
            setMultiSelectMode={jest.fn()}
            multiSelectedMap={{}}
            setMultiSelectedMap={jest.fn()}
          />
        </Provider>
      );

      expect(screen.getByRole('button', { name: 'Add Comment' })).toBeEnabled();
    });

    it('should not render the Add Comment button in SSE View only mode for comment panel', () => {
      const sseState = {
        ...initialState,
        viewer: {
          ...initialState.viewer,
          isSpreadsheetEditorModeEnabled: true,
          openElements: {
            [DataElements.SPREADSHEET_EDITOR_COMMENT_PANEL]: true,
          },
          panelWidths: {
            [DataElements.SPREADSHEET_EDITOR_COMMENT_PANEL]: DEFAULT_NOTES_PANEL_WIDTH,
          },
        },
        spreadsheetEditor: {
          ...initialState.spreadsheetEditor,
          editMode: 'viewOnly',
        },
      };

      render(
        <Provider store={configureStore({ reducer: () => sseState })}>
          <NotesPanel
            dataElement={DataElements.SPREADSHEET_EDITOR_COMMENT_PANEL}
            notes={[]}
            selectedNoteIds={{}}
            setSelectedNoteIds={jest.fn()}
            searchInput={''}
            setSearchInput={jest.fn()}
            isMultiSelectMode={false}
            setMultiSelectMode={jest.fn()}
            multiSelectedMap={{}}
            setMultiSelectedMap={jest.fn()}
          />
        </Provider>
      );

      expect(screen.queryByRole('button', { name: 'Add Comment' })).not.toBeInTheDocument();
    });

    it('should sort spreadsheet comments by sheet and cell position', () => {
      const sheetNoteA2 = new window.Core.Annotations.StickyAnnotation();
      sheetNoteA2.Id = 'spreadsheet-note-a2';
      sheetNoteA2.Author = 'Guest';
      sheetNoteA2.DateCreated = 1;
      sheetNoteA2.setContents('A2 note');
      sheetNoteA2.getReplies = () => [];
      sheetNoteA2.getAssociatedNumber = () => 1;
      sheetNoteA2.getCustomData = (key) => {
        if (key === SPREADSHEET_THREAD_ID_KEY) {
          return 'thread-a2';
        }
        if (key === SPREADSHEET_SHEET_INDEX_KEY) {
          return '0';
        }
        if (key === SPREADSHEET_SHEET_NAME_KEY) {
          return 'Sheet 1';
        }
        if (key === SPREADSHEET_ROW_KEY) {
          return '1';
        }
        if (key === SPREADSHEET_COLUMN_KEY) {
          return '0';
        }
        return '';
      };

      const sheetNoteB1 = new window.Core.Annotations.StickyAnnotation();
      sheetNoteB1.Id = 'spreadsheet-note-b1';
      sheetNoteB1.Author = 'Guest';
      sheetNoteB1.DateCreated = 2;
      sheetNoteB1.setContents('B1 note');
      sheetNoteB1.getReplies = () => [];
      sheetNoteB1.getAssociatedNumber = () => 1;
      sheetNoteB1.getCustomData = (key) => {
        if (key === SPREADSHEET_THREAD_ID_KEY) {
          return 'thread-b1';
        }
        if (key === SPREADSHEET_SHEET_INDEX_KEY) {
          return '0';
        }
        if (key === SPREADSHEET_SHEET_NAME_KEY) {
          return 'Sheet 1';
        }
        if (key === SPREADSHEET_ROW_KEY) {
          return '0';
        }
        if (key === SPREADSHEET_COLUMN_KEY) {
          return '1';
        }
        return '';
      };

      const sheetNoteC1 = new window.Core.Annotations.StickyAnnotation();
      sheetNoteC1.Id = 'spreadsheet-note-c1';
      sheetNoteC1.Author = 'Guest';
      sheetNoteC1.DateCreated = 3;
      sheetNoteC1.setContents('Second sheet note');
      sheetNoteC1.getReplies = () => [];
      sheetNoteC1.getAssociatedNumber = () => 1;
      sheetNoteC1.getCustomData = (key) => {
        if (key === SPREADSHEET_THREAD_ID_KEY) {
          return 'thread-c1';
        }
        if (key === SPREADSHEET_SHEET_INDEX_KEY) {
          return '1';
        }
        if (key === SPREADSHEET_SHEET_NAME_KEY) {
          return 'Sheet 2';
        }
        if (key === SPREADSHEET_ROW_KEY || key === SPREADSHEET_COLUMN_KEY) {
          return '0';
        }
        return '';
      };

      const spreadsheetState = {
        ...initialState,
        viewer: {
          ...initialState.viewer,
          isSpreadsheetEditorModeEnabled: true,
          sortStrategy: 'spreadsheetPosition',
        },
      };

      const { container } = render(
        <Provider store={configureStore({ reducer: () => spreadsheetState })}>
          <NotesPanel
            notes={[sheetNoteA2, sheetNoteC1, sheetNoteB1]}
            selectedNoteIds={{}}
            setSelectedNoteIds={jest.fn()}
            searchInput={''}
            setSearchInput={jest.fn()}
            isMultiSelectMode={false}
            setMultiSelectMode={jest.fn()}
            multiSelectedMap={{}}
            setMultiSelectedMap={jest.fn()}
          />
        </Provider>
      );

      const noteItems = container.querySelectorAll('[role="listitem"]');
      expect(noteItems[0]).toHaveTextContent('B1 note');
      expect(noteItems[1]).toHaveTextContent('A2 note');
      expect(noteItems[2]).toHaveTextContent('Second sheet note');

      const separators = container.querySelectorAll('h4.ListSeparator');
      expect(separators).toHaveLength(2);
      expect(separators[0]).toHaveTextContent('Sheet 1');
      expect(separators[1]).toHaveTextContent('Sheet 2');
    });

    it('should render the Add Comment button in SSE Editing mode for comment panel', () => {
      const sseState = {
        ...initialState,
        viewer: {
          ...initialState.viewer,
          isSpreadsheetEditorModeEnabled: true,
          openElements: {
            [DataElements.SPREADSHEET_EDITOR_COMMENT_PANEL]: true,
          },
          panelWidths: {
            [DataElements.SPREADSHEET_EDITOR_COMMENT_PANEL]: DEFAULT_NOTES_PANEL_WIDTH,
          },
        },
        spreadsheetEditor: {
          ...initialState.spreadsheetEditor,
          editMode: SpreadsheetEditorEditMode.EDITING,
        },
      };

      render(
        <Provider store={configureStore({ reducer: () => sseState })}>
          <NotesPanel
            dataElement={DataElements.SPREADSHEET_EDITOR_COMMENT_PANEL}
            notes={[]}
            selectedNoteIds={{}}
            setSelectedNoteIds={jest.fn()}
            searchInput={''}
            setSearchInput={jest.fn()}
            isMultiSelectMode={false}
            setMultiSelectMode={jest.fn()}
            multiSelectedMap={{}}
            setMultiSelectedMap={jest.fn()}
          />
        </Provider>
      );

      expect(screen.getByRole('button', { name: 'Add Comment' })).toBeEnabled();
    });

    it('should not render the Add Comment button in SSE View only mode for comment panel', () => {
      const sseState = {
        ...initialState,
        viewer: {
          ...initialState.viewer,
          isSpreadsheetEditorModeEnabled: true,
          openElements: {
            [DataElements.SPREADSHEET_EDITOR_COMMENT_PANEL]: true,
          },
          panelWidths: {
            [DataElements.SPREADSHEET_EDITOR_COMMENT_PANEL]: DEFAULT_NOTES_PANEL_WIDTH,
          },
        },
        spreadsheetEditor: {
          ...initialState.spreadsheetEditor,
          editMode: SpreadsheetEditorEditMode.VIEW_ONLY,
        },
      };

      render(
        <Provider store={configureStore({ reducer: () => sseState })}>
          <NotesPanel
            dataElement={DataElements.SPREADSHEET_EDITOR_COMMENT_PANEL}
            notes={[]}
            selectedNoteIds={{}}
            setSelectedNoteIds={jest.fn()}
            searchInput={''}
            setSearchInput={jest.fn()}
            isMultiSelectMode={false}
            setMultiSelectMode={jest.fn()}
            multiSelectedMap={{}}
            setMultiSelectedMap={jest.fn()}
          />
        </Provider>
      );

      expect(screen.queryByRole('button', { name: 'Add Comment' })).not.toBeInTheDocument();
    });
  });
});
