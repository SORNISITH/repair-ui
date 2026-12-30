# repair-ui: Pages for repair-api

**[Example](https://sornisith.github.io/example/repair-ui)**

Two pages for `repair-api`, made like a dense control panel. The customer follows the repair, says yes or no to the price and checks the warranty. The shop sees key numbers and all open repairs in one table, by step.

![Repair of a customer](screenshot.png)

## Configuration

```go
repairapi.Config{UI: repairui.New(repairui.Config{Prefix: "/repair", Title: "Sok Repair"})}
```

### Config

| Field | Type | Default |
| --- | --- | --- |
| `Prefix` | `string` | `"/repair"` |
| `Title` | `string` | `"Repair shop"` |
| `Theme` | `string` | `"auto"`, `"light"`, `"dark"` |
| `Scale` | `float64` | `1` |
| `CSS` | `string` | none |
| `Lang` | `string` | `"en"` |
| `Texts` | `map[string]string` | English |
| `Currency` | `string` | `"USD"`, prices in cents; `"KHR"` in riel |
| `LoginURL` | `string` | `"/login"`, for the shop |

## Custom

```go
repairui.Config{
	CSS: ":root{--primary:#7a1f3d}",
	Texts: map[string]string{"Phone": "ទូរស័ព្ទ"}, // all texts: web/page.html, web/repair.js
}
```

## Theme

Colors, font, gap, corners, borders and shadows come from [theme-ui](https://github.com/SORNISITH/theme-ui). Without it: the default look, light or dark.

```go
themeui.New(themeui.Config{Router: router, Theme: themeui.Nord}).Init() // all UI modules
repairui.Config{CSS: themeui.Dracula.CSS()}   // only this one
```

## API

- `repairui.New(config Config) *Module`
- `(m *Module) Mount(router gin.IRouter, api string, steps []string) error`: called by `repair-api`

## Endpoints

| Method | Path | Returns |
| --- | --- | --- |
| `GET` | `/repair` | page of the customer, with code and phone |
| `GET` | `/repair/admin?step=ready` | repairs by step, new repair, serial numbers; needs `repairapi.Config{Admin}` |
| `GET` | `/repair/web/repair.css` `/repair/web/repair.js` | style and script |

## Limits

- The shop page shows 500 open repairs at most.
- Colors: `--primary` `--on` buttons and links, `--bg` `--panel` `--head` areas. `.top{display:none}` hides the title line.
