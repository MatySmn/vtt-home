package images

import (
	"bytes"
	"encoding/binary"
	"net/http"
)

const (
	markerRestart0   = 0xD0
	markerRestart7   = 0xD7
	markerEndOfImage = 0xD9
	markerApp0       = 0xE0
	markerApp14      = 0xEE
	markerApp15      = 0xEF
	markerComment    = 0xFE

	webpMetadataFlags = 0x08 | 0x04 // EXIF and XMP
)

// withoutMetadata returns the file without EXIF data, comments and the like.
// Photos often name the place where they were taken, and everyone who sees the
// shared display can load the file. The pixels stay untouched. ok is false if
// the file is not built as expected.
func withoutMetadata(data []byte) (clean []byte, ok bool) {
	switch http.DetectContentType(data) {
	case "image/jpeg":
		return cleanJPEG(data)
	case "image/png":
		return cleanPNG(data)
	case "image/webp":
		return cleanWebP(data)
	}
	return nil, false
}

func cleanJPEG(data []byte) ([]byte, bool) {
	clean := append(make([]byte, 0, len(data)), data[:2]...)
	for rest := data[2:]; len(rest) >= 2 && rest[0] == 0xFF; {
		marker := rest[1]
		if marker == 0xFF { // Padding in front of a marker.
			rest = rest[1:]
			continue
		}
		if marker == markerEndOfImage {
			// Phones append more pictures here, with metadata of their own.
			return append(clean, rest[:2]...), true
		}
		if len(rest) < 4 {
			return nil, false
		}
		end := 2 + int(binary.BigEndian.Uint16(rest[2:]))
		if end < 4 || end > len(rest) {
			return nil, false
		}
		keep := isNeededForDisplay(marker, rest[4:end])
		if marker == markerStartOfScan {
			end += scanLength(rest[end:])
		}
		if keep {
			clean = append(clean, rest[:end]...)
		}
		rest = rest[end:]
	}
	return nil, false
}

// isNeededForDisplay keeps the segments that describe the pixels and colors.
func isNeededForDisplay(marker byte, content []byte) bool {
	if marker == markerComment {
		return false
	}
	if marker < markerApp0 || marker > markerApp15 {
		return true
	}
	return marker == markerApp0 || marker == markerApp14 || bytes.HasPrefix(content, []byte("ICC_PROFILE\x00"))
}

// scanLength measures the compressed pixels up to the next marker. In there,
// 0xFF is followed by 0 or by a restart marker.
func scanLength(data []byte) int {
	for i := 0; i+1 < len(data); i++ {
		next := data[i+1]
		if data[i] == 0xFF && next != 0 && (next < markerRestart0 || next > markerRestart7) {
			return i
		}
	}
	return len(data)
}

func cleanPNG(data []byte) ([]byte, bool) {
	const signature = 8
	clean := append(make([]byte, 0, len(data)), data[:signature]...)
	for rest := data[signature:]; len(rest) >= 12; {
		end := 12 + int64(binary.BigEndian.Uint32(rest))
		if end > int64(len(rest)) {
			return nil, false
		}
		switch kind := string(rest[4:8]); kind {
		case "eXIf", "tEXt", "zTXt", "iTXt", "tIME":
		default:
			clean = append(clean, rest[:end]...)
			if kind == "IEND" {
				return clean, true
			}
		}
		rest = rest[end:]
	}
	return nil, false
}

func cleanWebP(data []byte) ([]byte, bool) {
	const header = 12
	fileEnd := 8 + int64(binary.LittleEndian.Uint32(data[4:]))
	if fileEnd < header || fileEnd > int64(len(data)) {
		return nil, false
	}
	clean := append(make([]byte, 0, len(data)), data[:header]...)
	rest := data[header:fileEnd]
	for len(rest) >= 8 {
		size := int64(binary.LittleEndian.Uint32(rest[4:]))
		end := 8 + size + size%2
		if end > int64(len(rest)) {
			return nil, false
		}
		switch kind := string(rest[:4]); kind {
		case "EXIF", "XMP ":
		default:
			start := len(clean)
			clean = append(clean, rest[:end]...)
			if kind == "VP8X" && size > 0 {
				clean[start+8] &^= webpMetadataFlags
			}
		}
		rest = rest[end:]
	}
	binary.LittleEndian.PutUint32(clean[4:], uint32(len(clean)-8))
	return clean, true
}
