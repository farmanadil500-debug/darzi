import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from '@react-native-firebase/firestore';

import { db } from '../firebase';
import { cancelOrderDeliveryNotification } from '../notifications/localNotifications';
import {
  DEFAULT_NAAP,
  DEFAULT_STYLE,
  GARMENT_KEYS,
  type Branch,
  type Customer,
  type Expense,
  type GarmentKey,
  type KhaataEntry,
  type Naap,
  type Order,
  type OrderItem,
  type OrderStatus,
  type OrderStyle,
  type Payment,
  type Role,
  type WageEntry,
  type WagePayment,
  type Worker,
  type WorkerRole,
  piecesOf,
} from './model';

/**
 * Every timestamp written here is a client epoch-ms number, never
 * `serverTimestamp()`. A server sentinel reads back as `null` on the writing
 * device until the server acknowledges it, which would make freshly created
 * rows sort and render wrongly while offline — unacceptable in a local-first app.
 */
const now = () => Date.now();

/**
 * Writes are fire-and-forget on purpose. Firestore applies them to the local
 * cache synchronously and the UI updates from the snapshot listener; the
 * returned promise only settles on server ack, which never happens offline.
 * Awaiting it would hang every handler the moment the shop loses signal.
 */
function fire(p: Promise<unknown>, label: string) {
  void p.catch((e) => console.warn(`[repo] ${label} failed`, e));
}

/** ---------- path helpers ---------- */

export const shopDoc = (shopId: string) => doc(db, 'shops', shopId);
export const col = (shopId: string, name: string) => collection(db, 'shops', shopId, name);
export const sub = (shopId: string, name: string, id: string) =>
  doc(db, 'shops', shopId, name, id);

/** Client-side ID generation — works with no network. */
export const newId = (shopId: string, name: string) => doc(col(shopId, name)).id;

/** ---------- shop setup ---------- */

export async function createShop(opts: {
  uid: string;
  /** E.164 phone or empty string for Google-only users */
  phone: string;
  email: string;
  name: string;
  garments?: string[];
  rates?: Record<string, number>;
}): Promise<{ shopId: string; branchId: string }> {
  const shopId = doc(collection(db, 'shops')).id;
  const branchId = doc(collection(db, 'shops', shopId, 'branches')).id;

  // Step 1: user doc — establishes ownership so Firestore rules pass for later writes
  await setDoc(doc(db, 'users', opts.uid), {
    phone: opts.phone || '',
    email: opts.email || '',
    shopId,
    role: 'owner' as Role,
    refId: null,
    claimedAt: now(),
  });

  // Step 2: shop doc
  await setDoc(shopDoc(shopId), {
    name: opts.name,
    ownerPhone: opts.phone || '',
    ownerEmail: opts.email || '',
    ownerUid: opts.uid,
    prices: { suit: 2500, waistcoat: 3500, alteration: 500 },
    garments: opts.garments || ['Shalwar Kameez'],
    rates: opts.rates || { 'Shalwar Kameez': 1100 },
    smsTemplate: null,
    seq: 1000,
    createdAt: now(),
  });

  // Step 3: default branch
  await setDoc(sub(shopId, 'branches', branchId), {
    name: opts.name,
    sub: 'Main Branch',
    createdAt: now(),
  });

  // Step 4: phoneIndex & emailIndex
  if (opts.phone && opts.phone.startsWith('+')) {
    await setDoc(doc(db, 'phoneIndex', opts.phone), {
      shopId,
      role: 'owner' as Role,
      refId: null,
      uid: opts.uid,
    });
  }
  if (opts.email) {
    await setDoc(doc(db, 'emailIndex', opts.email.toLowerCase()), {
      shopId,
      role: 'owner' as Role,
      refId: null,
      uid: opts.uid,
    });
  }

  return { shopId, branchId };
}

export function updateShop(
  shopId: string,
  patch: Partial<Pick<Order, never>> & Record<string, unknown>,
) {
  fire(updateDoc(shopDoc(shopId), patch), 'updateShop');
}

/** ---------- customers ---------- */

export function addCustomer(
  shopId: string,
  data: { name: string; phone: string | null; email?: string | null; naap?: Partial<Naap> },
): string {
  const id = newId(shopId, 'customers');
  const batch = writeBatch(db);
  batch.set(sub(shopId, 'customers', id), {
    name: data.name,
    phone: data.phone ?? '',
    email: data.email ?? '',
    naap: data.naap ?? {},
    createdAt: now(),
  });
  if (data.phone) {
    batch.set(doc(db, 'phoneIndex', data.phone), {
      shopId,
      role: 'customer' as Role,
      refId: id,
    });
  }
  if (data.email) {
    batch.set(doc(db, 'emailIndex', data.email.toLowerCase()), {
      shopId,
      role: 'customer' as Role,
      refId: id,
    });
  }
  fire(batch.commit(), 'addCustomer');
  return id;
}

export function updateCustomer(
  shopId: string,
  id: string,
  patch: Partial<Pick<Customer, 'name' | 'phone' | 'email' | 'naap'>>,
  prevPhone?: string,
  prevEmail?: string,
) {
  const batch = writeBatch(db);
  batch.update(sub(shopId, 'customers', id), patch);
  if (patch.phone !== undefined && patch.phone !== prevPhone) {
    if (prevPhone) batch.delete(doc(db, 'phoneIndex', prevPhone));
    if (patch.phone) {
      batch.set(doc(db, 'phoneIndex', patch.phone), {
        shopId,
        role: 'customer' as Role,
        refId: id,
      });
    }
  }
  if (patch.email !== undefined && patch.email !== prevEmail) {
    if (prevEmail) batch.delete(doc(db, 'emailIndex', prevEmail.toLowerCase()));
    if (patch.email && typeof patch.email === 'string') {
      batch.set(doc(db, 'emailIndex', patch.email.toLowerCase()), {
        shopId,
        role: 'customer' as Role,
        refId: id,
      });
    }
  }
  fire(batch.commit(), 'updateCustomer');
}

export function saveCustomerNaap(shopId: string, id: string, naap: Naap) {
  fire(updateDoc(sub(shopId, 'customers', id), { naap }), 'saveCustomerNaap');
}

export function saveCustomerNaapAndStyle(
  shopId: string,
  id: string,
  naap: Naap,
  style: OrderStyle,
) {
  fire(updateDoc(sub(shopId, 'customers', id), { naap, style }), 'saveCustomerNaapAndStyle');
}

export function deleteCustomer(shopId: string, cust: Customer & { email?: string }) {
  const batch = writeBatch(db);
  batch.delete(sub(shopId, 'customers', cust.id));
  if (cust.phone) batch.delete(doc(db, 'phoneIndex', cust.phone));
  if (cust.email) batch.delete(doc(db, 'emailIndex', cust.email.toLowerCase()));
  fire(batch.commit(), 'deleteCustomer');
}

export function restoreCustomer(shopId: string, cust: Customer & { email?: string }) {
  const batch = writeBatch(db);
  const { id, ...rest } = cust;
  batch.set(sub(shopId, 'customers', id), rest);
  if (cust.phone) {
    batch.set(doc(db, 'phoneIndex', cust.phone), {
      shopId,
      role: 'customer' as Role,
      refId: id,
    });
  }
  if (cust.email) {
    batch.set(doc(db, 'emailIndex', cust.email.toLowerCase()), {
      shopId,
      role: 'customer' as Role,
      refId: id,
    });
  }
  fire(batch.commit(), 'restoreCustomer');
}

/** Create 35 dummy test customers with realistic naap/style for pagination testing */
export async function seedDummyCustomers(shopId: string, count: number = 35): Promise<number> {
  const batch = writeBatch(db);
  const nowMs = Date.now();
  for (let i = 1; i <= count; i++) {
    const numStr = String(i).padStart(3, '0');
    const id = newId(shopId, 'customers');
    const phone = `+923000000${numStr}`;
    const name = `Test Customer ${numStr}`;
    batch.set(sub(shopId, 'customers', id), {
      name,
      phone,
      email: `testcustomer${numStr}@example.com`,
      naap: {
        len: 160 + (i % 10),
        chest: 80 + (i % 8),
        waist: 76 + (i % 6),
        sho: 72 + (i % 4),
        slv: 96 + (i % 6),
        collarSz: 60 + (i % 4),
        daman: 88 + (i % 6),
        shal: 156 + (i % 10),
        pain: 32 + (i % 4),
      },
      style: {
        collar: i % 2,
        cuff: i % 3,
        pockets: [true, i % 2 === 0, i % 3 === 0, i % 4 === 0],
        daman: i % 2,
      },
      // Stagger createdAt so order is distinct and matches numerical order
      createdAt: nowMs - (count - i) * 60000,
    });
    batch.set(doc(db, 'phoneIndex', phone), {
      shopId,
      role: 'customer' as Role,
      refId: id,
    });
  }
  await batch.commit();
  return count;
}

/** Delete all dummy test customers (names starting with 'Test Customer ') */
export async function deleteDummyCustomers(shopId: string): Promise<number> {
  const q = query(
    col(shopId, 'customers'),
    where('name', '>=', 'Test Customer 001'),
    where('name', '<=', 'Test Customer 999\uf8ff'),
  );
  const snap = await getDocs(q);
  if (snap.empty) return 0;
  const batch = writeBatch(db);
  let count = 0;
  for (const d of snap.docs) {
    batch.delete(sub(shopId, 'customers', d.id));
    const data = d.data() as { phone?: string };
    if (data.phone) {
      batch.delete(doc(db, 'phoneIndex', data.phone));
    }
    count++;
  }
  if (count > 0) {
    await batch.commit();
  }
  return count;
}

/** Create 35 dummy test orders with varied statuses, garments, prices and due dates for pagination testing */
export async function seedDummyOrders(
  shopId: string,
  branchId: string,
  count: number = 35,
): Promise<number> {
  // First fetch existing customers or test customers to attach orders to
  const custSnap = await getDocs(query(col(shopId, 'customers'), limit(count)));
  let customerIds = custSnap.docs.map((d) => d.id);

  // If no customers exist, seed test customers first
  if (customerIds.length === 0) {
    await seedDummyCustomers(shopId, count);
    const newCustSnap = await getDocs(query(col(shopId, 'customers'), limit(count)));
    customerIds = newCustSnap.docs.map((d) => d.id);
  }

  const batch = writeBatch(db);
  const nowMs = Date.now();
  const DAY_MS = 86400000;

  for (let i = 1; i <= count; i++) {
    const id = newId(shopId, 'orders');
    const custId = customerIds[(i - 1) % customerIds.length] || newId(shopId, 'customers');
    const garment = GARMENT_KEYS[(i - 1) % GARMENT_KEYS.length];
    const status = ((i - 1) % 5) as OrderStatus; // 0: Received, 1: Cutting, 2: Stitching, 3: Ready, 4: Delivered
    const price = 1500 + ((i * 150) % 2000);
    const advance = i % 2 === 0 ? Math.floor(price * 0.5) : 0;

    // Stagger dueAt: some overdue (-2 days), some due today (0), some due soon (+2 to +7 days)
    const dueOffsetDays = (i % 7) - 2;
    const dueAt = nowMs + dueOffsetDays * DAY_MS;

    batch.set(sub(shopId, 'orders', id), {
      seq: 1000 + i,
      cust: custId,
      garment,
      items: [
        {
          g: (i - 1) % 6,
          qty: 1,
          price,
          cloth: i % 2,
          meters: 16,
          note: `Test Order #${1000 + i}`,
        },
      ],
      qty: 1,
      workerKey: 'none',
      status,
      dueAt,
      price,
      advance,
      cloth: i % 2,
      meters: 16,
      branch: branchId || 'main',
      naap: {
        len: 160 + (i % 10),
        chest: 80 + (i % 8),
        waist: 76 + (i % 6),
        sho: 72 + (i % 4),
        slv: 96 + (i % 6),
        collarSz: 60 + (i % 4),
        daman: 88 + (i % 6),
        shal: 156 + (i % 10),
        pain: 32 + (i % 4),
      },
      style: {
        collar: i % 2,
        cuff: i % 3,
        pockets: [true, i % 2 === 0, false, false],
        daman: i % 2,
      },
      note: `[Test Order] #${1000 + i}`,
      hasPhoto: false,
      log: [{ st: status, by: 'owner', at: nowMs - (count - i) * 60000 }],
      cancelled: false,
      donePieces: {},
      createdAt: nowMs - (count - i) * 60000,
    });
  }

  await batch.commit();
  return count;
}

/** Delete all dummy test orders */
export async function deleteDummyOrders(shopId: string): Promise<number> {
  const q = query(
    col(shopId, 'orders'),
    where('note', '>=', '[Test Order]'),
    where('note', '<=', '[Test Order]\uf8ff'),
  );
  const snap = await getDocs(q);
  if (snap.empty) return 0;
  const batch = writeBatch(db);
  let count = 0;
  for (const d of snap.docs) {
    batch.delete(sub(shopId, 'orders', d.id));
    count++;
  }
  if (count > 0) {
    await batch.commit();
  }
  return count;
}

/** ---------- workers ---------- */

export function addWorker(
  shopId: string,
  data: { name: string; phone: string; email?: string; role: WorkerRole; rate: number },
): string {
  const id = newId(shopId, 'workers');
  const batch = writeBatch(db);
  batch.set(sub(shopId, 'workers', id), {
    name: data.name,
    phone: data.phone,
    email: data.email ?? '',
    role: data.role,
    rate: data.rate,
    openingWeek: 0,
    createdAt: now(),
  });
  if (data.phone) {
    batch.set(doc(db, 'phoneIndex', data.phone), {
      shopId,
      role: 'worker' as Role,
      refId: id,
    });
  }
  if (data.email) {
    batch.set(doc(db, 'emailIndex', data.email.toLowerCase()), {
      shopId,
      role: 'worker' as Role,
      refId: id,
    });
  }
  fire(batch.commit(), 'addWorker');
  return id;
}

export function updateWorker(
  shopId: string,
  id: string,
  patch: Partial<Pick<Worker, 'name' | 'phone' | 'email' | 'role' | 'rate'>>,
  prevPhone?: string,
  prevEmail?: string,
) {
  const batch = writeBatch(db);
  batch.update(sub(shopId, 'workers', id), patch);
  if (patch.phone !== undefined && patch.phone !== prevPhone) {
    if (prevPhone) batch.delete(doc(db, 'phoneIndex', prevPhone));
    if (patch.phone) {
      batch.set(doc(db, 'phoneIndex', patch.phone), {
        shopId,
        role: 'worker' as Role,
        refId: id,
      });
    }
  }
  if (patch.email !== undefined && patch.email !== prevEmail) {
    if (prevEmail) batch.delete(doc(db, 'emailIndex', prevEmail.toLowerCase()));
    if (patch.email && typeof patch.email === 'string') {
      batch.set(doc(db, 'emailIndex', patch.email.toLowerCase()), {
        shopId,
        role: 'worker' as Role,
        refId: id,
      });
    }
  }
  fire(batch.commit(), 'updateWorker');
}

export function deleteWorker(shopId: string, worker: Worker & { email?: string }) {
  const batch = writeBatch(db);
  batch.delete(sub(shopId, 'workers', worker.id));
  if (worker.phone) batch.delete(doc(db, 'phoneIndex', worker.phone));
  if (worker.email) batch.delete(doc(db, 'emailIndex', worker.email.toLowerCase()));
  fire(batch.commit(), 'deleteWorker');
}

export function restoreWorker(shopId: string, worker: Worker & { email?: string }) {
  const { id, ...rest } = worker;
  const batch = writeBatch(db);
  batch.set(sub(shopId, 'workers', id), rest);
  if (worker.phone) {
    batch.set(doc(db, 'phoneIndex', worker.phone), {
      shopId,
      role: 'worker' as Role,
      refId: id,
    });
  }
  if (worker.email) {
    batch.set(doc(db, 'emailIndex', worker.email.toLowerCase()), {
      shopId,
      role: 'worker' as Role,
      refId: id,
    });
  }
  fire(batch.commit(), 'restoreWorker');
}

/** Paying wages is also a cash-book expense — write both or neither. */
export function payWages(
  shopId: string,
  opts: { workerId: string; amt: number; branch: string },
) {
  const batch = writeBatch(db);
  const payId = newId(shopId, 'wagePayments');
  batch.set(sub(shopId, 'wagePayments', payId), {
    worker: opts.workerId,
    amt: opts.amt,
    at: now(),
  } satisfies Omit<WagePayment, 'id'>);
  batch.set(sub(shopId, 'expenses', newId(shopId, 'expenses')), {
    key: 'wages',
    amt: opts.amt,
    at: now(),
    branch: opts.branch,
  } satisfies Omit<Expense, 'id'>);
  fire(batch.commit(), 'payWages');
}

/** ---------- orders ---------- */

export type OrderDraft = {
  cust: string;
  garmentIndex: number;
  items: OrderItem[];
  qty: number;
  price: number;
  advance: number;
  cloth: number;
  meters: number;
  dueAt: number;
  workerKey: string;
  naap: Naap;
  style: OrderStyle;
  note: string;
  hasPhoto: boolean;
  branch: string;
  actorId: string;
};

export function createOrder(shopId: string, d: OrderDraft): string {
  const id = newId(shopId, 'orders');
  const garment: GarmentKey = GARMENT_KEYS[d.garmentIndex] ?? 'sk2';
  const batch = writeBatch(db);

  const orderBranch = d.branch || 'main';

  batch.set(sub(shopId, 'orders', id), {
    // `seq` is filled in by `reconcileOrderSeq` once a device is online, so an
    // order booked with no signal never shows a number that might collide.
    seq: null,
    cust: d.cust,
    garment,
    items: d.items,
    qty: d.qty,
    workerKey: d.workerKey,
    status: 0,
    dueAt: d.dueAt,
    price: d.price,
    advance: d.advance,
    cloth: d.cloth,
    meters: d.meters,
    branch: orderBranch,
    naap: d.naap,
    style: d.style,
    note: d.note,
    hasPhoto: d.hasPhoto,
    log: [{ st: 0, by: d.actorId, at: now() }],
    cancelled: false,
    donePieces: {},
    createdAt: now(),
  });

  // The naap and style taken for an order becomes the customer's saved naap and style.
  batch.update(sub(shopId, 'customers', d.cust), {
    naap: d.naap,
    ...(d.style ? { style: d.style } : {}),
  });

  if (d.advance > 0) {
    batch.set(sub(shopId, 'payments', newId(shopId, 'payments')), {
      cust: d.cust,
      orderId: id,
      amt: d.advance,
      method: 'advance',
      at: now(),
      branch: orderBranch,
    } satisfies Omit<Payment, 'id'>);
  }

  fire(batch.commit(), 'createOrder');
  return id;
}

export function advanceOrder(shopId: string, o: Order, actorId: string) {
  const next = Math.min(4, o.status + 1) as OrderStatus;
  if (next >= 4) {
    void cancelOrderDeliveryNotification(o.id);
  }
  fire(
    updateDoc(sub(shopId, 'orders', o.id), {
      status: next,
      log: [...o.log, { st: next, by: actorId, at: now() }],
    }),
    'advanceOrder',
  );
}

export function assignWorker(shopId: string, orderId: string, workerKey: string) {
  fire(updateDoc(sub(shopId, 'orders', orderId), { workerKey }), 'assignWorker');
}

export function updateOrder(shopId: string, orderId: string, patch: Record<string, unknown>) {
  fire(updateDoc(sub(shopId, 'orders', orderId), patch), 'updateOrder');
}

export function setOrderCancelled(shopId: string, orderId: string, cancelled: boolean) {
  if (cancelled) {
    void cancelOrderDeliveryNotification(orderId);
  }
  fire(updateDoc(sub(shopId, 'orders', orderId), { cancelled }), 'setOrderCancelled');
}

/**
 * A karigar finishing one piece: record the wage, and when the last piece of the
 * order is done push the order straight to Ready.
 */
export function markPieceDone(
  shopId: string,
  o: Order,
  pieceKey: string,
  workerId: string,
  rate: number,
) {
  const donePieces = { ...o.donePieces, [pieceKey]: true };
  const allDone = piecesOf(o).every((p) => donePieces[p.key]);

  const batch = writeBatch(db);
  const patch: Record<string, unknown> = { donePieces };
  if (allDone && o.status < 3) {
    patch.status = 3;
    patch.log = [...o.log, { st: 3, by: workerId, at: now() }];
  }
  batch.update(sub(shopId, 'orders', o.id), patch);
  batch.set(sub(shopId, 'wageLog', newId(shopId, 'wageLog')), {
    worker: workerId,
    amt: rate,
    orderId: o.id,
    at: now(),
  } satisfies Omit<WageEntry, 'id'>);

  fire(batch.commit(), 'markPieceDone');
  return { allDone };
}

/** ---------- money ---------- */

export function collectOnOrder(
  shopId: string,
  o: Order,
  amt: number,
  method: string,
) {
  const batch = writeBatch(db);
  batch.update(sub(shopId, 'orders', o.id), { advance: o.advance + amt });
  batch.set(sub(shopId, 'payments', newId(shopId, 'payments')), {
    cust: o.cust,
    orderId: o.id,
    amt,
    method,
    at: now(),
    branch: o.branch,
  } satisfies Omit<Payment, 'id'>);
  fire(batch.commit(), 'collectOnOrder');
}

export function refundOverpay(shopId: string, o: Order, amt: number) {
  const batch = writeBatch(db);
  batch.update(sub(shopId, 'orders', o.id), { advance: o.price });
  batch.set(sub(shopId, 'payments', newId(shopId, 'payments')), {
    cust: o.cust,
    orderId: o.id,
    amt: -amt,
    method: 'refund',
    at: now(),
    branch: o.branch,
  } satisfies Omit<Payment, 'id'>);
  fire(batch.commit(), 'refundOverpay');
}

export function collectOnKhaata(shopId: string, entry: KhaataEntry, amt: number, method: string) {
  const left = Math.max(0, entry.amount - amt);
  const batch = writeBatch(db);
  batch.update(sub(shopId, 'khaata', entry.id), { amount: left, paid: left <= 0 });
  batch.set(sub(shopId, 'payments', newId(shopId, 'payments')), {
    cust: entry.cust,
    orderId: null,
    amt,
    method,
    at: now(),
    branch: entry.branch,
  } satisfies Omit<Payment, 'id'>);
  fire(batch.commit(), 'collectOnKhaata');
}

export function addKhaata(
  shopId: string,
  data: { cust: string; label: string; amount: number; branch: string },
) {
  const id = newId(shopId, 'khaata');
  fire(
    setDoc(sub(shopId, 'khaata', id), {
      ...data,
      paid: false,
      createdAt: now(),
    } satisfies Omit<KhaataEntry, 'id'>),
    'addKhaata',
  );
  return id;
}

export function addExpense(shopId: string, key: string, amt: number, branch: string) {
  const id = newId(shopId, 'expenses');
  fire(
    setDoc(sub(shopId, 'expenses', id), { key, amt, at: now(), branch } satisfies Omit<
      Expense,
      'id'
    >),
    'addExpense',
  );
  return id;
}

export function deleteExpense(shopId: string, id: string) {
  fire(deleteDoc(sub(shopId, 'expenses', id)), 'deleteExpense');
}

/** ---------- branches ---------- */

export function addBranch(shopId: string, name: string, subtitle = ''): string {
  const id = newId(shopId, 'branches');
  fire(
    setDoc(sub(shopId, 'branches', id), {
      name,
      sub: subtitle,
      createdAt: now(),
    } satisfies Omit<Branch, 'id'>),
    'addBranch',
  );
  return id;
}

/** ---------- order-number reconciliation ---------- */

/**
 * Hands human-readable numbers to orders that were created offline. Runs on any
 * online client; the transaction on `shops/{id}.seq` makes concurrent devices
 * safe. Orders keep `seq: null` (shown as a draft) until this succeeds.
 */
export async function reconcileOrderSeq(shopId: string): Promise<number> {
  const pending = await getDocs(
    query(col(shopId, 'orders'), where('seq', '==', null), orderBy('createdAt'), limit(25)),
  );
  if (pending.empty) return 0;

  let assigned = 0;
  for (const d of pending.docs) {
    try {
      await runTransaction(db, async (tx) => {
        const shopSnap = await tx.get(shopDoc(shopId));
        const current = (shopSnap.data()?.seq as number | undefined) ?? 1000;
        const orderSnap = await tx.get(sub(shopId, 'orders', d.id));
        // Another device may have won the race while we queued.
        if (!orderSnap.exists() || orderSnap.data()?.seq != null) return;
        const next = current + 1;
        tx.update(shopDoc(shopId), { seq: next });
        tx.update(sub(shopId, 'orders', d.id), { seq: next });
      });
      assigned += 1;
    } catch (e) {
      console.warn('[repo] reconcileOrderSeq failed', e);
      break;
    }
  }
  return assigned;
}

export { DEFAULT_NAAP, DEFAULT_STYLE };
