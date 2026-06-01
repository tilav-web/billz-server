import {
  fromTiyin,
  maxTiyin,
  minTiyin,
  mulQtyTiyin,
  percentTiyin,
  roundedDiv,
  sumTiyin,
  tiyinToNumber,
  toTiyin,
} from './money.util';

describe('money.util', () => {
  describe('toTiyin', () => {
    it('string 2-kasrni tiyinga aylantiradi', () => {
      expect(toTiyin('123.45')).toBe(12345n);
      expect(toTiyin('100')).toBe(10000n);
      expect(toTiyin('0.05')).toBe(5n);
      expect(toTiyin('1.5')).toBe(150n);
    });

    it('number ni yaxlitlab aylantiradi (toFixed)', () => {
      expect(toTiyin(123.45)).toBe(12345n);
      expect(toTiyin(1.999)).toBe(200n); // 2.00 ga yaxlitlanadi
    });

    it("manfiy va bo'sh/null qiymatlar", () => {
      expect(toTiyin('-5.50')).toBe(-550n);
      expect(toTiyin('')).toBe(0n);
      expect(toTiyin(null)).toBe(0n);
      expect(toTiyin(undefined)).toBe(0n);
    });
  });

  describe('fromTiyin', () => {
    it('tiyinni "X.XX" stringga aylantiradi', () => {
      expect(fromTiyin(12345n)).toBe('123.45');
      expect(fromTiyin(5n)).toBe('0.05');
      expect(fromTiyin(100n)).toBe('1.00');
      expect(fromTiyin(0n)).toBe('0.00');
      expect(fromTiyin(-550n)).toBe('-5.50');
    });

    it('round-trip toTiyin↔fromTiyin', () => {
      for (const v of ['0.00', '0.01', '999999.99', '42.50']) {
        expect(fromTiyin(toTiyin(v))).toBe(v);
      }
    });
  });

  describe('roundedDiv (round half up)', () => {
    it('musbat', () => {
      expect(roundedDiv(10n, 3n)).toBe(3n);
      expect(roundedDiv(5n, 2n)).toBe(3n); // 2.5 → 3
      expect(roundedDiv(4n, 2n)).toBe(2n);
    });
    it('manfiy', () => {
      expect(roundedDiv(-5n, 2n)).toBe(-3n);
      expect(roundedDiv(10n, -3n)).toBe(-3n);
    });
  });

  describe('percentTiyin', () => {
    it('butun foiz', () => {
      expect(percentTiyin(10000n, 10)).toBe(1000n); // 100.00 ning 10% = 10.00
    });
    it('kasrli natijani yaxlitlaydi', () => {
      expect(percentTiyin(33333n, 10)).toBe(3333n); // 333.33 ning 10% = 33.333 → 33.33
    });
    it('kasrli foiz', () => {
      expect(percentTiyin(10000n, 12.5)).toBe(1250n);
    });
  });

  describe('mulQtyTiyin', () => {
    it('butun miqdor', () => {
      expect(mulQtyTiyin(1200000n, 2)).toBe(2400000n); // 12000.00 × 2
    });
    it('kasrli miqdor', () => {
      expect(mulQtyTiyin(1000n, 1.5)).toBe(1500n); // 10.00 × 1.5 = 15.00
    });
    it('kasrli natijani yaxlitlaydi', () => {
      expect(mulQtyTiyin(333n, 3)).toBe(999n); // 3.33 × 3 = 9.99
    });
  });

  describe('sum/max/min', () => {
    it('sumTiyin', () => {
      expect(sumTiyin([100n, 250n, 5n])).toBe(355n);
      expect(sumTiyin([])).toBe(0n);
    });
    it('max/min', () => {
      expect(maxTiyin(0n, -50n)).toBe(0n);
      expect(minTiyin(0n, -50n)).toBe(-50n);
    });
  });

  describe('tiyinToNumber', () => {
    it("so'mga aylantiradi", () => {
      expect(tiyinToNumber(12345n)).toBe(123.45);
      expect(tiyinToNumber(0n)).toBe(0);
    });
  });
});
