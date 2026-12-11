import type { LogLevel } from "../../types/events";
import type { LogSource } from "./LogsFilterWindow";

export type LogEntry = {
  id: number;
  timestamp: string;
  level: LogLevel;
  source: LogSource;
  message: string;
};

const MAX_LOGS = 500;

let nextId = 1;
let logs: LogEntry[] = [];

const listeners = new Set<() => void>();

export function addLog(
  level: LogLevel,
  source: LogSource,
  message: string,
  timestamp = new Date().toISOString(),
) {
  const entry: LogEntry = {
    id: nextId++,
    timestamp,
    level,
    source,
    message,
  };

  logs = [entry, ...logs].slice(0, MAX_LOGS);

  listeners.forEach((listener) => listener());
}

export function getLogs() {
  return logs;
}

export function subscribeLogs(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function clearLogs() {
  logs = [];
  listeners.forEach((listener) => listener());
}
