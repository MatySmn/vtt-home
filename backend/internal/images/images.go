// Package images checks uploaded images, scales them down to sizes that TVs
// and tablets can display, and stores them on disk.
package images

import (
	"bytes"
	"image"
	"image/jpeg"
	"image/png"
	"math"
	"net/http"

	"golang.org/x/image/draw"
	_ "golang.org/x/image/webp"

	"vtt-home/internal/httpx"
)

// Largest edge in pixels for each kind of image. 8192 px is the largest
// texture that iPads and most TVs can show.
const (
	MapEdge   = 8192
	TokenEdge = 512
	ThumbEdge = 480
	CoverEdge = 1920
)

const (
	maxPixels   = 64_000_000
	jpegQuality = 90
)

// decodeSlot lets only one image be decoded at a time, so parallel uploads of
// large maps cannot exhaust the server's memory.
var decodeSlot = make(chan struct{}, 1)

type Image struct {
	Data   []byte
	Width  int
	Height int
}

// Prepare checks an uploaded image and scales it down to maxEdge if it is
// larger. With thumbEdge > 0 it also returns a thumbnail of that size.
func Prepare(data []byte, maxEdge, thumbEdge int) (img Image, thumb Image, err error) {
	if !isSupported(http.DetectContentType(data)) {
		return Image{}, Image{}, httpx.ErrUnsupportedImage
	}
	config, _, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil {
		return Image{}, Image{}, httpx.ErrImageUnreadable
	}
	if config.Width*config.Height > maxPixels {
		return Image{}, Image{}, httpx.ErrImageTooLarge
	}
	img = Image{Data: data, Width: config.Width, Height: config.Height}
	needsScaling := max(config.Width, config.Height) > maxEdge
	if !needsScaling && thumbEdge == 0 {
		return img, Image{}, nil
	}

	decodeSlot <- struct{}{}
	defer func() { <-decodeSlot }()
	source, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return Image{}, Image{}, httpx.ErrImageUnreadable
	}
	if needsScaling {
		if img, err = scaleDown(source, maxEdge); err != nil {
			return Image{}, Image{}, err
		}
	}
	if thumbEdge > 0 {
		if thumb, err = scaleDown(source, thumbEdge); err != nil {
			return Image{}, Image{}, err
		}
	}
	return img, thumb, nil
}

func isSupported(contentType string) bool {
	switch contentType {
	case "image/png", "image/jpeg", "image/webp":
		return true
	}
	return false
}

// scaleDown fits the image into maxEdge and encodes it as JPEG, or as PNG if
// it has transparent parts.
func scaleDown(source image.Image, maxEdge int) (Image, error) {
	width, height := fitWithin(source.Bounds().Dx(), source.Bounds().Dy(), maxEdge)
	scaled := image.NewRGBA(image.Rect(0, 0, width, height))
	draw.BiLinear.Scale(scaled, scaled.Bounds(), source, source.Bounds(), draw.Src, nil)

	var buffer bytes.Buffer
	var err error
	if isOpaque(source) {
		err = jpeg.Encode(&buffer, scaled, &jpeg.Options{Quality: jpegQuality})
	} else {
		err = png.Encode(&buffer, scaled)
	}
	return Image{Data: buffer.Bytes(), Width: width, Height: height}, err
}

func fitWithin(width, height, maxEdge int) (int, int) {
	if width <= maxEdge && height <= maxEdge {
		return width, height
	}
	scale := float64(maxEdge) / float64(max(width, height))
	return max(1, int(math.Round(float64(width)*scale))), max(1, int(math.Round(float64(height)*scale)))
}

func isOpaque(img image.Image) bool {
	opaque, ok := img.(interface{ Opaque() bool })
	return ok && opaque.Opaque()
}
