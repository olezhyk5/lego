import { round } from '../../../utils/helpers.js';
import { msg } from '../../common/msg.js';
import { topZoneSpans } from './top-zone.js';
import { sectionsAnnotations, zoneLabelLines } from '../../common/section-view.js';

// Підпис зони: спільні види — section-view.js, штанги — тут
function labelLines(z) {
  if (z.type === 'rod') return [msg('viewer.label.rod'), `${round(z.h)}`];
  if (z.type === 'pulloutRod') return [msg('viewer.label.pulloutRod'), `${round(z.h)}`];
  return zoneLabelLines(z);
}

// Розмірні лінії, підписи зон і підсвітка вибраної секції для 3D (формат — Annotations у core/types.js).
export function annotations(s, L, ui) {
  const { dims, labels, highlight, lh } = sectionsAnnotations(s, L, ui, labelLines);
  if (L.topZone) {
    const { top, bottom, h } = L.topZone;
    topZoneSpans(L.topZone).forEach(({ x, w }) => {
      const pos = [x + w / 2, (top + bottom) / 2, s.D + 25];
      labels.push({ lines: [`${round(h)}`], pos, size: lh * 0.8, style: 'zone' });
    });
  }
  return { dims, labels, highlight };
}
