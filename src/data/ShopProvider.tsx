import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, onSnapshot, orderBy, query } from '@react-native-firebase/firestore';
import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useAuth } from '../auth/AuthProvider';
import { db } from '../firebase';
import { useSync } from '../firebase/sync';
import type {
  Branch,
  Customer,
  Expense,
  KhaataEntry,
  Order,
  Payment,
  Shop,
  WageEntry,
  WagePayment,
  Worker,
} from './model';
import { col, reconcileOrderSeq } from './repo';

const BRANCH_KEY = 'darzi.branch';

type ShopState = {
  shop: Shop | null;
  branches: Branch[];
  customers: Customer[];
  workers: Worker[];
  orders: Order[];
  payments: Payment[];
  khaata: KhaataEntry[];
  expenses: Expense[];
  wageLog: WageEntry[];
  wagePayments: WagePayment[];
  /** Currently selected branch id ('' before branches load) */
  branch: string;
  setBranch: (id: string) => void;
  loading: boolean;
  /** Any collection has unsynced local writes */
  pending: boolean;
};

const empty: ShopState = {
  shop: null,
  branches: [],
  customers: [],
  workers: [],
  orders: [],
  payments: [],
  khaata: [],
  expenses: [],
  wageLog: [],
  wagePayments: [],
  branch: '',
  setBranch: () => {},
  loading: true,
  pending: false,
};

const Ctx = createContext<ShopState>(empty);

type Named = keyof Pick<
  ShopState,
  | 'branches'
  | 'customers'
  | 'workers'
  | 'orders'
  | 'payments'
  | 'khaata'
  | 'expenses'
  | 'wageLog'
  | 'wagePayments'
>;

/** collection name → ordering field */
const COLLECTIONS: { key: Named; name: string; order: string; desc?: boolean }[] = [
  { key: 'branches', name: 'branches', order: 'createdAt' },
  { key: 'customers', name: 'customers', order: 'createdAt', desc: true },
  { key: 'workers', name: 'workers', order: 'createdAt' },
  { key: 'orders', name: 'orders', order: 'createdAt', desc: true },
  { key: 'payments', name: 'payments', order: 'at', desc: true },
  { key: 'khaata', name: 'khaata', order: 'createdAt', desc: true },
  { key: 'expenses', name: 'expenses', order: 'at', desc: true },
  { key: 'wageLog', name: 'wageLog', order: 'at', desc: true },
  { key: 'wagePayments', name: 'wagePayments', order: 'at', desc: true },
];

export function ShopProvider({ children }: { children: React.ReactNode }) {
  const { record } = useAuth();
  const { online, setPending } = useSync();
  const shopId = record?.shopId ?? null;

  const [shop, setShop] = useState<Shop | null>(null);
  const [lists, setLists] = useState<Record<Named, unknown[]>>(
    () =>
      Object.fromEntries(COLLECTIONS.map((c) => [c.key, [] as unknown[]])) as unknown as Record<
        Named,
        unknown[]
      >,
  );
  const [branch, setBranchState] = useState('');
  const [loaded, setLoaded] = useState<Set<string>>(new Set());
  const pendingSets = useRef<Record<string, boolean>>({});
  const [pending, setPendingLocal] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(BRANCH_KEY).then((v) => v && setBranchState(v));
  }, []);

  const setBranch = useMemo(
    () => (id: string) => {
      setBranchState(id);
      void AsyncStorage.setItem(BRANCH_KEY, id);
    },
    [],
  );

  // Reset all state when shopId changes (e.g. stale cache cleared by server)
  useEffect(() => {
    setShop(null);
    setBranchState('');
    void AsyncStorage.removeItem(BRANCH_KEY);
    setLists(
      Object.fromEntries(COLLECTIONS.map((c) => [c.key, [] as unknown[]])) as unknown as Record<
        Named,
        unknown[]
      >,
    );
    setLoaded(new Set());
    pendingSets.current = {};
    setPendingLocal(false);
  }, [shopId]);

  // Shop document
  useEffect(() => {
    if (!shopId) {
      setShop(null);
      return;
    }
    return onSnapshot(
      doc(db, 'shops', shopId),
      (snap) => {
        if (snap && snap.exists()) {
          const shopData = { id: snap.id, ...(snap.data() as object) } as Shop;
          setShop(shopData);
          if (shopData.name) {
            AsyncStorage.getItem('darzi.lastAccount').then((raw) => {
              const current = raw ? JSON.parse(raw) : {};
              const initials = shopData.name
                .split(' ')
                .map((w) => w[0])
                .slice(0, 2)
                .join('')
                .toUpperCase() || shopData.name.slice(0, 2).toUpperCase();
              const updated = {
                ...current,
                name: shopData.name,
                initials,
              };
              void AsyncStorage.setItem('darzi.lastAccount', JSON.stringify(updated));
            });
          }
        } else {
          setShop(null);
        }
        setLoaded((s) => new Set(s).add('shop'));
      },
      (e) => {
        console.warn('[shop] shop doc listener error', e);
        setLoaded((s) => new Set(s).add('shop'));
      },
    );
  }, [shopId]);

  // One listener per collection. `includeMetadataChanges` is what lets the UI
  // distinguish "saved locally" from "confirmed by the server".
  useEffect(() => {
    if (!shopId) return;
    const unsubs = COLLECTIONS.map((c) =>
      onSnapshot(
        col(shopId, c.name),
        { includeMetadataChanges: true },
        (snap) => {
          const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) }));
          rows.sort((a: any, b: any) => {
            const aVal = a[c.order] ?? 0;
            const bVal = b[c.order] ?? 0;
            return c.desc ? bVal - aVal : aVal - bVal;
          });
          setLists((prev) => ({ ...prev, [c.key]: rows }));
          pendingSets.current[c.key] = snap.metadata.hasPendingWrites;
          setPendingLocal(Object.values(pendingSets.current).some(Boolean));
          setLoaded((s) => new Set(s).add(c.key));
        },
        (e) => {
          console.warn(`[shop] ${c.name} listener error`, e);
          setLoaded((s) => new Set(s).add(c.key));
        },
      ),
    );
    return () => unsubs.forEach((u) => u());
  }, [shopId]);

  useEffect(() => setPending(pending), [pending, setPending]);

  // Hand out order numbers for anything booked offline, once we're back online.
  // Gated on there actually being an unnumbered order so a busy snapshot stream
  // doesn't fire a billable query on every write.
  const unnumbered = (lists.orders as Order[]).some((o) => o.seq == null);
  useEffect(() => {
    if (!shopId || !online || !unnumbered) return;
    void reconcileOrderSeq(shopId);
  }, [shopId, online, unnumbered]);

  const branches = lists.branches as Branch[];
  const effectiveBranch =
    (branch && branches.some((b) => b.id === branch) ? branch : branches[0]?.id) || 'main';

  // Default to the first branch, and recover if the saved one was deleted.
  useEffect(() => {
    if (!branches.length) return;
    if (!branch || !branches.some((b) => b.id === branch)) setBranch(branches[0].id);
  }, [branches, branch, setBranch]);

  const value = useMemo<ShopState>(
    () => ({
      shop,
      branches,
      customers: lists.customers as Customer[],
      workers: lists.workers as Worker[],
      orders: lists.orders as Order[],
      payments: lists.payments as Payment[],
      khaata: lists.khaata as KhaataEntry[],
      expenses: lists.expenses as Expense[],
      wageLog: lists.wageLog as WageEntry[],
      wagePayments: lists.wagePayments as WagePayment[],
      branch: effectiveBranch,
      setBranch,
      loading: !!shopId && loaded.size < COLLECTIONS.length + 1,
      pending,
    }),
    [shop, branches, lists, effectiveBranch, setBranch, shopId, loaded, pending],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useShop() {
  return useContext(Ctx);
}
