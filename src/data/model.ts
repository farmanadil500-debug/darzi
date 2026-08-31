/**
 * Domain model. Naap (measurements) are stored as integer quarter-inches, exactly
 * as the design does — `quarters()` renders them back as 41½ etc.
 */

export const NAAP_KEYS = [
  'len',
  'sho',
  'slv',
  'cuffW',
  'chest',
  'waist',
  'width',
  'collarSz',
  'shal',
  'shalW',
  'pain',
] as const;

export type NaapKey = (typeof NAAP_KEYS)[number];
export type Naap = Record<NaapKey, number>;

export const DEFAULT_NAAP: Naap = {
  len: 166,
  sho: 72,
  slv: 96,
  cuffW: 38,
  chest: 176,
  waist: 152,
  width: 88,
  collarSz: 62,
  shal: 160,
  shalW: 104,
  pain: 36,
};

/** Merge naap sources left→right over the defaults, ignoring junk values. */
export function naapOf(...srcs: (Partial<Naap> | null | undefined)[]): Naap {
  const out = { ...DEFAULT_NAAP };
  for (const src of srcs) {
    if (!src) continue;
    for (const k of NAAP_KEYS) {
      const v = src[k];
      if (typeof v === 'number' && !Number.isNaN(v)) out[k] = v;
    }
  }
  return out;
}

/** 166 → "41½" */
export function quarters(q: number): string {
  const whole = Math.floor(q / 4);
  const rem = ((q % 4) + 4) % 4;
  const fr = ['', '¼', '½', '¾'][rem];
  return (whole || rem === 0 ? String(whole) : '') + fr;
}

export function rs(n: number): string {
  return 'Rs ' + Math.round(n).toLocaleString('en-PK');
}

export const GARMENT_ICONS = [
  'shirt-outline',
  'woman-outline',
  'layers-outline',
  'school-outline',
  'man-outline',
  'cut-outline',
] as const;

/** Index into `L.garments` → stable storage key */
export const GARMENT_KEYS = [
  'sk2',
  'ladies',
  'waistcoat1',
  'uniforms',
  'pantshirt',
  'alteration',
] as const;
export type GarmentKey = (typeof GARMENT_KEYS)[number];

export const ALTERATION_INDEX = 5;

export const EXPENSE_AMTS: Record<string, number> = {
  thread: 450,
  needle: 150,
  button: 120,
  zip: 180,
  lining: 600,
  press: 300,
  chai: 200,
  transport: 250,
  machine: 800,
  bijli: 1500,
  rent: 3000,
};

export const EXPENSE_ICONS = {
  thread: 'cut-outline',
  needle: 'add-outline',
  button: 'radio-button-on-outline',
  zip: 'link-outline',
  lining: 'layers-outline',
  press: 'flame-outline',
  chai: 'cafe-outline',
  transport: 'car-outline',
  machine: 'construct-outline',
  bijli: 'flash-outline',
  rent: 'home-outline',
} as const;

export const WORKER_ROLES = ['stitch', 'ladies', 'cutter', 'helper'] as const;
export type WorkerRole = (typeof WORKER_ROLES)[number];

export type Role = 'owner' | 'worker' | 'customer';

/** 0 Received · 1 Cutting · 2 Stitching · 3 Ready · 4 Done */
export type OrderStatus = 0 | 1 | 2 | 3 | 4;

export type OrderStyle = {
  collar: number;
  cuff: number;
  pockets: boolean[];
  daman?: number;
};

export const DEFAULT_STYLE: OrderStyle = { collar: 0, cuff: 0, pockets: [true, false, false, false], daman: 0 };

export type OrderItem = {
  /** index into `L.garments` */
  g: number;
  qty: number;
  price: number;
  /** 0 = customer's cloth, 1 = shop cloth */
  cloth: number;
  /** quarter-metres, like naap */
  meters: number;
  note?: string;
};

export type LogEntry = {
  st: OrderStatus;
  /** worker doc id, or 'owner' */
  by: string;
  at: number;
};

export type Order = {
  id: string;
  /** Human-readable shop sequence. Null until the server assigns it. */
  seq: number | null;
  cust: string;
  garment: GarmentKey;
  items: OrderItem[];
  qty: number;
  workerKey: string | 'none';
  status: OrderStatus;
  /** epoch ms */
  dueAt: number;
  price: number;
  advance: number;
  cloth: number;
  meters: number;
  branch: string;
  naap: Naap;
  style: OrderStyle;
  note: string;
  hasPhoto: boolean;
  log: LogEntry[];
  cancelled: boolean;
  createdAt: number;
  /** Pieces marked done by the karigar, keyed `${itemIndex}-${pieceIndex}` */
  donePieces: Record<string, boolean>;
};

export type Customer = {
  id: string;
  name: string;
  phone: string;
  email?: string;
  naap: Partial<Naap>;
  style?: Partial<OrderStyle>;
  createdAt: number;
};

export type Worker = {
  id: string;
  name: string;
  phone: string;
  email?: string;
  role: WorkerRole;
  rate: number;
  /** Carried-forward wage balance from before the app */
  openingWeek: number;
  createdAt: number;
};

export type WagePayment = { id: string; worker: string; amt: number; at: number };
export type WageEntry = { id: string; worker: string; amt: number; orderId: string; at: number };

export type Payment = {
  id: string;
  cust: string;
  orderId: string | null;
  amt: number;
  method: string;
  at: number;
  branch: string;
};

export type KhaataEntry = {
  id: string;
  cust: string;
  label: string;
  amount: number;
  paid: boolean;
  branch: string;
  createdAt: number;
};

export type Expense = {
  id: string;
  /** preset key from EXPENSE_AMTS, 'wages', or 'custom:<label>' */
  key: string;
  amt: number;
  at: number;
  branch: string;
};

export type Branch = { id: string; name: string; sub: string; createdAt: number };

export const ALL_GARMENT_NAMES = [
  'Shalwar Kameez',
  'Ladies Suit',
  'Waistcoat',
  'Uniform',
  'Pant-Shirt',
  'Alteration',
] as const;

export type Shop = {
  id: string;
  name: string;
  ownerPhone: string;
  ownerUid: string;
  prices: { suit: number; waistcoat: number; alteration: number };
  garments?: string[];
  rates?: Record<string, number>;
  smsTemplate: string | null;
  /** Last human-readable order number handed out */
  seq: number;
  createdAt: number;
};

export function getShopGarmentIndices(shop: Shop | null | undefined): number[] {
  if (!shop?.garments || shop.garments.length === 0) {
    return [0, 1, 2, 3, 4, 5];
  }
  const indices = shop.garments
    .map((name) => ALL_GARMENT_NAMES.findIndex((n) => n.toLowerCase() === name.toLowerCase()))
    .filter((idx) => idx !== -1);
  return indices.length > 0 ? indices : [0];
}

export function getShopGarmentPrice(shop: Shop | null | undefined, garmentIndex: number): number {
  const gName = ALL_GARMENT_NAMES[garmentIndex];
  if (gName && shop?.rates && typeof shop.rates[gName] === 'number') {
    return shop.rates[gName];
  }
  const prices = shop?.prices ?? { suit: 2500, waistcoat: 3500, alteration: 500 };
  if (garmentIndex === 5) return prices.alteration;
  if (garmentIndex === 2) return prices.waistcoat;
  return prices.suit;
}

export type UserRecord = {
  uid: string;
  phone: string;
  email?: string;
  shopId: string;
  role: Role;
  /** customer or worker doc id; null for the owner */
  refId: string | null;
};

/** ---- derived helpers shared across screens ---- */

export function orderQty(o: Order): number {
  if (o.items.length) return o.items.reduce((t, it) => t + (it.qty || 1), 0);
  return o.qty || 1;
}

export function orderRemaining(o: Order): number {
  return Math.max(0, o.price - o.advance);
}

export function orderOverpaid(o: Order): number {
  return Math.max(0, o.advance - o.price);
}

export function isOverdue(o: Order, now = Date.now()): boolean {
  return o.status < 3 && !o.cancelled && o.dueAt < startOfDay(now);
}

export function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function daysBetween(a: number, b: number): number {
  return Math.round((startOfDay(b) - startOfDay(a)) / 86400000);
}

/** Flatten an order into one row per physical piece — the karigar queue. */
export function piecesOf(o: Order): { key: string; g: number; label: string }[] {
  const items = o.items.length ? o.items : [{ g: garmentIndex(o.garment), qty: o.qty || 1 }];
  const out: { key: string; g: number; label: string }[] = [];
  items.forEach((it, ii) => {
    const n = it.qty || 1;
    for (let p = 0; p < n; p++) {
      out.push({ key: `${ii}-${p}`, g: it.g, label: n > 1 ? `${p + 1}/${n}` : '' });
    }
  });
  return out;
}

export function garmentIndex(key: GarmentKey): number {
  const i = GARMENT_KEYS.indexOf(key);
  return i < 0 ? 0 : i;
}
