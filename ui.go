// Package repairui:
//
//	repairapi.Config{UI: repairui.New(repairui.Config{Prefix: "/repair"})}
//
// Routes: GET /repair  GET /repair/admin
// Custom: Config{Title: "Sok Repair", CSS: ":root{--primary:#7a1f3d}", Texts: map[string]string{"Phone": "ទូរស័ព្ទ"}}
package repairui

import (
	"bytes"
	"embed"
	"errors"
	"fmt"
	"html/template"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

//go:embed web
var web embed.FS

var pageTemplate = template.Must(template.ParseFS(web, "web/page.html"))

// Config [Public]: settings of the pages.
type Config struct {
	Prefix   string            // "/repair" (default)
	Title    string            // "Repair shop" (default)
	Theme    string            // "auto" (default) | "light" | "dark"
	Scale    float64           // 1 (default), 1.25 is bigger
	CSS      string            // ":root{--primary:#a30}"
	Lang     string            // "en" (default)
	Currency string            // "USD" (default), prices in cents; "KHR" in riel
	Texts    map[string]string // {"Search": "ស្វែងរក"}, English text -> your text
	LoginURL string            // "/login" (default), for the shop
}

// Module [Public]: pages for customers and the shop.
type Module struct{ config Config }

// New [Public]: creates the pages.
func New(config Config) *Module {
	or := func(value *string, fallback string) {
		if *value == "" {
			*value = fallback
		}
	}
	or(&config.Prefix, "/repair")
	or(&config.Title, "Repair shop")
	or(&config.Theme, "auto")
	or(&config.Lang, "en")
	or(&config.Currency, "USD")
	or(&config.LoginURL, "/login")
	if config.Scale == 0 {
		config.Scale = 1
	}
	if config.Texts == nil {
		config.Texts = map[string]string{}
	}
	return &Module{config}
}

// Mount [Public]: mounts the pages; api is the address of repair-api, steps the steps of a repair.
func (m *Module) Mount(router gin.IRouter, api string, steps []string) error {
	c := m.config
	if c.Theme != "auto" && c.Theme != "light" && c.Theme != "dark" {
		return fmt.Errorf("repair-ui: unknown Theme %q", c.Theme)
	}
	if !(c.Scale >= 0.5 && c.Scale <= 3) {
		return errors.New("repair-ui: Scale must be 0.5 to 3")
	}
	base := ""
	if group, ok := router.(interface{ BasePath() string }); ok {
		base = strings.TrimRight(group.BasePath(), "/")
	}
	for path, mode := range map[string]string{"": "customer", "/admin": "admin"} {
		var page bytes.Buffer
		if err := pageTemplate.Execute(&page, map[string]any{
			"Config": c, "CSS": template.CSS(c.CSS), "Mode": mode, "Base": base + c.Prefix,
			"Settings": map[string]any{"mode": mode, "api": base + api, "base": base + c.Prefix, "login": c.LoginURL, "lang": c.Lang, "texts": c.Texts, "steps": steps, "currency": c.Currency},
		}); err != nil {
			return fmt.Errorf("repair-ui: %w", err)
		}
		router.GET(c.Prefix+path, func(g *gin.Context) { g.Data(http.StatusOK, "text/html; charset=utf-8", page.Bytes()) })
	}
	for name, kind := range map[string]string{"repair.css": "text/css; charset=utf-8", "repair.js": "text/javascript; charset=utf-8"} {
		data, err := web.ReadFile("web/" + name)
		if err != nil {
			return fmt.Errorf("repair-ui: %w", err)
		}
		router.GET(c.Prefix+"/web/"+name, func(g *gin.Context) {
			g.Header("Cache-Control", "no-cache")
			g.Header("X-Content-Type-Options", "nosniff")
			g.Data(http.StatusOK, kind, data)
		})
	}
	return nil
}
