# Баги: `src/lib/templates.js`, `src/lib/preprocess.js`, `src/lib/postprocess.js`

> **Исторический аудит.** Актуальные задачи и статусы — в Beads
> (`bd ready`, `bd list`, `bd show`). Старые ID и задачи Beads — в
> [00-index.md](00-index.md).

## T4. `splitToPages` вызывается дважды — только предупреждение

**Приоритет:** 🟡 | **Проверено:** ✅

```js
// src/lib/templates.js:69-79
function makeMP(f) {
  return function (lst, length) {
    if (f.page_count) {
      log.warn("Split to pages more than once, skipping:", f.file.path);
      return;
    }
```

Сообщение «skipping» truthful — второй вызов ничего не делает. Но:

- предупреждение не говорит, **где** вызов,
- `splitToPages` в контенте и в шаблоне — очень легко получить случайно,
- на второй проход (`pass === 2`, виртуальные страницы) функция подменяется на
  `() => {}` (`templates.js:122`), то есть во втором проходе вызов **молча
  игнорируется**, без предупреждения.

В документации
([pagination.md](../../site/src/ru/docs/pagination.md)) есть явное предупреждение про
двойной вызов, так что это скорее «описано, но диагностика слабая».

Проверка: `site/src/ru/examples/split_2_pages.md` использует `splitToPages` в
контенте — работает.

---

## T5. `html` у страниц из данных и «orphaned html»

**Приоритет:** 🔵 | **Проверено:** ⚠️ по коду

```js
// src/lib/templates.js:246-248
if (page.html && !page.content) {
  log.warn("Orphaned html in:", page.file.path);
}
```

Страницы, сгенерированные из данных с `html:` вместо `markdown:` (см.
[data_config.md](../../site/data/data.config.yaml)), приходят с `html` и **без**
`content` — по замыслу. То есть для них это предупреждение будет срабатывать
всегда.

Стоит либо убрать предупреждение, либо отличить «HTML из данных» от
«HTML неизвестно откуда».

---

## T7. Порядок постобработки и «умные ссылки» внутри компонентов

**Приоритет:** 🔵 | **Проверено:** ⚠️ по коду

Порядок в `templates.js:325-330`:

```js
let html = tpl.render("index.njk", adultContext);
html = injectCSS(html, page.file.path);
html = postprocess(html, page.file.path, fullLister);
if (config.js_api) html = injectPageData(page.file.path, html);
```

`postprocess` (относительные ссылки, `/+`-ссылки) идёт **после** вставки CSS,
но **до** вставки данных страницы. Ссылки, которые компонент сгенерировал в
свой HTML при статическом рендере, обрабатываются `postprocess` — это хорошо.
Но ссылки внутри `mukha_page_data` (JSON) — нет: они попадут в JS как есть, и
клиентский код должен сам звать `Mukha.relPath`. Это надо описать в
документации компонентов (см. пример `LocalData.js` в `test/site`, где так и
сделано).

---

## T9. Синтаксис вставок срабатывает внутри fenced code blocks

**Приоритет:** 🟡 | **Проверено:** ✅

`md2html` (`src/lib/md_parser.js:9-53`) ищет вставки в исходном Markdown
регулярными выражениями до `md.render()` и не учитывает код-блоки. Поэтому
пример синтаксиса вставки, показанный в fenced-блоке, тоже выполняется: Муха
заменяет его маркером `<!--##0##-->`, а после рендера в коде остаётся этот
маркер вместо примера.

Проверка: страница с короткой формой (```` ```@badge ````) и длинной
(`<!--@badge-->…<!--//-->`) внутри fenced-блока дала в HTML маркеры
`<!--##0##-->` и `<!--#0#-->`, исходный пример пропал.

Обход для документации: примеры синтаксиса вставок в
[inserts.md](../../site/src/ru/docs/inserts.md) оформлены indented code block
(4 пробела) — они начинаются с пробелов и не матчатся. Ограничение стоит
описать или починить: искать вставки только вне fenced-блоков.

---

## Проверено и работает

| механизм | статус |
|---|---|
| Пагинация (`splitToPages`, `page_links`, `page_number`, `list_page`) | ✅ |
| `util.paginate(edges, center)` | ✅ |
| Теги: физические и виртуальные страницы | ✅ |
| `to_table`, `shorten`, `un_para`, `add_para` | ✅ |
| Умные ссылки `/+doc:`, `/+name:` | ✅ |
| Самообработка (self-link → `<span class="selflink">`) | ✅ |
| Относительные ссылки в `src`/`href`/`poster` | ✅ |
| Exсerpt: автозаполнение первым абзацем | ✅ |
| `image`: автопоиск первой картинки | ✅ |

---

## Исправлено

Исправленные и проверенные пункты перенесены сюда из списка багов.

### T1. `_saveData` падает с ReferenceError

**Приоритет:** 🔴 | **Проверено:** ✅ | **✅ ИСПРАВЛЕНО**

В контексте шаблона объявлены две функции сохранения данных
(`templates.js:133-136`):

```js
_saveData: (name, dt) => saveLocalData4JS(name, dt, page.file.path),
saveData: (name, dt) =>
  saveLocalData2FrontEnd(page.file.path, "page", name, dt),
```

`saveLocalData4JS` **не существует** — в `js_api/index.js` есть только
закомментированный `_saveLocalData4JS` (строки 87-88) и живой
`saveLocalData2FrontEnd`. Кроме того, в `templates.js` эта функция **не
импортирована**: импорт в строке 16 — `saveLocalData2FrontEnd, injectPageData`.

Проверка: `{{ _saveData("x", [1]) }}` в контенте страницы →

```
ReferenceError: saveLocalData4JS is not defined
```

Рендер контента обрывается, `<body>` остаётся пустым, в лог уходит
«Template tags in content error».

Так как имя начинается с подчёркивания, это «внутренняя» функция, и, возможно,
никто её не вызывает. Но она доступна из любого шаблона и любого контента, и
любое обращение — гарантированный обрыв страницы.

**Фикс:** удалить `_saveData` (есть же `saveData`) или доимпортировать функцию.

---

### T2. Отсутствующий компонент убивает страницу

**Приоритет:** 🔴 | **Проверено:** ✅ | **✅ ИСПРАВЛЕНО**

`components/components-njk.js:56-67`:

```js
const FN = findFunction(comp_name);
if (!FN) {
  log.warn("No component found:", comp_name);
  r = props.body || "";
}
try {
  r = renderComponentToString(comp_name, props, context);
} catch (e) {
  log.debug(e);
  log.info("Can not create element:", comp_name);
  r = FN(props.body);          // ← FN === null
}
```

Ветка `if (!FN)` присваивает `r`, но **не выходит** из функции — дальше всё
равно вызывается `renderComponentToString`, который внутри `preact.h(null, …)`
падает. В `catch` вызывается `FN(props.body)` при `FN === null` →
`TypeError: FN is not a function`. Исключение выходит наружу.

Результат: одна опечатка в имени компонента (`{% component "Countr" %}`)
уничтожает **весь контент страницы**, а не только этот вызов:

```
Can not find any module with exported Missing
❗comps-tpl: No component found: Missing
❗templates: Template tags in content error /index.html ... TypeError: FN is not a function
```

Проверка: страница с тремя корректными компонентами и одним несуществующим —
в `<body>` пусто, в логе — три ошибки.

Хуже того, диагностика запутанная: сначала «Can not find», потом «Can not
create element», потом `FN is not a function`.

**Фикс:**

```js
const FN = findFunction(comp_name);
if (!FN) {
  log.warn("No component found:", comp_name);
  return new runtime.SafeString(props.body || "");
}
```

---

### T6. `<html>`/`</html>`: инжекты зависят от конца документа

**Приоритет:** 🟡 | **Проверено:** ✅ | **✅ ИСПРАВЛЕНО (15.12.2026)**

Раньше оба инжекта (`injectCSS` в `components/index.js`, `injectPageData` в
`js_api/index.js`) использовали регулярку, привязанную к концу строки:

```js
/<\/body>(\s|\n|\r)*<\/html>(\s|\n|\r)*$/i
```

Если шаблон не заканчивался на `</body></html>`, то:

| что | последствие |
|---|---|
| `require("./x.css")` в компоненте | стили не подключены, компонент без оформления |
| `saveData(...)` / данные компонента | клиент их не получит (нет `<script id="mukha_page_data">`) |

Это было хрупкое и молчаливое требование: HTML разрешает опускать
закрывающие `</body>` и `</html>`, а после `</html>` допускает комментарии и
пробелы.

**Фикс:** добавлена утилита `inject(html, code)` в
`src/lib/util/html.js:142`. Она вставляет код перед последним настоящим
`</body>`, иначе перед `</html>`, иначе дописывает в конец; комментарии,
атрибуты и raw-text-элементы при поиске пропускаются. На неё переведены
`injectCSS`, `injectPageData` и `injectWS` в watch-режиме. Требование к концу
шаблона убрано из документации.

Проверка: шаблон без закрывающих тегов, с комментарием после `</html>`, с
`</body>` внутри `<script>` и с пропущенным только одним тегом — `<link>` и
`mukha_page_data` вставляются в нужное место. ✅ проверено сборкой (15.12.2026).

---

### T8. `util.unique` не поддерживал вложенные ключи

**Приоритет:** 🟡 | **Проверено:** ✅ | **Найдено при написании документации**

`util.groupBy(array, keyPath)` разрешает вложенный путь через
`retrieveByStr` (`templates.js:156`), а `util.unique(array, key)` читал поле
напрямую:

```js
if (e?.[key] != null) set.add(e[key]);
```

Поэтому `util.unique(pages, "meta.year")` возвращал **пустой список**: у
страницы нет поля с именем `"meta.year"`. При этом `groupBy(pages,
"meta.year")` работал — несогласованное поведение двух соседних функций.

Проверка:

```
FIRST_YEAR: [2023]          ← meta.year у первой страницы есть
ON_RAW:     []              ← unique(pages, "meta.year") пуст
```

**Фикс:** `unique` использует `retrieveByStr(key, e)`, как `groupBy`.
После правки `util.unique(pages, "meta.year")` → `2023; 2022; 2021`.

**Заодно про `debugObj`:** `util.debugObj(page.meta)` падает с
`Converting circular structure to JSON` — в `meta.tags` лежат объекты страниц
тегов, которые ссылаются друг на друга. Это ограничение самого инструмента
(`JSON.stringify` без обработки циклов); в документации пример показывает
`debugObj` на простом значении.

---

### T3. `parseDate` — fallback ломает даты

**Приоритет:** 🟡 | **Проверено:** ✅ | **✅ ИСПРАВЛЕНО вместе с P1** | Подробности: [data.md](data.md#p1-parsedate-и-filterboolean)

См. P1 в [data.md](data.md#p1-parsedate-и-filterboolean) — код живёт в
`preprocess.js:32-41`, но логически относится к датам страниц.
