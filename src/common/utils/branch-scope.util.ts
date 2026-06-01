import { ForbiddenException } from '@nestjs/common';

import { AuthUser } from '../types/auth-user.type';

/**
 * Branch scope tekshiruvi (SPEC §6.2.3).
 * Owner/Admin barcha filiallarni ko'radi; qolganlar faqat user_branches dagilarni.
 * `user.effective` PermissionsGuard tomonidan to'ldiriladi.
 */

export function branchScopeOf(user: AuthUser): { seesAll: boolean; branchIds: string[] } {
  // Platform staff (support) — hozircha cheklanmaydi.
  if (user.isPlatformStaff) return { seesAll: true, branchIds: [] };
  const eff = user.effective;
  if (!eff) return { seesAll: true, branchIds: [] };
  return { seesAll: eff.seesAllBranches, branchIds: eff.branches };
}

/**
 * So'ralgan branchId ruxsat etilganini tekshiradi (403 aks holda).
 */
export function assertBranchAllowed(user: AuthUser, branchId: string): void {
  const scope = branchScopeOf(user);
  if (scope.seesAll) return;
  if (!scope.branchIds.includes(branchId)) {
    throw new ForbiddenException({
      code: 'BRANCH_FORBIDDEN',
      message: "Bu filialga ruxsatingiz yo'q",
    });
  }
}

/**
 * Ro'yxat so'rovlari uchun branch filtrini hal qiladi.
 * - seesAll: requested (yoki undefined = barchasi)
 * - aks holda: requested allowed-da bo'lishi shart; berilmasa allowed bilan cheklanadi.
 * Qaytaradi: branchIds massivi (filter uchun) yoki null (cheklovsiz).
 */
export function resolveBranchFilter(user: AuthUser, requestedBranchId?: string): string[] | null {
  const scope = branchScopeOf(user);
  if (scope.seesAll) {
    return requestedBranchId ? [requestedBranchId] : null;
  }
  if (requestedBranchId) {
    if (!scope.branchIds.includes(requestedBranchId)) {
      throw new ForbiddenException({
        code: 'BRANCH_FORBIDDEN',
        message: "Bu filialga ruxsatingiz yo'q",
      });
    }
    return [requestedBranchId];
  }
  return scope.branchIds;
}
