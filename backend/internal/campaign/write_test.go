package campaign

import (
	"slices"
	"testing"

	"vtt-home/internal/realtime"
)

func TestDisplaysOnlyReceiveTheLiveScene(t *testing.T) {
	var c change
	c.toScene("live", "token.saved", nil)
	c.toScene("prepared", "token.saved", nil)
	c.campaignSaved(Campaign{DisplayKey: "secret"})

	want := [][]realtime.Role{
		{realtime.RoleGM, realtime.RoleDisplay},
		{realtime.RoleGM},
		{realtime.RoleGM},
		{realtime.RoleDisplay},
	}
	for i, out := range c.messages {
		if got := out.audience("live"); !slices.Equal(got, want[i]) {
			t.Errorf("message %d goes to %v, want %v", i, got, want[i])
		}
	}
	if c.messages[3].msg.Data.(Campaign).DisplayKey != "" {
		t.Error("displays receive the display key")
	}
}
