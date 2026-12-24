// Package web serves the frontend, which is built into the binary.
package web

import (
	"embed"
	"io/fs"
	"net/http"
	"strings"
)

// dist holds the output of `nuxt generate`. The Docker build copies it here.
//
//go:embed all:dist
var dist embed.FS

// Handler serves the built files. Every other path gets the app's entry page,
// because the frontend does its own routing.
func Handler() http.Handler {
	files, _ := fs.Sub(dist, "dist")
	fileServer := http.FileServerFS(files)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		path := strings.TrimPrefix(r.URL.Path, "/")
		if info, err := fs.Stat(files, path); err == nil && !info.IsDir() {
			if strings.HasPrefix(path, "_nuxt/") {
				w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
			}
			fileServer.ServeHTTP(w, r)
			return
		}
		w.Header().Set("Cache-Control", "no-cache")
		http.ServeFileFS(w, r, files, "200.html")
	})
}
