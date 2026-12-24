---
title: "Системный модуль"
doc: components_system_ru
excerpt: |-
  mukha-system: доступ к данным, странице
  и сохранение состояния между сервером и браузером.
---

При генерации сайта компонент — обычная функция без доступа к браузеру. Но
ему часто нужно то, что знает только генератор: метаданные страницы, список
всех страниц, глобальные данные. Для этого есть встроенный модуль
`mukha-system`.

Он же — единственный способ передать данные от генерации к браузеру.

```javascript
const sys = require("mukha-system");
```

---

## Одно API — два окружения

Компонент выполняется дважды: при генерации (в Node.js) и при оживлении (в
браузере). `mukha-system` выглядит по-разному в каждом.

Отличить окружение можно по флагу:

```javascript
if (sys.static_render) {
  // выполняется при генерации сайта
} else {
  // выполняется в браузере
}
```

| поле | при генерации | в браузере |
|---|---|---|
| `static_render` | `true` | `false` |
| `module_state` | `"static"` | `"frontend"` |
| `context` | есть | нет |
| `location` | ссылка на страницу | не задано |
| `_cid` | номер компонента на странице | номер компонента на странице |
| `data.getGlobal` | Promise | Promise |
| `data.getGlobalSync` | функция | нет |
| `data.saveLocal` | функция | нет |
| `data.getLocal` | нет | функция |

Проверять окружение нужно **всегда**, если код обращается к `context`,
`saveLocal` или `getLocal` — в другом окружении их просто нет.

---

## `context`: данные страницы

Доступен только при генерации. Содержит то же, что и переменные шаблона:

| поле | что |
|---|---|
| `context.page` | [объект страницы](/+doc:page_obj_ru), включая `meta`, `permalink`, `file` |
| `context.lister` | [Lister](/+doc:lister_ru) всех страниц сайта |
| `context.file` | то же, что `context.page` (устаревшее имя) |
| `context.config` | конфигурация сайта (то же, что переменная `config` в шаблоне) |

Типичное использование — метаданные страницы:

```javascript
const sys = require("mukha-system");

function PageTags() {
  const tags = sys.context.page.meta.tags || [];
  return html`<ul class="tags">
    ${tags.map(t => html`<li><a href=${t.permalink}>${t.meta.title}</a></li>`)}
  </ul>`;
}
```

Или навигация по сайту:

```javascript
function Siblings() {
  const near = sys.context.lister.getNearFiles(sys.context.page.file.path);
  return html`<ul>
    ${near.unwrap().map(p => html`<li><a href=${p.file.path}>${p.meta.title}</a></li>`)}
  </ul>`;
}
```

> **Важно:** `getNearFiles` и другие методы `context.lister` возвращают
> **Lister**, а не массив. У него есть свой `.map()`, но он ожидает на входе
> страницы и возвращает снова Lister — перебирать результат в JavaScript
> неудобно, а на неподходящих значениях он падает. Внутри компонента всегда
> вызывайте `.unwrap()` или `Array.from(...)`.

`context` — самый мощный инструмент, потому что даёт доступ ко всей модели
сайта, а не только к текущей странице. Но помните: **в браузере `context`
нет**, поэтому разметка, построенная из него, должна быть полностью готова
при генерации.

---

## `data`: глобальные данные

Глобальные данные — это файлы из [директории `data`](/ru/docs/data_basic.html),
доступные на любой странице под именами из `datasets`.

### Чтение

```javascript
const sys = require("mukha-system");

// при генерации — синхронно
const rows = sys.data.getGlobalSync("examples.movies");

// в браузере — асинхронно
sys.data.getGlobal("examples.movies").then(rows => { /* ... */ });
```

`getGlobal` возвращает Promise в обоих окружениях, но при генерации он уже
разрешён. `getGlobalSync` доступен **только** при генерации.

### Приём «два рендера»

Самый частый шаблон: отрисовать данные при генерации, чтобы страница была
непустой без JavaScript, и обновить их в браузере, если данные изменились.

```javascript
const { html } = require("htm/preact");
const { useState } = require("preact/hooks");
const sys = require("mukha-system");

function DataReader() {
  const [data, setData] = useState(
    // 1. при генерации: данные уже здесь
    sys.static_render ? sys.data.getGlobalSync("letters") : null
  );

  // 2. в браузере: догружаем асинхронно
  if (!sys.static_render && data === null) {
    sys.data.getGlobal("letters").then(setData);
  }

  if (!data) return html`<div>Загрузка...</div>`;

  return html`<ul>
    ${data.map(row => html`<li>${row.letter} — ${row.count}</li>`)}
  </ul>`;
}

module.exports = { DataReader };
```

В готовом HTML уже будет список — его увидят и поисковики, и браузеры без
JavaScript.

---

## `saveLocal` и `getLocal`: свои данные

Иногда компоненту нужно передать в браузер не готовую разметку, а данные —
например, чтобы клиентский код мог их фильтровать.

### Сохранить при генерации

```javascript
if (sys.static_render) {
  sys.data.saveLocal("myData", someArray);
}
```

Данные складываются в служебный блок `<script type="application/json"
id="mukha_page_data">` в конце страницы.

### Прочитать в браузере

```javascript
if (!sys.static_render) {
  const myData = sys.data.getLocal("myData");
  // массив, без Promise
}
```

`getLocal` — **синхронный**, данные уже встроены в страницу. Он читает их
из `mukha_page_data` и возвращает значение напрямую (или `null`, если данных
нет).

### Пространства имён

Данные каждого компонента хранятся отдельно, в пространстве имён
`components.c<номер компонента>`. Номер совпадает с `data-component-id` в
разметке, поэтому `saveLocal` и `getLocal` из одного компонента всегда
находят друг друга — ничего настраивать не нужно.

При необходимости можно указать пространство имён явно, вторым аргументом:

```javascript
sys.data.getLocal("myData", "components.c3");
```

Это стоит использовать только если компонент читает данные другого
компонента на той же странице.

### Осторожно с объёмом

`saveLocal` встраивает данные прямо в HTML. Большие таблицы заметно
увеличивают вес страницы. Если данных много, лучше сохранить их один раз
как [глобальные](/ru/docs/data2js.html) — они загружаются отдельным файлом
и по запросу.

---

## `location` и ссылки

`sys.location` содержит ссылку на текущую страницу от корня сайта
(`/docs/page.html`). При генерации это удобно, а вот в браузере поле **не
заполняется** — для относительных ссылок используйте
[`Mukha.relPath`](/+doc:jsapi_ru) или `Mukha.permalink`.

`sys.path.relative` объявлен, но **не работает** — выводит `Not implemented`
и возвращает `undefined`. Не используйте его.

---

## Итоговая памятка

| что нужно | когда доступно |
|---|---|
| метаданные страницы | генерация: `sys.context.page` |
| список всех страниц | генерация: `sys.context.lister` |
| глобальные данные | сервер: `getGlobalSync`; браузер: `getGlobal` |
| свои данные на страницу | сервер: `saveLocal`; браузер: `getLocal` |
| отличить окружение | всегда: `sys.static_render` |

## Известные ограничения

- `context` доступен только при генерации — в браузере его нет.
- `getGlobalSync` недоступен в браузере.
- `sys.location` не заполняется в браузере.
- `sys.path.relative` не реализован.
- Асинхронный код при генерации не выполнится: рендер синхронный, поэтому
  используйте `getGlobalSync`, а не `await`.
