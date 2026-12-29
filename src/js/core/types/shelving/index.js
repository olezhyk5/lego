import { PRESETS } from './presets.js';
import { computeLayout } from './layout.js';
import { partsList, describe, summary } from './parts.js';
import { modelGeometry } from './geometry.js';
import { annotations } from './annotations.js';
import { validateShelving } from './validate.js';
import { MAX_HEIGHT, SECTION_WIDTH_LIMIT_PARAMS, MAX_SECTION_W } from '../../../config/constants.js';

/** @type {import('../../types.js').FurnitureType} */
export const shelving = {
  id: 'shelving',
  presets: PRESETS,
  defaultPreset: 'open',
  validate: validateShelving,
  limits: {
    H: { max: MAX_HEIGHT, key: 'limit.height' },
    'sections.width': { max: MAX_SECTION_W, key: 'limit.sectionWidth', params: SECTION_WIDTH_LIMIT_PARAMS },
  },
  layout: computeLayout,
  parts: partsList,
  summary,
  describe,
  describeTitle: { report: 'report.describe.shelving', export: 'export.describe.shelving' },
  geometry: modelGeometry,
  annotations,
  fileBase: s => `stelazh-${s.W}x${s.H}x${s.D}`,
};
