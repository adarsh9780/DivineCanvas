package handler

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"
)

func TestParseSubmission(t *testing.T) {
	valid := submission{
		RowID: strings.Repeat("a", 32),
		Data: report{
			BookID: "itihasa-ramayana", PassageID: "itihasa-ramayana:vol-i:1:2",
			Language: "hi", Edition: strings.Repeat("b", 64), Message: "  अर्थ स्पष्ट करें।  ",
		},
	}
	body, err := json.Marshal(valid)
	if err != nil {
		t.Fatal(err)
	}
	input, err := parseSubmission(string(body))
	valid.Data.Message = strings.TrimSpace(valid.Data.Message)
	if err != nil || input != valid {
		t.Fatalf("valid guest report: got %+v, %v", input, err)
	}
	for _, tc := range []struct {
		name string
		body string
		want error
	}{
		{"spoofed identity", strings.Replace(string(body), `{"rowId"`, `{"userId":"some-user","rowId"`, 1), errInvalidReport},
		{"wrong passage book", strings.Replace(string(body), ":vol-i:1:2", "::1:2", 1), errInvalidReport},
		{"unsupported language", strings.Replace(string(body), `"hi"`, `"fr"`, 1), errInvalidReport},
		{"invalid edition", strings.Replace(string(body), valid.Data.Edition, "latest", 1), errInvalidReport},
		{"extra JSON", string(body) + " {}", errInvalidReport},
		{"invalid UTF-8", string(body) + "\xff", errInvalidReport},
		{"large body", strings.Repeat(" ", maxBodyBytes+1), errPayloadTooLarge},
		{"long message", strings.Replace(string(body), "  अर्थ स्पष्ट करें।  ", strings.Repeat("🙂", 501), 1), errInvalidReport},
	} {
		t.Run(tc.name, func(t *testing.T) {
			_, err := parseSubmission(tc.body)
			if !errors.Is(err, tc.want) {
				t.Fatalf("got %v, want %v", err, tc.want)
			}
		})
	}
}
