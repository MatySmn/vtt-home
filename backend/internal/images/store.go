package images

import (
	"errors"
	"io/fs"
	"log/slog"
	"net/http"
	"os"
	"path"
)

// Store keeps the image files of all campaigns, one directory per campaign.
// File names are random ids, and a file never changes once it is written.
type Store struct {
	root *os.Root
}

func OpenStore(dir string) (*Store, error) {
	if err := os.MkdirAll(dir, 0o750); err != nil {
		return nil, err
	}
	root, err := os.OpenRoot(dir)
	if err != nil {
		return nil, err
	}
	return &Store{root: root}, nil
}

func (s *Store) Save(campaignID, name string, data []byte) error {
	if err := s.root.MkdirAll(campaignID, 0o750); err != nil {
		return err
	}
	return s.root.WriteFile(path.Join(campaignID, name), data, 0o640)
}

// Remove deletes files. Failures are only logged, because the database change
// that made the files unused has already been committed.
func (s *Store) Remove(campaignID string, names ...string) {
	for _, name := range names {
		err := s.root.Remove(path.Join(campaignID, name))
		if err != nil && !errors.Is(err, fs.ErrNotExist) {
			slog.Warn("removing image failed", "err", err)
		}
	}
}

func (s *Store) RemoveCampaign(campaignID string) {
	if err := s.root.RemoveAll(campaignID); err != nil {
		slog.Warn("removing campaign images failed", "err", err)
	}
}

// ServeHTTP serves GET /files/{campaignId}/{name}. The ids are unguessable,
// so the files are public, and they can be cached forever.
func (s *Store) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	file, err := s.root.Open(path.Join(r.PathValue("campaignId"), r.PathValue("name")))
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer file.Close()
	info, err := file.Stat()
	if err != nil || info.IsDir() {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	http.ServeContent(w, r, "", info.ModTime(), file)
}
