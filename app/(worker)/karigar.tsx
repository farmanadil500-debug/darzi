import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { useAuth, useEffectiveIdentity } from '../../src/auth/AuthProvider';
import { NAAP_KEYS, naapOf, piecesOf, quarters, rs, type Order } from '../../src/data/model';
import { markPieceDone } from '../../src/data/repo';
import { useShop } from '../../src/data/ShopProvider';
import { useDerived } from '../../src/data/useDerived';
import { useLang } from '../../src/i18n/LangProvider';
import { color, radius } from '../../src/theme/tokens';
import { adjust } from '../../src/utils/adjust';
import { Avatar, Btn, Card, Col, EmptyState, Row } from '../../src/ui/primitives';
import { Screen } from '../../src/ui/Screen';
import { Sheet } from '../../src/ui/Sheet';
import { SyncBanner } from '../../src/ui/SyncBanner';
import { useToast } from '../../src/ui/Toast';
import { Cap, Txt } from '../../src/ui/Txt';

type QueueRow = {
  key: string;
  order: Order;
  pieceKey: string;
  title: string;
  sub: string;
  rate: number;
  done: boolean;
};

export default function Karigar() {
  const { L, isUr } = useLang();
  const { record, viewAs, setViewAs } = useAuth();
  const { refId } = useEffectiveIdentity();
  const { orders, workers, customers } = useShop();
  const d = useDerived();
  const { toast } = useToast();

  const [openNaap, setOpenNaap] = useState<string | null>(null);
  const [switching, setSwitching] = useState(false);

  const shopId = record?.shopId ?? '';
  const me = workers.find((w) => w.id === refId);
  const rate = me?.rate ?? 0;

  const queue = useMemo<QueueRow[]>(() => {
    const rows: QueueRow[] = [];
    orders
      .filter((o) => o.workerKey === refId && o.status < 4 && !o.cancelled)
      .forEach((o) => {
        piecesOf(o).forEach((p) => {
          rows.push({
            key: `${o.id}:${p.key}`,
            order: o,
            pieceKey: p.key,
            title: `${d.orderNo(o)} · ${L.garments[p.g]}${p.label ? ` (${p.label})` : ''}`,
            sub: [d.custName(o.cust), o.note || d.styleLine(o)].filter(Boolean).join(' · '),
            rate,
            done: !!o.donePieces?.[p.key],
          });
        });
      });
    // Unfinished pieces first — that's the actual work list.
    return rows.sort((a, b) => Number(a.done) - Number(b.done));
  }, [orders, refId, d, L, rate]);

  const pending = queue.filter((r) => !r.done);
  const earnedToday = d.workerEarnedToday(refId ?? '');
  const donePiecesToday = Math.round(rate > 0 ? earnedToday / rate : 0);

  const finish = (row: QueueRow) => {
    const { allDone } = markPieceDone(shopId, row.order, row.pieceKey, refId ?? '', rate);
    toast(
      allDone && row.order.status < 3
        ? `${L.toastAuto}${row.order.seq ?? ''} ${L.toastAutoEnd}`
        : `${L.toastDone} ${rs(rate)}`,
      allDone && row.order.status < 3 ? 'sparkles' : 'checkmark-circle',
    );
  };

  // Only an owner may look at another karigar's queue; a karigar sees just their own.
  const canSwitch = record?.role === 'owner';
  const otherWorkers = workers.filter((w) => w.id !== refId);

  return (
    <Screen>
      <View style={{ backgroundColor: color.green, paddingHorizontal: adjust(22), paddingTop: adjust(14, 'height'), paddingBottom: adjust(18, 'height') }}>
        <Row gap={adjust(12)}>
          <Avatar initials={d.workerInitials(refId ?? '')} />
          <Col style={{ flex: 1 }}>
            <Cap>{me ? L.workerRoles[me.role] : L.karigarCap}</Cap>
            <Txt head size={adjust(20)} weight="bold" colour={color.cream}>
              {me?.name ?? '—'}
            </Txt>
          </Col>
          {canSwitch && (
            <Pressable
              onPress={() => setSwitching(true)}
              style={{
                borderWidth: 1,
                borderColor: color.gold,
                borderRadius: radius.chip,
                paddingVertical: adjust(8, 'height'),
                paddingHorizontal: adjust(13),
              }}>
              <Row gap={adjust(5)} align="center">
                <Ionicons name="swap-horizontal" size={13} color={color.gold} />
                <Txt size={adjust(12.5)} weight="bold" colour={color.gold}>
                  {L.switchShort}
                </Txt>
              </Row>
            </Pressable>
          )}
        </Row>

        <Row gap={adjust(10)} style={{ marginTop: adjust(14, 'height') }}>
          <Col gap={adjust(2, 'height')} style={{ flex: 1, backgroundColor: color.overlayLight, borderRadius: radius.md, padding: adjust(12) }}>
            <Txt num size={adjust(20)} weight="heavy" colour={color.gold}>
              {rs(earnedToday)}
            </Txt>
            <Txt size={adjust(11.5)} colour={color.onGreenMuted}>
              {L.todayEarning} · {donePiecesToday} {L.pieces}
            </Txt>
          </Col>
          <Col gap={adjust(2, 'height')} style={{ flex: 1, backgroundColor: color.overlayLight, borderRadius: radius.md, padding: adjust(12) }}>
            <Txt num size={adjust(20)} weight="heavy" colour={color.cream}>
              {pending.length}
            </Txt>
            <Txt size={adjust(11.5)} colour={color.onGreenMuted}>
              {pending.length === 1 ? L.piecePending : L.piecesPending}
            </Txt>
          </Col>
        </Row>
      </View>

      <SyncBanner />

      <ScrollView contentContainerStyle={{ padding: adjust(22), paddingBottom: adjust(32, 'height'), gap: adjust(10, 'height') }}>
        <Cap colour={color.muted}>{L.myQueue}</Cap>

        {queue.length === 0 ? (
          <EmptyState icon="shirt-outline" title={L.noWork} sub={L.noWorkSub} />
        ) : (
          queue.map((row) => {
            const naapShown = openNaap === row.key;
            const naap = naapOf(
              customers.find((c) => c.id === row.order.cust)?.naap,
              row.order.naap,
            );
            return (
              <Card key={row.key} borderColour={row.done ? color.border : color.gold}>
                <Row gap={adjust(10)}>
                  <Col style={{ flex: 1 }}>
                    <Txt num size={adjust(14.5)} weight="bold" colour={row.done ? color.faint : color.ink}>
                      {row.title}
                    </Txt>
                    <Txt size={adjust(12.5)} colour={color.muted} numberOfLines={2}>
                      {row.sub}
                    </Txt>
                  </Col>
                  <Txt num size={adjust(14)} weight="heavy" colour={color.goldDeep}>
                    {rs(row.rate)}
                  </Txt>
                </Row>

                <Pressable onPress={() => setOpenNaap(naapShown ? null : row.key)} style={{ marginTop: adjust(10, 'height') }}>
                  <Row gap={adjust(5)} align="center">
                    <Ionicons name="body-outline" size={14} color={color.gold} />
                    <Txt size={adjust(13)} weight="bold" colour={color.gold}>
                      {naapShown ? L.hideNaap : L.showNaap}
                    </Txt>
                  </Row>
                </Pressable>

                {naapShown && (
                  <View style={{ marginTop: adjust(10, 'height'), flexDirection: 'row', flexWrap: 'wrap', gap: adjust(8) }}>
                    {NAAP_KEYS.map((key, i) => (
                      <Col
                        key={key}
                        gap={adjust(2, 'height')}
                        style={{
                          width: '30%',
                          flexGrow: 1,
                          backgroundColor: color.neutralBg,
                          borderRadius: radius.sm,
                          padding: adjust(8),
                        }}>
                        <Txt size={adjust(10.5)} colour={color.muted} numberOfLines={1}>
                          {L.naapFields[i]}
                        </Txt>
                        <Txt num size={adjust(15)} weight="heavy">
                          {quarters(naap[key])}
                        </Txt>
                      </Col>
                    ))}
                  </View>
                )}

                {row.done ? (
                  <Row gap={adjust(6)} align="center" style={{ marginTop: adjust(11, 'height') }}>
                    <Ionicons name="checkmark-circle" size={16} color={color.green} />
                    <Txt size={adjust(13.5)} weight="heavy" colour={color.green}>
                      {L.done}
                    </Txt>
                  </Row>
                ) : (
                  <Btn
                    label={L.done}
                    icon="checkmark-circle"
                    tone="green"
                    onPress={() => finish(row)}
                    style={{ marginTop: adjust(11, 'height'), paddingVertical: adjust(12, 'height') }}
                  />
                )}
              </Card>
            );
          })
        )}
      </ScrollView>

      <Sheet visible={switching} onClose={() => setSwitching(false)} title={L.switchAcct}>
        {viewAs && (
          <Card onPress={() => { setViewAs(null); setSwitching(false); }}>
            <Row gap={adjust(12)}>
              <Ionicons name="storefront" size={20} color={color.green} />
              <Col style={{ flex: 1 }}>
                <Txt size={adjust(15)} weight="bold">
                  {L.ownerAcct}
                </Txt>
                <Txt size={adjust(12.5)} colour={color.muted}>
                  {L.ownerAcctSub}
                </Txt>
              </Col>
            </Row>
          </Card>
        )}
        <Cap colour={color.muted}>{L.otherKarigars}</Cap>
        {otherWorkers.map((w) => (
          <Card
            key={w.id}
            onPress={() => {
              setViewAs({ role: 'worker', refId: w.id });
              setSwitching(false);
              toast(w.name, 'swap-horizontal');
            }}>
            <Row gap={adjust(12)}>
              <Avatar initials={d.workerInitials(w.id)} />
              <Col style={{ flex: 1 }}>
                <Txt size={adjust(15)} weight="bold">
                  {w.name}
                </Txt>
                <Txt size={adjust(12.5)} colour={color.muted}>
                  {L.workerRoles[w.role]} ·{' '}
                  {d.pendingPieces(w.id) > 0
                    ? `${d.pendingPieces(w.id)} ${L.piecesPending}`
                    : L.noPending}
                </Txt>
              </Col>
            </Row>
          </Card>
        ))}
      </Sheet>
    </Screen>
  );
}
