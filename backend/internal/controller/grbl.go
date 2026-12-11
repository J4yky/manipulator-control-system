package controller

import (
	"fmt"
	"log"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"go.bug.st/serial"
)

type GRBLController struct {
	mu   sync.Mutex
	port serial.Port

	stopRequested atomic.Bool
}

func (c *GRBLController) Connect(
	portName string,
	baudRate int,
) error {
	c.mu.Lock()
	defer c.mu.Unlock()

	if c.StopRequested() {
		return fmt.Errorf("STOP in progress")
	}

	mode := &serial.Mode{
		BaudRate: baudRate,
	}

	port, err := serial.Open(portName, mode)
	if err != nil {
		return err
	}

	c.port = port
	if err := c.port.SetReadTimeout(500 * time.Millisecond); err != nil {
		_ = c.port.Close()
		c.port = nil
		return err
	}

	if _, err := c.port.Write([]byte("\r\n\r\n")); err != nil {
		_ = c.port.Close()
		c.port = nil
		return err
	}

	time.Sleep(2 * time.Second)

	if err := c.port.ResetInputBuffer(); err != nil {
		_ = c.port.Close()
		c.port = nil
		return err
	}

	return nil
}

func (c *GRBLController) IsConnected() bool {
	c.mu.Lock()
	defer c.mu.Unlock()

	return c.port != nil
}

func (c *GRBLController) markDisconnected() {
	if c.port != nil {
		_ = c.port.Close()
	}

	c.port = nil
}

func (c *GRBLController) Close() error {
	c.mu.Lock()
	defer c.mu.Unlock()

	if c.port == nil {
		return nil
	}

	err := c.port.Close()
	if err != nil {
		return err
	}

	c.port = nil

	return nil
}

func (c *GRBLController) SendCommand(command string) ([]string, error) {
	c.mu.Lock()
	defer c.mu.Unlock()

	return c.sendCommandLocked(command, 3*time.Second)
}

func (c *GRBLController) sendCommandLocked(
	command string,
	timeout time.Duration,
) ([]string, error) {
	if c.StopRequested() {
		return nil, fmt.Errorf("operation interrupted by STOP")
	}

	if c.port == nil {
		return nil, fmt.Errorf("GRBL controller is not connected")
	}

	n, err := c.port.Write([]byte(command + "\n"))

	log.Printf(
		"[GRBL SendCommand] Write returned: n=%d err=%v",
		n,
		err,
	)

	if err != nil {
		c.markDisconnected()
		return nil, err
	}

	deadline := time.Now().Add(timeout)

	var response []string
	var pending string
	buffer := make([]byte, 256)

	for time.Now().Before(deadline) {
		n, err := c.port.Read(buffer)

		if c.StopRequested() {
			return nil, fmt.Errorf("operation interrupted by STOP")
		}

		log.Printf(
			"[GRBL SendCommand] Read returned: n=%d err=%v",
			n,
			err,
		)

		if err != nil {
			c.markDisconnected()
			return response, err
		}

		if n == 0 {
			continue
		}

		pending += string(buffer[:n])

		for {
			if c.StopRequested() {
				return nil, fmt.Errorf("operation interrupted by STOP")
			}

			newlineIndex := strings.IndexByte(pending, '\n')
			if newlineIndex == -1 {
				break
			}

			line := strings.TrimSpace(pending[:newlineIndex])
			pending = pending[newlineIndex+1:]

			if line == "" {
				continue
			}

			response = append(response, line)

			if line == "ok" {
				return response, nil
			}

			if strings.HasPrefix(line, "error:") {
				return response, fmt.Errorf("GRBL returned %s", line)
			}

			if strings.HasPrefix(line, "ALARM:") {
				return response, fmt.Errorf("GRBL returned %s", line)
			}

			if strings.HasPrefix(line, "Grbl ") {
				return response, fmt.Errorf("GRBL resterted during command")
			}
		}
	}

	c.markDisconnected()
	return response, fmt.Errorf("GRBL response timeout")
}

func (c *GRBLController) ReadStatusReport() (string, error) {
	c.mu.Lock()
	defer c.mu.Unlock()

	return c.readStatusReportLocked()
}

func (c *GRBLController) readStatusReportLocked() (string, error) {
	if c.StopRequested() {
		return "", fmt.Errorf("operation interrupted by STOP")
	}

	if c.port == nil {
		return "", fmt.Errorf("GRBL controller is not connected")
	}

	_, err := c.port.Write([]byte{'?'})
	if err != nil {
		c.markDisconnected()
		return "", err
	}

	deadline := time.Now().Add(1 * time.Second)
	buffer := make([]byte, 256)
	var response string

	for time.Now().Before(deadline) {
		if c.StopRequested() {
			return "", fmt.Errorf("operation interrupted by STOP")
		}

		n, err := c.port.Read(buffer)

		if c.StopRequested() {
			return "", fmt.Errorf("operation interrupted by STOP")
		}

		if err != nil {
			c.markDisconnected()
			return "", err
		}

		if n == 0 {
			continue
		}

		response += string(buffer[:n])

		if strings.Contains(response, "Grbl ") {
			c.markDisconnected()
			return "", fmt.Errorf("GRBL restarted")
		}

		start := strings.IndexByte(response, '<')

		if start != -1 {
			end := strings.IndexByte(response[start:], '>')

			if end != -1 {
				return response[start : start+end+1], nil
			}
		}
	}

	c.markDisconnected()
	return "", fmt.Errorf("GRBL connection timeout")
}

func (c *GRBLController) CheckConnection() error {
	_, err := c.ReadStatusReport()
	return err
}

func (c *GRBLController) Home() error {
	c.mu.Lock()
	defer c.mu.Unlock()

	report, err := c.readStatusReportLocked()
	if err != nil {
		return err
	}

	status, err := ParseStatusReport(report)
	if err != nil {
		return err
	}

	if status.State != "Idle" && status.State != "Alarm" {
		return fmt.Errorf(
			"cannot start homing in state %s",
			status.State,
		)
	}

	if status.LimitSwitches.X || status.LimitSwitches.Y || status.LimitSwitches.Z {
		return fmt.Errorf("limit switch is already triggered")
	}

	_, err = c.sendCommandLocked("$H", 10*time.Minute)
	if err != nil {
		return err
	}

	report, err = c.readStatusReportLocked()
	if err != nil {
		return err
	}

	status, err = ParseStatusReport(report)
	if err != nil {
		return err
	}

	if status.State != "Idle" || status.LimitSwitches.X || status.LimitSwitches.Y || status.LimitSwitches.Z {
		return fmt.Errorf("invalid machine state after homing")
	}

	return nil
}

func (c *GRBLController) StopRequested() bool {
	return c.stopRequested.Load()
}

func (c *GRBLController) ClearStop() {
	c.stopRequested.Store(false)
}

func (c *GRBLController) Stop() error {
	c.stopRequested.Store(true)

	c.mu.Lock()
	defer c.mu.Unlock()

	if c.port == nil {
		return fmt.Errorf("GRBL is disconnected")
	}

	n, err := c.port.Write([]byte{0x18})

	if err != nil {
		c.markDisconnected()
		return err
	}

	if n != 1 {
		c.markDisconnected()
		return fmt.Errorf("incomplete reset command")
	}

	return nil
}
