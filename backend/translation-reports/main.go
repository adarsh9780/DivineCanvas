package handler

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/netip"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/open-runtimes/types-for-go/v4/openruntimes"
)

type storage struct {
	endpoint, project, key, database, reports, limits string
	client                                            *http.Client
}

func Main(ctx openruntimes.Context) openruntimes.Response {
	store := storage{
		endpoint: strings.TrimRight(os.Getenv("APPWRITE_FUNCTION_API_ENDPOINT"), "/"),
		project:  os.Getenv("APPWRITE_FUNCTION_PROJECT_ID"), key: ctx.Req.Headers["x-appwrite-key"],
		database: os.Getenv("REPORT_DATABASE_ID"), reports: os.Getenv("REPORT_TABLE_ID"), limits: os.Getenv("REPORT_LIMIT_TABLE_ID"),
		client: &http.Client{Timeout: 3 * time.Second},
	}
	secret := os.Getenv("REPORT_LIMIT_SECRET")
	now := time.Now().UTC()
	if ctx.Req.Headers["x-appwrite-trigger"] == "schedule" {
		if !store.ready(secret) || !store.purge(now) {
			return ctx.Res.Json(map[string]string{"type": "cleanup_failed"}, ctx.Res.WithStatusCode(503))
		}
		return ctx.Res.Json(map[string]string{"type": "cleanup_complete"})
	}
	status, kind, retry := deliverReport(store, secret, ctx.Req.Method, ctx.Req.Headers["x-appwrite-client-ip"], ctx.Req.BodyText(), now)
	headers := map[string]string{"Cache-Control": "no-store"}
	if retry > 0 {
		headers["Retry-After"] = strconv.Itoa(retry)
	}
	return ctx.Res.Json(map[string]string{"type": kind}, ctx.Res.WithStatusCode(status), ctx.Res.WithHeaders(headers))
}

func (s storage) ready(secret string) bool {
	return strings.HasPrefix(s.endpoint, "https://") && s.project != "" && s.key != "" &&
		s.database != "" && s.reports != "" && s.limits != "" && len(secret) >= 32
}

func deliverReport(s storage, secret, method, clientIP, body string, now time.Time) (int, string, int) {
	if method != http.MethodPost {
		return 405, "method_not_allowed", 0
	}
	input, err := parseSubmission(body)
	if errors.Is(err, errPayloadTooLarge) {
		return 413, "report_too_large", 0
	}
	if err != nil {
		return 422, "invalid_report", 0
	}
	ip, err := netip.ParseAddr(clientIP)
	if err != nil || ip.Zone() != "" || !s.ready(secret) {
		return 503, "report_service_unavailable", 0
	}
	switch s.match(input) {
	case 200:
		return 200, "accepted", 0
	case 409:
		return 409, "report_id_conflict", 0
	case 404:
	default:
		return 503, "report_service_unavailable", 0
	}
	hour := now.Truncate(time.Hour)
	for _, limit := range []struct {
		key     string
		maximum int
	}{
		{"ip:" + ip.Unmap().String(), 10}, {"global", 300},
	} {
		switch s.reserve(bucketID(secret, hour, limit.key), limit.maximum) {
		case 200:
		case 429:
			return 429, "rate_limited", int(hour.Add(time.Hour).Sub(now)/time.Second) + 1
		default:
			return 503, "report_service_unavailable", 0
		}
	}
	status := s.create(s.reports, input.RowID, input.Data)
	if status == 201 {
		return 201, "accepted", 0
	}
	if status == 409 {
		switch s.match(input) {
		case 200:
			return 200, "accepted", 0
		case 409:
			return 409, "report_id_conflict", 0
		}
	}
	return 503, "report_service_unavailable", 0
}

func bucketID(secret string, hour time.Time, key string) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(hour.Format(time.RFC3339) + ":" + key))
	return hex.EncodeToString(mac.Sum(nil)[:16])
}

func (s storage) rows(table string) string {
	return "/tablesdb/" + url.PathEscape(s.database) + "/tables/" + url.PathEscape(table) + "/rows"
}

func (s storage) create(table, id string, data any) int {
	return s.call(http.MethodPost, s.rows(table), map[string]any{
		"rowId": id, "data": data, "permissions": []string{},
	}, nil)
}

func (s storage) match(input submission) int {
	var raw struct {
		report
		Data *report `json:"data"`
	}
	status := s.call(http.MethodGet, s.rows(s.reports)+"/"+input.RowID, nil, &raw)
	if status != 200 {
		return status
	}
	if raw.Data != nil {
		raw.report = *raw.Data
	}
	if raw.report != input.Data {
		return 409
	}
	return 200
}

func (s storage) reserve(id string, maximum int) int {
	path := s.rows(s.limits) + "/" + id
	body := map[string]int{"value": 1, "max": maximum}
	status := s.call(http.MethodPatch, path+"/count/increment", body, nil)
	if status == 404 {
		status = s.create(s.limits, id, map[string]int{"count": 1})
		if status == 201 {
			return 200
		}
		if status != 409 {
			return 503
		}
		status = s.call(http.MethodPatch, path+"/count/increment", body, nil)
	}
	if status == 200 {
		return 200
	}
	if status == 400 || status == 409 {
		var row struct {
			Count int `json:"count"`
			Data  *struct {
				Count int `json:"count"`
			} `json:"data"`
		}
		if s.call(http.MethodGet, path, nil, &row) == 200 {
			if row.Data != nil {
				row.Count = row.Data.Count
			}
			if row.Count >= maximum {
				return 429
			}
		}
	}
	return 503
}

func (s storage) call(method, path string, body, result any) int {
	var reader io.Reader
	if body != nil {
		data, err := json.Marshal(body)
		if err != nil {
			return 0
		}
		reader = bytes.NewReader(data)
	}
	req, err := http.NewRequest(method, s.endpoint+path, reader)
	if err != nil {
		return 0
	}
	req.Header.Set("X-Appwrite-Project", s.project)
	req.Header.Set("X-Appwrite-Key", s.key)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	res, err := s.client.Do(req)
	if err != nil {
		return 0
	}
	defer res.Body.Close()
	if result != nil && res.StatusCode == 200 && json.NewDecoder(io.LimitReader(res.Body, 128*1024)).Decode(result) != nil {
		return 0
	}
	return res.StatusCode
}

const cleanupPageSize = 100
const cleanupPageLimit = 5

func (s storage) purge(now time.Time) bool {
	reportsOK := s.purgeTable(s.reports, now.AddDate(-1, 0, 0))
	limitsOK := s.purgeTable(s.limits, now.Add(-23*time.Hour))
	return reportsOK && limitsOK
}

func (s storage) purgeTable(table string, cutoff time.Time) bool {
	path := s.rows(table)
	createdBefore := cleanupQuery("lessThan", "$createdAt", cutoff.Format(time.RFC3339))
	queries := []string{createdBefore, cleanupQuery("orderAsc", "$id"), cleanupQuery("limit", "", cleanupPageSize), cleanupQuery("select", "", "$id")}
	var pages [][]string
	cursor := ""
	for range cleanupPageLimit {
		values := append([]string(nil), queries...)
		if cursor != "" {
			values = append(values, cleanupQuery("cursorAfter", "", cursor))
		}
		params := url.Values{"queries[]": values, "total": {"false"}}
		var page struct {
			Rows []struct {
				ID string `json:"$id"`
			} `json:"rows"`
		}
		if s.call(http.MethodGet, path+"?"+params.Encode(), nil, &page) != http.StatusOK || page.Rows == nil {
			return false
		}
		if len(page.Rows) == 0 {
			break
		}
		ids := make([]string, 0, len(page.Rows))
		for _, row := range page.Rows {
			if row.ID == "" || row.ID <= cursor {
				return false
			}
			cursor = row.ID
			ids = append(ids, row.ID)
		}
		pages = append(pages, ids)
		if len(ids) < cleanupPageSize {
			break
		}
	}

	// Collect pages before deleting so each cursor row stays available for the next query.
	for _, ids := range pages {
		values := make([]any, len(ids))
		for i, id := range ids {
			values[i] = id
		}
		params := url.Values{"queries[]": {createdBefore, cleanupQuery("equal", "$id", values...)}}
		status := s.call(http.MethodDelete, path+"?"+params.Encode(), nil, nil)
		if status < 200 || status >= 300 {
			return false
		}
	}
	return true
}

func cleanupQuery(method, attribute string, values ...any) string {
	query, _ := json.Marshal(struct {
		Method    string `json:"method"`
		Attribute string `json:"attribute,omitempty"`
		Values    []any  `json:"values,omitempty"`
	}{method, attribute, values})
	return string(query)
}
