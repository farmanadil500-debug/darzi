import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useState } from 'react';
import {
  FlatList,
  Modal,
  Share,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLang } from '../i18n/LangProvider';
import { color, radius } from '../theme/tokens';
import { adjust } from '../utils/adjust';
import {
  addLog,
  clearLogs,
  getLogs,
  getLogsAsString,
  LogEntry,
  LogLevel,
  subscribeLogs,
} from '../utils/logger';
import { Btn, Card, Chip, Field, Row } from './primitives';
import { useToast } from './Toast';
import { Cap, Txt } from './Txt';

interface DevLogsModalProps {
  visible: boolean;
  onClose: () => void;
}

type FilterType = 'all' | LogLevel;

export function DevLogsModal({ visible, onClose }: DevLogsModalProps) {
  const { L } = useLang();
  const { toast } = useToast();

  const [logs, setLogs] = useState<LogEntry[]>(getLogs());
  const [filter, setFilter] = useState<FilterType>('all');
  const [search, setSearch] = useState('');
  const [selectedLog, setSelectedLog] = useState<LogEntry | null>(null);

  useEffect(() => {
    if (!visible) return;
    addLog('log', '[DevLogs] Opened dev logs viewer');
    setLogs(getLogs());
    const unsub = subscribeLogs(() => {
      setLogs(getLogs());
    });
    return unsub;
  }, [visible]);

  const filteredLogs = logs.filter((log) => {
    if (filter !== 'all' && log.level !== filter) return false;
    if (!search.trim()) return true;
    const query = search.toLowerCase();
    return (
      log.message.toLowerCase().includes(query) ||
      (log.details && log.details.toLowerCase().includes(query))
    );
  });

  const handleCopyAll = async () => {
    const text = getLogsAsString();
    if (!text) return;
    try {
      await Share.share({ message: text, title: 'App Dev Logs' });
      toast(L.copiedToClipboard);
    } catch {
      // Fallback
    }
  };

  const getLevelColor = (level: LogLevel) => {
    switch (level) {
      case 'error':
        return color.danger;
      case 'warn':
        return color.goldDeep;
      default:
        return color.green;
    }
  };

  const getLevelBg = (level: LogLevel) => {
    switch (level) {
      case 'error':
        return color.dangerBg;
      case 'warn':
        return color.goldBg;
      default:
        return color.greenBg;
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Row justify="space-between" align="center">
            <View>
              <Txt size={adjust(18)} weight="bold" colour={color.ink}>
                {L.devLogs}
              </Txt>
              <Txt size={adjust(12)} colour={color.muted}>
                {filteredLogs.length} / {logs.length} logs
              </Txt>
            </View>
            <Btn
              label=""
              icon="close"
              tone="outline"
              onPress={onClose}
              style={{ minWidth: adjust(44), paddingHorizontal: 0 }}
            />
          </Row>

          {/* Search bar */}
          <View style={{ marginTop: adjust(12, 'height') }}>
            <Field value={search} onChangeText={setSearch} placeholder={L.searchLogs} />
          </View>

          {/* Filter chips */}
          <Row gap={adjust(8)} style={{ marginTop: adjust(12, 'height') }}>
            <Chip
              label={L.allLogs}
              selected={filter === 'all'}
              onPress={() => setFilter('all')}
              quiet
            />
            <Chip
              label={L.infoLogs}
              selected={filter === 'log'}
              onPress={() => setFilter('log')}
              quiet
            />
            <Chip
              label={L.warnLogs}
              selected={filter === 'warn'}
              onPress={() => setFilter('warn')}
              quiet
            />
            <Chip
              label={L.errorLogs}
              selected={filter === 'error'}
              onPress={() => setFilter('error')}
              quiet
            />
          </Row>
        </View>

        {/* Action bar */}
        <Row gap={adjust(10)} style={styles.actionBar}>
          <Btn
            label={L.copyLogs}
            tone="outline"
            onPress={handleCopyAll}
            style={{ flex: 1 }}
          />
          <Btn
            label={L.clearLogs}
            tone="outline"
            onPress={() => {
              clearLogs();
              toast(L.clearLogs);
            }}
            style={{ flex: 1, borderColor: color.dangerBorder }}
          />
        </Row>

        {/* Log List */}
        {filteredLogs.length === 0 ? (
          <View style={styles.emptyState}>
            <Txt colour={color.muted}>{L.noLogsYet}</Txt>
          </View>
        ) : (
          <FlatList
            data={filteredLogs}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setSelectedLog(item)}
                style={[styles.logCard, { backgroundColor: getLevelBg(item.level) }]}
              >
                <Row justify="space-between" align="center" style={{ marginBottom: adjust(4, 'height') }}>
                  <Cap colour={getLevelColor(item.level)} style={{ fontWeight: 'bold' }}>
                    {item.level.toUpperCase()}
                  </Cap>
                  <Txt size={adjust(11)} colour={color.muted}>
                    {item.timestamp}
                  </Txt>
                </Row>
                <Txt
                  size={adjust(13)}
                  colour={color.ink}
                  numberOfLines={4}
                  style={{ fontFamily: 'monospace' }}
                >
                  {item.message}
                </Txt>
              </TouchableOpacity>
            )}
          />
        )}

        {/* Detail Modal */}
        {selectedLog && (
          <Modal
            transparent
            visible={!!selectedLog}
            animationType="fade"
            onRequestClose={() => setSelectedLog(null)}
          >
            <View style={styles.modalOverlay}>
              <Card style={styles.detailCard}>
                <Row justify="space-between" align="center" style={{ marginBottom: adjust(12, 'height') }}>
                  <Cap colour={getLevelColor(selectedLog.level)} style={{ fontWeight: 'bold' }}>
                    {selectedLog.level.toUpperCase()} — {selectedLog.timestamp}
                  </Cap>
                  <TouchableOpacity onPress={() => setSelectedLog(null)}>
                    <Ionicons name="close" size={18} color={color.ink} />
                  </TouchableOpacity>
                </Row>
                <View style={styles.detailBox}>
                  <Txt size={adjust(13)} style={{ fontFamily: 'monospace' }}>
                    {selectedLog.message}
                  </Txt>
                  {selectedLog.details && (
                    <Txt size={adjust(12)} colour={color.muted} style={{ marginTop: adjust(8, 'height'), fontFamily: 'monospace' }}>
                      {selectedLog.details}
                    </Txt>
                  )}
                </View>
                <Row gap={adjust(10)} style={{ marginTop: adjust(14, 'height') }}>
                  <Btn
                    label="Share / Copy"
                    tone="gold"
                    onPress={async () => {
                      await Share.share({
                        message: `[${selectedLog.timestamp}] [${selectedLog.level}] ${selectedLog.message}`,
                      });
                    }}
                    style={{ flex: 1 }}
                  />
                  <Btn label="Close" tone="outline" onPress={() => setSelectedLog(null)} style={{ flex: 1 }} />
                </Row>
              </Card>
            </View>
          </Modal>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: color.cream,
  },
  header: {
    padding: adjust(16),
    borderBottomWidth: 1,
    borderBottomColor: color.border,
    backgroundColor: color.surface,
  },
  actionBar: {
    paddingHorizontal: adjust(16),
    paddingVertical: adjust(10, 'height'),
    backgroundColor: color.cream,
    borderBottomWidth: 1,
    borderBottomColor: color.border,
  },
  listContent: {
    padding: adjust(14),
    gap: adjust(8, 'height'),
  },
  logCard: {
    padding: adjust(12),
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: adjust(24),
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: adjust(20),
  },
  detailCard: {
    backgroundColor: color.surface,
    padding: adjust(16),
    borderRadius: radius.lg,
    maxHeight: '80%',
  },
  detailBox: {
    backgroundColor: color.neutralBg,
    padding: adjust(12),
    borderRadius: radius.sm,
    maxHeight: adjust(300, 'height'),
  },
});
