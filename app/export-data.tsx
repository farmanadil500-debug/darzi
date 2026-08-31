import Ionicons from '@expo/vector-icons/Ionicons';
import { Directory, File, Paths } from 'expo-file-system';
import * as LegacyFileSystem from 'expo-file-system/legacy';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  View,
} from 'react-native';

import { formatLocal } from '../src/auth/phone';
import {
  GARMENT_KEYS,
  naapOf,
  orderQty,
  orderRemaining,
  quarters,
  rs,
  type GarmentKey,
  type KhaataEntry,
  type Order,
  type Payment,
  type Worker,
} from '../src/data/model';
import { useShop } from '../src/data/ShopProvider';
import { useDerived } from '../src/data/useDerived';
import { useLang } from '../src/i18n/LangProvider';
import { color, radius } from '../src/theme/tokens';
import { adjust } from '../src/utils/adjust';
import { Avatar, Card, Col, EmptyState, Row, SearchField } from '../src/ui/primitives';
import { Screen, TopBar } from '../src/ui/Screen';
import { useToast } from '../src/ui/Toast';
import { Txt } from '../src/ui/Txt';

// Helper to escape values safely according to RFC 4180
function escapeCSV(val: unknown): string {
  if (val === null || val === undefined) return '""';
  const str = String(val);
  return `"${str.replace(/"/g, '""')}"`;
}

function formatDate(ts?: number | null): string {
  if (!ts || isNaN(ts)) return 'N/A';
  try {
    const d = new Date(ts);
    if (isNaN(d.getTime())) return 'N/A';
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  } catch {
    return 'N/A';
  }
}

function formatDateTime(ts?: number | null): string {
  if (!ts || isNaN(ts)) return 'N/A';
  try {
    const d = new Date(ts);
    if (isNaN(d.getTime())) return 'N/A';
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
  } catch {
    return 'N/A';
  }
}

function describeOrderItems(o: Order, L: any, isUr: boolean): string {
  if (o.items && o.items.length > 0) {
    return o.items
      .map((it) => {
        const gName = L.garments[it.g] || (isUr ? `لباس #${it.g + 1}` : `Garment #${it.g + 1}`);
        const clothStr =
          it.cloth === 1
            ? isUr
              ? 'دکان کا کپڑا'
              : 'Shop cloth'
            : isUr
              ? 'گاہک کا کپڑا'
              : "Customer's cloth";
        const mStr = it.meters
          ? `, ${quarters(it.meters)} ${isUr ? 'میٹر' : 'm'}`
          : '';
        const priceStr = it.price ? `, Rs ${it.price}` : '';
        const noteStr = it.note ? ` (${it.note})` : '';
        return `${it.qty || 1}x ${gName} [${clothStr}${mStr}${priceStr}${noteStr}]`;
      })
      .join('; ');
  }
  const gIdx = GARMENT_KEYS.indexOf(o.garment);
  const gName = L.garments[gIdx] || o.garment;
  const clothStr =
    o.cloth === 1
      ? isUr
        ? 'دکان کا کپڑا'
        : 'Shop cloth'
      : isUr
        ? 'گاہک کا کپڑا'
        : "Customer's cloth";
  const mStr = o.meters
    ? `, ${quarters(o.meters)} ${isUr ? 'میٹر' : 'm'}`
    : '';
  return `${o.qty || 1}x ${gName} [${clothStr}${mStr}]`;
}

function describeOrderLog(
  o: Order,
  workerById: Map<string, Worker>,
  L: any,
  isUr: boolean,
): string {
  if (!o.log || o.log.length === 0) return isUr ? 'کچھ نہیں' : 'None';
  return o.log
    .map((entry) => {
      const stName =
        L.statuses[entry.st] ||
        (isUr ? `مرحلہ ${entry.st}` : `Status ${entry.st}`);
      const who =
        entry.by === 'owner'
          ? isUr
            ? 'مالک / کاؤنٹر'
            : 'Owner / Counter'
          : workerById.get(entry.by)?.name || entry.by;
      const at = formatDateTime(entry.at);
      return isUr ? `${stName} بذریعہ ${who} (${at})` : `${stName} by ${who} (${at})`;
    })
    .join(' -> ');
}

function describeCustomerKhaata(custKhaata: KhaataEntry[], isUr: boolean): string {
  if (!custKhaata || custKhaata.length === 0) return isUr ? 'کچھ نہیں' : 'None';
  return custKhaata
    .map(
      (k) =>
        `${k.label}: Rs ${k.amount} (${k.paid ? (isUr ? 'ادا شدہ' : 'Paid') : isUr ? 'واجب الادا' : 'Unpaid'}) [${formatDate(k.createdAt)}]`,
    )
    .join('; ');
}

function describeCustomerPayments(custPayments: Payment[], isUr: boolean): string {
  if (!custPayments || custPayments.length === 0) return isUr ? 'کچھ نہیں' : 'None';
  return custPayments
    .map((p) =>
      isUr
        ? `Rs ${p.amt} بذریعہ ${p.method || 'نقد'} تاریخ ${formatDateTime(p.at)}${
            p.orderId ? ` (آرڈر #${p.orderId.slice(-4)})` : ' (براہ راست/کھاتہ)'
          }`
        : `Rs ${p.amt} via ${p.method || 'Cash'} on ${formatDateTime(p.at)}${
            p.orderId ? ` (Order #${p.orderId.slice(-4)})` : ' (Direct/Khaata)'
          }`,
    )
    .join('; ');
}

export default function ExportData() {
  const router = useRouter();
  const { L, isUr, fwdArrow } = useLang();
  const { shop, customers, orders, payments, khaata } = useShop();
  const d = useDerived();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [exporting, setExporting] = useState(false);

  // Filtered customer list for UI search
  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone ?? '').includes(q) ||
        (c.email ?? '').toLowerCase().includes(q),
    );
  }, [customers, search]);

  // Overall Statistics
  const totalUdhaar = useMemo(() => {
    return customers.reduce((sum, c) => sum + d.customerDue(c), 0);
  }, [customers, d]);

  const totalOrdersCount = useMemo(() => {
    return orders.filter((o) => !o.cancelled).length;
  }, [orders]);

  // Generate 100% Complete & Exhaustive CSV containing ALL customer data, measurements & full order histories
  const generateCSV = (): string => {
    const headers = isUr
      ? [
          'گاہک نمبر',
          'گاہک کا شناختی نمبر (ID)',
          'گاہک کا نام',
          'فون نمبر (لوکل)',
          'فون نمبر (انٹرنیشنل)',
          'ای میل',
          'تاریخ اندراج',
          'کل آرڈرز',
          'فعال آرڈرز',
          'مکمل شدہ آرڈرز',
          'منسوخ شدہ آرڈرز',
          'کل بل شدہ رقم (روپے)',
          'کل ایڈوانس رقم (روپے)',
          'براہ راست وصولیاں (روپے)',
          'کھاتہ ادھار (روپے)',
          'کل بقایا واجب الادا (روپے)',
          'ادائیگی کی صورتحال',
          'قمیض لمبائی (انچ)',
          'تیرا (انچ)',
          'بازو (انچ)',
          'بازو مٹ / کف (انچ)',
          'چھاتی (انچ)',
          'کمر (انچ)',
          'دامن چوڑائی / گھیرا (انچ)',
          'گلا / کالر سائز (انچ)',
          'شلوار لمبائی (انچ)',
          'شلوار چوڑائی / گھیرا (انچ)',
          'پانچہ (انچ)',
          'کالر کا ڈیزائن',
          'بازو / کف کا ڈیزائن',
          'جیبوں کا ڈیزائن',
          'دامن کا ڈیزائن',
          'کھاتہ کی تفصیلات',
          'ادائیگیوں کی ہسٹری',
          'آرڈر کا ریکارڈ',
          'آرڈر نمبر',
          'آرڈر کی صورتحال',
          'بکنگ کی تاریخ',
          'ڈلیوری کی تاریخ',
          'لباس کی قسم',
          'اشیاء کی تفصیل',
          'کل نگ / تعداد',
          'کپڑا کس کا ہے',
          'کپڑے کی لمبائی (میٹر)',
          'آرڈر کی قیمت (روپے)',
          'ایڈوانس رقم (روپے)',
          'بقایا رقم (روپے)',
          'مقرر کردہ کاریگر',
          'برانچ',
          'آرڈر کے نوٹس اور ہدایات',
          'آرڈر ورک فلو ہسٹری',
        ]
      : [
          'Customer #',
          'Customer ID',
          'Customer Name',
          'Phone Number (Local)',
          'Phone Number (International)',
          'Email',
          'Registration Date',
          'Total Orders Placed',
          'Active Orders',
          'Completed Orders',
          'Cancelled Orders',
          'Total Billed Amount (Rs)',
          'Total Advance Paid (Rs)',
          'Total Direct Payments (Rs)',
          'Khaata Udhaar (Rs)',
          'Total Balance Due (Rs)',
          'Overall Payment Status',
          'Kameez Length / Lambai (Inches)',
          'Shoulder / Tera (Inches)',
          'Sleeve / Bazu (Inches)',
          'Cuff Width / Bazu Muth (Inches)',
          'Chest / Chhati (Inches)',
          'Waist / Kamar (Inches)',
          'Daman Width / Ghera (Inches)',
          'Collar Size / Gala (Inches)',
          'Shalwar Length (Inches)',
          'Shalwar Width / Ghera (Inches)',
          'Leg Opening / Paincha (Inches)',
          'Saved Collar Style',
          'Saved Sleeve/Cuff Style',
          'Saved Pocket Style',
          'Saved Daman Style',
          'Standing Khaata Records',
          'Direct Payments History',
          'Customer Order Record',
          'Order #',
          'Order Status',
          'Order Booking Date',
          'Order Delivery / Due Date',
          'Garment Type',
          'Items Breakdown',
          'Total Pieces / Qty',
          'Cloth Source',
          'Cloth Meters',
          'Order Price (Rs)',
          'Order Advance (Rs)',
          'Order Remaining Due (Rs)',
          'Assigned Karigar',
          'Branch',
          'Order Notes & Special Instructions',
          'Order Workflow History',
        ];

    const rows: string[] = [];

    // Sort customers chronologically by creation
    const sortedCustomers = [...customers].sort(
      (a, b) => (a.createdAt || 0) - (b.createdAt || 0),
    );

    sortedCustomers.forEach((c, custIdx) => {
      const custNumStr = isUr ? `گاہک ${custIdx + 1}` : `Customer ${custIdx + 1}`;
      const custOrders = orders
        .filter((o) => o.cust === c.id)
        .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      const custPayments = payments.filter((p) => p.cust === c.id);
      const custKhaata = khaata.filter((k) => k.cust === c.id);

      const activeOrders = custOrders.filter((o) => o.status < 4 && !o.cancelled);
      const completedOrders = custOrders.filter((o) => o.status === 4 && !o.cancelled);
      const cancelledOrders = custOrders.filter((o) => o.cancelled);

      // Financials
      const totalBilled = custOrders.reduce((sum, o) => sum + (o.price || 0), 0);
      const totalAdv = custOrders.reduce((sum, o) => sum + (o.advance || 0), 0);
      const totalDirectPay = custPayments.reduce((sum, p) => sum + (p.amt || 0), 0);
      const totalKhaataDue = custKhaata
        .filter((k) => !k.paid)
        .reduce((sum, k) => sum + (k.amount || 0), 0);
      const balanceDue = d.customerDue(c);
      const overallPaymentStatus =
        balanceDue > 0
          ? isUr
            ? `بقایا واجب الادا: Rs ${balanceDue}`
            : `Balance Due: Rs ${balanceDue}`
          : isUr
            ? 'صاف حساب / مکمل ادا'
            : 'Fully Paid';

      // Measurements
      const naap = naapOf(c.naap);
      const style = c.style;

      const collarStyle =
        style?.collar !== undefined
          ? L.styleGroups[0][style.collar] ?? (isUr ? 'بین کالر' : 'Ban collar')
          : isUr
            ? 'بین کالر'
            : 'Ban collar';
      const cuffStyle =
        style?.cuff !== undefined
          ? L.styleGroups[1][style.cuff] ?? (isUr ? 'کف بٹن والے' : 'Kaf with buttons')
          : isUr
            ? 'کف بٹن والے'
            : 'Kaf with buttons';
      const pocketNames = (style?.pockets ?? [])
        .map((p, idx) =>
          p ? L.styleGroups[2][idx] ?? (isUr ? `جیب ${idx + 1}` : `Pocket ${idx + 1}`) : '',
        )
        .filter(Boolean);
      const pocketStyle = pocketNames.length
        ? pocketNames.join(' + ')
        : isUr
          ? 'کوئی جیب نہیں'
          : 'No pockets';
      const damanStyle =
        style?.daman !== undefined
          ? L.styleGroups[3][style.daman] ?? (isUr ? 'گول دامن' : 'Round daman')
          : isUr
            ? 'گول دامن'
            : 'Round daman';

      const khaataSummary = describeCustomerKhaata(custKhaata, isUr);
      const paymentsSummary = describeCustomerPayments(custPayments, isUr);
      const naText = isUr ? 'موجود نہیں' : 'N/A';

      const customerMasterFields = [
        escapeCSV(custNumStr),
        escapeCSV(c.id),
        escapeCSV(c.name),
        escapeCSV(formatLocal(c.phone) || c.phone || naText),
        escapeCSV(c.phone || naText),
        escapeCSV(c.email || naText),
        escapeCSV(formatDate(c.createdAt)),
        escapeCSV(custOrders.length),
        escapeCSV(activeOrders.length),
        escapeCSV(completedOrders.length),
        escapeCSV(cancelledOrders.length),
        escapeCSV(totalBilled),
        escapeCSV(totalAdv),
        escapeCSV(totalDirectPay),
        escapeCSV(totalKhaataDue),
        escapeCSV(balanceDue),
        escapeCSV(overallPaymentStatus),
        escapeCSV(quarters(naap.len)),
        escapeCSV(quarters(naap.sho)),
        escapeCSV(quarters(naap.slv)),
        escapeCSV(quarters(naap.cuffW)),
        escapeCSV(quarters(naap.chest)),
        escapeCSV(quarters(naap.waist)),
        escapeCSV(quarters(naap.width)),
        escapeCSV(quarters(naap.collarSz)),
        escapeCSV(quarters(naap.shal)),
        escapeCSV(quarters(naap.shalW)),
        escapeCSV(quarters(naap.pain)),
        escapeCSV(collarStyle),
        escapeCSV(cuffStyle),
        escapeCSV(pocketStyle),
        escapeCSV(damanStyle),
        escapeCSV(khaataSummary),
        escapeCSV(paymentsSummary),
      ];

      if (custOrders.length === 0) {
        const orderFields = [
          escapeCSV(isUr ? 'کوئی آرڈر ریکارڈ نہیں' : 'No Orders Recorded'),
          escapeCSV(naText),
          escapeCSV(isUr ? 'کوئی آرڈر نہیں' : 'No Orders'),
          escapeCSV(naText),
          escapeCSV(naText),
          escapeCSV(naText),
          escapeCSV(isUr ? 'کچھ نہیں' : 'None'),
          escapeCSV(0),
          escapeCSV(naText),
          escapeCSV(naText),
          escapeCSV(0),
          escapeCSV(0),
          escapeCSV(0),
          escapeCSV(naText),
          escapeCSV(naText),
          escapeCSV(
            isUr
              ? 'اس گاہک کا کوئی آرڈر موجود نہیں'
              : 'No orders recorded for this customer',
          ),
          escapeCSV(isUr ? 'کچھ نہیں' : 'None'),
        ];
        rows.push([...customerMasterFields, ...orderFields].join(','));
      } else {
        custOrders.forEach((o, oIdx) => {
          const orderNumStr =
            o.seq != null ? `#${o.seq}` : `#${o.id.slice(-4) || (isUr ? 'ڈرافٹ' : 'Draft')}`;
          const orderStatusStr = o.cancelled
            ? isUr
              ? 'منسوخ شدہ'
              : 'Cancelled'
            : L.statuses[o.status] || (isUr ? 'موصول' : 'Received');
          const gIdx = GARMENT_KEYS.indexOf(o.garment);
          const garmentName = L.garments[gIdx] || o.garment;
          const itemsDesc = describeOrderItems(o, L, isUr);
          const clothSourceStr =
            o.cloth === 1
              ? isUr
                ? 'دکان کا کپڑا'
                : 'Shop cloth'
              : isUr
                ? 'گاہک کا کپڑا'
                : "Customer's cloth";
          const clothMetersStr = o.meters
            ? `${quarters(o.meters)} ${isUr ? 'میٹر' : 'm'}`
            : naText;
          const assignedKarigarStr = d.workerName(o.workerKey);
          const branchStr = o.branch || (isUr ? 'مین برانچ' : 'Main');
          const orderLogStr = describeOrderLog(o, d.workerById, L, isUr);
          const orderNotesStr = o.note ? o.note : isUr ? 'کچھ نہیں' : 'None';

          const orderFields = [
            escapeCSV(
              isUr
                ? `آرڈر ${oIdx + 1} از ${custOrders.length}`
                : `Order ${oIdx + 1} of ${custOrders.length}`,
            ),
            escapeCSV(orderNumStr),
            escapeCSV(orderStatusStr),
            escapeCSV(formatDateTime(o.createdAt)),
            escapeCSV(formatDate(o.dueAt)),
            escapeCSV(garmentName),
            escapeCSV(itemsDesc),
            escapeCSV(orderQty(o)),
            escapeCSV(clothSourceStr),
            escapeCSV(clothMetersStr),
            escapeCSV(o.price || 0),
            escapeCSV(o.advance || 0),
            escapeCSV(orderRemaining(o)),
            escapeCSV(assignedKarigarStr),
            escapeCSV(branchStr),
            escapeCSV(orderNotesStr),
            escapeCSV(orderLogStr),
          ];

          rows.push([...customerMasterFields, ...orderFields].join(','));
        });
      }
    });

    // \uFEFF ensures UTF-8 BOM so Microsoft Excel cleanly renders Urdu & English characters
    return '\uFEFF' + [headers.map(escapeCSV).join(','), ...rows].join('\r\n');
  };

  // Direct CSV Save / Download without triggering the Share Sheet
  const handleDownloadCSV = async () => {
    if (customers.length === 0) {
      toast(isUr ? 'کوئی گاہک موجود نہیں' : 'No customers to export', 'warning');
      return;
    }

    setExporting(true);
    try {
      const csv = generateCSV();
      const shopClean = (shop?.name || 'darzi').replace(/[^a-zA-Z0-9_-]/g, '_');
      const dateTag = new Date().toISOString().slice(0, 10);
      const filename = `${shopClean}_all_customers_backup_${dateTag}.csv`;

      if (Platform.OS === 'web') {
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        toast(
          isUr
            ? `CSV فائل ڈاؤنلوڈ ہو گئی: ${filename}`
            : `Downloaded: ${filename}`,
          'checkmark-circle',
        );
      } else if (Platform.OS === 'android') {
        let savedSuccessfully = false;
        let savedLocationName = '';

        // Primary method for Android: Modern Expo FileSystem with standard SAF Content Provider support
        try {
          const directory = await Directory.pickDirectoryAsync();
          if (directory && directory.uri) {
            const targetFile = directory.createFile(filename, 'text/csv');
            targetFile.write(csv);

            // Explicitly verify the physical file exists
            if (targetFile.exists) {
              savedSuccessfully = true;
              savedLocationName = (directory as any).name || 'Selected Folder';
            }
          }
        } catch (dirErr: any) {
          // Check if user cancelled the folder picker
          const isCancel =
            dirErr?.message?.toLowerCase().includes('cancel') ||
            dirErr?.code === 'ERR_PICKER_CANCELLED' ||
            dirErr?.name?.toLowerCase().includes('cancel');

          if (isCancel) {
            toast(isUr ? 'ڈاؤنلوڈ منسوخ ہوا' : 'Download cancelled', 'warning');
            return;
          }

          console.warn('Directory.pickDirectoryAsync error, trying legacy SAF:', dirErr);

          // Fallback to legacy SAF if modern Directory picker encountered an issue
          try {
            const permissions =
              await LegacyFileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
            if (permissions.granted) {
              const fileUri =
                await LegacyFileSystem.StorageAccessFramework.createFileAsync(
                  permissions.directoryUri,
                  filename,
                  'text/csv',
                );
              await LegacyFileSystem.writeAsStringAsync(fileUri, csv, {
                encoding: LegacyFileSystem.EncodingType.UTF8,
              });

              // Verify file info
              const fileInfo = await LegacyFileSystem.getInfoAsync(fileUri);
              if (fileInfo.exists) {
                savedSuccessfully = true;
                savedLocationName = 'Chosen Folder';
              }
            } else {
              toast(isUr ? 'ڈاؤنلوڈ منسوخ ہوا' : 'Download cancelled', 'warning');
              return;
            }
          } catch (legacyErr) {
            console.warn('Legacy SAF also failed:', legacyErr);
          }
        }

        if (savedSuccessfully) {
          toast(
            isUr
              ? `فائل محفوظ ہو گئی: ${filename}`
              : `Saved in ${savedLocationName}: ${filename}`,
            'checkmark-circle',
          );
        } else {
          toast(
            isUr
              ? 'فائل محفوظ نہیں ہو سکی، دوبارہ کوشش کریں'
              : 'Failed to save file. Please try again.',
            'warning',
          );
        }
      } else {
        // iOS
        let savedSuccessfully = false;
        try {
          const iosFile = new File(Paths.document, filename);
          iosFile.write(csv);
          if (iosFile.exists) {
            savedSuccessfully = true;
          }
        } catch (iosErr) {
          console.warn('iOS File API error, falling back to legacy:', iosErr);
          const iosPath = `${LegacyFileSystem.documentDirectory || LegacyFileSystem.cacheDirectory}${filename}`;
          await LegacyFileSystem.writeAsStringAsync(iosPath, csv, {
            encoding: LegacyFileSystem.EncodingType.UTF8,
          });
          savedSuccessfully = true;
        }

        if (savedSuccessfully) {
          toast(
            isUr
              ? `فائل 'Files' میں محفوظ ہو گئی: ${filename}`
              : `Saved to Files app: ${filename}`,
            'checkmark-circle',
          );
        } else {
          toast(
            isUr
              ? 'فائل محفوظ نہیں ہو سکی'
              : 'Failed to save file',
            'warning',
          );
        }
      }
    } catch (err) {
      console.warn('Export error:', err);
      toast(isUr ? 'ڈاؤنلوڈ میں خرابی' : 'Export failed', 'warning');
    } finally {
      setExporting(false);
    }
  };

  // WhatsApp / Facebook Share summary (Kept completely separate from CSV download)
  const handleShareSummary = async () => {
    if (customers.length === 0) {
      toast(isUr ? 'کوئی گاہک موجود نہیں' : 'No customers to share', 'warning');
      return;
    }

    try {
      const summaryText = [
        `📋 *${shop?.name || 'Darzi Shop'} - ${isUr ? 'گاہکوں کا ریکارڈ' : 'Customer Database Summary'}*`,
        `👥 ${isUr ? 'کل گاہک' : 'Total Customers'}: ${customers.length}`,
        `📦 ${isUr ? 'کل آرڈرز' : 'Total Orders'}: ${totalOrdersCount}`,
        `💰 ${isUr ? 'کل بقایا رقم' : 'Total Outstanding'}: ${rs(totalUdhaar)}`,
        `📅 ${isUr ? 'تاریخ' : 'Date'}: ${new Date().toLocaleDateString()}`,
        ``,
        `--- ${isUr ? 'گاہکوں کی لسٹ' : 'Top Customers'} ---`,
        ...customers.slice(0, 15).map((c, i) => {
          const due = d.customerDue(c);
          return `${i + 1}. *${c.name}* (${formatLocal(c.phone) || c.phone || 'No Phone'}) - ${isUr ? 'بقایا' : 'Due'}: ${rs(due)}`;
        }),
        customers.length > 15
          ? `... (${customers.length - 15} ${isUr ? 'مزید گاہک' : 'more customers'})`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      await Share.share({
        message: summaryText,
        title: `${shop?.name || 'Darzi'}_Customers_Summary`,
      });
    } catch (err) {
      console.warn('Share error:', err);
    }
  };

  return (
    <Screen>
      <TopBar
        title={isUr ? 'کسٹمر ڈیٹا اور ڈاؤنلوڈ' : 'Customer Database & Export'}
        onBack={() => router.back()}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: adjust(16),
          paddingTop: adjust(12, 'height'),
          paddingBottom: adjust(40, 'height'),
          gap: adjust(14, 'height'),
        }}>
        {/* Top Summary Card */}
        <Card
          style={{
            backgroundColor: color.green,
            borderColor: color.green,
            paddingVertical: adjust(16, 'height'),
            paddingHorizontal: adjust(16),
          }}>
          <Row justify="space-between" align="center">
            <Col gap={adjust(4, 'height')}>
              <Txt size={adjust(13)} colour="rgba(255,255,255,0.75)" weight="bold">
                {isUr ? 'کل محفوظ گاہک' : 'Total Saved Customers'}
              </Txt>
              <Txt num size={adjust(28)} weight="heavy" colour="#FFFFFF">
                {customers.length}
              </Txt>
            </Col>

            <View
              style={{
                height: adjust(40, 'height'),
                width: 1,
                backgroundColor: 'rgba(255,255,255,0.2)',
              }}
            />

            <Col gap={adjust(4, 'height')}>
              <Txt size={adjust(13)} colour="rgba(255,255,255,0.75)" weight="bold">
                {isUr ? 'کل آرڈرز' : 'Total Orders'}
              </Txt>
              <Txt num size={adjust(24)} weight="heavy" colour="#FFFFFF">
                {totalOrdersCount}
              </Txt>
            </Col>

            <View
              style={{
                height: adjust(40, 'height'),
                width: 1,
                backgroundColor: 'rgba(255,255,255,0.2)',
              }}
            />

            <Col gap={adjust(4, 'height')}>
              <Txt size={adjust(13)} colour="rgba(255,255,255,0.75)" weight="bold">
                {isUr ? 'کل بقایا رقم' : 'Total Udhaar'}
              </Txt>
              <Txt num size={adjust(18)} weight="heavy" colour={color.gold}>
                {rs(totalUdhaar)}
              </Txt>
            </Col>
          </Row>
        </Card>

        {/* Action Buttons: Download CSV & Share */}
        <Row gap={adjust(10)}>
          {/* Download CSV Button */}
          <Pressable
            onPress={handleDownloadCSV}
            disabled={exporting}
            style={({ pressed }) => ({
              flex: 1.2,
              height: adjust(50, 'height'),
              backgroundColor: color.gold,
              borderRadius: radius.lg,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed || exporting ? 0.8 : 1,
            })}>
            <Row gap={adjust(8)} align="center">
              {exporting ? (
                <ActivityIndicator size="small" color={color.ink} />
              ) : (
                <Ionicons name="download-outline" size={20} color={color.ink} />
              )}
              <Txt weight="heavy" size={adjust(14.5)} colour={color.ink}>
                {isUr ? 'ایکسل / CSV ڈاؤنلوڈ' : 'Download CSV'}
              </Txt>
            </Row>
          </Pressable>

          {/* Share Summary Button */}
          <Pressable
            onPress={handleShareSummary}
            style={({ pressed }) => ({
              flex: 0.8,
              height: adjust(50, 'height'),
              backgroundColor: color.surface,
              borderWidth: 1,
              borderColor: color.border,
              borderRadius: radius.lg,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.8 : 1,
            })}>
            <Row gap={adjust(6)} align="center">
              <Ionicons name="share-social-outline" size={18} color={color.green} />
              <Txt weight="heavy" size={adjust(13.5)} colour={color.green}>
                {isUr ? 'شیئر' : 'Share'}
              </Txt>
            </Row>
          </Pressable>
        </Row>

        {/* Search Bar */}
        <SearchField
          value={search}
          onChangeText={setSearch}
          placeholder={
            isUr
              ? 'نام، فون نمبر یا ای میل سے تلاش کریں...'
              : 'Search by name, phone or email...'
          }
        />

        {/* Customer List Header */}
        <Row
          justify="space-between"
          align="center"
          style={{ marginTop: adjust(4, 'height') }}>
          <Txt size={adjust(15)} weight="heavy" colour={color.ink}>
            {isUr
              ? `گاہکوں کی فہرست (${filteredCustomers.length})`
              : `Customer Directory (${filteredCustomers.length})`}
          </Txt>
          <Txt size={adjust(12)} colour={color.faint}>
            {isUr ? 'مکمل ناپ اور آرڈرز محفوظ ہیں' : 'All Naap & Orders saved'}
          </Txt>
        </Row>

        {/* Customer Directory List */}
        {filteredCustomers.length === 0 ? (
          <EmptyState
            icon="people-outline"
            title={isUr ? 'کوئی گاہک نہیں ملا' : 'No Customers Found'}
            sub={
              search
                ? isUr
                  ? 'اپنی تلاش تبدیل کر کے دوبارہ کوشش کریں'
                  : 'Try searching with another name or phone number'
                : isUr
                  ? 'ابھی تک کوئی کسٹمر رجسٹر نہیں ہوا'
                  : 'No customers registered yet'
            }
          />
        ) : (
          <Col gap={adjust(10, 'height')}>
            {filteredCustomers.map((c) => {
              const due = d.customerDue(c);
              const custOrders = orders.filter(
                (o) => o.cust === c.id && !o.cancelled,
              );
              const naap = naapOf(c.naap);
              const initials = c.name.slice(0, 2).toUpperCase();

              return (
                <Card
                  key={c.id}
                  style={{
                    paddingVertical: adjust(12, 'height'),
                    paddingHorizontal: adjust(14),
                  }}>
                  {/* Top Customer Info Row */}
                  <Row justify="space-between" align="flex-start">
                    <Row gap={adjust(10)} align="center" style={{ flex: 1 }}>
                      <Avatar initials={initials} size={42} />
                      <Col gap={adjust(2, 'height')} style={{ flex: 1 }}>
                        <Txt
                          weight="heavy"
                          size={adjust(15.5)}
                          colour={color.ink}
                          numberOfLines={1}>
                          {c.name}
                        </Txt>
                        <Txt size={adjust(12.5)} colour={color.muted}>
                          {formatLocal(c.phone) ||
                            c.phone ||
                            (isUr ? 'فون نمبر نہیں' : 'No Phone')}
                        </Txt>
                      </Col>
                    </Row>

                    {/* Due / Balance Badge */}
                    <Col align="flex-end" gap={adjust(2, 'height')}>
                      {due > 0 ? (
                        <View
                          style={{
                            backgroundColor: '#FEE2E2',
                            paddingHorizontal: adjust(8),
                            paddingVertical: adjust(3, 'height'),
                            borderRadius: adjust(6),
                          }}>
                          <Txt num size={adjust(12.5)} weight="heavy" colour="#DC2626">
                            {rs(due)} {isUr ? 'بقایا' : 'Due'}
                          </Txt>
                        </View>
                      ) : (
                        <View
                          style={{
                            backgroundColor: '#DCFCE7',
                            paddingHorizontal: adjust(8),
                            paddingVertical: adjust(3, 'height'),
                            borderRadius: adjust(6),
                          }}>
                          <Txt size={adjust(12)} weight="bold" colour="#16A34A">
                            {isUr ? 'صاف حساب' : 'Paid'}
                          </Txt>
                        </View>
                      )}
                      <Txt size={adjust(11.5)} colour={color.faint}>
                        {custOrders.length} {isUr ? 'آرڈرز' : 'orders'}
                      </Txt>
                    </Col>
                  </Row>

                  {/* Measurements Summary Strip */}
                  <View
                    style={{
                      marginTop: adjust(10, 'height'),
                      paddingTop: adjust(8, 'height'),
                      borderTopWidth: 1,
                      borderTopColor: color.border,
                      flexDirection: 'row',
                      flexWrap: 'wrap',
                      gap: adjust(6),
                    }}>
                    <View
                      style={{
                        backgroundColor: '#F5EFE6',
                        paddingHorizontal: adjust(6),
                        paddingVertical: adjust(2),
                        borderRadius: 4,
                      }}>
                      <Txt size={adjust(11)} colour={color.ink}>
                        {L.naapFields[0]}:{' '}
                        <Txt num weight="bold">
                          {quarters(naap.len)}
                        </Txt>
                      </Txt>
                    </View>
                    <View
                      style={{
                        backgroundColor: '#F5EFE6',
                        paddingHorizontal: adjust(6),
                        paddingVertical: adjust(2),
                        borderRadius: 4,
                      }}>
                      <Txt size={adjust(11)} colour={color.ink}>
                        {L.naapFields[1]}:{' '}
                        <Txt num weight="bold">
                          {quarters(naap.sho)}
                        </Txt>
                      </Txt>
                    </View>
                    <View
                      style={{
                        backgroundColor: '#F5EFE6',
                        paddingHorizontal: adjust(6),
                        paddingVertical: adjust(2),
                        borderRadius: 4,
                      }}>
                      <Txt size={adjust(11)} colour={color.ink}>
                        {L.naapFields[2]}:{' '}
                        <Txt num weight="bold">
                          {quarters(naap.slv)}
                        </Txt>
                      </Txt>
                    </View>
                    <View
                      style={{
                        backgroundColor: '#F5EFE6',
                        paddingHorizontal: adjust(6),
                        paddingVertical: adjust(2),
                        borderRadius: 4,
                      }}>
                      <Txt size={adjust(11)} colour={color.ink}>
                        {L.naapFields[4]}:{' '}
                        <Txt num weight="bold">
                          {quarters(naap.chest)}
                        </Txt>
                      </Txt>
                    </View>
                    <View
                      style={{
                        backgroundColor: '#F5EFE6',
                        paddingHorizontal: adjust(6),
                        paddingVertical: adjust(2),
                        borderRadius: 4,
                      }}>
                      <Txt size={adjust(11)} colour={color.ink}>
                        {L.naapFields[8]}:{' '}
                        <Txt num weight="bold">
                          {quarters(naap.shal)}
                        </Txt>
                      </Txt>
                    </View>
                  </View>

                  {/* Quick Action Buttons */}
                  <Row
                    justify="space-between"
                    align="center"
                    style={{
                      marginTop: adjust(10, 'height'),
                      paddingTop: adjust(8, 'height'),
                      borderTopWidth: 1,
                      borderTopColor: color.border,
                    }}>
                    {/* View Profile */}
                    <Pressable
                      onPress={() => router.push(`/customers/${c.id}`)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: adjust(4),
                      }}>
                      <Txt size={adjust(12.5)} weight="heavy" colour={color.green}>
                        {isUr ? 'پروفائل اور ناپ دیکھیں' : 'View Profile & Naap'}
                      </Txt>
                      <Ionicons name={fwdArrow as any} size={14} color={color.green} />
                    </Pressable>

                    {/* WhatsApp Action */}
                    {c.phone ? (
                      <Pressable
                        onPress={() =>
                          Linking.openURL(`whatsapp://send?phone=${c.phone}`)
                        }
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: adjust(4),
                          backgroundColor: '#DCFCE7',
                          paddingHorizontal: adjust(8),
                          paddingVertical: adjust(4, 'height'),
                          borderRadius: adjust(6),
                        }}>
                        <Ionicons name="logo-whatsapp" size={14} color="#16A34A" />
                        <Txt size={adjust(11.5)} weight="heavy" colour="#16A34A">
                          WhatsApp
                        </Txt>
                      </Pressable>
                    ) : null}
                  </Row>
                </Card>
              );
            })}
          </Col>
        )}
      </ScrollView>
    </Screen>
  );
}
