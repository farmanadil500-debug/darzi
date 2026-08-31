import { useMemo } from 'react';

import { initialsOf } from '../auth/phone';
import { dueLabel } from '../i18n/dates';
import { useLang } from '../i18n/LangProvider';
import {
  daysBetween,
  garmentIndex,
  isOverdue,
  orderQty,
  orderRemaining,
  type Customer,
  type Order,
  type Worker,
} from './model';
import { useShop } from './ShopProvider';

/**
 * Everything the screens need that is computed from the raw collections.
 * Kept in one hook so the label logic (names, garment descriptions, due dates)
 * can't drift between the orders list, the detail screen and notifications.
 */
export function useDerived() {
  const shop = useShop();
  const { L, lang } = useLang();
  const { customers, workers, orders, payments, khaata, expenses, wageLog, wagePayments, branch, branches } =
    shop;

  return useMemo(() => {
    const custById = new Map(customers.map((c) => [c.id, c]));
    const workerById = new Map(workers.map((w) => [w.id, w]));

    const custName = (id: string) => custById.get(id)?.name ?? '—';
    const workerName = (id: string) =>
      id === 'none' ? L.unassignedWorker : (workerById.get(id)?.name ?? '—');
    const custInitials = (id: string) => initialsOf(custById.get(id)?.name);
    const workerInitials = (id: string) => initialsOf(workerById.get(id)?.name);

    /** "2× Shalwar Kameez + 1× Waistcoat" */
    const describe = (o: Order) => {
      if (o.items.length > 1) {
        return o.items.map((it) => `${it.qty || 1}× ${L.garments[it.g]}`).join(' + ');
      }
      const n = orderQty(o);
      const name = L.garments[o.items[0]?.g ?? garmentIndex(o.garment)] ?? L.garmentDesc[o.garment];
      return (n > 1 ? `${n}× ` : '') + name;
    };

    const styleLine = (o: Order | null | undefined) => {
      if (!o?.style) return '';
      const parts = [L.styleGroups[0][o.style.collar ?? 0], L.styleGroups[1][o.style.cuff ?? 0]];
      (o.style.pockets ?? []).forEach((on, i) => {
        if (on && L.styleGroups[2]?.[i]) parts.push(L.styleGroups[2][i]);
      });
      parts.push(L.styleGroups[3][o.style.daman ?? 0]);
      return parts.filter(Boolean).join(' · ');
    };

    const due = (o: Order) =>
      dueLabel(o.dueAt, lang, {
        today: L.todayWord,
        tomorrow: L.tomorrow,
        lateOne: L.dayLate,
        lateMany: L.daysLate,
      });

    /** Order number for display — falls back to a draft tag until seq is assigned. */
    const orderNo = (o: Order) => (o.seq == null ? L.draftOrder : `#${o.seq}`);

    const activeBranch = branch || branches[0]?.id || 'main';
    const isSingleBranch = branches.length <= 1;

    const matchesBranch = (itemBranch?: string) => {
      if (!itemBranch) return true;
      if (isSingleBranch) return true;
      return itemBranch === activeBranch;
    };

    const branchOrders = orders.filter((o) => matchesBranch(o.branch) && !o.cancelled);
    const cancelledOrders = orders.filter((o) => matchesBranch(o.branch) && o.cancelled);

    const overdue = (o: Order) => isOverdue(o);
    /** Due today or already late — the number on the red stat tile. */
    const needsAttentionToday = (o: Order) =>
      o.status < 3 && daysBetween(Date.now(), o.dueAt) <= 0;

    /** Outstanding money: unpaid order balances + standing khaata entries. */
    const udhaarTotal =
      branchOrders.reduce((a, o) => a + orderRemaining(o), 0) +
      khaata.filter((k) => !k.paid && matchesBranch(k.branch)).reduce((a, k) => a + k.amount, 0);

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayMs = todayStart.getTime();

    const collectedToday = payments
      .filter((p) => matchesBranch(p.branch) && p.at >= todayMs)
      .reduce((a, p) => a + p.amt, 0);

    const todayExpenses = expenses.filter((e) => matchesBranch(e.branch) && e.at >= todayMs);
    const expenseTotal = todayExpenses.reduce((a, e) => a + e.amt, 0);

    /** Wage still owed to a karigar: opening balance + piece work − payments made. */
    const workerDue = (w: Worker) => {
      const earned = wageLog.filter((e) => e.worker === w.id).reduce((a, e) => a + e.amt, 0);
      const paid = wagePayments.filter((p) => p.worker === w.id).reduce((a, p) => a + p.amt, 0);
      return Math.max(0, w.openingWeek + earned - paid);
    };
    const workerPaid = (w: Worker) =>
      wagePayments.filter((p) => p.worker === w.id).reduce((a, p) => a + p.amt, 0);
    const workerEarned = (id: string) =>
      wageLog.filter((e) => e.worker === id).reduce((a, e) => a + e.amt, 0);
    const workerEarnedToday = (id: string) =>
      wageLog.filter((e) => e.worker === id && e.at >= todayMs).reduce((a, e) => a + e.amt, 0);

    /** Money a customer still owes across orders and standing udhaar. */
    const customerDue = (c: Customer) =>
      orders.filter((o) => o.cust === c.id && !o.cancelled).reduce((a, o) => a + orderRemaining(o), 0) +
      khaata.filter((k) => k.cust === c.id && !k.paid).reduce((a, k) => a + k.amount, 0);

    /** Pieces still to sew for a karigar, across every open order. */
    const pendingPieces = (workerId: string) =>
      orders
        .filter((o) => o.workerKey === workerId && o.status < 4 && !o.cancelled)
        .reduce((n, o) => {
          const doneCount = Object.values(o.donePieces ?? {}).filter(Boolean).length;
          return n + Math.max(0, orderQty(o) - doneCount);
        }, 0);

    /** Filtered order lists for urgent action alerts */
    const overdueOrders = branchOrders.filter((o) => isOverdue(o));
    const readyOrders = branchOrders.filter((o) => o.status === 3);
    const unassignedOrders = branchOrders.filter((o) => (o.workerKey === 'none' || !o.workerKey) && o.status < 3);

    const dueTodayOrders = branchOrders.filter((o) => {
      if (o.status >= 3 || !o.dueAt) return false;
      const dueDt = new Date(o.dueAt);
      return (
        dueDt.getDate() === todayStart.getDate() &&
        dueDt.getMonth() === todayStart.getMonth() &&
        dueDt.getFullYear() === todayStart.getFullYear()
      );
    });

    const tomorrowDate = new Date(todayStart.getFullYear(), todayStart.getMonth(), todayStart.getDate() + 1);
    const tomorrowOrders = branchOrders.filter((o) => {
      if (o.status >= 3 || !o.dueAt) return false;
      const dueDt = new Date(o.dueAt);
      return (
        dueDt.getDate() === tomorrowDate.getDate() &&
        dueDt.getMonth() === tomorrowDate.getMonth() &&
        dueDt.getFullYear() === tomorrowDate.getFullYear()
      );
    });

    /** Unified single-source-of-truth alert count for Bell badge and Headers */
    const alertsCount =
      branchOrders.filter((o) => isOverdue(o) || o.status === 3 || o.workerKey === 'none' || !o.workerKey).length +
      (udhaarTotal > 0 ? 1 : 0);

    return {
      custById,
      workerById,
      custName,
      workerName,
      custInitials,
      workerInitials,
      describe,
      styleLine,
      due,
      orderNo,
      overdue,
      needsAttentionToday,
      branchOrders,
      cancelledOrders,
      overdueOrders,
      dueTodayOrders,
      readyOrders,
      unassignedOrders,
      tomorrowOrders,
      alertsCount,
      udhaarTotal,
      collectedToday,
      todayExpenses,
      expenseTotal,
      todayMs,
      workerDue,
      workerPaid,
      workerEarned,
      workerEarnedToday,
      customerDue,
      pendingPieces,
    };
  }, [customers, workers, orders, payments, khaata, expenses, wageLog, wagePayments, branch, L, lang]);
}
