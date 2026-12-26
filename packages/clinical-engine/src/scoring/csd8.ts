/**
 * CSD-8 — Cuestionario SomnoSalud de Descanso
 * Instrumento propio, NO validado. Firmados por el Dr. Pablo Ferrero el 25/12/2026 (criterio clínico,
 * sin estudio de validación): las bandas, insomnio desde 7, suplementos desde 13
 * y bandera de riesgo severo (sugiere derivar al especialista) desde 19.
 */

export const CSD8_STEM = 'Pensá en los últimos 7 días. ¿Cuántas noches o días te pasó cada una de estas cosas?';

export const CSD8_OPTIONS = [
  { value: 0, label: 'Nunca' },
  { value: 1, label: '1 o 2' },
  { value: 2, label: '3 o 4' },
  { value: 3, label: '5 a 7' },
];

export const CSD8_ITEMS = [
  { number: 1, text: 'Me acosté con intención de dormir y el sueño tardó más de media hora en llegar.' },
  { number: 2, text: 'Me desperté durante la noche y me costó volver a dormirme.' },
  { number: 3, text: 'Abrí los ojos antes de la hora prevista y ya no pude seguir durmiendo.' },
  { number: 4, text: 'Me levanté sintiendo que no había descansado.' },
  { number: 5, text: 'Durante el día me faltó energía o me venció el cansancio.' },
  { number: 6, text: 'Me costó concentrarme, recordar cosas o rendir en lo mío.' },
  { number: 7, text: 'Estuve irritable, sensible o con poca paciencia por haber dormido mal.' },
  { number: 8, text: 'Me preocupó de antemano cómo iba a dormir esa noche.' },
];

/** Puntaje mínimo desde el que aplica cada conducta (más de 6 / más de 12 / banda marcada). */
export const CSD8_CUTOFFS = { insomnia: 7, supplements: 13, severe: 19 } as const;

const BANDS = [
  { max: 6, label: 'Sin problema relevante' },
  { max: 12, label: 'Dificultad leve' },
  { max: 18, label: 'Dificultad moderada' },
  { max: 24, label: 'Dificultad marcada' },
];

/** Frena totales ausentes, NaN o fuera de 0-24 (p. ej. un puntaje de la escala anterior, 0-28) antes de decidir conductas. */
export function assertCSD8Total(total: number): void {
  if (!Number.isInteger(total) || total < 0 || total > 24) {
    throw new Error(`Total CSD-8 inválido: ${total}. Debe ser un entero entre 0 y 24`);
  }
}

export function scoreCSD8(responses: number[], overThreeMonths: boolean) {
  // Array.from convierte los huecos en undefined; every() sobre el original los saltearía
  if (responses.length !== 8 || !Array.from(responses).every((v) => Number.isInteger(v) && v >= 0 && v <= 3)) {
    throw new Error('CSD-8 requiere 8 respuestas enteras entre 0 y 3');
  }
  if (typeof overThreeMonths !== 'boolean') {
    throw new Error('CSD-8 requiere saber si el problema lleva más de 3 meses');
  }
  const totalScore = responses.reduce((a, b) => a + b, 0);
  const chronicityFlag =
    overThreeMonths &&
    responses.slice(0, 3).some((v) => v >= 2) &&
    responses.slice(3, 7).some((v) => v >= 1);
  return {
    totalScore,
    label: BANDS.find((b) => totalScore <= b.max)!.label,
    chronicityFlag,
    validated: false as const,
  };
}
