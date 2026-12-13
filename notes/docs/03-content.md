# Правки в текстах документации

Конкретные исправления и дополнения по страницам. Всё — по RU-версии; для EN
те же правки после перевода (см. [02-chassis.md](02-chassis.md#12-en-10-страниц-из-оглавления-отсутствуют)).

Порядок — от самого важного.

---

## Компоненты

> **СДЕЛАНО.** Три страницы написаны на русском и английском, группа
> добавлена в `contents.yaml`, раздел `site/components/` — в `site_dir.md`.
> Все примеры проверены сборкой. Ниже сохранён исходный план и результаты
> проверки — они пригодились, потому что часть формулировок оказалась
> неверной.

### Что было сделано

| файл | RU | EN | слов (RU/EN) |
|---|---|---|---|
| обзор | `components_intro.md` | `components_intro.md` | 433 / 503 |
| написание | `components_writing.md` | `components_writing.md` | 1000 / 1118 |
| системный модуль | `components_system.md` | `components_system.md` | 783 / 904 |

`doc:`-id: `components_intro_{ru,en}`, `components_writing_{ru,en}`,
`components_system_{ru,en}`.

### Структура

Три страницы в группе «Компоненты»:

1. **`components_intro.md`** — что это, зачем, как включить.
2. **`components_writing.md`** — как написать компонент.
3. **`components_system.md`** — `mukha-system` и жизненный цикл.

### `components_intro.md` — что писать

**Ключевые факты (все проверены):**

- Компоненты — это функции, возвращающие HTML, написанные на Preact + HTM и
  отрендеренные **на этапе генерации** в строку.
- Живут в `site/components/**` (`core.js:142-148`). Файлы не `.js` — ассеты.
- Подключаются в шаблонах и в контенте тегом
  `{% component "Name" key=value %}`.
- Интерактивность — через **гидратацию**: в HTML попадает обёртка с
  `data-*`, клиентский JS подгружает модуль и «оживляет» разметку.
- Требуется `js_api: true` для полноценной работы (см.
  [bugs/components.md K1](../bugs/components.md#k1-props-длиннее-300-символов-и-зависимость-от-js_api)).
- **Подмножество CommonJS.** `require()` и `module.exports`; нет ESM,
  `exports`, `__filename`/`__dirname`. Зависимости ищутся по литеральным
  `require("...")`.

**Обязательно предупредить:**

- Без `js_api: true` компоненты остаются статическими.
- ✅ Ошибка компонента больше не обрывает рендер всей страницы
  ([T2](../bugs/templates.md#t2-отсутствующий-компонент-убивает-страницу)
  исправлен); остальной контент сохраняется.

**Пример-минимум:**

```
site/components/hello.js
```

```js
const { html } = require("htm/preact");

function Hello({ name = "nobody" }) {
  return html`<p class="hello">Hello, ${name}!</p>`;
}

module.exports = { Hello };
```

Использование:

```jinja
{% component "Hello" , name="World" %}
```

Результат (проверено):

```html
<div class="Mukha_hydration_required Hello_root"
     data-component-name="Hello"
     data-component-id="1"
     data-do-rehydrate="true"
     data-props-encoded="%7B%22name%22%3A%22World%22%7D">
  <p class="hello">Hello, World!</p>
</div>
```

### `components_writing.md` — что писать

**Обязательно:**

- **Модули.** `module.exports = { Name }`. Имя экспорта = имя компонента.
- **`require()`** — относительные пути внутри `components/` (`./button.js`),
  встроенные модули: `preact`, `preact/hooks`, `htm/preact`, `mukha-system`,
  `do-not-hydrate`. Аргумент должен быть строковым литералом — граф
  зависимостей статический.
- **Ассеты.** Любой `require("./cat.png")` вернёт **путь на сайте**
  (`/_js/lib/components/.../cat.png`), а не содержимое. Так же для CSS.
- **CSS.** `require("./x.css")` подключит стили на страницу — но только если
  шаблон заканчивается `</body></html>`
  (см. [bugs/templates.md T6](../bugs/templates.md#t6-htmlhtml-инжекты-зависят-от-конца-документа)).
- **Статические компоненты.** `require("do-not-hydrate")` на уровне модуля
  или `ComponentName._static = true` — обёртки не будет, гидратации не будет.
- **Песочница.** Доступны `JSON`, `Promise`, `globalThis`. **Недоступны**
  `window`, `process`, `setTimeout`, `fetch`. Асинхронный код на серверном
  рендере не работает.
- **Пропсы.** Передаются как `{% component "X" a=1, b="s" %}`.
  - Короткие (< 300 символов) кодируются в `data-props-encoded`.
  - Длинные — в глобальные данные `components/props`, требуют `js_api: true`.
- **`componentWrap`** — передаёт внутренность в `props.body` **строкой**:

```jinja
{% componentWrap "Box" %}<b>inner</b>{% endcomponentWrap %}
```

```js
function Box({ body }) {
  return html`<div class="box">${body}</div>`;
}
```

  Важно: `body` — строка с HTML, вставляется как текст (экранируется).
  Для вставки как разметки нужен `dangerouslySetInnerHTML`
  (`<div dangerouslySetInnerHTML=${{ __html: body }} />`).

**Чего НЕ делать (проверить и описать):**

- `{% component "X" %}{% endcomponent %}` — блока `endcomponent` не существует,
  будет ошибка Nunjucks.
- `{% component "X", {"a":1} %}` — позиционный объект не работает как props;
  нужны именованные аргументы.

**Конфликты имён.** Два модуля с одинаковым экспортом → предупреждение, но
работает последний загруженный. Лучше этого избегать; описать.

### `components_system.md` — что писать

**Модуль `mukha-system`** — единственный способ получить доступ к контексту.

**При статическом рендере** (`static_render: true`):

| поле | что |
|---|---|
| `static_render` | `true` |
| `module_state` | `"static"` |
| `context.page` | объект страницы (как `page` в шаблоне) |
| `context.lister` | Lister всех страниц |
| `context.file` | `file` |
| `location` | permalink текущей страницы |
| `_cid` | id компонента на странице |
| `data.getGlobal(name)` | глобальный датасет, **Promise** |
| `data.getGlobalSync(name)` | то же, синхронно |
| `data.saveLocal(name, data)` | сохранить данные для клиента |

**На клиенте** (`static_render: false`):

| поле | что |
|---|---|
| `data.getGlobal(name)` | Promise |
| `data.getLocal(name, ns?)` | **синхронно**, из `mukha_page_data` |

**Главный приём** — разный код для сервера и клиента:

```js
const sys = require("mukha-system");

function DataReader() {
  let [data, setData] = useState(null);
  if (!data) {
    if (sys.static_render) {
      setData(sys.data.getGlobalSync("letters"));   // сервер
    } else {
      sys.data.getGlobal("letters").then(setData);  // клиент
    }
  }
  return html`<div>${data ? data.length : "no data"}</div>`;
}
```

Этот пример дословно взят из `test/site/components/data_test/dataTester.js` —
он рабочий.

**`saveLocal` / `getLocal`** — сохранить данные на сервере, прочитать на
клиенте. Namespace автоматически `components.c<id>`.

⚠️ **Не описывать `saveData`-паттерн из `data2js.md` как рабочий** — см.
[J2](../bugs/js-api.md#j2-getlocaldata-синхронный): `getLocalData` синхронный,
хотя в документации `.then()`.

### Также добавить

В [site_dir.md](../../site/src/ru/docs/site_dir.md) — раздел `## site/components/`
(см. [02-chassis.md](02-chassis.md#3-site_dirmd-добавить-components)). — **сделано**
для RU и EN, плюс узел `N[components]` в mermaid-диаграмме.

### Находки, обнаруженные при проверке примеров

Проверка сборкой поймала четыре ошибки в первом варианте текста. Все они
исправлены в опубликованных страницах, но полезны как знание.

1. **`{% component "Card" title="T", weight=3 %}` не работает.** После имени
   компонента обязательна **запятая**, иначе Nunjucks падает с
   `parseSignature: expected comma after expression`, и контент страницы
   пропадает. Правильно: `{% component "Card" , title="T", weight=3 %}`.
   В опубликованном тексте запятая стоит и явно оговорена.

2. **`.map()` на Lister внутри компонента ломается.** `context.lister` и его
   методы возвращают Lister; его `.map()` ожидает страницы и оборачивает
   результат снова в Lister, из-за чего перебор падает с
   `Cannot read properties of undefined (reading 'path')`.
   Внутри компонента нужно `near.unwrap().map(...)` или `Array.from(near)`.
   Добавлено предупреждение в `components_system.md`.

3. **`${{ __html: body }}` нельзя писать без `{% raw %}`.** Последовательность
   `${{` Nunjucks принимает за начало своего выражения и падает с
   `expected variable end` — теряется весь контент страницы. Оборачивать
   пример в `{% raw %}...{% endraw %}`.

4. **`sys.location` в браузере не заполняется**, а `sys.path.relative` не
   реализован (выводит `Not implemented`, возвращает `undefined`). Оба факта
   попали в раздел «Известные ограничения».

Дополнительно уточнено по коду (в заметках было неточно):

- `mukha-system` при генерации содержит также `path` (с нерабочим
  `relative`) — в таблице полей указано.
- `data.saveLocal`/`getLocal` используют namespace `components.c<id>`;
  проверено, что в `mukha_page_data` данные лежат как
  `{"components":{"c1":{...}}}`.
- Порог props — не «300 символов», а длина `JSON.stringify(props) < 300`;
  на практике это примерно 290 символов полезной нагрузки.

### Что осталось за рамками страниц

Сознательно **не** документировалось, потому что это внутренняя механика
или нерабочий код:

- `data-do-rehydrate` — атрибут ставится, но клиентом не читается
  ([X9](../bugs/components.md#x9-атрибут-data-do-rehydrate-не-используется)).
- Формат таблиц `modules`/`functions`/`assets` в `/_js/data/global/components/` —
  это внутренний контракт клиента.
- `mukha-system.module_state` (`"static"`/`"frontend"`) — есть в таблице, но
  предпочтительным способом проверки окружения в тексте назван
  `static_render`, как в существующих компонентах `test/site`.

---

## `config.md`

**Файл:** [site/src/ru/docs/config.md](../../site/src/ru/docs/config.md) и
[en](../../site/src/en/docs/config.md).

### Исправить

| строка | сейчас | надо |
|---|---|---|
| 56 | `feed_length: 30` | `rss_length: 30` — единственный работающий ключ ([F1](../bugs/feeds.md#f1-feed_length-не-работает)). Либо починить код и оставить `feed_length` |

### Добавить (отсутствующие ключи)

Проверено грепом по `src/`:

| ключ | где используется | смысл |
|---|---|---|
| `timed` | `preprocess.js:129,166` | пропускать страницы с датой в будущем (ставится флагом `-t`) |
| `safe_mode` | `core.js` / backends | отключает хуки (флаг `-S`) |
| `js_loglevel` | `js_api/index.js:8` | уровень логов клиентского JS (флаг `-L`) |
| `nocolor` | `cli.js:76-79` | отключить цвета (флаги `-C`/`-b`) |

### Уточнить

- `url` — **обязателен**, если генерируются фиды: `feeds.js:8` делает
  `config.url.replace(...)` без проверки → `TypeError` при отсутствии. Сейчас
  в документации поле выглядит опциональным.
- `list_length` — умолчание в коде `20` (`templates.js:71`), в документации
  пример `20`. Совпадает, но стоит написать явно «по умолчанию 20».
- `tags_dir` — умолчание `/tag` (`tags.js:49`), в документации `/tags`.
  Мелочь, но при отсутствии ключа поведение удивит.

---

## `cli.md`

**Файл:** [site/src/ru/docs/cli.md](../../site/src/ru/docs/cli.md) и
[en](../../site/src/en/docs/cli.md).

### Критично

**Кириллическая `с`** в строке про `--cleanup` (строка 19 в RU, 18 в EN).
Набрать латинскую `c`. То же в
[site/data/api/cli.yaml:29](../../site/data/api/cli.yaml#L29). Подробнее:
[C2](../bugs/cli.md#c2-кириллическая-с-в-документации).

### Добавить

| флаг | что |
|---|---|
| `-S`, `--safe` | отключает хуки (важно для CI) |
| `-C`, `--nocolor` | без цветов/эмодзи в выводе |
| `-b`, `--bw-text` | то же (алиас) |
| `-L`, `--js-loglevel` | уровень логов клиентского JS API |

### Уточнить

- Порт по умолчанию — **4242**, а не 8000 из примера. Значения ≤ 1024
  **молча** заменяются на 4242.
- Сервер слушает `localhost` (127.0.0.1), снаружи недоступен.
- Пример `-wc` (склейка) — **работает**, проверено. Оставить.

### Источник данных

Таблица CLI в `cli.md` написана руками, а рядом в
[data/api/cli.yaml](../../site/data/api/cli.yaml) лежит структурированная версия,
которая **не используется** (в `cli.md` нет цикла по `datasets.api.cli`).
Стоит перевести страницу на генерацию из yaml — тогда правки в одном месте.
Это же избавит от расхождения «кириллица в двух местах».

---

## `template_vars.md` — ✅ СДЕЛАНО

**Файл:** [site/src/ru/docs/template_vars.md](../../site/src/ru/docs/template_vars.md)
и [en](../../site/src/en/docs/template_vars.md).

Было 34 строки и 5 переменных, причём одна из них — с неверным именем
(`util.formatDate` вместо `util.dateFormat`). Именно на этом спотыкался бы
любой, кто делал тему по документации.

Стало: полный справочник.

- все 17 переменных контекста: `page`, `meta`, `config`, `path`, `list`,
  `datasets`, `data`, `splitToPages`, `html`, `saveData`, `jsapi`, `util`,
  `file` (устаревшее имя), `_saveData`;
- все функции `util.*`: `niceDate`, `dateFormat`, `makeTable`, `groupBy`,
  `unique`, `paginate`, `debug`, `debugObj` — с примерами;
- все четыре фильтра: `to_table`, `shorten`, `un_para`, `add_para`;
- таблица «что чему соответствует» в конце.

**Каждый пример проверен сборкой.** Проверка выявила два дефекта:

1. **`util.unique` не поддерживал вложенные ключи.** `util.unique(files,
   "meta.year")` возвращал пустой список, потому что читал `e[key]`
   напрямую. `util.groupBy` при этом вложенные ключи поддерживал. Исправлено
   в `src/lib/templates.js`: теперь `unique` использует `retrieveByStr`, как
   и `groupBy`.
2. **`util.debugObj(page.meta)` падает** с `Converting circular structure to
   JSON`, если в метаданных есть теги (они ссылаются друг на друга). В
   примерах используется `debugObj(page.meta.title)` и оговорка про лог.

**EN-версия создана с нуля.**

## `data_config_tasks.md`

**Файл:** [site/src/ru/docs/data_config_tasks.md](../../site/src/ru/docs/data_config_tasks.md)
(252 строки — самая большая страница).

### Исправить

| раздел | сейчас | надо |
|---|---|---|
| `aggregate` | `col:` | `input_col` ([D1](../bugs/data.md#d1-aggregate-игнорирует-поле-col)) |
| `aggregate` | тип `average` | `avg`, и он сейчас возвращает `null` ([D2](../bugs/data.md#d2-average--avg-и-опечатка-legth)) |
| `hash` | «`long` → длиннее» | уточнить реальные длины: 22 по умолчанию, 43 с `long` ([D6](../bugs/data.md#d6-длины-хешей-и-флаг-short)) |
| `unpivot` | «(скоро!)» | **не работает** — результат отбрасывается ([D4](../bugs/data.md#d4-unpivot-выбрасывает-результат)). Пока не починен — убрать из документации как рабочую задачу |
| `idfy` | `output_col`, `input_col` | ✅ добавлен `type`: `asis`/`sorted`/`revsorted`/`down` ([D7](../bugs/data.md#d7-idfy-игнорировал-часть-параметров)) |

### Добавить

- **Задача `number`** — не описана вообще, хотя есть в коде. Указать, что она
  сейчас **не работает** ([D3](../bugs/data.md#d3-задача-number--no-op)).
- **Задача `save2js`** — описана в `data2js.md`, но не в списке задач. Стоит
  упомянуть и здесь, и в общем перечне.
- **Поддерживаемые форматы данных**: `csv`, `tsv`, `dsv`, `json`, `yaml`.
  **Не** `.yml` ([D9](../bugs/data.md#d9-yml-не-поддерживается)).
- **Табличные vs не табличные данные**: задачи применяются только к таблицам,
  `isTable` требует одинаковый набор колонок во всех строках
  (`util/data.js:109-129`). Сейчас сказано «табличные», но не сказано, что
  это строгое требование.
- **Пустая таблица** — роняет генерацию ([D5](../bugs/data.md#d5-пустая-таблица-роняет-генерацию)).

---

## Определение таблицы — ✅ СДЕЛАНО

**Файлы:** `data_config_tasks.md` (RU+EN), `data_basic.md` (RU).

Формулировка «данные, которые можно представить в виде таблицы» была слишком
расплывчатой. Заменена на точное определение из `isTable`
(`src/lib/util/data.js:109-129`):

> **Таблица — это массив одноуровневых словарей с одинаковым составом
> ключей.**

Добавлена таблица разбора по частям (массив / одноуровневые словари /
одинаковые ключи) с примерами, которые не подходят, и с объяснением, **почему
так сделано**: действия работают с колонками, а колонка имеет смысл только при
одинаковых полях у всех строк. Явно сказано, что это **by design**, а не
ограничение реализации.

Также описан наблюдаемый симптом: действие пропускается с предупреждением
`Dataset is not a table, task sort is skipped: <имя>`, сборка продолжается.
Проверено запуском на объекте из `json` и на `csv` с разным числом полей.

Проверенные граничные случаи `isTable`:

| данные | таблица? |
|---|---|
| `[{a:1,b:2},{a:3,b:4}]` | да |
| `[{a:1}]` (одна строка) | да |
| `[{a:1,b:2},{a:3}]` (разное число ключей) | нет |
| `[{a:1},{b:2}]` (разные ключи) | нет |
| `[[1,2],[3,4]]` (массив массивов) | нет |
| `["a","b"]` (массив строк) | нет |
| `{a:1}` (объект) | нет |
| `[]` (пустой) | нет |

**Важно:** задачи `render` (`type: row/col/key`) проверку `isTable` **не
проходят** — они работают и с объектами (`type: key` по определению принимает
объект). Ограничение «только таблицы» относится к трансформирующим действиям:
`sort`, `aggregate`, `slugify`, `idfy`, `hash`, `combine`, `del_cols`,
`number`, `unpivot`.

## `page_obj.md`

**Файл:** [site/src/ru/docs/page_obj.md](../../site/src/ru/docs/page_obj.md).

### Добавить в «Метаданные»

Сейчас перечислено 7 полей. Реально используются ещё:

| поле | где | смысл |
|---|---|---|
| `name` | умные ссылки `/+name:` | альтернатива `id` |
| `id` | умные ссылки `/+id:` | **должно быть строкой** — см. ниже |
| `order` | тема `basic` (`sortByMeta("order")`) | сортировка в списках |
| `menuitem` | тема `basic` (`sortByMeta("menuitem", true)`) | порядок в навигации |
| `hide_list` | тема `basic` | не выводить список подстраниц |
| `taglist` | тема `basic` | вывести список тегов |

**Важно предупредить:** значения метаданных, используемые в умных ссылках,
должны быть **строками**. Числовой `id: 1001` роняет сборку
([L1](../bugs/lister.md#l1-trim-у-нестроковых-метаданных)). Пример в
[links.md](../../site/src/ru/docs/links.md) показывает именно `id: 1001` без кавычек —
это **не работает**.

### Уточнить

- `date` — формат `YYYY.MM.DD HH:SS`, но `Date.parse` первым делом пытается
  ISO. Для дат в других форматах есть fallback, который может отработать
  неверно ([P1](../bugs/data.md#p1-parsedate-и-filterboolean)).
- `excerpt` — «может быть заполнена первым абзацем». Уточнить: заполняется,
  если поле **отсутствует** (не если пустое).
- `image` — если не задано, ищется первая картинка в тексте. Не сказано, что
  ищутся только `/…`-пути с определёнными расширениями
  (`preprocess.js:15-16`).

---

## `templating.md` — ✅ СДЕЛАНО

**Файл:** [site/src/ru/docs/templating.md](../../site/src/ru/docs/templating.md)
и [en](../../site/src/en/docs/templating.md).

Что было не так и что сделано:

- битая markdown-ссылка на руководство Nunjucks
  (вложенная ссылка внутри ссылки) — исправлена;
- в примере фигурировали `subindex.njk` и `tags.njk`, которых в теме `basic`
  нет — пример заменён на реальные `cover.njk`, `tag.njk`, `basic.njk`;
- не было списка фильтров — добавлен раздел «Переменные и фильтры» с
  таблицей четырёх фильтров и ссылкой на `template_vars.md`;
- не было сказано про обязательные `</body></html>` в конце шаблона —
  добавлен раздел «Обязательное условие».

**EN-версия создана с нуля** — раньше страницы не существовало, хотя она
числилась в `contents.yaml`.

## `inserts.md`

**Файл:** [site/src/ru/docs/inserts.md](../../site/src/ru/docs/inserts.md) — сейчас
«**В ПРОЦЕССЕ**», 49 строк.

Доступно 7 вставок (`inserts.js:36-92`), описаны 4 без параметров.

| вставка | параметры |
|---|---|
| `image` | `src`/`url`, `caption`, `alt`, `classes`, `link` |
| `quote` | `text`, `caption`/`cite` |
| `video` | `src`/`urls`, `controls`, `loop`, `autoplay`, `muted`, `width`, `height`, `preload`, `poster` |
| `audio` | то же |
| `badge` | `className`/`class` |
| `attachment` | `url`, `title`, `className` |
| `raw` | содержимое вставляется как есть, без markdown |

### Важные нюансы (проверены)

- **Длинная форма** (`<!--@name-->` … `<!--//-->`) требует **пустую** строку с
  ```` ``` ```` для параметров, без указания языка. С ```` ```yaml ````
  параметры **не разбираются** — получается `undefined`.
- **Короткая форма** (```` ```@name ````): параметры парсятся как YAML из
  содержимого блока; если YAML невалиден, всё содержимое уходит в первый
  аргумент.
- `params.classes` в `image` — может быть строкой или массивом.
- `quote` без `text` даёт `undefined` в тексте — то есть для короткой формы
  `quote` практически бесполезна, нужна длинная.

Пример, который **работает** (проверено):

````markdown
<!--@image-->
Caption
```
src: /pix/a.png
classes:
  - noresize
```
<!--//-->
````

---

## `js_api.md`

**Файл:** [site/src/ru/docs/js_api.md](../../site/src/ru/docs/js_api.md).

Список генерируется из [data/api/jsapi.yaml](../../site/data/api/jsapi.yaml) — это
хорошо, надо только **дополнить yaml**.

### Добавить в `jsapi.yaml`

| поле | описание |
|---|---|
| `relPath(from, to?)` | относительная ссылка; **главная** функция |
| `absPath(from, to?)` | абсолютная ссылка |
| `retrieveLib(path)` | загрузка модуля компонентов |
| `registerData(ns, name, data, compacted)` | регистрация данных вручную |

Подробности: [J1](../bugs/js-api.md#j1-состав-windowmukha).

### Исправить в `data2js.md`

[J2](../bugs/js-api.md#j2-getlocaldata-синхронный): `getLocalData` возвращает
**значение**, а не Promise. Пример с `.then()` не работает.

---

## `hooks.md`

**Файл:** [site/src/ru/docs/hooks.md](../../site/src/ru/docs/hooks.md).

### Исправить

- ✅ `process.stdin` вместо `process.stdio` — уже исправлено.
- ✅ Точное содержимое stdin описано: `before` получает литерал `Before hooks`
  (заглушка), `after` — абсолютный путь выходной директории
  ([H2](../bugs/hooks.md#h2-точное-содержимое-stdin)).
- Уточнить, какие имена файлов считаются хуками. Сейчас «с именем,
  соответствующим имени хука» — но регексп `before.?w*` пропускает, например,
  `before-x.sh` и **не** пропускает `after_view.sh`
  ([H1](../bugs/hooks.md#h1-имена-хуков-матчатся-регекспом)).
- ✅ Добавлено, что `after` в watch-режиме выполняется только при выходе с
  `-o`, а не при каждой пересборке
  ([H3](../bugs/hooks.md#h3-хуки-в-watch-режиме)).

---

## `search.md`

**Файл:** [site/src/ru/docs/search.md](../../site/src/ru/docs/search.md) — пожалуй,
лучшая страница в документации.

### Добавить

- Что `search_lang: ["en"]` эквивалентно отсутствию опции
  ([S4](../bugs/search.md#s4-search_lang-en-и-пустой-массив-ведут-себя-одинаково)) —
  пока не добавлено.
- ✅ Добавлен раздел о порядке загрузки: `search_client.js` подключается
  после JS API, оба скрипта с `defer`; клиент запускается по
  `DOMContentLoaded` и сам сообщает в консоль, если API нет
  ([S6](../bugs/search.md#s6-клиент-поиска-падал-до-загрузки-js-api)).

---

## `markdown.md`

**Файл:** [site/src/ru/docs/markdown.md](../../site/src/ru/docs/markdown.md).

### Добавить

- Поддерживаемые расширения markdown:
  - emoji (`markdown-it-emoji`)
  - чекбоксы (`markdown-it-checkbox`)
  - сноски (`markdown-it-footnote`)
  - `<small>` (`markdown-it-small`)
  - атрибуты `{.class}` (`markdown-it-attrs`)
  - **таблицы с `colspan`** (`markdown-it-multimd-table-ext`, 772 строки —
    отдельная фича, нигде не описана!)
- Frontmatter: `---` от 3 до 5 дефисов, закрывающие должны совпадать по длине
  (`fm_extractor.js:2-6`).
- Отсутствие `title` → файл копируется как есть, а не рендерится
  (`preprocess.js:146-151`).

---

## Приоритеты

Если делать не всё сразу:

**Первое** — то, без чего документация неполна:
1. Компоненты (3 страницы + `site_dir.md`).
2. `data_config_tasks.md`: `input_col`, `avg`, `number`, `unpivot`, форматы.
3. `config.md`: `rss_length` вместо `feed_length`.
4. `cli.md`: кириллическая `с`, 4 флага.

**Второе** — полнота справочника:
5. `template_vars.md`: `dateFormat`, `util.*`, фильтры.
6. `js_api.md`: `relPath`, `absPath` и др.
7. `inserts.md`: довести из «В ПРОЦЕССЕ».
8. `page_obj.md`: метаданные тем, требование строковых id.

**Третье** — EN-паритет (7 страниц).
