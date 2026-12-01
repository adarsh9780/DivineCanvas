package handler

import (
	"encoding/json"
	"errors"
	"io"
	"regexp"
	"strings"
	"unicode/utf16"
	"unicode/utf8"
)

const maxBodyBytes = 8 * 1024

var (
	errPayloadTooLarge = errors.New("report too large")
	errInvalidReport   = errors.New("invalid report")
	rowIDPattern       = regexp.MustCompile(`^[a-f0-9]{32}$`)
	bookIDPattern      = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,63}$`)
	passageIDPattern   = regexp.MustCompile(`^[a-z0-9-]+(:[a-z0-9-]+)+$`)
	editionPattern     = regexp.MustCompile(`^[a-f0-9]{64}$`)
)

type report struct {
	BookID    string `json:"bookId"`
	PassageID string `json:"passageId"`
	Language  string `json:"language"`
	Edition   string `json:"edition"`
	Message   string `json:"message"`
}

type submission struct {
	RowID string `json:"rowId"`
	Data  report `json:"data"`
}

func parseSubmission(body string) (submission, error) {
	if len(body) > maxBodyBytes {
		return submission{}, errPayloadTooLarge
	}
	if !utf8.ValidString(body) {
		return submission{}, errInvalidReport
	}

	decoder := json.NewDecoder(strings.NewReader(body))
	decoder.DisallowUnknownFields()
	var input submission
	if err := decoder.Decode(&input); err != nil {
		return submission{}, errInvalidReport
	}
	if err := decoder.Decode(new(any)); err != io.EOF {
		return submission{}, errInvalidReport
	}

	data := &input.Data
	data.Message = strings.TrimSpace(data.Message)
	if !rowIDPattern.MatchString(input.RowID) ||
		!bookIDPattern.MatchString(data.BookID) ||
		len(data.PassageID) > 160 ||
		!passageIDPattern.MatchString(data.PassageID) ||
		!strings.HasPrefix(data.PassageID, data.BookID+":") ||
		!editionPattern.MatchString(data.Edition) ||
		(data.Language != "en" && data.Language != "hi" && data.Language != "sa") ||
		data.Message == "" || len(utf16.Encode([]rune(data.Message))) > 1000 {
		return submission{}, errInvalidReport
	}
	return input, nil
}
