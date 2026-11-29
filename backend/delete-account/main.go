package handler

import (
	"encoding/json"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/open-runtimes/types-for-go/v4/openruntimes"
)

var client = &http.Client{Timeout: 6 * time.Second}

func Main(ctx openruntimes.Context) openruntimes.Response {
	if ctx.Req.Method != http.MethodPost {
		return ctx.Res.Text("Method not allowed", ctx.Res.WithStatusCode(http.StatusMethodNotAllowed))
	}
	jwt := ctx.Req.Headers["x-appwrite-user-jwt"]
	if jwt == "" {
		return ctx.Res.Text("Sign in required", ctx.Res.WithStatusCode(http.StatusUnauthorized))
	}
	endpoint := strings.TrimRight(os.Getenv("APPWRITE_FUNCTION_API_ENDPOINT"), "/")
	project := os.Getenv("APPWRITE_FUNCTION_PROJECT_ID")
	key := ctx.Req.Headers["x-appwrite-key"]
	if !strings.HasPrefix(endpoint, "https://") || project == "" || key == "" {
		return ctx.Res.Text("Account deletion unavailable", ctx.Res.WithStatusCode(http.StatusServiceUnavailable))
	}

	status := deleteSignedInUser(endpoint, project, jwt, key)
	if status == http.StatusNoContent {
		return ctx.Res.Text("", ctx.Res.WithStatusCode(status))
	}
	return ctx.Res.Text("Could not delete account", ctx.Res.WithStatusCode(status))
}

func deleteSignedInUser(endpoint, project, jwt, key string) int {
	// Resolve the caller from their Appwrite session. The client cannot select a deletion target.
	accountReq, err := http.NewRequest(http.MethodGet, endpoint+"/account", nil)
	if err != nil {
		return http.StatusBadGateway
	}
	accountReq.Header.Set("X-Appwrite-Project", project)
	accountReq.Header.Set("X-Appwrite-JWT", jwt)
	accountRes, err := client.Do(accountReq)
	if err != nil {
		return http.StatusBadGateway
	}
	defer accountRes.Body.Close()
	if accountRes.StatusCode == http.StatusUnauthorized || accountRes.StatusCode == http.StatusForbidden {
		return http.StatusUnauthorized
	}
	var account struct {
		ID string `json:"$id"`
	}
	if accountRes.StatusCode != http.StatusOK || json.NewDecoder(accountRes.Body).Decode(&account) != nil || account.ID == "" {
		return http.StatusBadGateway
	}

	deleteReq, err := http.NewRequest(http.MethodDelete, endpoint+"/users/"+url.PathEscape(account.ID), nil)
	if err != nil {
		return http.StatusBadGateway
	}
	deleteReq.Header.Set("X-Appwrite-Project", project)
	deleteReq.Header.Set("X-Appwrite-Key", key)
	deleteRes, err := client.Do(deleteReq)
	if err != nil {
		return http.StatusBadGateway
	}
	defer deleteRes.Body.Close()
	if deleteRes.StatusCode != http.StatusNoContent {
		return http.StatusBadGateway
	}
	return http.StatusNoContent
}
