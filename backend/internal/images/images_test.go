package images

import (
	"bytes"
	"errors"
	"image"
	"image/png"
	"testing"

	"vtt-home/internal/httpx"
)

func pngOf(width, height int) []byte {
	var buffer bytes.Buffer
	png.Encode(&buffer, image.NewRGBA(image.Rect(0, 0, width, height)))
	return buffer.Bytes()
}

func TestPrepareRejectsNonImages(t *testing.T) {
	_, _, err := Prepare([]byte("just some text"), MapEdge, 0)
	if !errors.Is(err, httpx.ErrUnsupportedImage) {
		t.Errorf("got %v, want unsupported_image", err)
	}
}

func TestPrepareKeepsSmallImages(t *testing.T) {
	data := pngOf(100, 50)
	img, _, err := Prepare(data, MapEdge, 0)
	if err != nil {
		t.Fatal(err)
	}
	if img.Width != 100 || img.Height != 50 || !bytes.Equal(img.Data, data) {
		t.Errorf("got %dx%d, want the unchanged 100x50 image", img.Width, img.Height)
	}
}

func TestPrepareRejectsDamagedImages(t *testing.T) {
	data := pngOf(100, 50)
	_, _, err := Prepare(data[:len(data)/2], MapEdge, 0)
	if !errors.Is(err, httpx.ErrImageUnreadable) {
		t.Errorf("got %v, want image_unreadable", err)
	}
}

func TestPrepareScalesLargeImagesAndMakesThumbnails(t *testing.T) {
	img, thumb, err := Prepare(pngOf(100, 50), 40, 10)
	if err != nil {
		t.Fatal(err)
	}
	if img.Width != 40 || img.Height != 20 {
		t.Errorf("image is %dx%d, want 40x20", img.Width, img.Height)
	}
	if thumb.Width != 10 || thumb.Height != 5 {
		t.Errorf("thumbnail is %dx%d, want 10x5", thumb.Width, thumb.Height)
	}
}
