# Баги: `src/lib/data.js`, `src/lib/data_transform.js`

Модуль обработки данных. Здесь больше всего расхождений между документацией и
кодом, и почти все проверены запуском.

Тестовый стенд для всех примеров ниже:

```bash
# site.yaml: title, url, theme (обязательные), всё остальное по умолчанию
# site/data/t.csv:
#   name,year,score
#   A,2001,10
#   B,2001,20
#   C,2002,30
# site/src/index.md:
#   ---
#   title: Agg
#   date: 2025.01.01 10:00
#   ---
#   {{ datasets.t | to_table }}
```

---

## D6. Длины хешей и флаг `short`

**Приоритет:** 🟡 | **Проверено:** ✅

`data_transform.js:182-186`:

```js
export function shorten(tbl, input_col, short_col_name, _, long) {
  let HF = long ? longHash : shortHash;
  ...
}
```

Четвёртый параметр (`short`) объявлен как `_` и не используется; читается
пятый (`long`). Вызов из `data.js:272`:

```js
(ds = shorten(ds, t.input_col, t.output_col, t.short, t.long));
```

Английская документация [data_config_tasks.md](../../site/src/en/docs/data_config_tasks.md)
учит наоборот: «по умолчанию sha-256, 43 символа; с `short` — 22». Фактически:

| опция | длина | алгоритм |
|---|---|---|
| (нет) | 22 | md5 |
| `long: true` | 43 | sha-256 |
| `short: true` | 22 | md5 (игнорируется, но совпадает) |

Проверка: `"a"` → `3t6EI5TY50eKVIOcnqNy9Z` (22) / `KIZj1XHxxqmuU87BJQU3LOPbfnW6WzWPUeLLwaGoi5d` (43).

**Фикс:** либо поддержать `short` и сделать `long` умолчанием (как в EN-доке),
либо исправить документацию на реальное поведение. Второе дешевле и не ломает
существующие сайты — 22 символа уже используются в `site/data/keys/*.json`.

**Примечание:** длина не ровно 22/43, а «≈22/43» — base62-кодирование даёт
21–22 и 43 символа в зависимости от значения (видно на `c` → 21).

---

## D12. `save2js` и namespace

**Приоритет:** 🟡 | **Проверено:** ⚠️ по коду

```js
// src/lib/data.js:297-300
case "pass2js":
case "save2js":
  saveGlobalData4JS(null, t.dataset, ds);
  break;
```

`saveGlobalData4JS` (`js_api/index.js:80`) делает `ns || "datasets"`, то есть
глобальный датасет регистрируется в namespace `datasets` под **полным именем
датасета**, включая точки: `examples.movies`.

При записи файла (`js_api/index.js:130`) имя разворачивается в путь:

```js
const dUrl = "/_js/data/global/" + d.ns + "/" + d.name.replace(/\./g, "/") + ".js";
```

→ `/_js/data/global/datasets/examples/movies.js`. Для датасета из подкаталога
без точки (`important.primes` уже с точкой, а `letters` — нет) путь будет
`/_js/data/global/datasets/letters.js`, и это совпадает с тем, что ожидает
клиент (`client.js:63-69`). Работает, но правило «точки → слэши» стоит
задокументировать: имя датасета в `getData()` — это имя файла без расширения с
точками, а не путь.

Проверял косвенно: в `test/site` датасет `letters` сохраняется и читается.

---

## D14. `isTable` принимает массив массивов за таблицу

**Приоритет:** 🟡 | **Проверено:** ✅

`isTable` (`src/lib/util/data.js:109-131`) проверяет только, что первая строка —
объект, и что у всех строк одинаковый набор ключей. Массив — тоже объект, а его
ключи — индексы `"0"`, `"1"`, ..., поэтому массив массивов проходит проверку:

```
isTable([["a", 1], ["b", 2]]) === true
isTable(["a", "b"]) === false
isTable([{a: 1}, {a: 2}]) === true
```

Документация ([data_config_tasks.md](../../site/src/ru/docs/data_config_tasks.md#L37),
[EN](../../site/src/en/docs/data_config_tasks.md#L35)) говорит, что строки
должны быть объектами, а `[["a", 1], ["b", 2]]` — пример, который **не**
подходит. Код с этим не согласен: действия применяются и к массивам массивов
(колонки — индексы). Это либо ошибка проверки, либо неописанное поведение.

**Фикс:** отбрасывать массивы (`Array.isArray(ref)`) или явно описать
фактическое поведение. ✅ проверено запуском `isTable` из
`src/lib/util/data.js`.

---

## Исправлено

Исправленные и проверенные пункты перенесены сюда из списка багов.

### D1. `aggregate` игнорирует поле `col`

**Приоритет:** 🔴 | **Проверено:** ✅ | **✅ ИСПРАВЛЕНО**

`data.js:167` передаёт `t.input_col`:

```js
// src/lib/data.js:253
(ds = aggregate(ds, t.type, t.group_by, t.input_col, t.output_col));
```

а документация ([data_config_tasks.md:100](../../site/src/ru/docs/data_config_tasks.md#L100)
и [config.md сайта](../../site/data/data.config.yaml)) учит писать `col:` — смотри,
например, реальный `site/data/data.config.yaml`:

```yaml
- task: aggregate
  dataset: examples.movies
  type: count_u
  group_by: year
  input_col: name_en
  output_col: movies_year
```

Сам конфиг сайта уже использует `input_col`, то есть автор знал о
несоответствии, но документация не обновлена.

**Симптом.** При `col:` в агрегатную функцию приходит `undefined`, все
значения `+undefined` → `NaN`, и колонка заполняется нулями (для `count*`) или
`null`/`0`.

Проверка:

```yaml
- task: aggregate
  dataset: t
  type: sum
  col: score            # ← как в документации
  group_by: year
  output_col: total
```

Результат: колонка `total` = `0` во всех строках.

**Фикс:** принимать оба имени.

```js
(ds = aggregate(
  ds, t.type, t.group_by,
  t.input_col || t.col || t.column,
  t.output_col,
));
```

---

### D2. `average` / `avg` и опечатка `legth`

**Приоритет:** 🔴 | **Проверено:** ✅ | **✅ ИСПРАВЛЕНО**

Документация перечисляет типы `count`, `count_u`, `sum`, `average`, `median`
([data_config_tasks.md](../../site/src/ru/docs/data_config_tasks.md)). В коде
(`data_transform.js:250-282`) реализованы `count_u`, `sum`, `avg`, `median`,
`default` (это `count`).

Два дефекта:

1. **`average` не распознаётся** — попадает в `default`, то есть считает
   количество строк, а не среднее.
2. **`avg` сломан опечаткой** (`data_transform.js:270`):

```js
// src/lib/data_transform.js:264-271
      case "avg":
        let nums = tbl...
        let summ = nums.reduce((a, e) => a + e, 0);
        val = nums.legth > 0 ? summ / nums.length : null;   // ← legth
```

`nums.legth` всегда `undefined`, условие всегда ложно → **всегда `null`**.

Проверка на данных выше:

| тип | `s_ok` (`input_col`) | результат |
|---|---|---|
| `sum` | ✅ | 30 |
| `avg` | ✅ | `null` ← опечатка |
| `average` | ✅ | 2 (count, а не среднее) |
| `count` | ✅ | 2 |
| `count_u` | ✅ | 2 |
| `median` | ✅ | 15 |

**Фикс:** `nums.length`, и добавить `case "average":` как алиас `avg`.

---

### D3. Задача `number` — no-op

**Приоритет:** 🔴 | **Проверено:** ✅ | **✅ ИСПРАВЛЕНО**

Задача не документирована вообще, но присутствует в `data.js:172-174`:

```js
// src/lib/data.js:258
case "number":
  tester() && (ds = number(ds, t.cols || t.columns, t.locale));
  break;
```

В `data_transform.js:101-124`:

```js
// src/lib/data_transform.js:112-116
const toN = (s) => {
  let r = s;
  replaces.forEach((rx) => r.replace(rx[0], rx[1]));   // ← нет присваивания
  return Number(r);
};
```

`String.prototype.replace` не мутирует строку, поэтому `r` остаётся исходным,
и `Number("1 234,5")` → `NaN`.

Плюс `number()` вообще **не возвращает** таблицу (последняя строка —
`tbl.forEach(...)`, `return` отсутствует). Вызов `ds = number(...)` затирает
`ds` в `undefined`. Работает это только потому, что данные мутируются на месте.

Проверка:

| вход | `locale` | результат |
|---|---|---|
| `"10"` | по умолчанию | `10` (случайно работает: `Number("10")`) |
| `"1 234,5"` | `ru` | `NaN` |
| `"2 000,25"` | `ru` | `NaN` |

**Фикс:** `r = r.replace(...)`, вернуть `tbl`, задокументировать задачу.

---

### D4. `unpivot` выбрасывает результат

**Приоритет:** 🔴 | **Проверено:** ✅ | **✅ ИСПРАВЛЕНО**

```js
// src/lib/data.js:210-217
case "unpivot":
  tester() &&
    (ds = unpivot(
      ds,
      t.cols || t.columns,
      t.key_col || t.key_column,
      t.value_col || t.value_column,
    ));
  break;
```

`unpivot` в `data_transform.js:143-180` **не мутирует таблицу**, а возвращает
новую (`result.push(newRow)`). При этом `ds` — локальная переменная внутри
`transform_tasks.forEach`, и присваивание ей ничего не меняет в `datasets`.

**Симптом:** задача выполняется без ошибок, таблица не меняется.

Проверка: `unpivot` по колонке `score` → на выходе исходные три колонки без
изменений.

**Контекст:** документация честно помечает `unpivot` как «(скоро!)», но код
уже есть и вызывается — он просто не работает. Нужно либо довести (записывать
результат в `datasets`, например через `writeByString`), либо убрать ветку и
оставить «скоро».

**Замечание:** это же место — причина, почему **все** задачи, возвращающие
новый массив, работают только по счастливой случайности: `sort`, `slugify`,
`idfy`, `combine`, `shorten`, `delCols`, `aggregate` мутируют и возвращают тот
же массив. `unpivot` — единственный, кто возвращает новый. Стоит унифицировать
контракт (см. D9).

---

### D5. Пустая таблица роняет генерацию

**Приоритет:** 🔴 | **Проверено:** ✅ | **✅ ИСПРАВЛЕНО**

`isTable` (`util/data.js:109-129`) читает `dset[0]` без проверки:

```js
export function isTable(dset) {
  if (!Array.isArray(dset)) return false;
  let ref = dset[0];                       // ← undefined для []
  let keylen = Object.keys(ref).length;    // ← TypeError
```

Любой `csv` только с заголовком (`a,b\n` и ни одной строки) при попытке
применить к нему задачу даёт:

```
Cannot convert undefined or null to object
```

и генерация завершается **exit code 1** — сайт не собирается вообще.

**Фикс:** `if (!Array.isArray(dset) || dset.length === 0) return false;` — но
тогда сработает `tester()`, который только предупредит «не таблица» и
пропустит задачу. Это ожидаемое поведение.

---

### D7. `idfy` игнорировал часть параметров

**Приоритет:** 🟡 | **Проверено:** ✅ | **✅ ИСПРАВЛЕНО (13.12.2026)**

Было:

```js
// src/lib/data.js:270-273
case "idfy":
  tester &&                                  // ← вызов забыт
    (ds = idfy(ds, t.input_col, t.output_col || t.input_col, null, t.type));
```

- `tester` передавался без вызова: для не-табличных данных задача всё равно
  пыталась работать (и падала на `.map`).
- `dictHandler` всегда был `null`: словарь id→значение никуда не отдавался, и
  ни один вызывающий его не использовал.
- `type` поддерживал `asis`/`sorted`/`revsorted`/`down`, но в русской
  документации это не было описано.

**Фикс:** `tester()` теперь вызывается, как у остальных задач
(`src/lib/data.js:270-273`). Неиспользуемый `dictHandler` удалён из `idfy`, а
`idfyArray` больше не возвращает словарь (`src/lib/data_transform.js:48-67`,
`204-227`). `type` приводится к строке и сравнивается без учёта регистра. В
[data_config_tasks.md](../../site/src/ru/docs/data_config_tasks.md) и её
английской версии описаны все варианты `type`.

**Проверено:** таблица `Zed, Amy, Bob, Zed`:

| `type` | id |
|---|---|
| без `type` / `asis` | Zed=1, Amy=2, Bob=3 |
| `sorted` | Zed=3, Amy=1, Bob=2 |
| `revsorted` | Zed=1, Amy=3, Bob=2 |
| `down` | Zed=3, Amy=2, Bob=1 |

Не-табличный датасет (`{"a":1,"b":2}`) с `idfy` теперь даёт
`Dataset is not a table, task idfy is skipped: bad`, сборка продолжается.

---

### D9. `.yml` не поддерживается

**Приоритет:** 🟡 | **Проверено:** ✅ | **✅ ИСПРАВЛЕНО**

```js
// src/lib/data.js:26
const datatypeRx = /\.(csv|tsv|json|dsv|yaml)$/i;
// src/lib/data.js:26
const configFile = /data\.config\.(json|yaml)$/i;
```

Файл `data/settings.yml` игнорируется молча. `data/settings2.yaml` работает.
Документация говорит просто «yaml» — многие читают это как «любое расширение
yaml».

**Фикс:** добавить `yml` в оба регекспа (одна правка).

---

### D10. Наследование `dataset` и `set_ds`

**Приоритет:** 🟡 | **Проверено:** ✅ | **✅ ИСПРАВЛЕНО (13.12.2026)**

`set_ds` — не задача обработки данных, а директива «текущий датасет»: она
действует на пункты ниже и сама ничего не делает.

Раньше парсер ставил `task = "set_ds"` такому пункту, и он попадал в
`transform_tasks` наравне с настоящими задачами. В `runTransformTasks` для него
выполнялись `retrieveByStr` и `makeTester` (`src/lib/data.js:249-250`), затем
`case "set_ds"` делал `break`. Заметка выше ошибочно
утверждала, что явный `task: set_ds` попадает в `Unknown task` — на самом деле
этот `case` был, и такой пункт молча работал.

**Фикс:** директива распознаётся при разборе конфига
(`src/lib/data.js:108-133`) и **не добавляется** в `transform_tasks`:
- `- D: dataset` — обновляет текущий датасет для следующих пунктов;
- явный `task: set_ds` (с датасетом или без) — совместимый алиас, тоже
  директива;
- `case "set_ds"` из `runTransformTasks` удалён; в `switch` остался только
  `case "render"` (`data.js:215`), поэтому `transform_tasks` теперь содержит
  только настоящие задачи.

Лишние ключи на пункте-директиве по-прежнему молча игнорируются — как и
раньше; сигнатуры задач в этом месте не проверяются и проверять их не стали.

**Проверено:** `- D: good` + `- T: idfy` без `dataset` наследуют `good`;
явный `task: set_ds` работает; конфиг только из директивы собирается без
ошибок; сборка `test/site` и документации проходит. В
[data_config_short_syntax.md](../../site/src/ru/docs/data_config_short_syntax.md)
добавлено уточнение, что директива действует только вниз по списку.

---

### D11. Флаг `rendered` мёртв

**Приоритет:** 🟡 | **Проверено:** ✅ | **✅ ИСПРАВЛЕНО (12.12.2026)**

```js
// src/lib/data.js:30
var rendered = false;
// src/lib/data.js:357-366
render: () => {
  if (rendered) {
    log.error("Data pages rendering must be done once!");
    return [];
  }
  rendered = true;
  return runRenderTasks();
},
```

Раньше `rendered` не устанавливался в `true` **нигде** — защита от двойного
вызова никогда не срабатывала. Теперь флаг выставляется при первом вызове, а
повторный возвращает `[]` (раньше возвращал `undefined`, что роняло
`data_pages.length`). Заодно `resetDataState()` сбрасывает флаг на каждом
прогоне watch, поэтому страницы из данных пересоздаются каждый раз, но не
дублируются.

---

### P1. `parseDate` и `filter(Boolean)`

**Приоритет:** 🟡 | **Проверено:** ✅ | **✅ ИСПРАВЛЕНО**

```js
// src/lib/preprocess.js:32-41
const isoParsed = Date.parse(dt);
if (!Number.isNaN(isoParsed)) return new Date(isoParsed);

const parts = dt.split(/\D+/).map(Number).filter(Boolean);   // ←
```

`filter(Boolean)` выкидывает **нули**, поэтому:

| вход | что получается |
|---|---|
| `"2025.01.01 10:00"` | `Date.parse` справляется → 1 января, ок |
| `"2025.10.01 00:00"` | `Date.parse` справляется → ок |
| `"2025.13.01 10:00"` | `Date.parse` = NaN → fallback `[2025, 13, 1, 10]` → невалидная дата |
| `"16.06.2025 10:10"` | `Date.parse` = NaN → fallback `[16, 6, 2025, 10, 10]` → **16 год, 6 месяц** вместо 2025 |

Внутри `preprocess.js` это ветка, которая в обычной жизни не срабатывает
(`Date.parse` понимает точки), но она доступна и чинит локаль **неверно**.
На практике сайт документирует формат `YYYY.MM.DD HH:SS`, и он работает.

Для полноты: `Date.parse("2025.1.1")` (сокращённая запись) разбирается как
последний день предыдущего года. Документация требует полный формат, но лучше
предупреждать.

**Фикс:** `.filter((n) => !Number.isNaN(n))` не помогает — нули значимы.
Правильно: `dt.match(/\d+/g).map(Number)`.

---

### D13. Пустой `data.config` роняет сборку

**Приоритет:** 🔴 | **Проверено:** ✅ | **Найдено при проверке D1** | **✅ ИСПРАВЛЕНО**

`data.config.yaml` из одних комментариев или пустой файл `yaml.load`
возвращает `undefined`, после чего `parseDataConfig` вызывает
`confcontent.forEach` (`data.js:65`):

```
Cannot read properties of undefined (reading 'forEach')
```

Сборка падает с exit 1. То же для `data.config.json`, содержащего `null`
или объект вместо массива.

**Фикс:** проверка `Array.isArray(confcontent)` перед разбором; при
несоответствии выводится предупреждение и конфиг игнорируется.

```js
if (!Array.isArray(confcontent)) {
  log.warn("Data config is empty or not a list, ignoring it.");
  transform_tasks = [];
  render_tasks = [];
  return;
}
```

---

### D8. Непоследовательный контракт мутаторов

**Приоритет:** 🟡 | **Проверено:** ✅ (частично) | **✅ ИСПРАВЛЕНО**

**✅ Исправлено:** `runTransformTasks` теперь записывает результат, если
функция вернула новый массив (`src/lib/data.js:312-316`); `number`
возвращает таблицу (см. D3). Контракт по-прежнему смешанный, но
`ds = fn(ds, ...)` работает и для мутирующих, и для возвращающих новую
таблицу функций.

Раньше большинство функций `data_transform.js` мутировали входной массив
**и** его возвращали. `unpivot` возвращал новый, не мутируя (см. D4), а
`number` мутировал, но не возвращал (`undefined`, см. D3).

Из-за этого `ds = fn(ds, ...)` в `data.js` работал для одних задач и молча
ломал другие. Теперь результат, вернувшийся новым массивом, записывается
обратно, поэтому работают оба варианта: мутировать таблицу или вернуть
новую. Главное — чтобы задача вернула таблицу.
