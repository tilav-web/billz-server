import { DiscountEngineService, EngineCartItem } from './discount-engine.service';

interface MockDiscount {
  id: string;
  name: string;
  type: string;
  valueType: string;
  value: string;
  isActive: boolean;
  priority: number;
  targetVariantId: string | null;
  targetProductId: string | null;
  targetCategoryId: string | null;
  minQuantity: string | null;
  minCartTotal: string | null;
  startsAt: Date | null;
  endsAt: Date | null;
  timeWindow: unknown;
}

function discount(partial: Partial<MockDiscount>): MockDiscount {
  return {
    id: 'd1',
    name: 'Discount',
    type: 'product',
    valueType: 'percent',
    value: '10',
    isActive: true,
    priority: 1,
    targetVariantId: null,
    targetProductId: null,
    targetCategoryId: null,
    minQuantity: null,
    minCartTotal: null,
    startsAt: null,
    endsAt: null,
    timeWindow: null,
    ...partial,
  };
}

describe('DiscountEngineService', () => {
  const discountRepo = { find: jest.fn() };
  const couponRepo = { findOne: jest.fn() };
  const promotionRepo = { find: jest.fn() };
  const groupRepo = { findOne: jest.fn() };

  const svc = new DiscountEngineService(
    discountRepo as never,
    couponRepo as never,
    promotionRepo as never,
    groupRepo as never,
  );

  const items: EngineCartItem[] = [
    { variantId: 'v1', productId: 'p1', categoryId: 'c1', quantity: 1, unitPrice: 333.33 },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    promotionRepo.find.mockResolvedValue([]);
    couponRepo.findOne.mockResolvedValue(null);
    groupRepo.findOne.mockResolvedValue(null);
    discountRepo.find.mockResolvedValue([]);
  });

  it("chegirma yo'q bo'lsa hammasi nol", async () => {
    const res = await svc.compute({ tenantId: 't', items });
    expect(res.totalDiscount).toBe(0);
    expect(res.cartDiscount).toBe(0);
    expect(res.lineDiscounts).toEqual({});
  });

  it("mahsulot percent chegirmasi tiyinga to'g'ri yaxlitlanadi", async () => {
    discountRepo.find.mockResolvedValue([
      discount({ type: 'product', valueType: 'percent', value: '10', targetVariantId: 'v1' }),
    ]);
    const res = await svc.compute({ tenantId: 't', items });
    // 333.33 ning 10% = 33.333 → 33.33
    expect(res.lineDiscounts['v1']).toBe(33.33);
    expect(res.totalDiscount).toBe(33.33);
  });

  it("qat'iy (fixed) chegirma satr summasidan oshmaydi", async () => {
    discountRepo.find.mockResolvedValue([
      discount({ type: 'product', valueType: 'fixed', value: '500', targetVariantId: 'v1' }),
    ]);
    const res = await svc.compute({ tenantId: 't', items });
    expect(res.lineDiscounts['v1']).toBe(333.33); // gross bilan cheklangan
  });

  it('cart chegirmasi chek summasidan hisoblanadi', async () => {
    discountRepo.find.mockResolvedValue([
      discount({ id: 'd2', type: 'cart', valueType: 'percent', value: '10' }),
    ]);
    const res = await svc.compute({ tenantId: 't', items });
    expect(res.cartDiscount).toBe(33.33);
  });

  it("minCartTotal yetmasa cart chegirma qo'llanmaydi", async () => {
    discountRepo.find.mockResolvedValue([
      discount({ id: 'd3', type: 'cart', valueType: 'percent', value: '10', minCartTotal: '1000' }),
    ]);
    const res = await svc.compute({ tenantId: 't', items });
    expect(res.cartDiscount).toBe(0);
  });

  it("mijoz guruhi chegirmasi cart darajasida qo'llanadi", async () => {
    groupRepo.findOne.mockResolvedValue({ id: 'g1', name: 'VIP', discountPercent: '5' });
    const res = await svc.compute({ tenantId: 't', items, customerGroupId: 'g1' });
    // 333.33 ning 5% = 16.6665 → 16.67
    expect(res.cartDiscount).toBe(16.67);
  });
});
