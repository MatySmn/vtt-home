package httpx

import (
	"encoding/json"
	"os"
	"testing"
)

// Every error code must have a translation, because the frontend shows the
// translated text instead of the code (see ADR-004).
func TestErrorCodesAreTranslated(t *testing.T) {
	for _, locale := range []string{"en", "de"} {
		data, err := os.ReadFile("../../../frontend/i18n/locales/" + locale + ".json")
		if err != nil {
			t.Fatal(err)
		}
		var messages struct {
			Errors map[string]string `json:"errors"`
		}
		if err := json.Unmarshal(data, &messages); err != nil {
			t.Fatal(err)
		}
		for _, code := range Codes {
			if messages.Errors[code] == "" {
				t.Errorf("%s.json has no translation for errors.%s", locale, code)
			}
		}
	}
}
