import type { StallItem, Product, DiscountRule } from '@/types';

export interface ShareSnapshot {
  version: number;
  stallItems: StallItem[];
  products: Product[];
  discountRules: DiscountRule[];
  selectedSceneId: string;
  simulationHours: number;
  createdAt: number;
}

export interface GenerateShareResult {
  type: 'url' | 'token';
  value: string;
  shareUrl: string;
  rawLength: number;
  compressedLength: number;
  isCompressed: boolean;
}

const SHARE_VERSION = 1;
const MAX_URL_LENGTH = 1800;
const SHARE_TOKEN_PREFIX = 'stall_share_token_';
const SHARE_PARAM = 'stall_share_';

function base64Encode(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary);
}

function base64Decode(str: string): string {
  const binary = atob(str);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function makeUrlSafe(base64: string): string {
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromUrlSafe(encoded: string): string {
  let base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const pad = encoded.length % 4;
  if (pad !== 0) {
    base64 += '='.repeat(4 - pad);
  }
  return base64;
}

function generateToken(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 10);
  return `${timestamp}${random}`;
}

function storeTokenData(token: string, data: string) {
  const key = SHARE_TOKEN_PREFIX + token;
  const payload = {
    data,
    expireAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  try {
    localStorage.setItem(key, JSON.stringify(payload));
  } catch (e) {
    throw new Error('本地存储失败，可能是存储空间不足');
  }
}

function getTokenData(token: string): string | null {
  const key = SHARE_TOKEN_PREFIX + token;
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  try {
    const payload = JSON.parse(raw);
    if (payload.expireAt && payload.expireAt < Date.now()) {
      localStorage.removeItem(key);
      return null;
    }
    return payload.data;
  } catch {
    return null;
  }
}

function cleanExpiredTokens() {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(SHARE_TOKEN_PREFIX)) {
      keys.push(key);
    }
  }
  keys.forEach((key) => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const payload = JSON.parse(raw);
        if (payload.expireAt && payload.expireAt < Date.now()) {
          localStorage.removeItem(key);
        }
      }
    } catch {
      localStorage.removeItem(key);
    }
  });
}

function compressJSON(obj: unknown): string {
  const json = JSON.stringify(obj);
  let result = '';
  let count = 1;

  for (let i = 0; i < json.length; i++) {
    if (i + 1 < json.length && json[i] === json[i + 1]) {
      count++;
    } else {
      if (count > 3) {
        result += `#${count}#${json[i]}`;
      } else {
        result += json.substring(i - count + 1, i + 1).replace(/#/g, '##');
      }
      count = 1;
    }
  }

  if (count > 3) {
    result += `#${count}#${json[json.length - 1]}`;
  } else {
    result += json.substring(json.length - count + 1).replace(/#/g, '##');
  }

  return result;
}

function decompressJSON(compressed: string): string {
  let result = '';
  let i = 0;

  while (i < compressed.length) {
    if (compressed[i] === '#' && i + 1 < compressed.length) {
      if (compressed[i + 1] === '#') {
        result += '#';
        i += 2;
      } else {
        const countStart = i + 1;
        const countEnd = compressed.indexOf('#', countStart);
        if (countEnd === -1) {
          result += compressed[i];
          i++;
        } else {
          const count = parseInt(compressed.substring(countStart, countEnd), 10);
          const char = compressed[countEnd + 1];
          result += char.repeat(count);
          i = countEnd + 2;
        }
      }
    } else {
      result += compressed[i];
      i++;
    }
  }

  return result;
}

export class ShareService {
  static createSnapshot(params: {
    stallItems: StallItem[];
    products: Product[];
    discountRules: DiscountRule[];
    selectedSceneId: string;
    simulationHours: number;
  }): ShareSnapshot {
    return {
      version: SHARE_VERSION,
      stallItems: params.stallItems,
      products: params.products,
      discountRules: params.discountRules,
      selectedSceneId: params.selectedSceneId,
      simulationHours: params.simulationHours,
      createdAt: Date.now(),
    };
  }

  static encodeSnapshot(snapshot: ShareSnapshot): string {
    const json = JSON.stringify(snapshot);
    const compressed = compressJSON(json);
    const encoded = base64Encode(compressed);
    return makeUrlSafe(encoded);
  }

  static decodeSnapshot(encoded: string): ShareSnapshot | null {
    try {
      const base64 = fromUrlSafe(encoded);
      const compressed = base64Decode(base64);
      const json = decompressJSON(compressed);
      const parsed = JSON.parse(json);
      if (parsed.version !== SHARE_VERSION) {
        console.warn('版本不匹配，可能存在兼容性问题');
      }
      return parsed as ShareSnapshot;
    } catch (e) {
      console.error('解码分享数据失败', e);
      return null;
    }
  }

  static generateShare(
    snapshot: ShareSnapshot,
    baseUrl?: string
  ): GenerateShareResult {
    const encoded = this.encodeSnapshot(snapshot);
    const base = baseUrl || window.location.origin + window.location.pathname;
    const rawLength = JSON.stringify(snapshot).length;
    const compressedLength = encoded.length;
    const shareUrlWithParam = `${base}?${SHARE_PARAM}${encoded}`;

    if (shareUrlWithParam.length <= MAX_URL_LENGTH) {
      return {
        type: 'url',
        value: encoded,
        shareUrl: shareUrlWithParam,
        rawLength,
        compressedLength,
        isCompressed: true,
      };
    }

    cleanExpiredTokens();
    const token = generateToken();
    storeTokenData(token, encoded);

    const shareUrlWithToken = `${base}?${SHARE_PARAM}token:${token}`;

    return {
      type: 'token',
      value: token,
      shareUrl: shareUrlWithToken,
      rawLength,
      compressedLength,
      isCompressed: true,
    };
  }

  static parseFromUrl(): ShareSnapshot | null {
    const params = new URLSearchParams(window.location.search);
    const keys = Array.from(params.keys());
    const shareKey = keys.find((k) => k.startsWith(SHARE_PARAM));

    if (!shareKey) {
      return null;
    }

    const rawValue = params.get(shareKey);
    if (!rawValue) {
      return null;
    }

    if (rawValue.startsWith('token:')) {
      const token = rawValue.slice(6);
      const stored = getTokenData(token);
      if (!stored) {
        throw new Error('分享链接已过期或不存在（口令数据未找到，可能已超过7天有效期或存储');
      }
      return this.decodeSnapshot(stored);
    }

    return this.decodeSnapshot(rawValue);
  }

  static generateShareText(snapshot: ShareSnapshot): string {
    const sceneNameMap: Record<string, string> = {
      s1: '夜市步行街',
      s2: '大学校园门口',
      s3: '周末创意集市',
      s4: '商圈步行街',
    };
    const sceneName = sceneNameMap[snapshot.selectedSceneId] || '自定义场景';
    const productCount = snapshot.products.length;
    const itemCount = snapshot.stallItems.length;

    const emoji = `🎪 摆摊方案分享
━━━━━━━━━━━━━━━━
📍 场景：${sceneName}
📦 商品：${productCount} 种
🎨 布置元素：${itemCount} 个
⏱️ 模拟时长：${snapshot.simulationHours} 小时
━━━━━━━━━━━━━━━━
复制此口令后打开摆摊模拟器即可查看完整方案！`;

    return emoji;
  }
}
