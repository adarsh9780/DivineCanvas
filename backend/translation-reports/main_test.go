package handler

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestDelivery(t *testing.T) {
	reports := map[string]report{}
	counts := map[string]int{}
	server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("X-Appwrite-Key") != "test-key" {
			t.Error("missing server credentials")
		}
		parts := strings.Split(r.URL.Path, "/")
		table := parts[4]
		switch r.Method {
		case http.MethodGet:
			id := parts[6]
			if table == "reports" {
				if item, exists := reports[id]; exists {
					_ = json.NewEncoder(w).Encode(map[string]report{"data": item})
					return
				}
			} else if count, exists := counts[id]; exists {
				_ = json.NewEncoder(w).Encode(map[string]int{"count": count})
				return
			}
			w.WriteHeader(404)
		case http.MethodPost:
			var row struct {
				RowID       string          `json:"rowId"`
				Data        json.RawMessage `json:"data"`
				Permissions []string        `json:"permissions"`
			}
			if err := json.NewDecoder(r.Body).Decode(&row); err != nil || row.Permissions == nil || len(row.Permissions) != 0 {
				t.Error("new rows must have empty permissions")
				w.WriteHeader(400)
				return
			}
			if table == "reports" {
				var item report
				_ = json.Unmarshal(row.Data, &item)
				reports[row.RowID] = item
			} else {
				counts[row.RowID] = 1
			}
			w.WriteHeader(201)
		case http.MethodPatch:
			id := parts[6]
			var body map[string]int
			_ = json.NewDecoder(r.Body).Decode(&body)
			switch count, exists := counts[id]; {
			case !exists:
				w.WriteHeader(404)
			case count >= body["max"]:
				w.WriteHeader(400)
			default:
				counts[id] = count + body["value"]
				_, _ = io.WriteString(w, "{}")
			}
		default:
			t.Errorf("unexpected method %s", r.Method)
		}
	}))
	defer server.Close()
	store := storage{server.URL, "project", "test-key", "db", "reports", "limits", server.Client()}
	now := time.Date(2026, 12, 1, 10, 10, 0, 0, time.UTC)
	payload := submission{strings.Repeat("a", 32), report{"gita-hansi", "gita-hansi:1:1", "hi", strings.Repeat("b", 64), "Check the translation"}}
	deliver := func(want int) {
		t.Helper()
		body, _ := json.Marshal(payload)
		status, _, retry := deliverReport(store, strings.Repeat("s", 32), "POST", "192.0.2.10", string(body), now)
		if status != want || (want == 429 && retry < 1) {
			t.Fatalf("got status %d, retry %d, want %d", status, retry, want)
		}
	}
	deliver(201)
	deliver(200)
	payload.Data.Message = "Different content"
	deliver(409)
	for _, suffix := range "123456789" {
		payload.RowID = strings.Repeat("a", 31) + string(suffix)
		deliver(201)
	}
	payload.RowID = strings.Repeat("c", 32)
	deliver(429)
	if len(reports) != 10 {
		t.Fatalf("stored %d reports, want 10", len(reports))
	}
}
