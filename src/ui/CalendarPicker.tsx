import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { useLang } from '../i18n/LangProvider';
import { monthName } from '../i18n/dates';
import { color, shadow } from '../theme/tokens';
import { adjust } from '../utils/adjust';
import { Row } from './primitives';
import { Txt } from './Txt';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAY_NAMES = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

interface CalendarPickerProps {
  selectedTimestamp?: number;
  onSelectDate: (timestamp: number, formattedLabel: string) => void;
}

export function CalendarPicker({ selectedTimestamp, onSelectDate }: CalendarPickerProps) {
  const { lang, isUr } = useLang();

  // Normalize today's date to midnight
  const todayDate = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const todayStart = useMemo(() => todayDate.getTime(), [todayDate]);

  // Selected date object: if passed timestamp is in the past or missing, defaults to today
  const selectedDateObj = useMemo(() => {
    if (selectedTimestamp && selectedTimestamp >= todayStart) {
      return new Date(selectedTimestamp);
    }
    return todayDate;
  }, [selectedTimestamp, todayStart, todayDate]);

  // Page offset: 0 = starts from today at top (flowing into next month); 1, 2... = subsequent month blocks
  const [pageOffset, setPageOffset] = useState<number>(() => {
    if (!selectedTimestamp || selectedTimestamp < todayStart) return 0;
    const sel = new Date(selectedTimestamp);
    const diff =
      (sel.getFullYear() - todayDate.getFullYear()) * 12 +
      (sel.getMonth() - todayDate.getMonth());
    return Math.max(0, diff);
  });

  const prevMonth = () => {
    if (pageOffset <= 0) return;
    setPageOffset((prev) => Math.max(0, prev - 1));
  };

  const nextMonth = () => {
    setPageOffset((prev) => prev + 1);
  };

  // Generate 35 continuous date cells starting right from today's week at top
  const { cells, headerTitle } = useMemo(() => {
    let startDate: Date;
    const isBaseView = pageOffset === 0;

    if (isBaseView) {
      // Start from the Sunday of current week so today (e.g. 26) is on Row 1 at the top
      const dayOfWeek = todayDate.getDay();
      startDate = new Date(
        todayDate.getFullYear(),
        todayDate.getMonth(),
        todayDate.getDate() - dayOfWeek,
      );
    } else {
      // 1st of target month aligned to weekday
      const targetMonth = new Date(
        todayDate.getFullYear(),
        todayDate.getMonth() + pageOffset,
        1,
      );
      const dayOfWeek = targetMonth.getDay();
      startDate = new Date(
        targetMonth.getFullYear(),
        targetMonth.getMonth(),
        1 - dayOfWeek,
      );
    }

    const grid: Array<{
      date: Date;
      dayNum: number;
      monthNum: number;
      yearNum: number;
      isPast: boolean;
      isFirstOfMonth: boolean;
    }> = [];

    const monthsSeen = new Set<number>();
    const yearsSeen = new Set<number>();

    // 5 rows x 7 days = 35 cells filling the container with useful future dates
    for (let i = 0; i < 35; i++) {
      const dt = new Date(
        startDate.getFullYear(),
        startDate.getMonth(),
        startDate.getDate() + i,
      );
      const cellTs = dt.getTime();
      const isPast = cellTs < todayStart;
      const isFirst = dt.getDate() === 1 && !isPast;

      if (!isPast) {
        monthsSeen.add(dt.getMonth());
        yearsSeen.add(dt.getFullYear());
      }

      grid.push({
        date: dt,
        dayNum: dt.getDate(),
        monthNum: dt.getMonth(),
        yearNum: dt.getFullYear(),
        isPast,
        isFirstOfMonth: isFirst,
      });
    }

    // Multi-month header title, e.g. "August – September 2026" / "اگست – ستمبر 2026"
    const monthArray = Array.from(monthsSeen);
    let title = '';

    if (monthArray.length === 0) {
      title = `${MONTH_NAMES[todayDate.getMonth()]} ${todayDate.getFullYear()}`;
    } else if (monthArray.length === 1) {
      const m = monthArray[0];
      const y = Array.from(yearsSeen)[0] ?? todayDate.getFullYear();
      title = isUr ? `${monthName(m, lang)} ${y}` : `${MONTH_NAMES[m]} ${y}`;
    } else {
      const m1 = monthArray[0];
      const m2 = monthArray[monthArray.length - 1];
      const y1 = Array.from(yearsSeen)[0] ?? todayDate.getFullYear();
      const y2 = Array.from(yearsSeen)[yearsSeen.size - 1] ?? y1;
      const m1Name = isUr ? monthName(m1, lang) : MONTH_NAMES[m1];
      const m2Name = isUr ? monthName(m2, lang) : MONTH_NAMES[m2];

      if (y1 === y2) {
        title = `${m1Name} – ${m2Name} ${y1}`;
      } else {
        title = `${m1Name} ${y1} – ${m2Name} ${y2}`;
      }
    }

    return { cells: grid, headerTitle: title };
  }, [pageOffset, todayDate, todayStart, isUr, lang]);

  const isSameDay = (d1: Date, d2: Date | null) => {
    if (!d2) return false;
    return (
      d1.getFullYear() === d2.getFullYear() &&
      d1.getMonth() === d2.getMonth() &&
      d1.getDate() === d2.getDate()
    );
  };

  return (
    <View
      style={[
        {
          backgroundColor: color.surface,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: color.border,
          padding: adjust(16),
          gap: adjust(12, 'height'),
        },
        shadow.card,
      ]}>
      {/* Header: Multi-Month Title + Prev/Next buttons */}
      <Row justify="space-between" align="center" style={{ paddingHorizontal: adjust(4) }}>
        <Txt size={adjust(15.5)} weight="heavy" colour={color.ink}>
          {headerTitle}
        </Txt>

        <Row gap={adjust(8)} align="center">
          <Pressable
            onPress={prevMonth}
            disabled={pageOffset <= 0}
            hitSlop={10}
            style={({ pressed }) => ({
              width: adjust(32),
              height: adjust(32, 'height'),
              borderRadius: 8,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: pressed && pageOffset > 0 ? '#F5EFE6' : 'transparent',
              opacity: pageOffset <= 0 ? 0.25 : 1,
            })}>
            <Ionicons name="chevron-back" size={18} color={color.ink} />
          </Pressable>

          <Pressable
            onPress={nextMonth}
            hitSlop={10}
            style={({ pressed }) => ({
              width: adjust(32),
              height: adjust(32, 'height'),
              borderRadius: 8,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: pressed ? '#F5EFE6' : 'transparent',
            })}>
            <Ionicons name="chevron-forward" size={18} color={color.ink} />
          </Pressable>
        </Row>
      </Row>

      {/* Weekdays Row: Su Mo Tu We Th Fr Sa */}
      <Row justify="space-between" align="center" style={{ paddingHorizontal: adjust(2) }}>
        {WEEKDAY_NAMES.map((name, idx) => (
          <View key={name} style={{ width: '14.28%', alignItems: 'center' }}>
            <Txt
              size={adjust(12.5)}
              weight="bold"
              colour={idx === 5 ? color.green : idx === 0 ? color.goldDeep : color.muted}>
              {name}
            </Txt>
          </View>
        ))}
      </Row>

      {/* Continuous 7-Column Calendar Grid starting from Today at Top */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: adjust(6, 'height') }}>
        {cells.map((item, idx) => {
          const isToday = isSameDay(item.date, todayDate);
          const selected = isSameDay(item.date, selectedDateObj);

          // Only keep previous week's empty slots blank to preserve column alignment on Row 1
          if (item.isPast) {
            return (
              <View
                key={`${item.date.getTime()}-${idx}`}
                style={{
                  width: '14.28%',
                  height: adjust(38, 'height'),
                }}
              />
            );
          }

          return (
            <Pressable
              key={`${item.date.getTime()}-${idx}`}
              onPress={() => {
                const dayStr = `${item.dayNum} ${MONTH_NAMES[item.monthNum].slice(0, 3)}`;
                onSelectDate(item.date.getTime(), dayStr);
              }}
              style={({ pressed }) => ({
                width: '14.28%',
                height: adjust(38, 'height'),
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.75 : 1,
              })}>
              <View
                style={{
                  width: adjust(36),
                  height: adjust(36, 'height'),
                  borderRadius: adjust(36) / 2,
                  backgroundColor: selected ? color.green : 'transparent',
                  borderWidth: isToday && !selected ? 1.5 : 0,
                  borderColor: isToday && !selected ? color.gold : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Txt
                  size={adjust(14.5)}
                  weight={selected || isToday ? 'heavy' : 'bold'}
                  colour={
                    selected
                      ? '#FFFFFF'
                      : isToday
                        ? color.goldDeep
                        : item.isFirstOfMonth
                          ? color.green
                          : color.ink
                  }>
                  {item.dayNum}
                </Txt>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
