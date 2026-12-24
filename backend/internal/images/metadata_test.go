package images

import (
	"bytes"
	"encoding/base64"
	"encoding/binary"
	"hash/crc32"
	"image"
	"testing"
)

const secret = "GPS 52.5200 N 13.4050 E"

func jpegSegment(marker byte, content string) []byte {
	segment := binary.BigEndian.AppendUint16([]byte{0xFF, marker}, uint16(len(content)+2))
	return append(segment, content...)
}

func pngChunk(kind, content string) []byte {
	chunk := binary.BigEndian.AppendUint32(nil, uint32(len(content)))
	chunk = append(chunk, kind+content...)
	return binary.BigEndian.AppendUint32(chunk, crc32.ChecksumIEEE(chunk[4:]))
}

func webpChunk(kind, content string) []byte {
	chunk := binary.LittleEndian.AppendUint32([]byte(kind), uint32(len(content)))
	chunk = append(chunk, content...)
	return append(chunk, make([]byte, len(content)%2)...)
}

// jpegWithMetadata has metadata in every place where cameras and phones put it.
func jpegWithMetadata() []byte {
	plain := photo(upright)
	return bytes.Join([][]byte{
		plain[:2],
		jpegSegment(markerApp1, "Exif\x00\x00"+secret),
		jpegSegment(markerApp1, "http://ns.adobe.com/xap/1.0/\x00"+secret),
		jpegSegment(0xE2, "ICC_PROFILE\x00\x01\x01colors"),
		jpegSegment(0xE2, "MPF\x00"+secret),
		jpegSegment(0xED, "Photoshop 3.0\x00"+secret),
		{0xFF}, // padding
		jpegSegment(markerComment, secret),
		plain[2:],
		plain[:2], jpegSegment(markerApp1, "Exif\x00\x00"+secret), plain[2:],
	}, nil)
}

func pngWithMetadata() []byte {
	plain := pngOf(30, 20)
	const afterHeader = 8 + 25
	return bytes.Join([][]byte{
		plain[:afterHeader],
		pngChunk("eXIf", secret),
		pngChunk("tEXt", "Comment\x00"+secret),
		pngChunk("iTXt", "XML:com.adobe.xmp\x00\x00\x00\x00\x00"+secret),
		plain[afterHeader:],
		[]byte(secret),
	}, nil)
}

func webpWithMetadata(t *testing.T) []byte {
	plain, err := base64.StdEncoding.DecodeString("UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA")
	if err != nil {
		t.Fatal(err)
	}
	chunks := bytes.Join([][]byte{
		webpChunk("VP8X", "\x0C\x00\x00\x00\x00\x00\x00\x00\x00\x00"),
		plain[12:],
		webpChunk("EXIF", secret),
		webpChunk("XMP ", secret),
	}, nil)
	file := binary.LittleEndian.AppendUint32([]byte("RIFF"), uint32(len(chunks)+4))
	return append(append(file, "WEBP"...), chunks...)
}

func TestPrepareRemovesMetadata(t *testing.T) {
	for name, data := range map[string][]byte{
		"jpeg": jpegWithMetadata(),
		"png":  pngWithMetadata(),
		"webp": webpWithMetadata(t),
	} {
		t.Run(name, func(t *testing.T) {
			if _, ok := withoutMetadata(data); !ok {
				t.Fatal("the file was not understood and would be encoded again")
			}
			img, _, err := Prepare(data, MapEdge, 0)
			if err != nil {
				t.Fatal(err)
			}
			if bytes.Contains(img.Data, []byte("GPS")) {
				t.Error("the stored file still contains the location")
			}
			before, _, err := image.Decode(bytes.NewReader(data))
			if err != nil {
				t.Fatal(err)
			}
			after, format, err := image.Decode(bytes.NewReader(img.Data))
			if err != nil {
				t.Fatal(err)
			}
			if format != name {
				t.Errorf("the format changed to %s", format)
			}
			for y := range before.Bounds().Dy() {
				for x := range before.Bounds().Dx() {
					if before.At(x, y) != after.At(x, y) {
						t.Fatalf("pixel %d,%d changed", x, y)
					}
				}
			}
		})
	}
}

func TestWithoutMetadataKeepsColorProfiles(t *testing.T) {
	clean, _ := withoutMetadata(jpegWithMetadata())
	if !bytes.Contains(clean, []byte("ICC_PROFILE")) {
		t.Error("the color profile is gone")
	}
}

func TestWithoutMetadataSurvivesDamagedFiles(t *testing.T) {
	for _, data := range [][]byte{jpegWithMetadata(), pngWithMetadata(), webpWithMetadata(t)} {
		for length := range data {
			withoutMetadata(data[:length])
		}
	}
}
