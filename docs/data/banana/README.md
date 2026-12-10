# 香蕉攀岩公开数据快照

- 抓取日期:2026-12-10
- 来源:香蕉攀岩官网公开 API + 官方 MCP(无需鉴权)
- 说明:见 `docs/banana-climbing.md`

| 文件 | 来源 | 内容 |
|---|---|---|
| `schema.json` | `GET /api/v1/schema` | OpenAPI 描述 |
| `locations.json` | `GET /api/v1/locations` | 官网静态门店快照(35 家) |
| `pricing.json` | `GET /api/v1/pricing` | 价格 |
| `updates.json` | `GET /api/v1/updates` | 新店/即将开业 |
| `cities.json` | `GET /api/v1/cities` | 城市与门店数 |
| `stores.json` | MCP `listStores` | 37 条在营记录(含 1 条总部门店) |
| `popular-times-sample.json` | MCP `getStorePopularTimes` | 嘉乐道店热门时段示例 |

数据会变;接入前重新抓一次,不要把它当永久真相。
