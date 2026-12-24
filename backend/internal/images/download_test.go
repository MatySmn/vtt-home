package images

import (
	"bytes"
	"errors"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"testing"

	"vtt-home/internal/httpx"
)

func TestDownload(t *testing.T) {
	image := pngOf(20, 10)
	mux := http.NewServeMux()
	mux.HandleFunc("/map.png", func(w http.ResponseWriter, _ *http.Request) { w.Write(image) })
	mux.HandleFunc("/page", func(w http.ResponseWriter, _ *http.Request) { w.Write([]byte("<!DOCTYPE html><title>Map</title>")) })
	mux.HandleFunc("/large", func(w http.ResponseWriter, _ *http.Request) { w.Write(make([]byte, 2000)) })
	mux.Handle("/moved", http.RedirectHandler("/map.png", http.StatusFound))
	server := httptest.NewServer(mux)
	defer server.Close()

	// The test server is on a private address, so this uses a plain client.
	downloader := &Downloader{client: server.Client(), maxBytes: 1000}
	for _, test := range []struct {
		url  string
		want error
	}{
		{server.URL + "/map.png", nil},
		{" " + server.URL + "/moved ", nil},
		{server.URL + "/page", httpx.ErrURLIsPage},
		{server.URL + "/large", httpx.ErrFileTooLarge},
		{server.URL + "/missing", httpx.ErrDownloadFailed},
		{"file:///etc/passwd", httpx.ErrInvalidURL},
		{"map.png", httpx.ErrInvalidURL},
	} {
		data, err := downloader.Download(t.Context(), test.url)
		if !errors.Is(err, test.want) {
			t.Errorf("%s: got error %v, want %v", test.url, err, test.want)
		}
		if test.want == nil && !bytes.Equal(data, image) {
			t.Errorf("%s: got other data than the image", test.url)
		}
	}
}

func TestDownloaderRefusesPrivateAddresses(t *testing.T) {
	reached := false
	server := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { reached = true }))
	defer server.Close()

	_, err := NewDownloader(1000).Download(t.Context(), server.URL)
	if !errors.Is(err, httpx.ErrPrivateURL) || reached {
		t.Errorf("got %v, reached: %v, want private_url without a request", err, reached)
	}
}

func TestIsPublic(t *testing.T) {
	for address, want := range map[string]bool{
		"93.184.215.14":          true,
		"2606:4700::1":           true,
		"127.0.0.1":              false,
		"10.0.0.5":               false,
		"172.17.0.2":             false,
		"192.168.1.1":            false,
		"169.254.169.254":        false,
		"100.100.0.1":            false,
		"0.0.0.0":                false,
		"::1":                    false,
		"fd00::1":                false,
		"fe80::1":                false,
		"::ffff:192.168.1.1":     false,
		"64:ff9b::192.168.1.1":   false,
		"64:ff9b:1::192.168.1.1": false,
	} {
		if got := isPublic(netip.MustParseAddr(address)); got != want {
			t.Errorf("isPublic(%s) = %v, want %v", address, got, want)
		}
	}
}
