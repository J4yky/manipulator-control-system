import { Button } from "../../components/ui/Button";
import { XMarkIcon } from "@heroicons/react/24/outline";
import { useLanguage } from "../../i18n/LanguageContext";
import { useState, useSyncExternalStore } from "react";
import { LogsFilterControl } from "./LogsFilterControll";
import { getLogs, subscribeLogs, clearLogs } from "./logsStore";
import type { LogSourceFilter } from "./LogsFilterWindow";
import type { LogLevel } from "../../types/events";

type LogsWindowProps = {
  isOpen: boolean;
  onClose: () => void;
};

type LogFilter = "all" | LogLevel;

export function LogsWindow({ isOpen, onClose }: LogsWindowProps) {
  const { t } = useLanguage();
  const logs = useSyncExternalStore(subscribeLogs, getLogs);

  const [levelFilter, setLevelFilter] = useState<LogFilter>("all");

  const [sourceFilter, setSourceFilter] = useState<LogSourceFilter>("all");

  const filteredLogs = logs.filter((log) => {
    const matchesLevel = levelFilter === "all" || log.level === levelFilter;
    const matchesSource = sourceFilter === "all" || log.source === sourceFilter;

    return matchesLevel && matchesSource;
  });

  function getLogLevelColor(level: LogLevel) {
    if (level === "error") {
      return "text-red-400";
    }
    if (level === "warning") {
      return "text-amber-400";
    }
    return "text-blue-400";
  }

  return (
    <div
      className={`fixed top-0 right-0 z-50 h-screen w-96 max-w-full flex-col border-l border-slate-700 bg-slate-900 shadow-2xl transition-transform duration-300 ease-out ${isOpen ? "translate-x-0" : "translate-x-full"}`}
    >
      <div className="flex shrink-0 flex-col items-center border-b border-slate-700 bg-slate-800 p-4">
        <div className="flex w-full justify-between">
          <h2 className="text-lg font-semibold">{t("logs")}</h2>
          <Button onClick={onClose} size="icon" variant="ghost">
            <XMarkIcon aria-hidden="true" className="size-6" />
          </Button>
        </div>
        <div className="flex justify-between gap-2">
          <LogsFilterControl value={sourceFilter} onChange={setSourceFilter} />
          <Button
            size="small"
            variant={levelFilter === "all" ? "primary" : "ghost"}
            onClick={() => setLevelFilter("all")}
          >
            All
          </Button>
          <Button
            size="small"
            variant={levelFilter === "info" ? "primary" : "ghost"}
            onClick={() => setLevelFilter("info")}
          >
            Info
          </Button>
          <Button
            size="small"
            variant={levelFilter === "warning" ? "primary" : "ghost"}
            onClick={() => setLevelFilter("warning")}
          >
            Warnings
          </Button>
          <Button
            size="small"
            variant={levelFilter === "error" ? "primary" : "ghost"}
            onClick={() => setLevelFilter("error")}
          >
            Errors
          </Button>
        </div>

        <div className="flex w-full items-center justify-between pt-3">
          <span className="text-xs text-slate-400">
            {filteredLogs.length} / {logs.length}
          </span>

          <Button size="small" variant="ghost" onClick={clearLogs}>
            Clear view
          </Button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col divide-y divide-slate-700/60 overflow-y-auto px-4">
        {filteredLogs.map((log) => (
          <div
            key={log.id}
            className="grid grid-cols-[auto_auto_auto_1fr] gap-3 py-3 text-sm"
          >
            <span className="text-slate-500">
              {new Date(log.timestamp).toLocaleTimeString()}
            </span>

            <span
              className={`font-semibold uppercase ${getLogLevelColor(log.level)}`}
            >
              {log.level}
            </span>

            <span className="text-slate-400">{log.source}</span>

            <span className="text-slate-200">{log.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
