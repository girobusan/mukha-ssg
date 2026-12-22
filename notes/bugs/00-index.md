# Сводка по багам (исторический аудит)

> **Статусы здесь больше не ведутся.** Открытые задачи и их текущее состояние —
> только в Beads: `bd ready`, `bd list`, `bd show <id>`.
> Файлы модулей (`data.md`, `templates.md`, …) остаются подробным описанием
> аудита и проверок; старые ID сохраняются как `Legacy` в описаниях Beads.

Старые ID были сквозными внутри модуля (`D` — data, `F` — feeds, `L` — lister,
`T` — templates, `C` — CLI, `H` — hooks, `J` — JS API, `K` — components,
`S` — search, `W` — watch, `P` — preprocess, `X` — служебное). Они не
переиспользуются; новые задачи получают ID Beads.

## Старые ID → Beads

| Старый ID | Beads | Тема | Файл с деталями |
|---|---|---|---|
| H4 | `mukha-o9p.1` | пути хуков с пробелами/кириллицей | [hooks.md](hooks.md#h4-хуки-и-кириллицапробелы-в-путях) |
| D12 | `mukha-o9p.2` | `save2js` и namespace с точками | [data.md](data.md#d12-save2js-и-namespace) |
| J1 | `mukha-o9p.3` | недокументированные методы `window.Mukha` | [js-api.md](js-api.md#j1-состав-windowmukha) |
| J3 | `mukha-o9p.4` | `getData`: асинхронность и namespace | [js-api.md](js-api.md#j3-getdata-и-namespace-по-умолчанию) |
| J4 | `mukha-o9p.5` | данные больше 64 KiB | [js-api.md](js-api.md#j4-большие-инжекты--только-предупреждение) |
| J5 | `mukha-o9p.6` | устаревший алиас `_rmc` | [js-api.md](js-api.md#j5-_rmc--устаревший-алиас) |
| K1 | `mukha-o9p.7` | props >300 и зависимость от `js_api` | [components.md](components.md#k1-props-длиннее-300-символов-и-зависимость-от-js_api) |
| L4 | `mukha-o9p.8` | `tags()` и неявное поле `tag` | [lister.md](lister.md#l4-tags-фильтрует-по-несуществующему-полю) |
| L5 | `mukha-o9p.9` | кеш `getByMeta`/`getAllByMeta` для `null` | [lister.md](lister.md#l5-getbymetagetallbymeta-кешируют-null-под-ключом-val) |
| S3 | `mukha-o9p.10` | языковые файлы поиска | [search.md](search.md#s3-языковые-файлы-три-встроенных-остальные--вручную) |
| S4 | `mukha-o9p.11` | `search_lang: ["en"]` и пустой массив | [search.md](search.md#s4-search_lang-en-и-пустой-массив-ведут-себя-одинаково) |
| S5 | `mukha-o9p.12` | страницы тегов в поисковом индексе | [search.md](search.md#s5-индекс-включает-virtual-страницы-нет--но-включает-теги) |
| T4 | `mukha-o9p.13` | двойной вызов `splitToPages` | [templates.md](templates.md#t4-splittopages-вызывается-дважды--только-предупреждение) |
| T5 | `mukha-o9p.14` | «Orphaned html» у страниц из данных | [templates.md](templates.md#t5-html-у-страниц-из-данных-и-orphaned-html) |
| T7 | `mukha-o9p.15` | постобработка ссылок в JSON-данных | [templates.md](templates.md#t7-порядок-постобработки-и-умные-ссылки-внутри-компонентов) |
| T9 | `mukha-o9p.16` | шаблонизатор внутри fenced/inline-кода | [templates.md](templates.md#t9-синтаксис-вставок-срабатывает-внутри-fenced-code-blocks) |
| X3 | `mukha-o9p.17` | мёртвый импорт `componentSingle` | [tooling.md](tooling.md#x3-мёртвый-импорт-componentsingle) |
| X9 | `mukha-o9p.18` | атрибут `data-do-rehydrate` не читается | [components.md](components.md#x9-атрибут-data-do-rehydrate-не-используется) |

## Проверено при миграции: задачи не нужны

- **D6** (длины хешей и `short`) — документация согласована с кодом: 21–22
  символа по умолчанию, ≈43 с `long`. Отдельного `short` в документации нет.
- **D15** (JSDoc `writeByString`) — описание в `src/lib/util/data.js`
  приведено к фактическому контракту: `str` — путь к родителю, `key` —
  последний ключ.
- **X1** (`dist/mukha.js` устарел) — это правило окружения: `dist/` в
  `.gitignore`, его собирают перед проверкой. Отдельная задача не нужна.
- **X7** (`__tests__/util.test.mjs` — черновик) — каталог `__tests__/` в
  `.gitignore`; рабочие автотесты лежат в `tests/`. Задача не нужна.

## Проверено, не баг

| # | Модуль | Что проверено | Файл |
|---|---|---|---|
| C6 | cli | склейка коротких флагов (`-wc`, `-wco static`) — **работает** | [cli.md](cli.md#c6-склейка-коротких-флагов--проверена-работает) |

Плюс в файлах модулей есть разделы «Проверено и работает» с таблицей
механизмов, которые можно описывать в документации как рабочие.

## Известные ограничения (не баги, но надо описать в документации)

- Компоненты — **только CommonJS**; ESM падает с
  `'import' and 'export' may appear only with 'sourceType: module'`. ✅ проверено
- В песочнице компонентов **нет** `window`, `process`, `setTimeout`, `fetch`;
  есть `JSON`, `Promise`, `globalThis`. ✅ проверено
- `componentWrap` передаёт внутренность в `props.body` **строкой**; для
  вставки как разметки нужен `dangerouslySetInnerHTML`. ✅ проверено
- `{% endcomponent %}` не существует — только `{% endcomponentWrap %}`. ✅ проверено
- Дубли имён экспортов между модулями: побеждает загруженный позже, но
  выводится предупреждение «нельзя использовать как компонент». ✅ проверено
