import { useLanguage } from "../../i18n/LanguageContext";
import { useMachine } from "../machine/MachineContext";
import { useConnection } from "../connection/ConnectionContext";
import { sendWebSocketMessage } from "../../services/websocket";
import type { HomeCommand } from "../../types/commands";
import { createRequestId } from "../../utils/requestId";

export function SystemStatusPanel() {
  const { t } = useLanguage();
  const { machineStatus, homingState } = useMachine();
  const { connectionState, controllerState } = useConnection();

  const stateColor = (() => {
    switch (machineStatus?.state.split(":")[0]) {
      case "Idle":
        return "text-green-400";

      case "Run":
      case "Jog":
        return "text-blue-400";

      case "Home":
      case "Hold":
      case "Door":
        return "text-amber-400";

      case "Alarm":
        return "text-red-400";

      default:
        return "text-slate-400";
    }
  })();

  const homingStatusText = {
    required: t("homingRequired"),
    homing: t("homingInProgress"),
    homed: t("homingCompleted"),
    failed: t("homingFailed"),
  };

  const homingStatusColors = {
    required: "text-amber-400",
    homing: "text-blue-400",
    homed: "text-green-400",
    failed: "text-red-400",
  };

  const canStartHoming =
    connectionState === "connected" &&
    controllerState === "connected" &&
    homingState !== null &&
    homingState !== "homing" &&
    machineStatus !== null &&
    (machineStatus.state === "Idle" || machineStatus.state === "Alarm") &&
    !machineStatus.limitSwitches.x &&
    !machineStatus.limitSwitches.y &&
    !machineStatus.limitSwitches.z;

  function handleHoming() {
    if (!canStartHoming) {
      return;
    }

    const command: HomeCommand = {
      type: "home",
      requestId: createRequestId(),
    };

    sendWebSocketMessage(command);
  }

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-xl font-semibold">{t("systemStatus")}</h2>
      <div className="flex flex-col divide-y divide-slate-700/60">
        <div className="flex items-center justify-between pb-4">
          <span className="text-sm text-slate-400">{t("state")}</span>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${stateColor}`}
          >
            [ {machineStatus?.state ?? "-"} ]
          </span>
        </div>
        <div className="flex flex-col gap-2 py-4">
          <h3 className="text-lg font-semibold">{t("position")}</h3>
          {(["x", "y", "z"] as const).map((axis) => (
            <div key={axis} className="flex items-center justify-between">
              <span>{axis.toUpperCase()}</span>

              <span className="tabular-nums">
                {machineStatus
                  ? `${machineStatus.position[axis].toFixed(3)} mm`
                  : "-"}
              </span>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between py-4">
          <span className="text-sm text-slate-400">{t("homing")}</span>
          <span
            className={`text-sm font-medium ${
              homingState ? homingStatusColors[homingState] : "text-slate-400"
            }`}
          >
            {homingState ? homingStatusText[homingState] : "-"}
          </span>
        </div>
        <div className="flex items-center justify-between py-4">
          <span className="text-sm text-slate-400">{t("controlMode")}</span>
          <span className="text-sm font-medium text-slate-100">
            {t("remote")}
          </span>
        </div>
      </div>
      <div className="flex flex-col gap-6">
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-4">
          <h3 className="text-lg font-semibold">{t("limitSwitches")}</h3>
          <div className="grid grid-cols-3 gap-3 pt-2">
            {(["x", "y", "z"] as const).map((axis) => {
              const triggered = machineStatus?.limitSwitches[axis];

              const color =
                triggered === undefined
                  ? "bg-slate-500 ring-slate-500/20"
                  : triggered
                    ? "bg-red-500 ring-red-500/20"
                    : "bg-green-500 ring-green-500/20";

              return (
                <div key={axis} className="flex items-center gap-2">
                  <span>{axis.toUpperCase()}-</span>

                  <span
                    role="img"
                    aria-label={
                      triggered === undefined
                        ? "Unknown"
                        : triggered
                          ? "Triggered"
                          : "Released"
                    }
                    className={`h-3 w-3 shrink-0 rounded-full ring-2 ${color}`}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={handleHoming}
        disabled={!canStartHoming}
        className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
      >
        {homingState === "homing" ? t("homingInProgress") : t("startHoming")}
      </button>
    </div>
  );
}
