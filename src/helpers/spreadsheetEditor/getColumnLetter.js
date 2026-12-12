/**
 * Converts a 0-based column index into its spreadsheet letter label (0 -> A, 25 -> Z, 26 -> AA).
 * @ignore
 * @param {number} columnIndex
 * @returns {string} The column letters, or an empty string for an invalid index.
 */
const getColumnLetter = (columnIndex) => {
  if (!Number.isInteger(columnIndex) || columnIndex < 0) {
    return '';
  }
  let letters = '';
  let n = columnIndex + 1;
  while (n > 0) {
    const remainder = (n - 1) % 26;
    letters = String.fromCodePoint(65 + remainder) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
};

export default getColumnLetter;
