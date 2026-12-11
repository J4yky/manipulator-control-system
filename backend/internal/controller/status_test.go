package controller

import "testing"

func TestParseStatusReport(t *testing.T) {
	report := "<Idle|MPos:-373.000,-373.000,-43.000|FS:200,0|Pn:Y>"

	status, err := ParseStatusReport(report)

	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	expected := MachineStatus{
		State: "Idle",
		Position: MachinePosition{
			X: -373,
			Y: -373,
			Z: -43,
		},
		LimitSwitches: LimitSwitches{
			X: false,
			Y: true,
			Z: false,
		},
		FeedRate:     200,
		SpindleSpeed: 0,
	}

	if status != expected {
		t.Errorf("expected %+v, got %+v", expected, status)
	}
}

func TestParseLimitSwitches(t *testing.T) {
	tests := []struct {
		name     string
		report   string
		expected LimitSwitches
	}{
		{"None", "<Idle|MPos:0,0,0>", LimitSwitches{}},
		{"X", "<Idle|MPos:0,0,0|Pn:X>", LimitSwitches{X: true}},
		{"Y", "<Idle|MPos:0,0,0|Pn:Y>", LimitSwitches{Y: true}},
		{"Z", "<Idle|MPos:0,0,0|Pn:Z>", LimitSwitches{Z: true}},
		{"XZ", "<Idle|MPos:0,0,0|Pn:XZ>", LimitSwitches{X: true, Z: true}},
		{"XYZ", "<Idle|MPos:0,0,0|Pn:XYZ>", LimitSwitches{X: true, Y: true, Z: true}},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			status, err := ParseStatusReport(tt.report)

			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}

			if status.LimitSwitches != tt.expected {
				t.Errorf("expected %+v, got %+v",
					tt.expected, status.LimitSwitches)
			}
		})
	}
}

func TestInvalidStatusReport(t *testing.T) {
	reports := []string{
		"",
		"Invalid report",
		"<>",
		"<Idle>",
		"<Idle|MPos:1,2>",
		"<Idle|MPos:1,2,abc>",
		"<Idle|MPos:NaN,0,0>",
		"<Idle|MPos:0,Inf,0>",
		"<Idle|MPos:0,0,0|FS:abc,0>",
		"<Idle|MPos:0,0,0|FS:100>",
		"<Idle|MPos:0,0,0|FS:100,Inf>",
	}

	for _, report := range reports {
		t.Run(report, func(t *testing.T) {
			_, err := ParseStatusReport(report)

			if err == nil {
				t.Errorf("expected error for report %q", report)
			}
		})
	}
}
