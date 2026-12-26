package campaign

import (
	"cmp"
	"math"
	"slices"

	"vtt-home/internal/httpx"
)

// Numbers tell the monsters of a scene apart. The members of a group share a
// number and have a letter each: 1a, 1b, 1c. A number belongs to one monster
// or to one group. Numbers that become free stay free, so nobody at the table
// has to learn new ones. The functions here only get monsters, because player
// characters show no number, and return the ones they changed.

const (
	maxTokenNumber = 999
	maxTokenMember = 26 + 26*26 - 1 // zz
)

func validNumber(number, member *int) bool {
	if number == nil {
		return member == nil
	}
	return *number >= 1 && *number <= maxTokenNumber && (member == nil || *member >= 0 && *member <= maxTokenMember)
}

func nextNumber(monsters []*Token) int {
	highest := 0
	for _, token := range monsters {
		if token.Number != nil {
			highest = max(highest, *token.Number)
		}
	}
	return highest + 1
}

// setNumber gives a monster a number of the game master's choice. A letter
// joins the group with that number; a single monster that had the number gets
// a letter too.
func setNumber(monsters []*Token, id string, number, member *int) ([]*Token, error) {
	index := slices.IndexFunc(monsters, func(token *Token) bool { return token.ID == id })
	if index < 0 {
		return nil, httpx.ErrNotFound
	}
	token := monsters[index]
	changed := []*Token{token}
	if number != nil {
		for _, other := range monsters {
			if other == token || other.Number == nil || *other.Number != *number {
				continue
			}
			if member == nil || other.Member != nil && *other.Member == *member {
				return nil, httpx.ErrNumberTaken
			}
			if other.Member == nil {
				first := 0
				if *member == first {
					first++
				}
				other.Member = &first
				changed = append(changed, other)
			}
		}
	}
	token.Number, token.Member = number, member
	return changed, nil
}

// formGroup joins the selected monsters under the smallest number they have.
// If it already belongs to a group, its members keep their letters.
func formGroup(monsters []*Token, selected []string) []*Token {
	joining := selectTokens(monsters, selected)
	if len(joining) < 2 {
		return nil
	}
	number := nextNumber(monsters)
	if first := joining[0].Number; first != nil {
		number = *first
	}
	taken := map[int]bool{}
	for _, token := range monsters {
		if token.Number != nil && *token.Number == number && token.Member != nil {
			taken[*token.Member] = true
		}
	}
	var changed []*Token
	letter := 0
	for _, token := range joining {
		if token.Number != nil && *token.Number == number && token.Member != nil {
			continue
		}
		for taken[letter] {
			letter++
		}
		taken[letter] = true
		token.Number, token.Member = ptr(number), ptr(letter)
		changed = append(changed, token)
	}
	return changed
}

// numberEach gives each selected monster a number of its own. The first one
// of a group keeps the number if the whole group is dissolved.
func numberEach(monsters []*Token, selected []string) []*Token {
	leaving := selectTokens(monsters, selected)
	next := nextNumber(monsters)
	kept := map[int]bool{}
	for _, token := range monsters {
		if token.Number != nil && !slices.Contains(leaving, token) {
			kept[*token.Number] = true
		}
	}
	var changed []*Token
	for _, token := range leaving {
		if token.Number != nil && token.Member == nil {
			continue
		}
		if token.Number == nil || kept[*token.Number] {
			token.Number = ptr(next)
			next++
		}
		kept[*token.Number] = true
		token.Member = nil
		changed = append(changed, token)
	}
	return changed
}

// selectTokens returns the selected monsters in the order of their numbers,
// and those without a number from the top left to the bottom right.
func selectTokens(monsters []*Token, selected []string) []*Token {
	var tokens []*Token
	for _, token := range monsters {
		if slices.Contains(selected, token.ID) {
			tokens = append(tokens, token)
		}
	}
	slices.SortStableFunc(tokens, func(a, b *Token) int {
		return cmp.Or(
			cmp.Compare(orLast(a.Number), orLast(b.Number)),
			cmp.Compare(orLast(a.Member), orLast(b.Member)),
			cmp.Compare(a.Y, b.Y),
			cmp.Compare(a.X, b.X),
		)
	})
	return tokens
}

func orLast(value *int) int {
	if value == nil {
		return math.MaxInt
	}
	return *value
}

func ptr(value int) *int { return &value }
