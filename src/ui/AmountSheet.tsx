import React, { useEffect, useState } from 'react';

import { rs } from '../data/model';
import { useLang } from '../i18n/LangProvider';
import { color, radius } from '../theme/tokens';
import { adjust } from '../utils/adjust';
import { Avatar, Btn, Chip, Col, Field, Row } from './primitives';
import { Sheet } from './Sheet';
import { Cap, Txt } from './Txt';

export type AmountTarget = {
  name: string;
  initials: string;
  sub: string;
  due: number;
};

/**
 * Shared "how much?" bottom sheet — collecting from a customer and paying a
 * karigar are the same interaction with different words.
 */
export function AmountSheet({
  visible,
  onClose,
  target,
  title,
  dueLabel,
  amountCap,
  ctaWord,
  afterLabel,
  onConfirm,
  methods,
  method,
  onMethod,
}: {
  visible: boolean;
  onClose: () => void;
  target: AmountTarget | null;
  title: string;
  dueLabel: string;
  amountCap: string;
  ctaWord: string;
  afterLabel: string;
  onConfirm: (amount: number) => void;
  /** Omit to hide the payment-method row (wages are always cash in hand) */
  methods?: string[];
  method?: number;
  onMethod?: (i: number) => void;
}) {
  const { L } = useLang();
  const [raw, setRaw] = useState('');

  useEffect(() => {
    if (visible && target) setRaw(String(target.due));
  }, [visible, target]);

  if (!target) return null;

  const amount = Math.min(target.due, Math.max(0, parseInt(raw, 10) || 0));
  const after = Math.max(0, target.due - amount);

  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <Row gap={12}>
        <Avatar initials={target.initials} />
        <Col style={{ flex: 1 }}>
          <Txt size={adjust(15.5)} weight="bold">
            {target.name}
          </Txt>
          <Txt size={adjust(12.5)} colour={color.muted} numberOfLines={1}>
            {target.sub}
          </Txt>
        </Col>
        <Col>
          <Txt size={adjust(11)} colour={color.muted} align="right">
            {dueLabel}
          </Txt>
          <Txt num size={adjust(17)} weight="heavy" colour={color.danger} align="right">
            {rs(target.due)}
          </Txt>
        </Col>
      </Row>

      <Col gap={9}>
        <Cap colour={color.muted}>{amountCap}</Cap>
        <Field
          value={raw}
          onChangeText={(v) => setRaw(v.replace(/[^\d]/g, ''))}
          keyboardType="number-pad"
          numeric
          placeholder={L.amountPh}
          style={{ fontSize: adjust(22), paddingVertical: adjust(14, 'height') }}
        />
        <Row gap={8}>
          <Chip
            label={L.halfWord}
            selected={false}
            onPress={() => setRaw(String(Math.round(target.due / 2)))}
            quiet
            style={{ flex: 1, alignItems: 'center' }}
          />
          <Chip
            label={L.fullWord}
            selected={false}
            onPress={() => setRaw(String(target.due))}
            quiet
            style={{ flex: 1, alignItems: 'center' }}
          />
        </Row>
      </Col>

      {!!methods && (
        <Row gap={8}>
          {methods.map((m, i) => (
            <Chip
              key={m}
              label={m}
              selected={method === i}
              onPress={() => onMethod?.(i)}
              quiet
              style={{ flex: 1, alignItems: 'center' }}
            />
          ))}
        </Row>
      )}

      <Row
        gap={8}
        style={{ backgroundColor: color.neutralBg, borderRadius: radius.md, padding: adjust(12) }}>
        <Txt size={adjust(13)} colour={color.muted} style={{ flex: 1 }}>
          {afterLabel}
        </Txt>
        <Txt num size={adjust(15)} weight="heavy" colour={after > 0 ? color.goldDeep : color.green}>
          {rs(after)}
        </Txt>
      </Row>

      <Row gap={10}>
        <Btn label={L.cancelWord} tone="outline" onPress={onClose} style={{ flex: 1 }} />
        <Btn
          label={`${ctaWord} ${rs(amount)}`}
          onPress={() => {
            if (amount <= 0) return;
            onConfirm(amount);
            onClose();
          }}
          disabled={amount <= 0}
          style={{ flex: 1.4 }}
        />
      </Row>
    </Sheet>
  );
}
