package controller

import (
	"fmt"
	"math"
	"strconv"
	"strings"
)

type MachinePosition struct {
	X float64 `json:"x"`
	Y float64 `json:"y"`
	Z float64 `json:"z"`
}

type LimitSwitches struct {
	X bool `json:"x"`
	Y bool `json:"y"`
	Z bool `json:"z"`
}

type MachineStatus struct {
	State         string          `json:"state"`
	Position      MachinePosition `json:"position"`
	LimitSwitches LimitSwitches   `json:"limitSwitches"`
	FeedRate      float64         `json:"feedRate"`
	SpindleSpeed  float64         `json:"spindleSpeed"`
}

func ParseStatusReport(report string) (MachineStatus, error) {
	var status MachineStatus
	report = strings.TrimSpace(report)

	if !strings.HasPrefix(report, "<") || !strings.HasSuffix(report, ">") {
		return status, fmt.Errorf("invalid GRBL status report: %s", report)
	}

	report = report[1 : len(report)-1]
	fields := strings.Split(report, "|")

	status.State = fields[0]

	if status.State == "" {
		return status, fmt.Errorf("missing GRBL machine state")
	}

	hasPosition := false

	for _, field := range fields[1:] {
		key, value, found := strings.Cut(field, ":")

		if !found {
			continue
		}

		switch key {
		case "MPos":
			coordinates := strings.Split(value, ",")

			if len(coordinates) != 3 {
				return status, fmt.Errorf("invalid MPos: %s", value)
			}

			x, err := parseFiniteFloat(coordinates[0])
			if err != nil {
				return status, fmt.Errorf("invalid X position: %w", err)
			}

			y, err := parseFiniteFloat(coordinates[1])
			if err != nil {
				return status, fmt.Errorf("invalid Y position: %w", err)
			}

			z, err := parseFiniteFloat(coordinates[2])
			if err != nil {
				return status, fmt.Errorf("invalid Z position: %w", err)
			}

			status.Position = MachinePosition{
				X: x,
				Y: y,
				Z: z,
			}

			hasPosition = true

		case "FS":
			values := strings.Split(value, ",")

			if len(values) != 2 {
				return status, fmt.Errorf("invalid FS: %s", value)
			}

			feedRate, err := parseFiniteFloat(values[0])
			if err != nil {
				return status, fmt.Errorf("invalid feed rate: %w", err)
			}

			spindleSpeed, err := parseFiniteFloat(values[1])
			if err != nil {
				return status, fmt.Errorf("invalid spindle speed: %w", err)
			}

			status.FeedRate = feedRate
			status.SpindleSpeed = spindleSpeed

		case "Pn":
			status.LimitSwitches.X = strings.Contains(value, "X")
			status.LimitSwitches.Y = strings.Contains(value, "Y")
			status.LimitSwitches.Z = strings.Contains(value, "Z")
		}
	}

	if !hasPosition {
		return status, fmt.Errorf("missing MPos in GRBL status report")
	}

	return status, nil
}

func parseFiniteFloat(value string) (float64, error) {
	number, err := strconv.ParseFloat(value, 64)

	if err != nil {
		return 0, err
	}

	if math.IsNaN(number) || math.IsInf(number, 0) {
		return 0, fmt.Errorf("invalid numeric value: %s", value)
	}

	return number, nil
}
