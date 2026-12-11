package main

import (
	"fmt"
	"sync"

	"manipulator-control-center/internal/controller"
)

type MachineRuntime struct {
	operationMu sync.Mutex
	stopMu      sync.Mutex

	stateMu     sync.RWMutex
	homingState string
}

func (m *MachineRuntime) Move(
	grbl *controller.GRBLController,
	command string,
) ([]string, error) {
	if !m.operationMu.TryLock() {
		return nil, fmt.Errorf("machine is busy")
	}

	if grbl.StopRequested() {
		m.operationMu.Unlock()
		return nil, fmt.Errorf("STOP in progress")
	}

	defer m.operationMu.Unlock()

	if m.HomingState() != "homed" {
		return nil, fmt.Errorf("homing is required")
	}

	report, err := grbl.ReadStatusReport()
	if err != nil {
		m.setHomingState("required")
		return nil, err
	}

	status, err := controller.ParseStatusReport(report)
	if err != nil {
		m.setHomingState("required")
		return nil, err
	}

	if status.State == "Alarm" || status.State == "Sleep" {
		m.setHomingState("required")
	}

	if status.State != "Idle" {
		return nil, fmt.Errorf(
			"cannot move in state %s",
			status.State,
		)
	}

	if status.LimitSwitches.X || status.LimitSwitches.Y || status.LimitSwitches.Z {
		return nil, fmt.Errorf("limit switch is triggered")
	}

	response, err := grbl.SendCommand(command)
	if err != nil {
		m.setHomingState("required")
	}

	return response, err
}

func (m *MachineRuntime) HomingState() string {
	m.stateMu.RLock()
	defer m.stateMu.RUnlock()

	if m.homingState == "" {
		return "required"
	}

	return m.homingState
}

func (m *MachineRuntime) setHomingState(state string) {
	m.stateMu.Lock()
	defer m.stateMu.Unlock()

	m.homingState = state
}

func (m *MachineRuntime) StartHome(
	grbl *controller.GRBLController,
	clients *WSClients,
	onDone func(error),
) error {
	if !m.operationMu.TryLock() {
		return fmt.Errorf("machine is busy")
	}

	if grbl.StopRequested() {
		m.operationMu.Unlock()
		return fmt.Errorf("STOP in progress")
	}

	m.setHomingState("homing")

	go func() {
		defer m.operationMu.Unlock()

		clients.Broadcast(HomingStateEvent{
			Type:  "homingState",
			State: "homing",
		})

		clients.Broadcast(MachineStatusEvent{
			Type:   "machineStatus",
			Status: nil,
		})

		err := grbl.Home()

		if err != nil {
			m.setHomingState("failed")
		} else {
			m.setHomingState("homed")
		}

		clients.Broadcast(HomingStateEvent{
			Type:  "homingState",
			State: m.HomingState(),
		})

		onDone(err)
	}()

	return nil
}

func (m *MachineRuntime) Stop(
	grbl *controller.GRBLController,
	clients *WSClients,
) error {
	m.stopMu.Lock()
	defer m.stopMu.Unlock()

	err := grbl.Stop()

	m.operationMu.Lock()
	defer m.operationMu.Unlock()
	defer grbl.ClearStop()

	m.setHomingState("required")

	clients.Broadcast(MachineStatusEvent{
		Type:   "machineStatus",
		Status: nil,
	})

	clients.Broadcast(HomingStateEvent{
		Type:  "homingState",
		State: "required",
	})

	return err
}
