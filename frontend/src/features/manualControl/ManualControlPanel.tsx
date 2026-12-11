import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { useLanguage } from "../../i18n/LanguageContext";
import type { Axis, MoveCommand, StopCommand } from "../../types/commands";
import { sendWebSocketMessage } from "../../services/websocket";
import { useMachine } from "../machine/MachineContext";
import { useConnection } from "../connection/ConnectionContext";
import { createRequestId } from "../../utils/requestId";

type MoveDirection = -1 | 1;

export function ManualControlPanel() {
  const { t } = useLanguage();
  const { machineStatus, homingState } = useMachine();
  const { connectionState, controllerState } = useConnection();
  const [selectedAxis, setSelectedAxis] = useState<Axis>("X");
  const [distance, setDistance] = useState("10");
  const [speed, setSpeed] = useState("5");
  const canMove =
    connectionState === "connected" &&
    controllerState === "connected" &&
    homingState === "homed" &&
    machineStatus !== null &&
    machineStatus.state === "Idle" &&
    !machineStatus.limitSwitches.x &&
    !machineStatus.limitSwitches.y &&
    !machineStatus.limitSwitches.z;

  const movementBlockedReason = (() => {
    if (connectionState !== "connected" || controllerState !== "connected") {
      return t("movementNoConnection");
    }

    if (homingState === "homing") {
      return t("movementBlockedHoming");
    }

    if (homingState !== "homed") {
      return t("movementRequiresHoming");
    }

    if (!machineStatus) {
      return t("movementNoStatus");
    }

    if (
      machineStatus.limitSwitches.x ||
      machineStatus.limitSwitches.y ||
      machineStatus.limitSwitches.z
    ) {
      return t("movementLimitTriggered");
    }

    if (machineStatus.state !== "Idle") {
      return t("movementNotIdle");
    }

    return null;
  })();

  function handleMove(direction: MoveDirection) {
    if (!canMove) {
      return;
    }

    const distanceValue = Number(distance);
    const speedValue = Number(speed);

    if (
      !Number.isFinite(distanceValue) ||
      !Number.isFinite(speedValue) ||
      distanceValue <= 0 ||
      speedValue <= 0
    ) {
      console.error("Invalid movement parameters:");
      return;
    }

    const command: MoveCommand = {
      type: "move",
      requestId: createRequestId(),
      axis: selectedAxis,
      distanceMm: distanceValue * direction,
      speedMmPerSecond: speedValue,
    };

    sendWebSocketMessage(command);
    const jsonCommand = JSON.stringify(command);

    console.log(command);
    console.log(jsonCommand);
  }

  function handleStop() {
    const command: StopCommand = {
      type: "stop",
      requestId: createRequestId(),
    };

    sendWebSocketMessage(command);
  }

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-xl font-semibold">{t("manualControl")}</h2>

      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-slate-300">
          {t("axis")}
        </label>
        <div className="grid grid-cols-3 gap-2">
          <Button
            onClick={() => setSelectedAxis("X")}
            variant={selectedAxis === "X" ? "primary" : "secondary"}
            aria-pressed={selectedAxis === "X"}
          >
            X
          </Button>
          <Button
            onClick={() => setSelectedAxis("Y")}
            variant={selectedAxis === "Y" ? "primary" : "secondary"}
            aria-pressed={selectedAxis === "Y"}
          >
            Y
          </Button>
          <Button
            onClick={() => setSelectedAxis("Z")}
            variant={selectedAxis === "Z" ? "primary" : "secondary"}
            aria-pressed={selectedAxis === "Z"}
          >
            Z
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label
          htmlFor="distance"
          className="text-sm font-medium text-slate-300"
        >
          {t("distance")} [mm]
        </label>
        <input
          id="distance"
          type="number"
          min={0}
          step={0.1}
          value={distance}
          onChange={(event) => setDistance(event.target.value)}
          className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 scheme-dark focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
        />

        <label htmlFor="speed" className="text-sm font-medium text-slate-300">
          {t("speed")} [mm/s]
        </label>
        <input
          id="speed"
          type="number"
          min={0}
          step={0.1}
          value={speed}
          onChange={(event) => setSpeed(event.target.value)}
          className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 scheme-dark focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Button onClick={() => handleMove(-1)} disabled={!canMove}>
          {t("move")} -
        </Button>
        <Button onClick={() => handleMove(1)} disabled={!canMove}>
          {t("move")} +
        </Button>
      </div>

      <Button
        variant="danger"
        size="large"
        onClick={handleStop}
        disabled={connectionState !== "connected"}
        className="w-full"
      >
        STOP
      </Button>

      <div className="flex flex-col gap-2">
        <p className="text-sm text-slate-400">Selected axis: {selectedAxis}</p>
        <p className="text-sm text-slate-400">Distance: {distance}</p>
        <p className="text-sm text-slate-400">Speed: {speed}</p>
      </div>

      {!canMove && (
        <div className="rounded-md border border-amber-500/20 bg-amber-500/10 p-3">
          <p className="text-sm font-medium text-amber-400">
            {t("movementBlocked")}
          </p>

          <p className="mt-1 text-xs text-slate-400">{movementBlockedReason}</p>
        </div>
      )}
    </div>
  );
}
