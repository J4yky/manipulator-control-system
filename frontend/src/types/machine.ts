export type MachinePosition = {
  x: number;
  y: number;
  z: number;
};

export type LimitSwitches = {
  x: boolean;
  y: boolean;
  z: boolean;
};

export type MachineStatus = {
  state: string;
  position: MachinePosition;
  limitSwitches: LimitSwitches;
  feedRate: number;
  spindleSpeed: number;
};

export type HomingState = "required" | "homing" | "homed" | "failed";
