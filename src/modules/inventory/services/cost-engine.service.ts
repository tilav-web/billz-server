import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';

import { CostLayer } from '../entities/cost-layer.entity';
import { CostMethod } from '../../catalog/cost/cost-method.types';

export interface IncomingCostInput {
  em: EntityManager;
  tenantId: string;
  warehouseId: string;
  variantId: string;
  method: CostMethod;
  quantity: number;
  unitCost: number;
  currentQty: number;
  currentAvgCost: number;
  movementId?: string | null;
}

export interface IncomingCostResult {
  newAvgCost: number;
}

export interface OutgoingCostInput {
  em: EntityManager;
  tenantId: string;
  warehouseId: string;
  variantId: string;
  method: CostMethod;
  quantity: number;
  currentAvgCost: number;
}

export interface OutgoingCostResult {
  /** Chiqarilgan tovarning birlik tan narxi (o'rtacha). */
  unitCost: number;
  /** Umumiy COGS. */
  totalCost: number;
}

/**
 * Tan narx hisoblash dvigateli. Sprint 2 dagi CostMethodProvider shartnomasini amalga oshiradi.
 * Barcha metodlar EntityManager (tranzaksiya) ichida ishlaydi — StockService chaqiradi.
 */
@Injectable()
export class CostEngineService {
  /**
   * Kirim — tan narxni yangilaydi.
   * - moving_average: yangi o'rtacha hisoblanadi.
   * - fifo: yangi qatlam (cost_layer) yaratiladi, o'rtacha faqat ko'rsatuv uchun.
   */
  async applyIncoming(input: IncomingCostInput): Promise<IncomingCostResult> {
    if (input.method === 'fifo') {
      await input.em.insert(CostLayer, {
        tenantId: input.tenantId,
        warehouseId: input.warehouseId,
        variantId: input.variantId,
        quantity: input.quantity.toString(),
        remainingQuantity: input.quantity.toString(),
        unitCost: input.unitCost.toString(),
        sourceMovementId: input.movementId ?? null,
        isExhausted: false,
      });
      // Ko'rsatuv uchun o'rtacha ham yangilab qo'yamiz
      const totalQty = input.currentQty + input.quantity;
      const newAvg =
        totalQty > 0
          ? (input.currentQty * input.currentAvgCost + input.quantity * input.unitCost) / totalQty
          : input.unitCost;
      return { newAvgCost: this.round4(newAvg) };
    }

    // moving_average
    const totalQty = input.currentQty + input.quantity;
    if (totalQty <= 0) {
      return { newAvgCost: this.round4(input.unitCost) };
    }
    const newAvg =
      (input.currentQty * input.currentAvgCost + input.quantity * input.unitCost) / totalQty;
    return { newAvgCost: this.round4(newAvg) };
  }

  /**
   * Chiqim — COGS hisoblaydi.
   * - moving_average: joriy avgCost * quantity.
   * - fifo: eng eski qatlamlardan iste'mol qilib, og'irlikli o'rtacha topadi.
   */
  async applyOutgoing(input: OutgoingCostInput): Promise<OutgoingCostResult> {
    if (input.method === 'fifo') {
      return this.consumeFifoLayers(input);
    }
    const unitCost = input.currentAvgCost;
    return {
      unitCost: this.round4(unitCost),
      totalCost: this.round2(unitCost * input.quantity),
    };
  }

  private async consumeFifoLayers(input: OutgoingCostInput): Promise<OutgoingCostResult> {
    let remainingToConsume = input.quantity;
    let totalCost = 0;

    const layers = await input.em
      .createQueryBuilder(CostLayer, 'l')
      .where('l.tenant_id = :t AND l.warehouse_id = :w AND l.variant_id = :v', {
        t: input.tenantId,
        w: input.warehouseId,
        v: input.variantId,
      })
      .andWhere('l.is_exhausted = false')
      .andWhere('l.remaining_quantity > 0')
      .orderBy('l.created_at', 'ASC')
      .setLock('pessimistic_write')
      .getMany();

    for (const layer of layers) {
      if (remainingToConsume <= 0) break;
      const available = parseFloat(layer.remainingQuantity);
      const take = Math.min(available, remainingToConsume);
      const layerCost = parseFloat(layer.unitCost);
      totalCost += take * layerCost;
      remainingToConsume -= take;

      const newRemaining = available - take;
      await input.em.update(CostLayer, layer.id, {
        remainingQuantity: newRemaining.toString(),
        isExhausted: newRemaining <= 0,
      });
    }

    // Agar qatlamlar yetmasa (manfiy qoldiq ruxsat etilgan holat) — qolganini avgCost bilan baholaymiz.
    if (remainingToConsume > 0) {
      totalCost += remainingToConsume * input.currentAvgCost;
    }

    const unitCost = input.quantity > 0 ? totalCost / input.quantity : input.currentAvgCost;
    return {
      unitCost: this.round4(unitCost),
      totalCost: this.round2(totalCost),
    };
  }

  private round2(n: number): number {
    return Math.round(n * 100) / 100;
  }

  private round4(n: number): number {
    return Math.round(n * 10000) / 10000;
  }
}
