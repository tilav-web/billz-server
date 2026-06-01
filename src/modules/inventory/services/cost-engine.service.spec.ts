import { EntityManager } from 'typeorm';

import { CostEngineService } from './cost-engine.service';

describe('CostEngineService', () => {
  const svc = new CostEngineService();
  const em = {} as EntityManager;

  describe('moving_average — applyIncoming', () => {
    it("o'rtacha tan narxni qayta hisoblaydi", async () => {
      const res = await svc.applyIncoming({
        em,
        tenantId: 't',
        warehouseId: 'w',
        variantId: 'v',
        method: 'moving_average',
        quantity: 10,
        unitCost: 200,
        currentQty: 10,
        currentAvgCost: 100,
      });
      // (10*100 + 10*200) / 20 = 150
      expect(res.newAvgCost).toBe(150);
    });

    it("joriy qoldiq 0 bo'lsa, yangi unitCost o'rtacha bo'ladi", async () => {
      const res = await svc.applyIncoming({
        em,
        tenantId: 't',
        warehouseId: 'w',
        variantId: 'v',
        method: 'moving_average',
        quantity: 5,
        unitCost: 333.3333,
        currentQty: 0,
        currentAvgCost: 0,
      });
      expect(res.newAvgCost).toBeCloseTo(333.3333, 4);
    });
  });

  describe('moving_average — applyOutgoing', () => {
    it('COGS = avgCost × quantity (2 kasrga yaxlitlangan)', async () => {
      const res = await svc.applyOutgoing({
        em,
        tenantId: 't',
        warehouseId: 'w',
        variantId: 'v',
        method: 'moving_average',
        quantity: 3,
        currentAvgCost: 150.5,
      });
      expect(res.unitCost).toBe(150.5);
      expect(res.totalCost).toBe(451.5);
    });
  });

  describe('fifo — applyIncoming', () => {
    it("yangi cost layer yaratadi va ko'rsatuv o'rtachani qaytaradi", async () => {
      const insert = jest.fn().mockResolvedValue(undefined);
      const fifoEm = { insert } as unknown as EntityManager;
      const res = await svc.applyIncoming({
        em: fifoEm,
        tenantId: 't',
        warehouseId: 'w',
        variantId: 'v',
        method: 'fifo',
        quantity: 4,
        unitCost: 250,
        currentQty: 0,
        currentAvgCost: 0,
        movementId: 'm1',
      });
      expect(insert).toHaveBeenCalledTimes(1);
      expect(res.newAvgCost).toBe(250);
    });
  });
});
