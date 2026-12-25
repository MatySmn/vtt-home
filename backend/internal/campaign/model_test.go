package campaign

import (
	"encoding/json"
	"math"
	"strings"
	"testing"
)

func TestCleanName(t *testing.T) {
	if name, err := cleanName("  Crypt  "); err != nil || name != "Crypt" {
		t.Errorf("got %q, %v; want the trimmed name", name, err)
	}
	for _, name := range []string{"", "   ", string(make([]rune, maxNameLength+1))} {
		if _, err := cleanName(name); err == nil {
			t.Errorf("name of %d characters was accepted", len([]rune(name)))
		}
	}
}

func TestDefaultFrameShowsTheWholeMapOn16By9(t *testing.T) {
	wide := defaultFrame(4000, 1000)
	if wide.Width != 4000 || wide.X != 2000 || wide.Y != 500 {
		t.Errorf("wide map: got %+v", wide)
	}
	tall := defaultFrame(900, 1800)
	if tall.Width != 3200 {
		t.Errorf("tall map: got width %v, want 3200", tall.Width)
	}
}

func TestValidation(t *testing.T) {
	for _, gridType := range []string{squareGrid, hexPointyGrid, hexFlatGrid, noGrid} {
		if !(Grid{Type: gridType, CellWidth: 50, CellHeight: 40}).valid() {
			t.Errorf("valid %s grid rejected", gridType)
		}
	}
	if (Grid{Type: squareGrid, CellWidth: 50}).valid() || (Grid{Type: squareGrid, CellWidth: 50, CellHeight: 50, OffsetX: math.NaN()}).valid() ||
		(Grid{Type: "triangle", CellWidth: 50, CellHeight: 50}).valid() || (Grid{CellWidth: 50, CellHeight: 50}).valid() {
		t.Error("invalid grid accepted")
	}
	if !(Frame{X: -10, Y: 5, Width: 1}).valid() || (Frame{Width: math.Inf(1)}).valid() {
		t.Error("frame validation is wrong")
	}
	if !validRotation(270) || validRotation(45) || validRotation(360) {
		t.Error("rotation validation is wrong")
	}
	if validTokenSize(0) || validTokenSize(maxTokenSize+1) || !validTokenSize(0.5) {
		t.Error("token size validation is wrong")
	}
}

func TestSettingsMustBeASmallJSONObject(t *testing.T) {
	for _, settings := range []string{`[]`, `null`, `"text"`, `{`, `{"a":"` + strings.Repeat("x", maxSettingsBytes) + `"}`} {
		if validSettings(json.RawMessage(settings)) {
			t.Errorf("accepted %.20s", settings)
		}
	}
	if !validSettings(json.RawMessage(`{"plugins":{"core.grid":{"values":{"showOnDisplay":false}}}}`)) {
		t.Error("rejected valid settings")
	}
}

func TestNewIDIsAUUID(t *testing.T) {
	id := newID()
	if !isUUID(id) || id[14] != '4' {
		t.Errorf("%q is not a version 4 UUID", id)
	}
	if isUUID("../../etc/passwd") || isUUID("0A2b-") {
		t.Error("not a UUID, but accepted")
	}
}
