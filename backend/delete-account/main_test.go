package handler

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestDeleteSignedInUser(t *testing.T) {
	deletions := 0
	positionDeleted := false
	const rowsPath = "/tablesdb/books/tables/reading_progress/rows"
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/account":
			if r.Header.Get("X-Appwrite-JWT") != "valid-session" {
				w.WriteHeader(http.StatusUnauthorized)
				return
			}
			fmt.Fprint(w, `{"$id":"current-user"}`)
		case r.Method == http.MethodGet && r.URL.Path == rowsPath:
			if r.Header.Get("X-Appwrite-JWT") != "valid-session" || r.Header.Get("X-Appwrite-Key") != "" {
				t.Error("reading progress must be listed with the caller's JWT")
			}
			if positionDeleted {
				fmt.Fprint(w, `{"rows":[]}`)
			} else {
				fmt.Fprint(w, `{"rows":[{"$id":"device-row"}]}`)
			}
		case r.Method == http.MethodDelete && r.URL.Path == rowsPath+"/device-row":
			if r.Header.Get("X-Appwrite-JWT") != "valid-session" || r.Header.Get("X-Appwrite-Key") != "" {
				t.Error("reading progress must be removed with the caller's JWT")
			}
			positionDeleted = true
			w.WriteHeader(http.StatusNoContent)
		case r.Method == http.MethodDelete && r.URL.Path == "/users/current-user":
			if !positionDeleted {
				t.Error("reading progress must be removed before the account")
			}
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

	if status := deleteSignedInUser(server.URL, "project", "invalid-session", "dynamic-key", "books"); status != http.StatusUnauthorized || deletions != 0 {
		t.Fatalf("invalid session returned %d with %d deletions", status, deletions)
	}
	if status := deleteSignedInUser(server.URL, "project", "valid-session", "dynamic-key", "books"); status != http.StatusNoContent || deletions != 1 {
		t.Fatalf("valid session returned %d with %d deletions", status, deletions)
	}
}

func TestDeleteRetryAfterPartialPositionCleanup(t *testing.T) {
	const rowsPath = "/tablesdb/books/tables/reading_progress/rows"
	firstDeleted, secondDeleted, userDeleted := false, false, false
	failSecond := true
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/account":
			fmt.Fprint(w, `{"$id":"current-user"}`)
		case r.Method == http.MethodGet && r.URL.Path == rowsPath:
			switch {
			case !firstDeleted:
				fmt.Fprint(w, `{"rows":[{"$id":"first"},{"$id":"second"}]}`)
			case !secondDeleted:
				fmt.Fprint(w, `{"rows":[{"$id":"second"}]}`)
			default:
				fmt.Fprint(w, `{"rows":[]}`)
			}
		case r.Method == http.MethodDelete && r.URL.Path == rowsPath+"/first":
			firstDeleted = true
			w.WriteHeader(http.StatusNoContent)
		case r.Method == http.MethodDelete && r.URL.Path == rowsPath+"/second":
			if failSecond {
				failSecond = false
				w.WriteHeader(http.StatusServiceUnavailable)
				return
			}
			secondDeleted = true
			w.WriteHeader(http.StatusNoContent)
		case r.Method == http.MethodDelete && r.URL.Path == "/users/current-user":
			if !secondDeleted {
				t.Error("account must remain available to retry a partial cleanup")
			}
			userDeleted = true
			w.WriteHeader(http.StatusNoContent)
		default:
			t.Errorf("unexpected request %s %s", r.Method, r.URL.Path)
			w.WriteHeader(http.StatusBadRequest)
		}
	}))
	defer server.Close()

	deleteUser := func() int { return deleteSignedInUser(server.URL, "project", "session", "dynamic-key", "books") }
	if status := deleteUser(); status != http.StatusBadGateway || !firstDeleted || secondDeleted || userDeleted {
		t.Fatalf("partial cleanup returned %d: %t %t %t", status, firstDeleted, secondDeleted, userDeleted)
	}
	if status := deleteUser(); status != http.StatusNoContent || !secondDeleted || !userDeleted {
		t.Fatalf("cleanup retry returned %d: positions cleared %t; user deleted %t", status, secondDeleted, userDeleted)
	}
}
