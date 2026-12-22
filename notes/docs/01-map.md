# Карта: исходник → страница документации

> **Исторический аудит.** Колонка «Состояние» отражает момент аудита.
> Актуальные задачи и статусы — в Beads (`bd ready`,
> `bd list --label area:docs`). Сама карта «исходник → страница» остаётся
> полезной как справочник.

Что уже описано, где и насколько полно. Помогает понять, куда дописывать.

Обозначения:

- ✅ — покрыто адекватно
- 🟡 — покрыто частично или с ошибками
- ❌ — не покрыто
- ➖ — служебный модуль, документировать не нужно

## Ядро

| Исходник | Строк | Документация | Состояние |
|---|---|---|---|
| `src/cli.js` | 131 | [cli.md](../../site/src/ru/docs/cli.md), [install.md](../../site/src/ru/docs/install.md), [create_site.md](../../site/src/ru/docs/create_site.md) | 🟡 4 флага не описаны, `-с` кириллицей |
| `src/lib/core.js` | 210 | [site_dir.md](../../site/src/ru/docs/site_dir.md) — косвенно | 🟡 `components/` не упомянут |
| `src/lib/make_site.js` | 69 | [create_site.md](../../site/src/ru/docs/create_site.md) | ✅ |
| `src/lib/preprocess.js` | 178 | [markdown.md](../../site/src/ru/docs/markdown.md), [page_obj.md](../../site/src/ru/docs/page_obj.md) | 🟡 метаданные описаны неполно |
| `src/lib/templates.js` | 267 | [templating.md](../../site/src/ru/docs/templating.md), [template_vars.md](../../site/src/ru/docs/template_vars.md) | 🟡 фильтры и `util.*` — неполно |
| `src/lib/postprocess.js` | 75 | [links.md](../../site/src/ru/docs/links.md) | ✅ |
| `src/lib/fm_extractor.js` | 29 | [markdown.md](../../site/src/ru/docs/markdown.md) — косвенно | 🟡 ограничение `---` 3–5 шт. не описано |
| `src/lib/logging.js` | 87 | [cli.md](../../site/src/ru/docs/cli.md) (`-l`) | 🟡 `-L`, `-C`, `-b` не описаны |

## Контент

| Исходник | Строк | Документация | Состояние |
|---|---|---|---|
| `src/lib/markdown.js` | 26 | [markdown.md](../../site/src/ru/docs/markdown.md) | 🟡 список плагинов не описан |
| `src/lib/md_parser.js` | 59 | [inserts.md](../../site/src/ru/docs/inserts.md) | ✅ обе формы синтаксиса |
| `src/lib/inserts.js` | 100 | [inserts.md](../../site/src/ru/docs/inserts.md) | ✅ все 7 вставок и их параметры |
| `src/markdown-it-multimd-table-ext.js` | 772 | — | ❌ таблицы с `colspan`/`headerless` не описаны |
| `src/lib/template_additions.js` | 64 | [to_table.md](../../site/src/ru/docs/to_table.md) | 🟡 `shorten`, `un_para`, `add_para` не описаны |

## Данные

| Исходник | Строк | Документация | Состояние |
|---|---|---|---|
| `src/lib/data.js` | 316 | [data_basic.md](../../site/src/ru/docs/data_basic.md), [data_config_tasks.md](../../site/src/ru/docs/data_config_tasks.md), [data_render.md](../../site/src/ru/docs/data_render.md), [data_config.md](../../site/src/ru/docs/data_config.md), [data_config_short_syntax.md](../../site/src/ru/docs/data_config_short_syntax.md) | 🟡 много расхождений |
| `src/lib/data_transform.js` | 352 | [data_config_tasks.md](../../site/src/ru/docs/data_config_tasks.md) | 🟡 `number` не описан, `unpivot` «скоро» |
| `src/lib/util/data.js` | 148 | — | ➖ внутренние `writeByString`/`retrieveByStr` |

## Списки и страницы

| Исходник | Строк | Документация | Состояние |
|---|---|---|---|
| `src/lib/list.js` | 342 | [lister.md](../../site/src/ru/docs/lister.md) + [data/api/lister.yaml](../../site/data/api/lister.yaml) | ✅ генерируется |
| `src/lib/pagination/pagination.js` | 164 | [pagination.md](../../site/src/ru/docs/pagination.md) | ✅ |
| `src/lib/pagination/range.js` | 22 | — | ➖ |
| `src/lib/tags.js` | 92 | [config.md](../../site/src/ru/docs/config.md) (`tags_dir`, `tags_page`) | 🟡 нет отдельной страницы про теги |
| `src/lib/feeds.js` | 42 | [config.md](../../site/src/ru/docs/config.md) | 🟡 `feed_length` не работает |

## JS API

| Исходник | Строк | Документация | Состояние |
|---|---|---|---|
| `src/lib/js_api/index.js` | 175 | [js_api.md](../../site/src/ru/docs/js_api.md), [data2js.md](../../site/src/ru/docs/data2js.md) | 🟡 |
| `src/lib/js_api/client.js` | 131 | [js_api.md](../../site/src/ru/docs/js_api.md) | 🟡 5 методов не описаны |
| `src/lib/js_api/frontend/components-fns.js` | 260 | — | ❌ часть системы компонентов |
| `src/lib/js_api/frontend/pack-loader.js` | 81 | — | ➖ внутренний загрузчик |
| `src/lib/js_api/frontend/attach-resource.js` | 52 | — | ➖ |
| `src/lib/js_api/frontend/web-path-ops.js` | 8 | — | ➖ |
| `src/lib/js_api/frontend/read-obj.js` | 6 | — | ➖ |
| `src/lib/js_api/frontend/wlog.js` | 35 | — | ➖ |
| `src/lib/js_api/prebuild/js_api_client.js` | — | — | ➖ артефакт сборки |

## Компоненты

| Исходник | Строк | Документация | Состояние |
|---|---|---|---|
| `src/lib/components/index.js` | 469 | `components_intro.md`, `components_writing.md`, `components_system.md` | ✅ |
| `src/lib/components/components-njk.js` | 72 | `components_writing.md` (теги `component`, `componentWrap`) | ✅ |
| `src/lib/components/components-util.js` | 31 | — | ➖ разбор `require()` |
| `src/lib/components/web-template.js` | 17 | — | ➖ обёртка модуля для клиента |
| `src/lib/js_api/frontend/components-fns.js` | 260 | `components_system.md`, `components_writing.md` | ✅ гидратация, `mukha-system` |
| `src/lib/components/plan.md` | — | — | черновик плана автора, полезен как источник |

Было самым крупным недокументированным блоком (**589 строк** на сервере +
**260 строк** клиента). Теперь описано тремя страницами на двух языках,
все примеры проверены сборкой.

## Поиск

| Исходник | Строк | Документация | Состояние |
|---|---|---|---|
| `src/lib/search/index.js` | 91 | [search.md](../../site/src/ru/docs/search.md) | ✅ |
| `src/lib/search/client.js` | 119 | [search.md](../../site/src/ru/docs/search.md) | ✅ (но сам код сломан, см. [S1](../bugs/search.md#s1-relpath-вместо-relpath)) |
| `src/lib/search/multilang.js` | 33 | [search.md](../../site/src/ru/docs/search.md) | ✅ через `data/api/langlist.yaml` |
| `src/lib/search/client.lib.js` | 54 | — | ➖ альтернативная сборка |

## Хуки и сборка

| Исходник | Строк | Документация | Состояние |
|---|---|---|---|
| `src/lib/hooks.js` | 95 | [hooks.md](../../site/src/ru/docs/hooks.md) | 🟡 |
| `src/backends/node_fs.js` | — | [site_dir.md](../../site/src/ru/docs/site_dir.md) — косвенно | ➖ |
| `src/backends/watch/*` | — | [watch_mode.md](../../site/src/ru/docs/watch_mode.md) | ✅ |
| `scripts/makedist.mjs` | — | [README.md](../../README.md) — раздел Build | ✅ |

## Служебное / недокументируемое

| Исходник | Комментарий |
|---|---|
| `src/latid2mukha.js` | конвертер из формата Latid. Отдельный бинарь в `package.json`, не описан нигде. Стоит упомянуть хотя бы в `install.md` |
| `src/convertor/json_convert.js` | часть конвертера |
| `src/lib/util/base62.js`, `hashes.js`, `text.js`, `base.js`, `path-sys.js` | внутренние утилиты |
| `src/lib/terminal_emojii_support.js` | определение поддержки эмодзи |
| `src/backends/watch/*` (кроме index) | внутренняя механика dev-сервера |

## Итого по объёму

| Категория | Строк | Покрыто |
|---|---|---|
| ✅ описано | ~1 550 | `list.js`, `pagination`, `postprocess`, `search/*`, **`components/*` + `components-fns.js`** |
| 🟡 описано частично | ~1 400 | `data*`, `templates`, `inserts`, `hooks`, `cli`, `js_api` |
| ❌ не описано | 0 | — |
| ➖ служебное | ~1 500 | |

После добавления страниц о компонентах неописанных функциональных модулей не
осталось. Оставшаяся работа — уточнение частично описанного (в основном
`data*` и `cli`, где текст расходится с кодом).
