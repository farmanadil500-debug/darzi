import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { useAuth, useEffectiveIdentity } from '../../src/auth/AuthProvider';
import { rs } from '../../src/data/model';
import { useShop } from '../../src/data/ShopProvider';
import { useDerived } from '../../src/data/useDerived';
import { dayMonth } from '../../src/i18n/dates';
import { useLang } from '../../src/i18n/LangProvider';
import { color, radius } from '../../src/theme/tokens';
import { adjust } from '../../src/utils/adjust';
import { Btn, Card, Col, EmptyState, Row } from '../../src/ui/primitives';
import { Screen } from '../../src/ui/Screen';
import { ConfirmDialog } from '../../src/ui/Sheet';
import { SyncBanner } from '../../src/ui/SyncBanner';
import { Cap, Txt } from '../../src/ui/Txt';

const WEEK_MS = 7 * 86400000;

export default function Wages() {
  const router = useRouter();
  const { L, lang } = useLang();
  const { record, signOut } = useAuth();
  const { refId } = useEffectiveIdentity();
  const { workers, wageLog, wagePayments } = useShop();
  const d = useDerived();
  const [confirmOut, setConfirmOut] = useState(false);

  const me = workers.find((w) => w.id === refId);
  const rate = me?.rate ?? 0;

  const { weeks, earned, paid, due } = useMemo(() => {
    const mine = wageLog.filter((e) => e.worker === refId);
    const minePaid = wagePayments.filter((p) => p.worker === refId);

    // Bucket piece-work into calendar weeks, most recent first.
    const buckets = new Map<number, { total: number; pieces: number }>();
    mine.forEach((e) => {
      const monday = e.at - ((new Date(e.at).getDay() + 6) % 7) * 86400000;
      const key = new Date(monday).setHours(0, 0, 0, 0);
      const cur = buckets.get(key) ?? { total: 0, pieces: 0 };
      cur.total += e.amt;
      cur.pieces += 1;
      buckets.set(key, cur);
    });

    return {
      weeks: [...buckets.entries()].sort((a, b) => b[0] - a[0]).slice(0, 8),
      earned: mine.reduce((a, e) => a + e.amt, 0),
      paid: minePaid.reduce((a, p) => a + p.amt, 0),
      due: me ? d.workerDue(me) : 0,
    };
  }, [wageLog, wagePayments, refId, me, d]);

  const thisWeekStart = Date.now() - ((new Date().getDay() + 6) % 7) * 86400000;
  const thisWeek = wageLog
    .filter((e) => e.worker === refId && e.at >= new Date(thisWeekStart).setHours(0, 0, 0, 0))
    .reduce((a, e) => a + e.amt, 0);

  return (
    <Screen>
      <View style={{ backgroundColor: color.green, paddingHorizontal: adjust(22), paddingTop: adjust(14, 'height'), paddingBottom: adjust(18, 'height') }}>
        <Txt head size={adjust(21)} weight="bold" colour={color.cream}>
          {L.myWages}
        </Txt>
        <Row gap={adjust(10)} style={{ marginTop: adjust(14, 'height') }}>
          <Col gap={adjust(2, 'height')} style={{ flex: 1, backgroundColor: color.overlayLight, borderRadius: radius.md, padding: adjust(12) }}>
            <Txt num size={adjust(20)} weight="heavy" colour={color.gold}>
              {rs(thisWeek)}
            </Txt>
            <Txt size={adjust(11.5)} colour={color.onGreenMuted}>
              {L.thisWeek}
            </Txt>
          </Col>
          <Col gap={adjust(2, 'height')} style={{ flex: 1, backgroundColor: color.overlayLight, borderRadius: radius.md, padding: adjust(12) }}>
            <Txt num size={adjust(20)} weight="heavy" colour={color.cream}>
              {rs(due)}
            </Txt>
            <Txt size={adjust(11.5)} colour={color.onGreenMuted}>
              {L.stillDue}
            </Txt>
          </Col>
        </Row>
        <Txt size={adjust(12)} colour={color.onGreenFaint} style={{ marginTop: adjust(10, 'height') }}>
          Rs {rate} {L.perPiece} · {L.paidFriday}
        </Txt>
      </View>

      <SyncBanner />

      <ScrollView contentContainerStyle={{ padding: adjust(22), paddingBottom: adjust(32, 'height'), gap: adjust(12, 'height') }}>
        <Card>
          <Col gap={adjust(9, 'height')}>
            <Row gap={adjust(10)}>
              <Txt size={adjust(14)} colour={color.muted} style={{ flex: 1 }}>
                {L.todayEarning}
              </Txt>
              <Txt num size={adjust(15)} weight="bold">
                {rs(d.workerEarnedToday(refId ?? ''))}
              </Txt>
            </Row>
            <Row gap={adjust(10)}>
              <Txt size={adjust(14)} colour={color.muted} style={{ flex: 1 }}>
                {L.wagePaidCap}
              </Txt>
              <Txt num size={adjust(15)} weight="bold" colour={color.green}>
                {rs(paid)}
              </Txt>
            </Row>
            <View style={{ height: 1, backgroundColor: color.border }} />
            <Row gap={adjust(10)}>
              <Txt size={adjust(14.5)} weight="heavy" style={{ flex: 1 }}>
                {L.wageDue}
              </Txt>
              <Txt num size={adjust(19)} weight="heavy" colour={due > 0 ? color.goldDeep : color.green}>
                {rs(due)}
              </Txt>
            </Row>
          </Col>
        </Card>

        <Cap colour={color.muted}>{L.pastWeeks}</Cap>
        {weeks.length === 0 ? (
          <EmptyState icon="cash-outline" title={L.noWork} sub={L.noWorkSub} />
        ) : (
          weeks.map(([start, w]) => (
            <Card key={start}>
              <Row gap={adjust(10)}>
                <Col style={{ flex: 1 }}>
                  <Txt size={adjust(14)} weight="bold">
                    {L.weekWord} {dayMonth(start, lang)}
                  </Txt>
                  <Txt size={adjust(12.5)} colour={color.muted}>
                    {w.pieces} {L.pieces} · {dayMonth(start + WEEK_MS - 86400000, lang)}
                  </Txt>
                </Col>
                <Txt num size={adjust(15)} weight="heavy">
                  {rs(w.total)}
                </Txt>
              </Row>
            </Card>
          ))
        )}

        <Txt size={adjust(12)} colour={color.faint} center style={{ marginTop: adjust(4, 'height') }}>
          {rs(earned)} {L.totalWord}
        </Txt>

        {record?.role === 'worker' && (
          <Btn label={L.logoutWord} tone="danger" onPress={() => setConfirmOut(true)} />
        )}
      </ScrollView>

      <ConfirmDialog
        visible={confirmOut}
        title={L.logoutWord}
        body={L.switchRole}
        okLabel={L.logoutWord}
        cancelLabel={L.cancelWord}
        onCancel={() => setConfirmOut(false)}
        onOk={() => {
          setConfirmOut(false);
          void signOut().then(() => router.replace('/(auth)/login'));
        }}
      />
    </Screen>
  );
}
