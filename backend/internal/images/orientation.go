package images

import (
	"bytes"
	"encoding/binary"
	"image"

	"golang.org/x/image/draw"
	"golang.org/x/image/math/f64"
)

// upright is the EXIF orientation of an image that is shown as it is stored.
const upright = 1

const (
	markerStartOfScan = 0xDA
	markerApp1        = 0xE1
	orientationTag    = 0x0112
)

// exifOrientation reads how a JPEG must be turned to be upright, from 1 to 8.
// Phones store photos the way the sensor was held and leave the turning to
// the viewer. Go's decoder ignores this, but browsers apply it.
func exifOrientation(data []byte) int {
	if !bytes.HasPrefix(data, []byte{0xFF, 0xD8}) {
		return upright
	}
	for rest := data[2:]; len(rest) >= 4 && rest[0] == 0xFF && rest[1] != markerStartOfScan; {
		end := 2 + int(binary.BigEndian.Uint16(rest[2:]))
		if end < 4 || end > len(rest) {
			return upright
		}
		if tiff, ok := bytes.CutPrefix(rest[4:end], []byte("Exif\x00\x00")); ok && rest[1] == markerApp1 {
			return tiffOrientation(tiff)
		}
		rest = rest[end:]
	}
	return upright
}

// tiffOrientation looks up the orientation in the first directory of the EXIF data.
func tiffOrientation(tiff []byte) int {
	var order binary.ByteOrder = binary.BigEndian
	if bytes.HasPrefix(tiff, []byte("II")) {
		order = binary.LittleEndian
	}
	if len(tiff) < 8 {
		return upright
	}
	start := int64(order.Uint32(tiff[4:]))
	if start+2 > int64(len(tiff)) {
		return upright
	}
	entries := tiff[start+2:]
	for range order.Uint16(tiff[start:]) {
		if len(entries) < 12 {
			return upright
		}
		if order.Uint16(entries) == orientationTag {
			if value := int(order.Uint16(entries[8:])); value >= 1 && value <= 8 {
				return value
			}
			return upright
		}
		entries = entries[12:]
	}
	return upright
}

// turnUpright turns and mirrors an image according to its EXIF orientation.
func turnUpright(img *image.RGBA, orientation int) *image.RGBA {
	if orientation == upright {
		return img
	}
	width, height := img.Bounds().Dx(), img.Bounds().Dy()
	w, h := float64(width), float64(height)
	// Where a stored pixel (x, y) belongs: x' = a*x + b*y + c, y' = d*x + e*y + f.
	matrix := map[int]f64.Aff3{
		2: {-1, 0, w, 0, 1, 0},
		3: {-1, 0, w, 0, -1, h},
		4: {1, 0, 0, 0, -1, h},
		5: {0, 1, 0, 1, 0, 0},
		6: {0, -1, h, 1, 0, 0},
		7: {0, -1, h, -1, 0, w},
		8: {0, 1, 0, -1, 0, w},
	}[orientation]
	if orientation >= 5 {
		width, height = height, width
	}
	turned := image.NewRGBA(image.Rect(0, 0, width, height))
	draw.NearestNeighbor.Transform(turned, matrix, img, img.Bounds(), draw.Src, nil)
	return turned
}
