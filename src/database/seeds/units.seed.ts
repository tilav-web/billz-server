/**
 * Tizim default birliklar — tenant_id IS NULL bo'lib ko'rinadi.
 */
export interface UnitSeed {
  code: string;
  name: string;
  shortName: string;
  unitType: 'piece' | 'weight' | 'volume' | 'length' | 'time' | 'other';
  allowFractional: boolean;
  precision: number;
}

export const UNITS_SEED: UnitSeed[] = [
  {
    code: 'pcs',
    name: 'Dona',
    shortName: 'dona',
    unitType: 'piece',
    allowFractional: false,
    precision: 0,
  },
  {
    code: 'kg',
    name: 'Kilogramm',
    shortName: 'kg',
    unitType: 'weight',
    allowFractional: true,
    precision: 3,
  },
  {
    code: 'g',
    name: 'Gramm',
    shortName: 'g',
    unitType: 'weight',
    allowFractional: true,
    precision: 1,
  },
  {
    code: 'l',
    name: 'Litr',
    shortName: 'l',
    unitType: 'volume',
    allowFractional: true,
    precision: 3,
  },
  {
    code: 'ml',
    name: 'Millilitr',
    shortName: 'ml',
    unitType: 'volume',
    allowFractional: false,
    precision: 0,
  },
  {
    code: 'm',
    name: 'Metr',
    shortName: 'm',
    unitType: 'length',
    allowFractional: true,
    precision: 2,
  },
  {
    code: 'cm',
    name: 'Santimetr',
    shortName: 'sm',
    unitType: 'length',
    allowFractional: false,
    precision: 0,
  },
  {
    code: 'box',
    name: 'Quti',
    shortName: 'quti',
    unitType: 'piece',
    allowFractional: false,
    precision: 0,
  },
  {
    code: 'pack',
    name: 'Pachka',
    shortName: 'pachka',
    unitType: 'piece',
    allowFractional: false,
    precision: 0,
  },
];
