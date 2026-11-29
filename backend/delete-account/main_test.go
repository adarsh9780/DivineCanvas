package handler

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestDeleteSignedInUser(t *testing.T) {
	deletions := 0
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/account":
			if r.Header.Get("X-Appwrite-JWT") != "valid-session" {
				w.WriteHeader(http.StatusUnauthorized)
				return
			}
			fmt.Fprint(w, `{"$id":"current-user"}`)
		case r.Method == http.MethodDelete && r.URL.Path == "/users/current-user":
			if r.Header.Get("X-Appwrite-Key") != "dynamic-key" || r.Header.Get("X-Appwrite-Project") != "project" {
				t.Error("deletion did not use the scoped project credentials")
			}
			deletions++
			w.WriteHeader(http.StatusNoContent)
		default:
			t.Errorf("unexpected request %s %s", r.Method, r.URL.Path)
			w.WriteHeader(http.StatusBadRequest)
		}
	}))
	defer server.Close()

	if status := deleteSignedInUser(server.URL, "project", "invalid-session", "dynamic-key"); status != http.StatusUnauthorized || deletions != 0 {
		t.Fatalf("invalid session returned %d with %d deletions", status, deletions)
	}
	if status := deleteSignedInUser(server.URL, "project", "valid-session", "dynamic-key"); status != http.StatusNoContent || deletions != 1 {
		t.Fatalf("valid session returned %d with %d deletions", status, deletions)
	}
}
