package campaign

import (
	"errors"
	"slices"
	"strconv"
	"strings"
	"testing"

	"vtt-home/internal/httpx"
)

// monsters builds tokens from labels like "1", "2b" or "-" for no number.
// Their ids count from 0 and they stand next to each other.
func monsters(labels string) []*Token {
	var tokens []*Token
	for i, label := range strings.Fields(labels) {
		token := &Token{ID: strconv.Itoa(i), X: float64(i)}
		digits := strings.TrimRight(label, "abcdefgh")
		if number, err := strconv.Atoi(digits); err == nil {
			token.Number = &number
		}
		if letter := strings.TrimPrefix(label, digits); letter != "" {
			token.Member = ptr(int(letter[0] - 'a'))
		}
		tokens = append(tokens, token)
	}
	return tokens
}

func labels(tokens []*Token) string {
	var result []string
	for _, token := range tokens {
		label := "-"
		if token.Number != nil {
			label = strconv.Itoa(*token.Number)
		}
		if token.Member != nil {
			label += string(rune('a' + *token.Member))
		}
		result = append(result, label)
	}
	return strings.Join(result, " ")
}

func TestNextNumberLeavesGaps(t *testing.T) {
	for given, want := range map[string]int{"": 1, "- -": 1, "1 2 7": 8, "3a 3b": 4} {
		if got := nextNumber(monsters(given)); got != want {
			t.Errorf("after %q comes %d, want %d", given, got, want)
		}
	}
}

func TestFormGroup(t *testing.T) {
	cases := []struct{ name, given, selected, want string }{
		{"takes the smallest number", "1 2 3", "1 2", "1 2a 2b"},
		{"takes a new number when nobody has one", "4 - -", "1 2", "4 5a 5b"},
		{"joins an existing group, which keeps its letters", "1a 1c 2 3", "1 2 3", "1a 1c 1b 1d"},
		{"gives a single number a letter first", "3 - 2", "0 1 2", "2b 2c 2a"},
		{"needs two", "1 2", "0", "1 2"},
	}
	for _, c := range cases {
		tokens := monsters(c.given)
		formGroup(tokens, strings.Fields(c.selected))
		if got := labels(tokens); got != c.want {
			t.Errorf("%s: %q became %q, want %q", c.name, c.given, got, c.want)
		}
	}
}

func TestNumberEach(t *testing.T) {
	cases := []struct{ name, given, selected, want string }{
		{"first keeps the number of a dissolved group", "1a 1b 1c 2", "0 1 2", "1 3 4 2"},
		{"others keep their labels", "1a 1b 1c", "1", "1a 2 1c"},
		{"single numbers stay", "5 - -", "0 1 2", "5 6 7"},
	}
	for _, c := range cases {
		tokens := monsters(c.given)
		changed := numberEach(tokens, strings.Fields(c.selected))
		if got := labels(tokens); got != c.want {
			t.Errorf("%s: %q became %q, want %q", c.name, c.given, got, c.want)
		}
		if slices.ContainsFunc(changed, func(token *Token) bool { return token.Member != nil }) {
			t.Errorf("%s: a changed token still has a letter", c.name)
		}
	}
}

func TestSetNumber(t *testing.T) {
	cases := []struct {
		name, given string
		number      *int
		member      *int
		want        string
		taken       bool
	}{
		{"free number", "1 2", ptr(9), nil, "9 2", false},
		{"no number", "1 2", nil, nil, "- 2", false},
		{"number of another", "1 2", ptr(2), nil, "1 2", true},
		{"number of a group", "1 2a 2b", ptr(2), nil, "1 2a 2b", true},
		{"free letter", "1 2a 2b", ptr(2), ptr(4), "2e 2a 2b", false},
		{"taken letter", "1 2a 2b", ptr(2), ptr(1), "1 2a 2b", true},
		{"group with a single monster", "1 2", ptr(2), ptr(1), "2b 2a", false},
		{"group with a single monster, first letter wanted", "1 2", ptr(2), ptr(0), "2a 2b", false},
		{"its own number", "1 2", ptr(1), nil, "1 2", false},
	}
	for _, c := range cases {
		tokens := monsters(c.given)
		_, err := setNumber(tokens, "0", c.number, c.member)
		if errors.Is(err, httpx.ErrNumberTaken) != c.taken {
			t.Errorf("%s: got error %v", c.name, err)
		}
		if got := labels(tokens); got != c.want {
			t.Errorf("%s: %q became %q, want %q", c.name, c.given, got, c.want)
		}
	}
}
