package auth

import (
	"testing"
	"time"
)

func TestSessions(t *testing.T) {
	now := time.Unix(1_800_000_000, 0)
	auth := New("secret")
	session := auth.newSession(now.Add(time.Hour))

	if !auth.validSession(session, now) {
		t.Error("a fresh session is rejected")
	}
	if auth.validSession(session, now.Add(2*time.Hour)) {
		t.Error("an expired session is accepted")
	}
	if auth.validSession(session+"x", now) {
		t.Error("a tampered session is accepted")
	}
	if auth.validSession("1900000000."+auth.sign("1800003600"), now) {
		t.Error("a session with a changed expiry is accepted")
	}
	if New("changed").validSession(session, now) {
		t.Error("a session survives a password change")
	}
}
