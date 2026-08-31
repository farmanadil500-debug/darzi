import { useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { ScrollView, View } from 'react-native';

import { garmentIndex, rs } from '../src/data/model';
import { useShop } from '../src/data/ShopProvider';
import { useDerived } from '../src/data/useDerived';
import { monthName } from '../src/i18n/dates';
import { useLang } from '../src/i18n/LangProvider';
import { color, shadow } from '../src/theme/tokens';
import { adjust } from '../src/utils/adjust';
import { Col, Row, SectionHeader } from '../src/ui/primitives';
import { Screen, TopBar } from '../src/ui/Screen';
import { Txt } from '../src/ui/Txt';

const MONTHS_SHOWN = 5;

const GARMENT_EMOJIS: Record<number, string> = {
  0: '🧵',
  1: '👗',
  2: '🦺',
  3: '🎓',
  4: '👔',
  5: '✂️',
};

export default function Reports() {
  const router = useRouter();
  const { L, lang, isUr } = useLang();
  const { orders, customers, shop, branch } = useShop();
  const d = useDerived();

  const stats = useMemo(() => {
    const live = orders.filter((o) => (branch ? o.branch === branch : true) && !o.cancelled);

    // Last five calendar months of booked value, oldest first.
    const now = new Date();
    const buckets = Array.from({ length: MONTHS_SHOWN }, (_, i) => {
      const dt = new Date(now.getFullYear(), now.getMonth() - (MONTHS_SHOWN - 1 - i), 1);
      return { month: dt.getMonth(), year: dt.getFullYear(), total: 0 };
    });

    live.forEach((o) => {
      const dt = new Date(o.createdAt);
      const b = buckets.find((x) => x.month === dt.getMonth() && x.year === dt.getFullYear());
      if (b) b.total += o.price;
    });

    const max = Math.max(1, ...buckets.map((b) => b.total));

    const byCustomer = new Map<string, { name: string; total: number }>();
    live.forEach((o) => {
      const prev = byCustomer.get(o.cust);
      const name = d.custName(o.cust) || 'Customer';
      byCustomer.set(o.cust, {
        name,
        total: (prev?.total ?? 0) + o.price,
      });
    });

    const top = [...byCustomer.values()]
      .filter((c) => c.total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);

    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const byGarment = new Map<number, number>();
    live
      .filter((o) => o.createdAt >= monthStart)
      .forEach((o) => {
        const gi = o.items?.[0]?.g ?? garmentIndex(o.garment);
        byGarment.set(gi, (byGarment.get(gi) ?? 0) + (o.qty || 1));
      });

    // Ensure first 4 garments are represented for the layout
    const garmentList = [0, 1, 2, 3].map((gi) => ({
      gi,
      count: byGarment.get(gi) ?? 0,
      label: L.garments[gi] ?? 'Garment',
      emoji: GARMENT_EMOJIS[gi] ?? '🧵',
    }));

    return { buckets, max, top, garmentList };
  }, [orders, customers, branch, d, L.garments]);

  return (
    <Screen>
      <TopBar
        caption={(shop?.name ?? 'DARZI').toUpperCase()}
        title={L.reports}
        onBack={() => router.replace('/(owner)/more')}
      />

      <ScrollView contentContainerStyle={{ padding: adjust(20), paddingBottom: adjust(40, 'height'), gap: adjust(18, 'height') }}>
        {/* Section 1: Monthly Earnings */}
        <Col gap={adjust(10)}>
          <SectionHeader label={L.monthlyEarnings} />
          <View
            style={[
              {
                backgroundColor: color.surface,
                borderRadius: 24,
                borderWidth: 1,
                borderColor: color.border,
                padding: adjust(18),
                gap: adjust(14, 'height'),
              },
              shadow.card,
            ]}>
            {stats.buckets.map((b, i) => {
              const isCurrent = i === stats.buckets.length - 1;
              const percent = Math.min(100, Math.max(8, Math.round((b.total / stats.max) * 100)));
              return (
                <Row key={`${b.year}-${b.month}`} gap={adjust(10)} align="center">
                  <Txt
                    size={adjust(14)}
                    weight="heavy"
                    colour={color.ink}
                    style={{ width: adjust(38) }}
                    numberOfLines={1}>
                    {monthName(b.month, lang).slice(0, 3)}
                  </Txt>
                  <View
                    style={{
                      flex: 1,
                      height: adjust(18, 'height'),
                      backgroundColor: '#ECE5D8',
                      borderRadius: 999,
                      overflow: 'hidden',
                      justifyContent: 'center',
                    }}>
                    <View
                      style={{
                        width: `${percent}%`,
                        height: adjust(18, 'height'),
                        borderRadius: 999,
                        backgroundColor: isCurrent ? color.gold : color.green,
                        alignSelf: isUr ? 'flex-end' : 'flex-start',
                      }}
                    />
                  </View>
                  <Txt
                    num
                    size={adjust(14.5)}
                    weight="heavy"
                    colour={color.green}
                    style={{ minWidth: adjust(90), textAlign: isUr ? 'left' : 'right' }}>
                    {rs(b.total)}
                  </Txt>
                </Row>
              );
            })}
          </View>
        </Col>

        {/* Section 2: Top Customers */}
        <Col gap={adjust(10)}>
          <SectionHeader label={L.topCustomers} />
          {stats.top.length === 0 ? (
            <View
              style={[
                {
                  backgroundColor: color.surface,
                  borderRadius: 20,
                  borderWidth: 1,
                  borderColor: color.border,
                  paddingVertical: adjust(20, 'height'),
                  paddingHorizontal: adjust(16),
                  alignItems: 'center',
                  justifyContent: 'center',
                },
                shadow.card,
              ]}>
              <Txt size={adjust(13.5)} colour={color.muted} center>
                {isUr ? 'ابھی تک کوئی کسٹمر آرڈر ڈیٹا موجود نہیں ہے' : 'No customer sales recorded yet'}
              </Txt>
            </View>
          ) : (
            stats.top.map((cust, i) => (
              <View
                key={`${cust.name}-${i}`}
                style={[
                  {
                    backgroundColor: color.surface,
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: color.border,
                    paddingVertical: adjust(14, 'height'),
                    paddingHorizontal: adjust(16),
                  },
                  shadow.card,
                ]}>
                <Row gap={adjust(12)} align="center">
                  <View
                    style={{
                      width: adjust(32),
                      height: adjust(32, 'height'),
                      borderRadius: adjust(32) / 2,
                      backgroundColor: '#F5EFE6',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <Txt num size={adjust(14)} weight="heavy" colour={color.goldDeep}>
                      {i + 1}
                    </Txt>
                  </View>
                  <Txt
                    size={adjust(15.5)}
                    weight="heavy"
                    colour={color.green}
                    style={{ flex: 1 }}
                    numberOfLines={1}>
                    {cust.name}
                  </Txt>
                  <Txt num size={adjust(15)} weight="heavy" colour={color.green}>
                    {rs(cust.total)}
                  </Txt>
                </Row>
              </View>
            ))
          )}
        </Col>

        {/* Section 3: This Month By Garment */}
        <Col gap={adjust(10)}>
          <SectionHeader label={L.byGarment} />
          {/* Row 1: 3 cards */}
          <Row gap={adjust(10)}>
            {stats.garmentList.slice(0, 3).map((item) => (
              <View
                key={item.gi}
                style={[
                  {
                    flex: 1,
                    backgroundColor: color.surface,
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: color.border,
                    paddingVertical: adjust(16, 'height'),
                    paddingHorizontal: adjust(8),
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: adjust(6, 'height'),
                  },
                  shadow.card,
                ]}>
                <Txt size={adjust(24)} center style={{ paddingRight: 0 }}>
                  {item.emoji}
                </Txt>
                <Txt num size={adjust(18)} weight="heavy" colour={color.ink} center>
                  {item.count}
                </Txt>
                <Txt
                  size={adjust(11.5)}
                  weight="bold"
                  colour={color.muted}
                  center
                  numberOfLines={1}
                  lineHeight={isUr ? adjust(20, 'height') : undefined}>
                  {item.label}
                </Txt>
              </View>
            ))}
          </Row>

          {/* Row 2: 4th card */}
          {stats.garmentList[3] && (
            <View
              style={[
                {
                  backgroundColor: color.surface,
                  borderRadius: 20,
                  borderWidth: 1,
                  borderColor: color.border,
                  paddingVertical: adjust(16, 'height'),
                  paddingHorizontal: adjust(12),
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: adjust(6, 'height'),
                },
                shadow.card,
              ]}>
              <Txt size={adjust(24)} center style={{ paddingRight: 0 }}>
                {stats.garmentList[3].emoji}
              </Txt>
              <Txt num size={adjust(18)} weight="heavy" colour={color.ink} center>
                {stats.garmentList[3].count}
              </Txt>
              <Txt
                size={adjust(12)}
                weight="bold"
                colour={color.muted}
                center
                numberOfLines={1}
                lineHeight={isUr ? adjust(20, 'height') : undefined}>
                {stats.garmentList[3].label}
              </Txt>
            </View>
          )}
        </Col>
      </ScrollView>
    </Screen>
  );
}
