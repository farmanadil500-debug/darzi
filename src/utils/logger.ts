export type LogLevel = 'log' | 'warn' | 'error';

export interface LogEntry {
  id: string;
  timestamp: string;
  level: LogLevel;
  message: string;
  details?: string;
}

const MAX_LOGS = 250;
const logs: LogEntry[] = [];
const listeners = new Set<() => void>();

let initialized = false;

function formatArg(arg: unknown): string {
  if (typeof arg === 'string') return arg;
  if (arg instanceof Error) return `${arg.name}: ${arg.message}\n${arg.stack ?? ''}`;
  try {
    return JSON.stringify(arg, null, 2);
  } catch {
    return String(arg);
  }
}

function notify() {
  listeners.forEach((listener) => listener());
}

export function addLog(level: LogLevel, message: string, details?: string) {
  const time = new Date();
  const timestamp = `${time.getHours().toString().padStart(2, '0')}:${time
    .getMinutes()
    .toString()
    .padStart(2, '0')}:${time.getSeconds().toString().padStart(2, '0')}.${time
    .getMilliseconds()
    .toString()
    .padStart(3, '0')}`;

  const entry: LogEntry = {
    id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    timestamp,
    level,
    message,
    details,
  };

  logs.unshift(entry);
  if (logs.length > MAX_LOGS) {
    logs.pop();
  }
  notify();
}

export function initLogger() {
  if (initialized) return;
  initialized = true;

  const originalLog = console.log;
  const originalWarn = console.warn;
  const originalError = console.error;
  const originalInfo = console.info;

  console.log = (...args: unknown[]) => {
    originalLog(...args);
    const msg = args.map(formatArg).join(' ');
    addLog('log', msg);
  };

  console.info = (...args: unknown[]) => {
    originalInfo(...args);
    const msg = args.map(formatArg).join(' ');
    addLog('log', `[INFO] ${msg}`);
  };

  console.warn = (...args: unknown[]) => {
    originalWarn(...args);
    const msg = args.map(formatArg).join(' ');
    addLog('warn', msg);
  };

  console.error = (...args: unknown[]) => {
    originalError(...args);
    const msg = args.map(formatArg).join(' ');
    addLog('error', msg);
  };

  addLog('log', `[DevLogger] Logger initialized at ${new Date().toISOString()}`);
}

export function getLogs(): LogEntry[] {
  return [...logs];
}

export function clearLogs() {
  logs.length = 0;
  notify();
}

export function subscribeLogs(callback: () => void): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

export function getLogsAsString(): string {
  return logs
    .slice()
    .reverse()
    .map((l) => `[${l.timestamp}] [${l.level.toUpperCase()}] ${l.message}${l.details ? `\n${l.details}` : ''}`)
    .join('\n\n');
}
