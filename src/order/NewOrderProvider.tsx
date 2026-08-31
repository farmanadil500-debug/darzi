import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

import {
  ALTERATION_INDEX,
  DEFAULT_STYLE,
  naapOf,
  startOfDay,
  type Naap,
  type OrderItem,
  type OrderStyle,
} from '../data/model';

/**
 * The four-step booking wizard writes nothing to Firestore until the final
 * "Create order" tap, so an abandoned draft leaves no orphan documents.
 */
export type Draft = {
  cust: string | null;
  /** index into L.garments; null while the garment step is unanswered */
  garment: number | null;
  qty: number;
  price: number;
  naap: Naap;
  style: OrderStyle;
  /** Extra garments added via "add another cloth" */
  items: OrderItem[];
  cloth: number;
  /** quarter-metres */
  meters: number;
  dueAt: number;
  advanceOption: number;
  workerKey: string;
  note: string;
  hasPhoto: boolean;
  payMethod: number;
  /** Set when editing the naap of an existing order rather than booking a new one */
  editingOrder: string | null;
  /** Set when editing a customer's default naap & style from customer profile */
  editingCustomer: string | null;
};

const blank = (): Draft => ({
  cust: null,
  garment: null,
  qty: 1,
  price: 2500,
  naap: naapOf(),
  style: { ...DEFAULT_STYLE, pockets: [...DEFAULT_STYLE.pockets] },
  items: [],
  cloth: 0,
  meters: 20,
  dueAt: startOfDay(Date.now()) + 3 * 86400000,
  advanceOption: 0,
  workerKey: 'none',
  note: '',
  hasPhoto: false,
  payMethod: 0,
  editingOrder: null,
  editingCustomer: null,
});

type NewOrderValue = {
  draft: Draft;
  patch: (p: Partial<Draft>) => void;
  reset: () => void;
  /** Push the current garment onto `items` and clear the per-garment fields */
  addAnother: () => void;
  /** price × qty for the current garment plus everything already in `items` */
  grandTotal: number;
  advanceAmount: number;
  isAlteration: boolean;
};

const Ctx = createContext<NewOrderValue | null>(null);

export function NewOrderProvider({ children }: { children: React.ReactNode }) {
  const [draft, setDraft] = useState<Draft>(blank);

  const patch = useCallback((p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p })), []);
  const reset = useCallback(() => setDraft(blank()), []);

  const addAnother = useCallback(() => {
    setDraft((d) => ({
      ...d,
      items: [
        ...d.items,
        {
          g: d.garment ?? 0,
          qty: d.qty,
          price: d.price,
          cloth: d.cloth,
          meters: d.meters,
          note: d.note,
        },
      ],
      garment: null,
      qty: 1,
      cloth: 0,
      meters: 20,
      note: '',
    }));
  }, []);

  const value = useMemo<NewOrderValue>(() => {
    const itemsTotal = draft.items.reduce((a, it) => a + it.price * it.qty, 0);
    const grandTotal = itemsTotal + draft.price * draft.qty;
    const advanceAmount = [0, 1000, 2000, Math.round(grandTotal / 2)][draft.advanceOption] ?? 0;
    return {
      draft,
      patch,
      reset,
      addAnother,
      grandTotal,
      // Never let a preset advance exceed the bill.
      advanceAmount: Math.min(advanceAmount, grandTotal),
      isAlteration: draft.garment === ALTERATION_INDEX,
    };
  }, [draft, patch, reset, addAnother]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useNewOrder() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useNewOrder must be used inside <NewOrderProvider>');
  return v;
}
