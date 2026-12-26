// Package campaign implements the core of vtt-home (see ADR-002): campaigns,
// scenes, token images and tokens, their HTTP API and their live updates.
package campaign

import (
	"crypto/rand"
	"encoding/json"
	"fmt"
	"math"
	"strings"
	"time"
	"unicode/utf8"

	"vtt-home/internal/httpx"
)

type Campaign struct {
	ID           string  `json:"id"`
	Name         string  `json:"name"`
	DisplayKey   string  `json:"displayKey,omitempty"`
	LiveSceneID  *string `json:"liveSceneId"`
	CoverImageID *string `json:"coverImageId"`
	// Settings of the core and the plugins. Only the frontend knows what they mean.
	Settings json.RawMessage `json:"settings"`
}

type CampaignSummary struct {
	ID           string     `json:"id"`
	Name         string     `json:"name"`
	SceneCount   int        `json:"sceneCount"`
	CoverImageID *string    `json:"coverImageId"`
	OpenedAt     *time.Time `json:"openedAt"`
}

type Scene struct {
	ID         string  `json:"id"`
	CampaignID string  `json:"campaignId"`
	Name       string  `json:"name"`
	FolderID   *string `json:"folderId"`
	MapWidth   int     `json:"mapWidth"`
	MapHeight  int     `json:"mapHeight"`
	Grid       Grid    `json:"grid"`
	Frame      Frame   `json:"frame"`
	// Rotation turns the map clockwise in degrees: 0, 90, 180 or 270.
	Rotation int `json:"rotation"`
}

// Grid types: squares, hexagons with a corner or a side at the top, or no grid.
const (
	squareGrid    = "square"
	hexPointyGrid = "hex-pointy"
	hexFlatGrid   = "hex-flat"
	noGrid        = "none"
)

// Grid is a grid of cells in map pixels. Width and height of a cell are
// measured separately, so slightly distorted maps can be aligned too.
type Grid struct {
	Type       string  `json:"type"`
	CellWidth  float64 `json:"cellWidth"`
	CellHeight float64 `json:"cellHeight"`
	OffsetX    float64 `json:"offsetX"`
	OffsetY    float64 `json:"offsetY"`
	Visible    bool    `json:"visible"`
}

// Frame is the part of the map the displays show: its center in map pixels and
// its width along the display's horizontal edge, which follows the scene's
// rotation. Each display derives the height from its own aspect ratio.
type Frame struct {
	X     float64 `json:"x"`
	Y     float64 `json:"y"`
	Width float64 `json:"width"`
}

type TokenImage struct {
	ID       string  `json:"id"`
	Name     string  `json:"name"`
	FolderID *string `json:"folderId"`
	// IsPlayer marks the image of a player character. All others are monsters.
	IsPlayer bool `json:"isPlayer"`
}

// Folder kinds: scenes and token images each have their own tree.
const (
	sceneFolder = "scene"
	tokenFolder = "token"
)

type Folder struct {
	ID       string  `json:"id"`
	Kind     string  `json:"kind"`
	ParentID *string `json:"parentId"`
	Name     string  `json:"name"`
}

// Token positions are the token's center in map pixels; the size is in cells.
type Token struct {
	ID      string  `json:"id"`
	SceneID string  `json:"sceneId"`
	ImageID string  `json:"imageId"`
	Name    string  `json:"name"`
	X       float64 `json:"x"`
	Y       float64 `json:"y"`
	Size    float64 `json:"size"`
	// Number and Member tell monsters apart: 3, or 3a and 3b for a group.
	Number *int `json:"number"`
	Member *int `json:"member"`
	// IsPlayer comes from the image. Player characters show no number.
	IsPlayer bool `json:"isPlayer"`
}

const (
	maxNameLength    = 100
	defaultCellSize  = 100
	maxTokenSize     = 20
	maxTokensAtOnce  = 100
	maxSettingsBytes = 16 << 10
)

func cleanName(name string) (string, error) {
	name = strings.TrimSpace(name)
	if name == "" || utf8.RuneCountInString(name) > maxNameLength {
		return "", httpx.ErrInvalidName
	}
	return name, nil
}

// defaultFrame shows the whole map on a 16:9 display.
func defaultFrame(mapWidth, mapHeight int) Frame {
	return Frame{
		X:     float64(mapWidth) / 2,
		Y:     float64(mapHeight) / 2,
		Width: max(float64(mapWidth), float64(mapHeight)*16/9),
	}
}

func (g Grid) valid() bool {
	validType := g.Type == squareGrid || g.Type == hexPointyGrid || g.Type == hexFlatGrid || g.Type == noGrid
	return validType && finite(g.OffsetX, g.OffsetY) && positive(g.CellWidth) && positive(g.CellHeight)
}

// validSettings accepts any JSON object up to a size limit. The core stores
// settings without interpreting them (see ADR-003).
func validSettings(settings json.RawMessage) bool {
	var object map[string]any
	return len(settings) <= maxSettingsBytes && json.Unmarshal(settings, &object) == nil && object != nil
}

// optionalID reads an id that may be null or empty.
func optionalID(id *string) (*string, error) {
	if id == nil || *id == "" {
		return nil, nil
	}
	if !isUUID(*id) {
		return nil, httpx.ErrNotFound
	}
	return id, nil
}

func (f Frame) valid() bool {
	return finite(f.X, f.Y) && positive(f.Width)
}

func validRotation(degrees int) bool {
	return degrees == 0 || degrees == 90 || degrees == 180 || degrees == 270
}

func validTokenSize(size float64) bool {
	return positive(size) && size <= maxTokenSize
}

func finite(values ...float64) bool {
	for _, value := range values {
		if math.IsNaN(value) || math.IsInf(value, 0) {
			return false
		}
	}
	return true
}

func positive(value float64) bool {
	return finite(value) && value > 0
}

// newID returns a random UUID (version 4). Scene and token image ids are made
// in Go because they also name the image files, which are written first.
func newID() string {
	var b [16]byte
	rand.Read(b[:])
	b[6] = b[6]&0x0f | 0x40
	b[8] = b[8]&0x3f | 0x80
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[0:4], b[4:6], b[6:8], b[8:10], b[10:16])
}

func isUUID(value string) bool {
	if len(value) != 36 {
		return false
	}
	for i, char := range value {
		isDash := i == 8 || i == 13 || i == 18 || i == 23
		isHex := '0' <= char && char <= '9' || 'a' <= char && char <= 'f'
		if isDash != (char == '-') || !isDash && !isHex {
			return false
		}
	}
	return true
}
