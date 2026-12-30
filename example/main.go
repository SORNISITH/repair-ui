// Demo of repair-ui: go run ./example, then open http://127.0.0.1:8119
package main

import (
	_ "embed"
	"html/template"
	"log"
	"net/http"
	"sync"

	repairui "github.com/SORNISITH/repair-ui"
	themeui "github.com/SORNISITH/theme-ui"
	"github.com/gin-gonic/gin"
)

//go:embed index.html
var pageText string

var page = template.Must(template.New("page").Parse(pageText))

// check [Private]: stops the demo on a setup error.
func check(err error) {
	if err != nil {
		log.Fatal(err)
	}
}

func main() {
	var mu sync.Mutex
	tickets := []gin.H{
		{"code": "R-1001", "serial": "SN-1001", "product": "Coffee Grinder", "name": "Dara", "phone": "012 345 678", "problem": "Motor noise", "status": "waiting_answer", "price": 2500, "message": "Replace motor?"},
	}
	units := []gin.H{
		{"serial": "SN-1001", "product": "Coffee Grinder", "sold_at": "2026-01-10", "until": "2027-01-10", "warranty": true},
	}

	r := gin.New()
	check(themeui.New(themeui.Config{Router: r, Pick: func(c *gin.Context) themeui.Theme {
		name, _ := c.Cookie("theme")
		theme, _ := themeui.Find(name)
		return theme
	}}).Init())
	r.GET("/", func(c *gin.Context) {
		if name, set := c.GetQuery("theme"); set {
			if theme, ok := themeui.Find(name); ok {
				c.SetCookie("theme", theme.Name, 0, "/", "", false, true)
			} else {
				c.SetCookie("theme", "", -1, "/", "", false, true)
			}
			c.Redirect(http.StatusSeeOther, "/")
			return
		}
		name, _ := c.Cookie("theme")
		theme, _ := themeui.Find(name)
		c.Header("Content-Type", "text/html; charset=utf-8")
		if err := page.Execute(c.Writer, gin.H{"Themes": themeui.Themes, "Theme": theme}); err != nil {
			log.Print(err)
		}
	})

	api := r.Group("/api/repairs")
	api.POST("/track", func(c *gin.Context) {
		mu.Lock()
		defer mu.Unlock()
		c.JSON(http.StatusOK, gin.H{"ticket": tickets[0], "steps": []string{"received", "waiting_answer", "fixing", "ready", "done"}, "links": []any{}})
	})
	api.POST("/answer", func(c *gin.Context) {
		var in struct {
			Yes bool `json:"yes"`
		}
		_ = c.ShouldBindJSON(&in)
		mu.Lock()
		if in.Yes {
			tickets[0]["status"] = "fixing"
		} else {
			tickets[0]["status"] = "cancelled"
		}
		t := tickets[0]
		mu.Unlock()
		c.JSON(http.StatusOK, t)
	})
	api.GET("/warranty/:serial", func(c *gin.Context) { c.JSON(http.StatusOK, units[0]) })
	api.GET("/admin/tickets", func(c *gin.Context) {
		mu.Lock()
		defer mu.Unlock()
		c.JSON(http.StatusOK, tickets)
	})
	api.GET("/admin/tickets/:code", func(c *gin.Context) {
		mu.Lock()
		defer mu.Unlock()
		c.JSON(http.StatusOK, tickets[0])
	})
	api.GET("/admin/units", func(c *gin.Context) { c.JSON(http.StatusOK, units) })

	check(repairui.New(repairui.Config{Prefix: "/repair", Title: "Sok Repair"}).Mount(r, "/api/repairs", []string{"received", "waiting_answer", "fixing", "ready", "done"}))
	check(r.Run("127.0.0.1:8119"))
}
