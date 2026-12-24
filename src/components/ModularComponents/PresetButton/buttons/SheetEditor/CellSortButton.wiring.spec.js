import fs from 'fs';
import path from 'path';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import rootReducer from 'src/redux/reducers/rootReducer';
import actions from 'actions';
import core from 'core';
import { registerInstance, resetInstances, setCurrentInstanceId } from 'core/documentViewers';
import InstanceIdContext from 'src/context/InstanceIdContext';
import { defaultSpreadsheetEditorComponents, defaultSpreadsheetFlyoutMap } from 'src/redux/spreadsheetEditorComponents';
import { menuItems } from 'components/ModularComponents/Helpers/menuItems';
import { CELL_SORT_BUTTONS, CELL_SORT_FLYOUT_ITEMS } from 'constants/customizationVariables';
import DataElements from 'constants/dataElement';
import PresetButton from 'components/ModularComponents/PresetButton/PresetButton';
import translations from '../../../../../../i18n/translation-en.json';

const ICONS_FOLDER = path.resolve(__dirname, '../../../../../../assets/icons');

// Only the spreadsheet editor underneath is faked. The configs, menu items, translations, store, PresetButton routing,
// the button, useCore and sortCellRange are all the real ones.
const createInstance = ({ instanceId = 1, topLeftColumn = 0, selectedRange = { firstRow: 0, lastRow: 4, firstColumn: topLeftColumn, lastColumn: topLeftColumn } } = {}) => {
  const store = configureStore({ reducer: rootReducer() });
  store.dispatch(actions.setActiveCellRange({ activeCellRange: 'A1', cellProperties: { topLeftColumn } }));
  registerInstance(instanceId);

  const sheet = { sortCellRange: jest.fn() };
  const manager = {
    getWorkbook: () => ({ activeSheetIndex: 0, getSheetAt: () => sheet }),
    getSelectedCellRange: () => selectedRange,
  };
  core.setDocumentViewer(1, { getSpreadsheetEditorManager: () => manager }, instanceId);

  return { instanceId, store, sheet, selectedRange };
};

const renderPresetButton = ({ instanceId, store }, buttonProps) => render(
  <InstanceIdContext.Provider value={instanceId}>
    <Provider store={store}>
      <PresetButton dataElement={buttonProps.buttonType} {...buttonProps} />
    </Provider>
  </InstanceIdContext.Provider>
);

const getTranslation = (key) => translations.spreadsheetEditor[key.replace('spreadsheetEditor.', '')];

describe('Sort button wiring', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    resetInstances();
  });

  describe('configuration', () => {
    // The sort button is hidden until the engine sort bug is fixed (WVR-13356).
    // When it is fixed, add 'cellSortButton' back to the toolbar and change this test to toContain.
    it('should not place the sort button in the default spreadsheet editor home toolbar', () => {
      expect(defaultSpreadsheetEditorComponents.spreadsheetEditorHomeGroupedItems.items).not.toContain('cellSortButton');
    });

    it('should open the sort flyout from the toolbar sort button', () => {
      expect(defaultSpreadsheetEditorComponents.cellSortButton).toMatchObject({
        type: 'toggleButton',
        toggleElement: DataElements.CELL_SORT_FLYOUT,
      });
    });

    it('should list the ascending and descending preset buttons in the sort flyout', () => {
      const flyout = defaultSpreadsheetFlyoutMap[DataElements.CELL_SORT_FLYOUT];
      expect(flyout.items.map((item) => item.buttonType)).toEqual([
        CELL_SORT_BUTTONS.ASCENDING,
        CELL_SORT_BUTTONS.DESCENDING,
      ]);
      flyout.items.forEach((item) => expect(item.type).toBe('presetButton'));
    });

    it('should register a component for every sort flyout item', () => {
      CELL_SORT_FLYOUT_ITEMS.forEach((item) => {
        expect(defaultSpreadsheetEditorComponents[item]).toMatchObject({ type: 'presetButton', buttonType: item });
      });
    });

    it('should have a menu item with an existing icon for every sort preset button', () => {
      CELL_SORT_FLYOUT_ITEMS.forEach((item) => {
        expect(menuItems[item]).toBeDefined();
        expect(fs.existsSync(path.join(ICONS_FOLDER, `${menuItems[item].icon}.svg`))).toBe(true);
      });
    });

    it('should have an existing icon for the toolbar sort button', () => {
      const icon = defaultSpreadsheetEditorComponents.cellSortButton.img;
      expect(fs.existsSync(path.join(ICONS_FOLDER, `${icon}.svg`))).toBe(true);
    });

    it('should have English translations for every sort label', () => {
      const keysUsed = [
        defaultSpreadsheetEditorComponents.cellSortButton.title,
        ...CELL_SORT_FLYOUT_ITEMS.flatMap((item) => [menuItems[item].label, menuItems[item].title]),
        'spreadsheetEditor.sortByColumnAscending',
        'spreadsheetEditor.sortByColumnDescending',
      ];
      keysUsed.forEach((key) => {
        expect(getTranslation(key)).toEqual(expect.any(String));
      });
    });

    it('should have a column placeholder in the column-aware translations', () => {
      expect(getTranslation('spreadsheetEditor.sortByColumnAscending')).toContain('{{column}}');
      expect(getTranslation('spreadsheetEditor.sortByColumnDescending')).toContain('{{column}}');
    });
  });

  describe('rendering through PresetButton', () => {
    it('should render the ascending preset button with the selected column in its label', () => {
      renderPresetButton(createInstance({ topLeftColumn: 4 }), { buttonType: 'sortAscending' });
      expect(screen.getByRole('button', { name: 'Sort by column E (Ascending)' })).toBeInTheDocument();
    });

    it('should render the descending preset button with the selected column in its label', () => {
      renderPresetButton(createInstance({ topLeftColumn: 0 }), { buttonType: 'sortDescending' });
      expect(screen.getByRole('button', { name: 'Sort by column A (Descending)' })).toBeInTheDocument();
    });

    it('should sort the selected range ascending when the ascending preset button is clicked', () => {
      const instance = createInstance({ topLeftColumn: 4 });
      renderPresetButton(instance, { buttonType: 'sortAscending' });

      fireEvent.click(screen.getByRole('button', { name: 'Sort by column E (Ascending)' }));

      expect(instance.sheet.sortCellRange).toHaveBeenCalledWith(instance.selectedRange, { order: 'Ascending' });
    });

    it('should show the column-aware label for a flyout item and sort the selected range when it is clicked', () => {
      // The flyout calls item.onClick through its onClickHandler.
      const onClickHandler = (item) => (e) => item.onClick(e);
      const instance = createInstance({ topLeftColumn: 27 });
      renderPresetButton(instance, {
        buttonType: 'sortDescending',
        isFlyoutItem: true,
        label: menuItems.sortDescending.label,
        title: menuItems.sortDescending.title,
        onClickHandler,
      });

      fireEvent.click(screen.getByRole('button', { name: 'Sort by column AB (Descending)' }));

      expect(instance.sheet.sortCellRange).toHaveBeenCalledWith(instance.selectedRange, { order: 'Descending' });
    });

    describe('with two instances', () => {
      let first;
      let second;

      beforeEach(() => {
        first = createInstance({ instanceId: 1, selectedRange: { firstRow: 0, lastRow: 4, firstColumn: 0, lastColumn: 0 } });
        second = createInstance({ instanceId: 2, selectedRange: { firstRow: 10, lastRow: 20, firstColumn: 3, lastColumn: 3 } });
      });

      it('should sort only the first instance when its button is clicked while the second instance is current', () => {
        renderPresetButton(first, { buttonType: 'sortAscending' });
        setCurrentInstanceId(2);

        fireEvent.click(screen.getByRole('button'));

        expect(first.sheet.sortCellRange).toHaveBeenCalledTimes(1);
        expect(first.sheet.sortCellRange).toHaveBeenCalledWith(first.selectedRange, { order: 'Ascending' });
        expect(second.sheet.sortCellRange).not.toHaveBeenCalled();
      });

      it('should sort only the second instance when its button is clicked while the first instance is current', () => {
        renderPresetButton(second, { buttonType: 'sortDescending' });
        setCurrentInstanceId(1);

        fireEvent.click(screen.getByRole('button'));

        expect(second.sheet.sortCellRange).toHaveBeenCalledTimes(1);
        expect(second.sheet.sortCellRange).toHaveBeenCalledWith(second.selectedRange, { order: 'Descending' });
        expect(first.sheet.sortCellRange).not.toHaveBeenCalled();
      });
    });
  });
});
