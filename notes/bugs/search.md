# Баги: `src/lib/search/*`

> **Исторический аудит.** Актуальные задачи и статусы — в Beads
> (`bd ready`, `bd list`, `bd show`). Старые ID и задачи Beads — в
> [00-index.md](00-index.md).

## S3. Языковые файлы: три «встроенных», остальные — вручную

**Приоритет:** 🔵 | **Проверено:** ⚠️ по коду

`search/index.js:9-12`:

```js
const incl = {
  ru: require("./incl/lunr.ru.min.js?raw"),
  zh: require("./incl/lunr.zh.min.js?raw"),
};
```

Для русского и китайского файлы встроены в бандл и сохраняются в
`/_js/lib/lunr/lang/`. Для остальных (`data/api/langlist.yaml` — 30 языков)
нужно класть файлы вручную, о чём в логе выводится `info`-сообщение
(`index.js:43-52`).

Документация ([search.md](../../site/src/ru/docs/search.md)) это описывает корректно.
Единственное уточнение: **английский** тоже не требует файла (стеммер lunr
встроен), что в тексте сказано, но не выделено.

---

## S4. `search_lang: ["en"]` и пустой массив ведут себя одинаково

**Приоритет:** 🔵 | **Проверено:** ⚠️ по коду

```js
// src/lib/search/index.js:25-31
if (langs === undefined || !langs || langs.length === 0 ||
    (langs.length === 1 && langs[0] === "en")) {
  nolangs = true;
}
```

`["en"]` и `[]` и отсутствие опции — всё включает «режим без языковых
модулей». Логично, но при документировании стоит сказать явно:
`search_lang: ["en"]` эквивалентно отсутствию опции.

---

## S5. Индекс включает `virtual`-страницы? Нет — но включает теги

**Приоритет:** 🔵 | **Проверено:** ⚠️ по коду

```js
// src/lib/search/index.js:68-71
lst.forEach(function (page) {
  if (page.virtual) return;
```

Виртуальные страницы (страницы пагинации, автогенерируемые страницы тегов)
исключаются. Но **физические** страницы тегов (если пользователь создал
`tags/foo.md`) в индекс попадут — и в результатах поиска появятся «страницы
тегов». Не баг, но стоит упомянуть.

---

## Что проверено и работает

| механизм | статус |
|---|---|
| Индексация (`lunr`) и сохранение индекса | ✅ |
| Мультиязычность (`search_lang: ["ru","en"]`) | ✅ |
| Встроенные языковые файлы `ru`, `zh` | ✅ |
| UI по умолчанию (`data-role="lunr-search"`) | ✅ (после S1 и S6) |
| Снятие `disabled` после загрузки | ✅ |
| Выдержки (`keep_excerpts`) | ✅ |

---

## Исправлено

Исправленные и проверенные пункты перенесены сюда из списка багов.

### S1. `relpath` вместо `relPath`

**Приоритет:** 🔴 | **Проверено:** ✅ | **✅ ИСПРАВЛЕНО**

Обе реализации клиента поиска вызывают несуществующий метод:

```js
// src/lib/search/client.js:94
link: MAPI.relpath(window.Mukha.permalink, e.ref),
// src/lib/search/client.lib.js:29
link: MAPI.relpath(window.Mukha.permalink, rawResult.ref),
```

В `window.Mukha` (`js_api/client.js:101`) поле называется **`relPath`** (с
заглавной `P`). Проверка собранного `dist/search_client.js` (и тогдашней копии
`site/assets/search_client.js`, сейчас удалена) — в обоих был `relpath`.

**Симптом:** поиск находит совпадения, но при построении ссылки бросается
`TypeError: MAPI.relpath is not a function`. В `client.js` это происходит
внутри `inp.addEventListener("input", ...)` — то есть ошибка уходит в консоль
браузера, список результатов остаётся пустым.

Тот факт, что баг присутствует и в `dist`, и в `site/assets`, означает, что
поиск на сайте документации **не работает** прямо сейчас.

**Фикс:** `MAPI.relPath(...)` в двух файлах и пересборка `search_client.js`.

---

### S2. `search_client.js` — две разные сборки

**Приоритет:** 🟡 | **Проверено:** ✅ | **✅ ИСПРАВЛЕНО (13.12.2026)**

Раньше `site/assets/search_client.js` была ручной копией `dist/search_client.js`
(и отставала). Теперь:

- `dist/search_client.js` собирается из `src/lib/search/client.js` browser-частью
  `webpack.config.js:164` и остаётся штатным клиентом для пользователей;
- сайт документации перешёл на компонентный поиск: `searcher.config.js`
  собирает `src/lib/search/client.lib.js` в `dist/search-lib.js`, а
  `scripts/postbuild.mjs` копирует его в `site/components/search.js`;
- `site/assets/search_client.js` удалён, docs его больше не подключает.

Один артефакт на каждый сценарий: `search_client.js` для готового UI,
`site/components/search.js` для компонентов `SearchInput`/`SearchResults`.
✅ проверено полной сборкой и headless Chrome: поиск на docs отдаёт результаты.

---

### S6. Клиент поиска падал до загрузки JS API

**Приоритет:** 🔴 | **Проверено:** ✅ | **✅ ИСПРАВЛЕНО (12.12.2026)**

`client.js` запоминал API на верхнем уровне (`const MAPI = window.Mukha;`).
Скрипт API подключается с `defer` (`templates.js:315`), а `search_client.js` в
шаблоне документации — без `defer`
(`site/config/themes/basic/templates/parts/html_start.njk:25`). Клиент поиска
исполнялся первым, запоминал `undefined` и после `DOMContentLoaded` падал на
`MAPI.getData(...)`:

```
Uncaught TypeError: can't access property "getData", o is undefined
```

(`o` — это `MAPI` в минифицированном бандле.)

**Фикс:** `MAPI` запрашивается внутри `retrieveSearchData`
(`src/lib/search/client.js:6-11`) и `makeSearcher` (`client.js:22`); если API
нет, выводится понятный `console.error` вместо исключения. В шаблоне docs у
`search_client.js` тоже появился `defer`, чтобы порядок был API → поиск.
Страницы `site/src/{ru,en}/docs/search.md` дополнены разделом о порядке
загрузки и диагностике.
Проверено: полная сборка; в vm-симуляции загрузка раньше API не бросает,
а появление API до `DOMContentLoaded` даёт три вызова `getData`.
