// EXPORTS: ICaptcha, CAPTCHA_TTL, issueCaptcha
//
// 服务端图片验证码：前端只拿 id + 图片 + 过期时间，明文只在服务端。
// 校验在登录/改密时由后端完成，前端不再接触明文。

import { apiGet } from '@/lib/api';

export const CAPTCHA_TTL = 90 * 1000;

export interface ICaptcha {
  id: string;
  dataUrl: string;
  expiresAt: number;
}

/** 从服务端申请一张验证码图片。 */
export async function issueCaptcha(): Promise<ICaptcha> {
  try {
    const data = await apiGet<{ id: string; dataUrl: string; expiresAt: number }>('/captcha', false);
    return { id: data.id, dataUrl: data.dataUrl, expiresAt: data.expiresAt };
  } catch {
    // 后端不可达时返回一张占位图，提示用户服务不可用
    return {
      id: `offline-${Date.now()}`,
      dataUrl:
        'data:image/svg+xml;base64,' +
        btoa('<svg xmlns="http://www.w3.org/2000/svg" width="132" height="44"><rect width="132" height="44" fill="#F7F7F0"/><text x="66" y="28" font-size="12" text-anchor="middle" fill="#B00020">服务不可用</text></svg>'),
      expiresAt: Date.now() + CAPTCHA_TTL,
    };
  }
}
