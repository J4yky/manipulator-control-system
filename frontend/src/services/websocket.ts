import type { ConnectionState } from "../types/events";
import type { IncomingMessage, OutgoingMessage } from "../types/messages";
import type { MachineStatus, HomingState } from "../types/machine";
import { addLog } from "../features/logs/logsStore";

let socket: WebSocket | null = null;

const websocketUrl = import.meta.env.VITE_WS_URL ?? "ws://localhost:8080/ws";

let connectionState: ConnectionState = "disconnected";
let onConnectionStateChange: ((state: ConnectionState) => void) | null = null;

let onControllerStateChange: ((state: ConnectionState) => void) | null = null;

let onMachineStatusChange: ((status: MachineStatus | null) => void) | null =
  null;

let onHomingStateChange: ((state: HomingState | null) => void) | null = null;

let lastControllerState: ConnectionState | null = null;
let lastHomingState: HomingState | null = null;

function setConnectionState(state: ConnectionState) {
  connectionState = state;
  onConnectionStateChange?.(state);
}

export function setConnectionStateListener(
  listener: ((state: ConnectionState) => void) | null,
) {
  onConnectionStateChange = listener;

  if (listener) {
    listener(connectionState);
  }
}

export function setControllerStateListener(
  listener: ((state: ConnectionState) => void) | null,
) {
  onControllerStateChange = listener;
}

export function setMachineStatusListener(
  listener: ((status: MachineStatus | null) => void) | null,
) {
  onMachineStatusChange = listener;
}

export function setHomingStateListener(
  listener: ((state: HomingState | null) => void) | null,
) {
  onHomingStateChange = listener;
}

export function connectWebSocket() {
  if (
    socket?.readyState === WebSocket.CONNECTING ||
    socket?.readyState === WebSocket.OPEN
  ) {
    console.log("WebSocket is already connected");
    return;
  }

  setConnectionState("connecting");

  socket = new WebSocket(websocketUrl);

  socket.onopen = () => {
    setConnectionState("connected");
    console.log("WebSocket connected");
    addLog("info", "SERVER", "WebSocket connected");
  };

  socket.onmessage = (event) => {
    handleIncomingMessage(event.data);
  };

  socket.onerror = (error) => {
    console.error("WebSocket error:", error);
    addLog("error", "SERVER", "WebSocket connection error");
  };

  socket.onclose = () => {
    console.log("WebSocket disconnected");
    socket = null;
    setConnectionState("disconnected");
    onControllerStateChange?.("disconnected");
    onMachineStatusChange?.(null);
    onHomingStateChange?.(null);
    addLog("warning", "SERVER", "WebSocket disconnected");
    lastControllerState = null;
    lastHomingState = null;
  };
}

export function disconnectWebSocket() {
  if (socket === null) {
    return;
  }

  if (
    socket.readyState === WebSocket.CLOSING ||
    socket.readyState === WebSocket.CLOSED
  ) {
    return;
  }

  socket.close(1000, "Client disconnected");
}

export function sendWebSocketMessage(message: OutgoingMessage) {
  if (socket?.readyState !== WebSocket.OPEN) {
    console.error("WebSocket is not connected");
    return;
  }

  socket.send(JSON.stringify(message));

  if (message.type === "move") {
    addLog(
      "info",
      "SERVER",
      `Move ${message.axis}: ${message.distanceMm} mm, ${message.speedMmPerSecond} mm/s`,
    );
  } else {
    addLog("info", "SERVER", `Command sent: ${message.type}`);
  }
}

function handleIncomingMessage(rawMessage: string) {
  try {
    const message = JSON.parse(rawMessage) as IncomingMessage;

    switch (message.type) {
      case "ack":
        console.log("Command acknowledged:", message.requestId);
        addLog("info", "SERVER", "Command acknowledged");
        break;

      case "error":
        console.error("Backend error:", message.message);
        addLog("error", "SERVER", message.message, message.timestamp);
        break;

      case "log":
        addLog(message.level, "SERVER", message.message, message.timestamp);
        break;

      case "controllerState":
        if (lastControllerState !== message.state) {
          addLog(
            message.state === "disconnected" ? "warning" : "info",
            "CONTROLLER",
            `Controller: ${message.state}`,
          );

          lastControllerState = message.state;
        }

        onControllerStateChange?.(message.state);

        if (message.state !== "connected") {
          onMachineStatusChange?.(null);
          onHomingStateChange?.(null);
        }

        break;

      case "machineStatus":
        onMachineStatusChange?.(message.status);
        break;

      case "homingState":
        if (lastHomingState !== message.state) {
          addLog(
            message.state === "failed"
              ? "error"
              : message.state === "required"
                ? "warning"
                : "info",
            "CONTROLLER",
            `Homing: ${message.state}`,
          );

          lastHomingState = message.state;
        }

        onHomingStateChange?.(message.state);
        break;

      default:
        console.log("Unhandled backend message:", message);
    }
  } catch (error) {
    console.error("Invalid message from backend:", error);
  }
}
