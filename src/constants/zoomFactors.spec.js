import { isOfficeEditorMode } from 'helpers/officeEditor';
import { resetInstances } from 'core/documentViewers';
import { getMinZoomLevel, setMinZoomLevel } from 'constants/zoomFactors';

jest.mock('helpers/officeEditor', () => ({ isOfficeEditorMode: jest.fn(() => false) }));

describe('zoomFactors', () => {
  afterEach(() => {
    isOfficeEditorMode.mockReturnValue(false);
    resetInstances();
  });

  describe('getMinZoomLevel', () => {
    it('should return the configured minimum zoom level outside Office Editor', () => {
      setMinZoomLevel(0.01);

      expect(getMinZoomLevel()).toBe(0.01);
    });

    it('should not allow the minimum zoom level to go below 10% in Office Editor', () => {
      isOfficeEditorMode.mockReturnValue(true);
      setMinZoomLevel(0.01);

      expect(getMinZoomLevel()).toBe(0.1);
    });

    it('should keep a configured minimum zoom level above 10% in Office Editor', () => {
      isOfficeEditorMode.mockReturnValue(true);
      setMinZoomLevel(0.25);

      expect(getMinZoomLevel()).toBe(0.25);
    });
  });
});
