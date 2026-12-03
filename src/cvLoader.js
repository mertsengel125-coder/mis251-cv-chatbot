import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_CV_PATH = path.resolve(__dirname, '..', 'data', 'cv-data.json');

/**
 * Loads and parses the structured CV JSON file from disk.
 * @param {string} [cvPath] - Optional override path to the CV JSON file.
 * @returns {object} Parsed CV data object.
 */
export function loadCvData(cvPath = DEFAULT_CV_PATH) {
  const raw = fs.readFileSync(cvPath, 'utf8');
  return JSON.parse(raw);
}
