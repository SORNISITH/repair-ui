# repair-ui: Pages for repair-api

Two pages for `repair-api`, made like the yellow tag that hangs on a repair. The customer follows the repair, says yes or no to the price and checks the warranty. The shop sees all open repairs by step.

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
	CSS: ":root{--tag:#9fe0ff;--mat:#e6e2f0}",
	Texts: map[string]string{"Phone": "ទូរស័ព្ទ"}, // all texts: web/page.html, web/repair.js
}
```

## API

- `repairui.New(config Config) *Module`
- `(m *Module) Mount(router gin.IRouter, api string, steps []string) error`: called by `repair-api`

## Endpoints

| Method | Path | Returns |
| --- | --- | --- |
| `GET` | `/repair` | page of the customer, with code and phone |
| `GET` | `/repair/admin` | repairs by step, new repair, serial numbers; needs `repairapi.Config{Admin}` |
| `GET` | `/repair/web/repair.css` `/repair/web/repair.js` | style and script |

## Limits

- The shop page shows 500 open repairs at most.
- White tags have warranty, yellow tags do not.
