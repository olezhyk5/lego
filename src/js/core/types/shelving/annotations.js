import { sectionsAnnotations } from '../../common/sections.js';

// Розмірні лінії, підписи зон і підсвітка вибраної секції для 3D (формат — Annotations у core/types.js).
export function annotations(s, L, ui) {
  const { dims, labels, highlight } = sectionsAnnotations(s, L, ui);
  return { dims, labels, highlight };
}
