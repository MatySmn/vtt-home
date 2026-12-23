package images

import (
	"bytes"
	"encoding/binary"
	"image"
	"image/color"
	"image/jpeg"
	"testing"
)

// photo is a 40x20 JPEG with a white left half and the given EXIF orientation.
func photo(orientation uint16) []byte {
	img := image.NewGray(image.Rect(0, 0, 40, 20))
	for y := range 20 {
		for x := range 20 {
			img.SetGray(x, y, color.Gray{Y: 255})
		}
	}
	var encoded bytes.Buffer
	jpeg.Encode(&encoded, img, nil)

	tiff := []byte("Exif\x00\x00MM\x00\x2A\x00\x00\x00\x08\x00\x01\x01\x12\x00\x03\x00\x00\x00\x01")
	tiff = binary.BigEndian.AppendUint16(tiff, orientation)
	tiff = append(tiff, 0, 0, 0, 0, 0, 0)
	segment := binary.BigEndian.AppendUint16([]byte{0xFF, 0xD8, 0xFF, markerApp1}, uint16(len(tiff)+2))
	return append(append(segment, tiff...), encoded.Bytes()[2:]...)
}

func TestPrepareTurnsPhotosUpright(t *testing.T) {
	// The side that is white once the photo is upright, as a point on it.
	tests := map[uint16]struct{ width, height, whiteX, whiteY int }{
		1: {40, 20, 5, 10},
		2: {40, 20, 35, 10},
		3: {40, 20, 35, 10},
		4: {40, 20, 5, 10},
		5: {20, 40, 10, 5},
		6: {20, 40, 10, 5},
		7: {20, 40, 10, 35},
		8: {20, 40, 10, 35},
	}
	for orientation, want := range tests {
		img, thumb, err := Prepare(photo(orientation), MapEdge, 20)
		if err != nil {
			t.Fatal(err)
		}
		if img.Width != want.width || img.Height != want.height {
			t.Errorf("orientation %d: got %dx%d, want %dx%d", orientation, img.Width, img.Height, want.width, want.height)
		}
		if thumb.Width != want.width/2 || thumb.Height != want.height/2 {
			t.Errorf("orientation %d: thumbnail is %dx%d", orientation, thumb.Width, thumb.Height)
		}
		decoded, err := jpeg.Decode(bytes.NewReader(img.Data))
		if err != nil {
			t.Fatal(err)
		}
		if decoded.Bounds().Dx() != img.Width || exifOrientation(img.Data) != upright {
			t.Errorf("orientation %d: the stored file does not match its size", orientation)
		}
		white, _, _, _ := decoded.At(want.whiteX, want.whiteY).RGBA()
		black, _, _, _ := decoded.At(want.width-1-want.whiteX, want.height-1-want.whiteY).RGBA()
		if white < 0xE000 || black > 0x1FFF {
			t.Errorf("orientation %d: turned the wrong way", orientation)
		}
	}
}

func TestExifOrientationSurvivesDamagedFiles(t *testing.T) {
	data := photo(6)
	for length := range data {
		exifOrientation(data[:length])
	}
}
