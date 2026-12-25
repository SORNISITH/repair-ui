package repairui

import (
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestPages(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	if err := New(Config{Title: "<b>Sok", Texts: map[string]string{"Search": "</script>"}}).Mount(r.Group("/x"), "/api/repairs", []string{"received"}); err != nil {
		t.Fatal(err)
	}
	for path, want := range map[string]string{"/x/repair": `id="warranty"`, "/x/repair/admin": `id="tabs"`, "/x/repair/web/repair.js": "fetch(", "/x/repair/web/repair.css": ":root"} {
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
		if body := w.Body.String(); w.Code != 200 || !strings.Contains(body, want) || strings.Contains(body, "<b>Sok") || strings.Contains(body, `"</script>`) {
			t.Error(path, w.Code, body[:min(len(body), 300)])
		}
	}
	for _, wrong := range []Config{{Theme: "pink"}, {Scale: 9}} {
		if New(wrong).Mount(gin.New(), "/api/repairs", []string{"received"}) == nil {
			t.Error("accepted: ", wrong)
		}
	}
}
