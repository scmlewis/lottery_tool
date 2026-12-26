import { AppMood, Contestant, PrizeItem } from '../types';

export interface SharedSetupPayload {
  v: 1;
  mood?: AppMood;
  eventTitle?: string;
  contestants?: Array<{ name: string; weight?: number }>;
  prizes?: Array<{ title: string; quantity: number }>;
  groupRegistry?: string;
  groupNames?: string;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function buildShareUrl(
  baseUrl: string,
  data: {
    mood?: AppMood;
    eventTitle?: string;
    contestants: readonly Contestant[];
    prizes: readonly PrizeItem[];
    groupRegistry: string;
    groupNames: string;
  }
): string {
  const payload: SharedSetupPayload = {
    v: 1,
    ...(data.mood && data.mood !== 'noir' ? { mood: data.mood } : {}),
    ...(data.eventTitle?.trim() ? { eventTitle: data.eventTitle.trim() } : {}),
    contestants: data.contestants.map((c) => ({
      name: c.name,
      ...(c.weight && c.weight > 1 ? { weight: c.weight } : {}),
    })),
    prizes: data.prizes.map((p) => ({ title: p.title, quantity: p.quantity })),
    ...(data.groupRegistry.trim() ? { groupRegistry: data.groupRegistry } : {}),
    ...(data.groupNames.trim() ? { groupNames: data.groupNames } : {}),
  };

  const encoded = toBase64Url(JSON.stringify(payload));
  const cleanBase = baseUrl.split('#')[0];
  return `${cleanBase}#s=${encoded}`;
}

export function parseShareHash(hash: string): SharedSetupPayload | null {
  if (!hash || !hash.includes('s=')) return null;
  const match = hash.match(/s=([A-Za-z0-9\-_]+)/);
  if (!match) return null;

  try {
    const json = fromBase64Url(match[1]);
    const parsed = JSON.parse(json) as Partial<SharedSetupPayload>;
    if (!parsed || typeof parsed !== 'object' || parsed.v !== 1) return null;
    return {
      v: 1,
      mood:
        parsed.mood === 'festive' || parsed.mood === 'daylight' || parsed.mood === 'noir'
          ? parsed.mood
          : undefined,
      eventTitle: typeof parsed.eventTitle === 'string' ? parsed.eventTitle.slice(0, 80) : undefined,
      contestants: Array.isArray(parsed.contestants)
        ? parsed.contestants.filter((c) => c && typeof c.name === 'string' && c.name.trim())
        : undefined,
      prizes: Array.isArray(parsed.prizes)
        ? parsed.prizes.filter(
            (p) => p && typeof p.title === 'string' && p.title.trim() && typeof p.quantity === 'number'
          )
        : undefined,
      groupRegistry: typeof parsed.groupRegistry === 'string' ? parsed.groupRegistry : undefined,
      groupNames: typeof parsed.groupNames === 'string' ? parsed.groupNames : undefined,
    };
  } catch {
    return null;
  }
}
