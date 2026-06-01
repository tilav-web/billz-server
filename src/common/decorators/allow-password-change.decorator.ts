import { SetMetadata } from '@nestjs/common';

export const ALLOW_PASSWORD_CHANGE_KEY = 'allowWhenPasswordChangeRequired';

/**
 * must_change_password=true bo'lgan userlar uchun ham ruxsat etilgan endpointlarni belgilash
 * (parol o'zgartirish, logout, profil ko'rish). Boshqa endpointlar bloklanadi.
 */
export const AllowWhenPasswordChangeRequired = () => SetMetadata(ALLOW_PASSWORD_CHANGE_KEY, true);
