/**
 * Tan narx hisoblash interfeysi.
 * Sprint 2 da catalog domain darajasidagi shartnoma (contract) yoziladi.
 * Sprint 3 (Inventory) da stock_movements bilan birga to'liq implementatsiya qilinadi:
 *   - MovingAverageCostProvider: SUM(qty*cost) / SUM(qty) ko'rinishida hisoblanadi.
 *   - FifoCostProvider: kirim qatlamlarini kuzatadi, sotuv eng eski qatlam-dan ushlaydi.
 */

export type CostMethod = 'moving_average' | 'fifo';

export interface CostRecalculateInput {
  variantId: string;
  tenantId: string;
  /** Yangi tan narx (ixtiyoriy hint — masalan, kirimda qo'lda berilgan). */
  incomingCost?: string;
  /** Yangi miqdor (ixtiyoriy — kirimda). */
  incomingQty?: number;
}

export interface CostRecalculateResult {
  variantId: string;
  newCostPrice: string;
  method: CostMethod;
}

export interface CostMethodProvider {
  readonly method: CostMethod;
  recalculate(input: CostRecalculateInput): Promise<CostRecalculateResult>;
}

/**
 * Placeholder — Sprint 3 da Inventory module to'liq implement qiladi.
 * Hozircha cost_price oddiy "qo'lda berilgan qiymat" sifatida ishlaydi.
 */
export const COST_PROVIDER_REGISTRY = 'COST_PROVIDER_REGISTRY';

export interface CostProviderRegistry {
  get(method: CostMethod): CostMethodProvider | null;
}
