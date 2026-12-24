package images

import (
	"context"
	"errors"
	"io"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"strings"
	"syscall"
	"time"

	"vtt-home/internal/httpx"
)

const downloadTimeout = time.Minute

// Downloader loads images from other websites.
type Downloader struct {
	client   *http.Client
	maxBytes int64
}

// NewDownloader only connects to public addresses. The server can reach
// machines that the user cannot, such as the database or a cloud provider's
// metadata service, and a URL must not open a way to them.
func NewDownloader(maxBytes int64) *Downloader {
	dialer := &net.Dialer{Timeout: 10 * time.Second, Control: refusePrivate}
	return &Downloader{
		maxBytes: maxBytes,
		// Without Proxy: a proxy would connect on its own and skip the check.
		client: &http.Client{
			Timeout: downloadTimeout,
			Transport: &http.Transport{
				DialContext:         dialer.DialContext,
				ForceAttemptHTTP2:   true,
				TLSHandshakeTimeout: 10 * time.Second,
				IdleConnTimeout:     30 * time.Second,
			},
		},
	}
}

// Download loads the file at a URL. Prepare checks later whether it is a
// usable image.
func (d *Downloader) Download(ctx context.Context, rawURL string) ([]byte, error) {
	target, err := url.Parse(strings.TrimSpace(rawURL))
	if err != nil || (target.Scheme != "http" && target.Scheme != "https") || target.Hostname() == "" {
		return nil, httpx.ErrInvalidURL
	}
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, target.String(), nil)
	if err != nil {
		return nil, httpx.ErrInvalidURL
	}
	// Some websites pick the format by this header and would send AVIF, or turn away Go's default agent.
	request.Header.Set("Accept", "image/png,image/jpeg,image/webp")
	request.Header.Set("User-Agent", "Mozilla/5.0 (compatible; ImageImport/1.0)")

	response, err := d.client.Do(request)
	if errors.Is(err, httpx.ErrPrivateURL) {
		return nil, httpx.ErrPrivateURL
	}
	if err != nil {
		return nil, httpx.ErrDownloadFailed
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		return nil, httpx.ErrDownloadFailed
	}
	data, err := io.ReadAll(io.LimitReader(response.Body, d.maxBytes+1))
	if err != nil {
		return nil, httpx.ErrDownloadFailed
	}
	if int64(len(data)) > d.maxBytes {
		return nil, httpx.ErrFileTooLarge
	}
	if strings.HasPrefix(http.DetectContentType(data), "text/html") {
		return nil, httpx.ErrURLIsPage
	}
	return data, nil
}

// refusePrivate runs for the resolved address of every connection, so neither
// redirects nor names that point to a private address get around it.
func refusePrivate(_, address string, _ syscall.RawConn) error {
	addrPort, err := netip.ParseAddrPort(address)
	if err != nil {
		return err
	}
	if !isPublic(addrPort.Addr()) {
		return httpx.ErrPrivateURL
	}
	return nil
}

// Special ranges that netip does not know as private.
var reservedRanges = []netip.Prefix{
	netip.MustParsePrefix("0.0.0.0/8"),
	netip.MustParsePrefix("100.64.0.0/10"), // shared by providers and VPNs
	netip.MustParsePrefix("192.0.0.0/24"),
	netip.MustParsePrefix("198.18.0.0/15"),
	netip.MustParsePrefix("240.0.0.0/4"),
	netip.MustParsePrefix("64:ff9b::/96"),   // IPv4 addresses inside IPv6 ones
	netip.MustParsePrefix("64:ff9b:1::/48"), // the same for local networks
	netip.MustParsePrefix("2002::/16"),
}

func isPublic(ip netip.Addr) bool {
	ip = ip.Unmap()
	if !ip.IsGlobalUnicast() || ip.IsPrivate() {
		return false
	}
	for _, reserved := range reservedRanges {
		if reserved.Contains(ip) {
			return false
		}
	}
	return true
}
