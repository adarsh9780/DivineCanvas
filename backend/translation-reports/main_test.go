package handler

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"
)

func TestDelivery(t *testing.T) {
	reports := map[string]report{}
	counts := map[string]int{}
	var mu sync.Mutex
	server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		defer mu.Unlock()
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
				if _, exists := reports[row.RowID]; exists {
					w.WriteHeader(http.StatusConflict)
					return
				}
				var item report
				_ = json.Unmarshal(row.Data, &item)
				reports[row.RowID] = item
			} else {
				if _, exists := counts[row.RowID]; exists {
					w.WriteHeader(http.StatusConflict)
					return
				}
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
	const size = 30
	type result struct{ status int }
	results := make(chan result, size)
	for index := range size {
		go func() {
			request := payload
			request.RowID = fmt.Sprintf("%032x", index+1)
			body, _ := json.Marshal(request)
			status, _, _ := deliverReport(store, strings.Repeat("s", 32), "POST", "192.0.2.20", string(body), now)
			results <- result{status}
		}()
	}
	accepted := 0
	for range size {
		switch response := <-results; response.status {
		case http.StatusCreated:
			accepted++
		case http.StatusTooManyRequests:
		default:
			t.Fatalf("unexpected burst status %d", response.status)
		}
	}
	if accepted != 10 {
		t.Fatalf("burst accepted %d, want 10", accepted)
	}

}

func TestPurgePagesBeforeDeleting(t *testing.T) {
	var calls []string
	cutoff := time.Date(2025, 12, 1, 0, 0, 0, 0, time.UTC)
	server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		queries := r.URL.Query()["queries[]"]
		if !strings.Contains(strings.Join(queries, " "), cutoff.Format(time.RFC3339)) {
			t.Error("missing explicit retention date")
		}
		calls = append(calls, r.Method)
		if r.Method == http.MethodDelete {
			if len(queries) != 2 || !strings.Contains(queries[1], "equal") {
				t.Error("delete must be restricted to the IDs listed on this page")
			}
			w.WriteHeader(http.StatusNoContent)
			return
		}
		rows := make([]map[string]string, 0)
		if len(calls) == 1 {
			for i := range cleanupPageSize {
				rows = append(rows, map[string]string{"$id": fmt.Sprintf("%03d", i)})
			}
		} else {
			if !strings.Contains(strings.Join(queries, " "), cleanupQuery("cursorAfter", "", "099")) {
				t.Error("second page is missing its cursor")
			}
			rows = append(rows, map[string]string{"$id": "100"})
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"rows": rows})
	}))
	defer server.Close()
	store := storage{server.URL, "project", "test-key", "db", "reports", "limits", server.Client()}
	if !store.purgeTable("reports", cutoff) {
		t.Fatal("purge failed")
	}
	if want := "GET GET DELETE DELETE"; strings.Join(calls, " ") != want {
		t.Fatalf("got %v, want %s", calls, want)
	}
}
