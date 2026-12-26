/**
 * Tests Unitarios — SomnoSalud Clinical Engine
 * ================================================
 * Verifican que cada algoritmo de scoring reproduce los
 * resultados esperados según las publicaciones originales.
 *
 * CONVENCIÓN: cada test documenta qué paper valida y
 * contra qué tabla/punto de corte se compara.
 *
 * Para ejecutar (con ts-jest o vitest):
 *   npx vitest run tests/scoring.test.ts
 *
 * @version 1.0.0
 */

import { describe, test, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { REFERENCES } from '../src/references';
import { scoreCSD8 } from '../src/scoring/csd8';
import { scoreESS } from '../src/scoring/ess';
import { scoreSTOPBANG } from '../src/scoring/stop-bang';
import { scorePHQ9 } from '../src/scoring/phq9';
import { scoreGAD7 } from '../src/scoring/gad7';
import { scoreDASS21 } from '../src/scoring/dass21';
import { calculateBMI } from '../src/scoring/bmi';
import {
  evaluateAllSafetyRules,
  safe040_melatoninAnticoagulant,
} from '../src/safety/rules';
import { classifyInsomniaPhenotype } from '../src/engine/phenotype';
import { generateRecommendations } from '../src/engine/recommendations';
import { getCircadianRecommendations } from '../src/engine/circadian-disorders';
import { getParasomniasRecommendations } from '../src/engine/parasomnias';
import { assessRisk } from '../src/engine/risk-integrator';
import { analyzeLabValue } from '../src/lab/parameters';
import { analyzeVariant } from '../src/lab/genetics';

// ═══════════════════════════════════════════════════════════════
// ESS — Johns MW. Sleep. 1991;14(6):540-545
// ═══════════════════════════════════════════════════════════════

describe('ESS Scoring (Johns 1991)', () => {
  test('score 0 → normal', () => {
    const r = scoreESS([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(r.totalScore).toBe(0);
    expect(r.severity).toBe('normal');
  });

  test('score 10 → upper bound normal', () => {
    const r = scoreESS([2, 1, 1, 1, 1, 1, 2, 1]);
    expect(r.totalScore).toBe(10);
    expect(r.severity).toBe('normal');
  });

  test('score 11 → mild', () => {
    const r = scoreESS([2, 1, 1, 2, 1, 1, 2, 1]);
    expect(r.totalScore).toBe(11);
    expect(r.severity).toBe('mild');
  });

  test('score 18 → severe', () => {
    const r = scoreESS([3, 2, 2, 3, 2, 2, 2, 2]);
    expect(r.totalScore).toBe(18);
    expect(r.severity).toBe('severe');
  });

  test('max score 24 → severe', () => {
    const r = scoreESS([3, 3, 3, 3, 3, 3, 3, 3]);
    expect(r.totalScore).toBe(24);
    expect(r.severity).toBe('severe');
  });
});

// ═══════════════════════════════════════════════════════════════
// PHQ-9 — Kroenke et al. J Gen Intern Med. 2001;16(9):606-613
// ═══════════════════════════════════════════════════════════════

describe('PHQ-9 Scoring (Kroenke et al. 2001)', () => {
  test('score 0 → minimal', () => {
    const r = scorePHQ9([0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(r.totalScore).toBe(0);
    expect(r.severity).toBe('minimal');
  });

  test('score 4 → minimal (upper bound)', () => {
    const r = scorePHQ9([1, 1, 1, 1, 0, 0, 0, 0, 0]);
    expect(r.totalScore).toBe(4);
    expect(r.severity).toBe('minimal');
  });

  test('score 5 → mild', () => {
    const r = scorePHQ9([1, 1, 1, 1, 1, 0, 0, 0, 0]);
    expect(r.totalScore).toBe(5);
    expect(r.severity).toBe('mild');
  });

  test('score 10 → moderate', () => {
    const r = scorePHQ9([1, 1, 1, 1, 1, 1, 1, 1, 2]);
    expect(r.totalScore).toBe(10);
    expect(r.severity).toBe('moderate');
  });

  test('score 15 → moderately severe', () => {
    const r = scorePHQ9([2, 2, 2, 2, 2, 2, 2, 1, 0]);
    expect(r.totalScore).toBe(15);
    expect(r.severity).toBe('moderately_severe');
  });

  test('score 20 → severe', () => {
    const r = scorePHQ9([3, 2, 2, 3, 2, 2, 2, 2, 2]);
    expect(r.totalScore).toBe(20);
    expect(r.severity).toBe('severe');
  });

});

// ═══════════════════════════════════════════════════════════════
// GAD-7 — Spitzer et al. Arch Intern Med. 2006;166(10):1092-1097
// ═══════════════════════════════════════════════════════════════

describe('GAD-7 Scoring (Spitzer et al. 2006)', () => {
  test('score 0 → minimal', () => {
    const r = scoreGAD7([0, 0, 0, 0, 0, 0, 0]);
    expect(r.totalScore).toBe(0);
    expect(r.severity).toBe('minimal');
  });

  test('score 5 → mild', () => {
    const r = scoreGAD7([1, 1, 1, 1, 1, 0, 0]);
    expect(r.totalScore).toBe(5);
    expect(r.severity).toBe('mild');
  });

  test('score 10 → moderate (clinical threshold)', () => {
    const r = scoreGAD7([2, 1, 1, 2, 1, 2, 1]);
    expect(r.totalScore).toBe(10);
    expect(r.severity).toBe('moderate');
  });

  test('score 15 → severe', () => {
    const r = scoreGAD7([3, 2, 2, 2, 2, 2, 2]);
    expect(r.totalScore).toBe(15);
    expect(r.severity).toBe('severe');
  });
});

// ═══════════════════════════════════════════════════════════════
// DASS-21 — Lovibond & Lovibond 1995
// ═══════════════════════════════════════════════════════════════

describe('DASS-21 Scoring (Lovibond & Lovibond 1995)', () => {
  test('all zeros → normal in all subscales', () => {
    const responses = new Array(21).fill(0) as any;
    const r = scoreDASS21(responses);
    expect(r.depressionScore).toBe(0);
    expect(r.anxietyScore).toBe(0);
    expect(r.stressScore).toBe(0);
    expect(r.depressionSeverity).toBe('normal');
    expect(r.anxietySeverity).toBe('normal');
    expect(r.stressSeverity).toBe('normal');
  });

  test('scores are multiplied by 2', () => {
    // Set depression items (indices 2,4,9,12,15,16,20) to 1, rest to 0
    const responses = new Array(21).fill(0) as any;
    [2, 4, 9, 12, 15, 16, 20].forEach(i => responses[i] = 1);
    const r = scoreDASS21(responses);
    // Raw sum = 7, ×2 = 14 → moderate depression
    expect(r.depressionScore).toBe(14);
    expect(r.depressionSeverity).toBe('moderate');
    expect(r.anxietyScore).toBe(0);
    expect(r.stressScore).toBe(0);
  });

  test('max scores → extremely severe in all', () => {
    const responses = new Array(21).fill(3) as any;
    const r = scoreDASS21(responses);
    // Each subscale: 7 items × 3 = 21 raw × 2 = 42
    expect(r.depressionScore).toBe(42);
    expect(r.anxietyScore).toBe(42);
    expect(r.stressScore).toBe(42);
    expect(r.depressionSeverity).toBe('extremely_severe');
    expect(r.anxietySeverity).toBe('extremely_severe');
    expect(r.stressSeverity).toBe('extremely_severe');
  });

  test('depression cutoff boundary: 9 → normal, 10 → mild', () => {
    // Need depression raw = 5 → ×2 = 10 → mild
    // Set 5 of 7 depression items to 1
    const resp1 = new Array(21).fill(0) as any;
    [2, 4, 9, 12, 15].forEach(i => resp1[i] = 1); // raw=5, ×2=10
    expect(scoreDASS21(resp1).depressionSeverity).toBe('mild');

    // raw=4 → ×2=8 → normal
    const resp2 = new Array(21).fill(0) as any;
    [2, 4, 9, 12].forEach(i => resp2[i] = 1); // raw=4, ×2=8
    expect(scoreDASS21(resp2).depressionSeverity).toBe('normal');
  });
});

// ═══════════════════════════════════════════════════════════════
// STOP-BANG — Chung et al. Anesthesiology. 2008;108(5):812-821
// ═══════════════════════════════════════════════════════════════

describe('STOP-BANG Scoring (Chung et al. 2008)', () => {
  const basePatient = {
    dateOfBirth: '1980-01-01',
    biologicalSex: 'male' as const,
    weightKg: 80,
    heightCm: 175,
  };

  test('all negative → low risk (score 0-1 depending on gender)', () => {
    const r = scoreSTOPBANG(
      { snoring: false, tired: false, observed: false, pressure: false, neckOver40cm: false },
      { ...basePatient, biologicalSex: 'female', dateOfBirth: '2000-01-01', weightKg: 60 }
    );
    expect(r.totalScore).toBeLessThanOrEqual(2);
    expect(r.risk).toBe('low');
  });

  test('all positive manual + male + age >50 + BMI >35 → high risk', () => {
    const r = scoreSTOPBANG(
      { snoring: true, tired: true, observed: true, pressure: true, neckOver40cm: true },
      { ...basePatient, dateOfBirth: '1960-01-01', weightKg: 130 } // BMI ~42
    );
    expect(r.totalScore).toBe(8);
    expect(r.risk).toBe('high');
  });

  test('score 3-4 → intermediate risk', () => {
    const r = scoreSTOPBANG(
      { snoring: true, tired: true, observed: false, pressure: false, neckOver40cm: false },
      basePatient // male, age ~46, BMI ~26
    );
    // snoring=1 + tired=1 + male=1 = 3
    expect(r.totalScore).toBe(3);
    expect(r.risk).toBe('intermediate');
  });
});

// ═══════════════════════════════════════════════════════════════
// BMI — WHO 2004
// ═══════════════════════════════════════════════════════════════

describe('BMI Calculation (WHO 2004)', () => {
  test('normal weight', () => {
    const r = calculateBMI(70, 175);
    expect(r.bmi).toBeCloseTo(22.86, 1);
    expect(r.category).toBe('normal');
    expect(r.isApneaRiskFactor).toBe(false);
  });

  test('obese class I → apnea risk factor', () => {
    const r = calculateBMI(100, 175);
    expect(r.bmi).toBeCloseTo(32.65, 1);
    expect(r.category).toBe('obese_I');
    expect(r.isApneaRiskFactor).toBe(true);
    expect(r.isSTOPBANGPositive).toBe(false);
  });

  test('obese class III → STOP-BANG positive', () => {
    const r = calculateBMI(130, 170);
    expect(r.bmi).toBeGreaterThan(35);
    expect(r.isSTOPBANGPositive).toBe(true);
  });

  test('rejects invalid weight', () => {
    expect(() => calculateBMI(-10, 170)).toThrow();
  });
});

// ═══════════════════════════════════════════════════════════════
// Safety Rules
// ═══════════════════════════════════════════════════════════════

describe('Safety Rules', () => {
  test('SAFE-040: warfarina → blocks melatonin', () => {
    const r = safe040_melatoninAnticoagulant(['Warfarina 5mg']);
    expect(r.triggered).toBe(true);
    expect(r.blockedRecommendations).toContain('melatonin');
  });

  test('SAFE-040: no anticoagulants → clear', () => {
    const r = safe040_melatoninAnticoagulant(['Losartán', 'Metformina']);
    expect(r.triggered).toBe(false);
  });

  test('evaluateAllSafetyRules: minor blocks all', () => {
    const r = evaluateAllSafetyRules(
      { dateOfBirth: '2015-01-01', biologicalSex: 'male', weightKg: 50, heightCm: 160 },
      { isPregnant: false },
      []
    );
    expect(r.anyBlocking).toBe(true);
    expect(r.maxSeverity).toBe('block');
  });
});

// ═══════════════════════════════════════════════════════════════
// Phenotype Classifier
// ═══════════════════════════════════════════════════════════════

describe('Insomnia Phenotype Classifier', () => {
  const baseSleep = {
    sleepLatencyMinutes: 10,
    nightAwakenings: 0,
    earlyMorningAwakeningMinutes: 0,
    totalSleepHours: 7.5,
    timeInBedHours: 8,
  };

  test('CSD-8 6 → no insomnia', () => {
    const r = classifyInsomniaPhenotype(baseSleep, 6);
    expect(r.phenotype).toBe('none');
  });

  test('high latency + CSD-8 ≥7 → onset', () => {
    const r = classifyInsomniaPhenotype(
      { ...baseSleep, sleepLatencyMinutes: 45 },
      15
    );
    expect(r.phenotype).toBe('onset');
    expect(r.hasOnsetComponent).toBe(true);
  });

  test('frequent awakenings + CSD-8 ≥7 → maintenance', () => {
    const r = classifyInsomniaPhenotype(
      { ...baseSleep, nightAwakenings: 3 },
      16
    );
    expect(r.phenotype).toBe('maintenance');
    expect(r.hasMaintenanceComponent).toBe(true);
  });

  test('both patterns + CSD-8 ≥7 → mixed', () => {
    const r = classifyInsomniaPhenotype(
      { ...baseSleep, sleepLatencyMinutes: 40, nightAwakenings: 3 },
      18
    );
    expect(r.phenotype).toBe('mixed');
  });
});

// ═══════════════════════════════════════════════════════════════
// Recommendations Engine
// ═══════════════════════════════════════════════════════════════

describe('CSD-8 puntaje y entradas inválidas', () => {
  test('suma, bandas y tope', () => {
    expect(scoreCSD8([3, 3, 0, 0, 0, 0, 0, 0], false).label).toBe('Sin problema relevante');
    expect(scoreCSD8([3, 3, 1, 0, 0, 0, 0, 0], false).label).toBe('Dificultad leve');
    expect(scoreCSD8([3, 3, 3, 3, 3, 3, 3, 3], true).totalScore).toBe(24);
  });
  test('cronicidad', () => {
    expect(scoreCSD8([2, 0, 0, 1, 0, 0, 0, 0], true).chronicityFlag).toBe(true);
    expect(scoreCSD8([2, 0, 0, 1, 0, 0, 0, 0], false).chronicityFlag).toBe(false);
    expect(() => scoreCSD8([0, 0, 0, 0, 0, 0, 0, 0], undefined as any)).toThrow();
  });
  test('incompleto o fuera de rango frena', () => {
    const soloUno: number[] = new Array(8); soloUno[7] = 3;
    expect(() => scoreCSD8(new Array(8), false)).toThrow();
    expect(() => scoreCSD8(soloUno, false)).toThrow();
    expect(() => scoreCSD8([0, 0, 0, 0, 0, 0, 0, 4], false)).toThrow();
    for (const n of [NaN, 25, -1, undefined as any]) {
      expect(() => generateRecommendations('mixed', [], n)).toThrow();
      expect(() => classifyInsomniaPhenotype({ sleepLatencyMinutes: 45, nightAwakenings: 0, earlyMorningAwakeningMinutes: 0, totalSleepHours: 6, timeInBedHours: 8 }, n)).toThrow();
      expect(() => assessRisk({ csd8Total: n, essTotal: 0, stopBangTotal: 0, phq9Total: 0, gad7Total: 0, dass21StressScore: 0, bmi: 23, sleepEfficiencyPercent: 90 })).toThrow();
    }
  });
});

describe('CSD-8 cortes firmados', () => {
  const sleep = { sleepLatencyMinutes: 45, nightAwakenings: 0, earlyMorningAwakeningMinutes: 0, totalSleepHours: 6, timeInBedHours: 8 };
  const supp = (n: number) => {
    const r = generateRecommendations('mixed', [], n);
    return [...r.primary, ...r.adjunctive, ...r.optional].some(x => x.category === 'supplement');
  };
  test('6 no es insomnio, 7 sí', () => {
    expect(classifyInsomniaPhenotype(sleep, 6).phenotype).toBe('none');
    expect(classifyInsomniaPhenotype(sleep, 7).phenotype).toBe('onset');
  });
  test('suplementos: 12 no, 13 sí', () => {
    expect(supp(12)).toBe(false);
    expect(supp(13)).toBe(true);
  });
  test('bandera severa: 18 no, 19 sí', () => {
    const flag = (n: number) => assessRisk({ csd8Total: n, essTotal: 0, stopBangTotal: 0, phq9Total: 0, gad7Total: 0, dass21StressScore: 0, bmi: 23, sleepEfficiencyPercent: 90 })
      .triggeredFlags.some(f => f.code === 'RF-CSD8');
    expect(flag(18)).toBe(false);
    expect(flag(19)).toBe(true);
  });
});

describe('Recommendations Engine', () => {
  test('phenotype none → no recommendations', () => {
    const r = generateRecommendations('none', [], 3);
    expect(r.primary.length).toBe(0);
  });

  test('onset phenotype → excludes melatonin (circadian/jetlag only)', () => {
    const r = generateRecommendations('onset', [], 16);
    const allRecs = [...r.primary, ...r.adjunctive, ...r.optional];
    expect(allRecs.some(rec => rec.id === 'melatonin')).toBe(false);
  });

  test('melatonina: solo desde los 55 años inclusive, dosis 4 mg', () => {
    const find = (age?: number, blocked: string[] = [], total = 16) =>
      generateRecommendations('onset', blocked, total, false, false, age)
        .adjunctive.find(rec => rec.id === 'melatonin');
    expect(find()).toBeUndefined();
    expect(find(54)).toBeUndefined();
    expect(find(55)?.dosage).toMatch(/^4 mg/);
    expect(find(55)?.timing).toBe('3 horas antes de acostarse');
    expect(find(55)?.description).toMatch(/2 mg de liberación prolongada 2 h antes/);
    expect(find(56)?.dosage).toMatch(/^4 mg/);
    expect(find(70, ['melatonin'])).toBeUndefined();
    expect(find(70, ['ALL_SUPPLEMENTS'])).toBeUndefined();
    expect(find(70, [], 12)).toBeUndefined();
  });

  test('melatonina circadiana: solo donde la guía AASM 2015 (PMID 26414986) la respalda, con 4 mg y 3 h antes', () => {
    const dswpd = getCircadianRecommendations('dswpd').melatoninRegimen;
    expect(dswpd?.dosage).toBe('4 mg');
    expect(dswpd?.timing).toBe('3 horas antes de acostarse');
    expect(dswpd?.notes).toMatch(/26414986/);
    // Non-24: solo en ciegos
    const blind = getCircadianRecommendations('non24', { hasBlindness: true }).melatoninRegimen;
    expect(blind?.dosage).toBe('4 mg');
    expect(blind?.timing).toBe('3 horas antes de acostarse');
    const sighted = getCircadianRecommendations('non24');
    expect(sighted.melatoninRegimen).toBeUndefined();
    expect(sighted.melatoninNote).toMatch(/ciegos/);
    // ISWRD: solo niños/adolescentes con trastorno neurológico
    const kid = getCircadianRecommendations('iswrd', { isChildOrAdolescent: true, hasNeurologicalDisorder: true });
    expect(kid.melatoninRegimen?.timing).toBe('3 horas antes de acostarse');
    expect(kid.melatoninRegimen?.notes).toMatch(/niños y adolescentes/);
    const adult = getCircadianRecommendations('iswrd');
    expect(adult.melatoninRegimen).toBeUndefined();
    expect(adult.melatoninNote).toMatch(/a valorar por el médico/);
    // ASWPD: la guía no emite recomendación
    const aswpd = getCircadianRecommendations('aswpd');
    expect(aswpd.melatoninRegimen).toBeUndefined();
    expect(aswpd.melatoninNote).toMatch(/no emite recomendación/);
    expect(aswpd.melatoninNote).toMatch(/a valorar por el médico/);
  });

  test('ISWRD con demencia o deterioro cognitivo: la guía recomienda NO usar melatonina', () => {
    for (const ctx of [{ hasDementiaOrCognitiveImpairment: true }, { hasDementiaOrCognitiveImpairment: true, isChildOrAdolescent: true, hasNeurologicalDisorder: true }]) {
      const p = getCircadianRecommendations('iswrd', ctx);
      expect(p.melatoninRegimen).toBeUndefined();
      expect(p.melatoninNote).toMatch(/NO usar melatonina/);
      expect(p.melatoninNote).toMatch(/derivar al médico/);
    }
  });

  test('melatonina: «3 horas antes de acostarse» en la ficha general', () => {
    const rec = generateRecommendations('onset', [], 16, false, false, 70)
      .adjunctive.find(r => r.id === 'melatonin');
    expect(rec?.timing).toBe('3 horas antes de acostarse');
    expect(rec?.duration).not.toMatch(/13 semanas/);
    expect(rec?.reference).toMatch(/38888087/);
    expect(JSON.stringify(rec?.contraindications)).not.toMatch(/no circadiano/);
  });

  test('sonambulismo y terrores nocturnos sin melatonina (evidencia insuficiente)', () => {
    for (const d of ['sleepwalking', 'night_terrors'] as const) {
      expect(JSON.stringify(getParasomniasRecommendations(d)).replace(/Sin indicación de melatonina en la app/g, ''))
        .not.toMatch(/melatonin/i);
    }
  });

  test('genética: ninguna interpretación indica melatonina exógena', () => {
    const t = (g: string, v: string) => JSON.stringify(analyzeVariant(g as never, v as never) ?? {});
    expect(t('CLOCK', 'T/C') + t('CLOCK', 'C/C') + t('PER2', 'G/G')).not.toMatch(/melatonin/i);
  });

  test('RBD: tratamiento según guía AASM 2023, a valorar por el médico, sin dosis y con seguridad del dormitorio', () => {
    const r = getParasomniasRecommendations('rbd');
    const t = r.interventions.join(' ');
    expect(t).toMatch(/AASM 2023/);
    expect(t).toMatch(/clonazepam/i);
    expect(t).toMatch(/pramipexol/i);
    expect(t).toMatch(/rivastigmina/i);
    expect(t).toMatch(/a valorar por el médico/i);
    expect(t).not.toMatch(/\d+\s?mg/i);
    expect(r.environmentalModifications.length).toBeGreaterThan(0);
    expect(r.reference).toMatch(/36515157/);
  });

  test('RBD: melatonina de liberación inmediata a valorar por el médico (guía AASM 2023, condicional), sin dosis', () => {
    const r = getParasomniasRecommendations('rbd');
    const t = r.interventions.join(' ');
    expect(t).toMatch(/melatonina de liberación inmediata/i);
    expect(t).toMatch(/aislado[^.]*clonazepam, melatonina de liberación inmediata o pramipexol/i);
    expect(t).toMatch(/secundario[^.]*clonazepam o melatonina de liberación inmediata/i);
    expect(t).toMatch(/no las indica|la app no los indica|la app no las indica/i);
    expect(JSON.stringify(r)).not.toMatch(/\d+\s?mg/i);
    expect(r.reference).toMatch(/36515157/);
  });

  test('referencia Iranzo del RBD: PMID, revista y texto coinciden (Lancet Neurol 2013, PMID 23562390)', () => {
    const ref = REFERENCES.REF_RBD_IRANZO;
    expect(ref.pmid).toBe('23562390');
    expect(ref.doi).toBe('10.1016/S1474-4422(13)70056-5');
    expect(ref.citation).toMatch(/Lancet Neurol\. 2013;12\(5\):443-453/);
    expect(JSON.stringify(getParasomniasRecommendations('rbd'))).not.toMatch(/70038|26263571/);
  });

  test('ánimo: el bundle legacy usa PHQ-9 (no EMQ)', () => {
    const src = readFileSync(resolve(__dirname, '../legacy-bundle/somnosalud-engine.js'), 'utf8');
    expect(src).toMatch(/function scorePHQ9/);
    expect(src).not.toMatch(/EMQ/);
    expect(src).toMatch(/ageYears >= 55/);
  });

  test('blocked supplements → no supplements in results', () => {
    const r = generateRecommendations('mixed', ['ALL_SUPPLEMENTS'], 16);
    const allRecs = [...r.primary, ...r.adjunctive, ...r.optional];
    expect(allRecs.every(rec => rec.category === 'behavioral')).toBe(true);
  });

  test('anxiety flag → relaxation boosted to primary', () => {
    const r = generateRecommendations('onset', [], 16, true, false);
    expect(r.primary.some(rec => rec.id === 'relaxation')).toBe(true);
  });
});

// ═══════════════════════════════════════════════════════════════
// Risk Integrator
// ═══════════════════════════════════════════════════════════════

describe('Risk Integrator', () => {
  test('all normal → low risk', () => {
    const r = assessRisk({
      csd8Total: 5, essTotal: 6, stopBangTotal: 1,
      phq9Total: 3, gad7Total: 2,
      dass21StressScore: 10, bmi: 23, sleepEfficiencyPercent: 90,
    });
    expect(r.overallRisk).toBe('low');
    expect(r.triggeredFlags.length).toBe(0);
  });

  test('high STOP-BANG → severe + PSG referral', () => {
    const r = assessRisk({
      csd8Total: 10, essTotal: 12, stopBangTotal: 6,
      phq9Total: 3, gad7Total: 2,
      dass21StressScore: 10, bmi: 36, sleepEfficiencyPercent: 80,
    });
    expect(r.overallRisk).toBe('severe');
    expect(r.referralReasons.some(r => r.includes('polisomnografía'))).toBe(true);
  });
});

// ═══════════════════════════════════════════════════════════════
// Lab & Genetics
// ═══════════════════════════════════════════════════════════════

describe('Lab Parameters', () => {
  test('vitamin D 50 → optimal', () => {
    const r = analyzeLabValue('vitD', 50);
    expect(r.status).toBe('optimal');
  });

  test('vitamin D 15 → deficient', () => {
    const r = analyzeLabValue('vitD', 15);
    expect(r.status).toBe('deficient');
  });

  test('ferritin 50 → suboptimal (below 75 threshold)', () => {
    const r = analyzeLabValue('ferritin', 50);
    expect(r.status).toBe('suboptimal');
  });
});

describe('Genetic Variants', () => {
  test('CLOCK C/C → significant impact', () => {
    const r = analyzeVariant('CLOCK', 'C/C');
    expect(r.impact).toBe('significant');
  });

  test('ADORA2A T/T → high caffeine sensitivity', () => {
    const r = analyzeVariant('ADORA2A', 'T/T');
    expect(r.impact).toBe('significant');
  });

  test('COMT Met/Met → slow catecholamine degradation', () => {
    const r = analyzeVariant('COMT', 'Met/Met');
    expect(r.impact).toBe('significant');
  });

  test('unknown gene → throws', () => {
    expect(() => analyzeVariant('BRCA1', 'A/A')).toThrow();
  });
});
