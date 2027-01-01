# Баги: `src/lib/components/*`, `src/lib/js_api/frontend/components-fns.js`

> **Исторический аудит.** Актуальные задачи и статусы — в Beads
> (`bd ready`, `bd list`, `bd show`). Старые ID и задачи Beads — в
> [00-index.md](00-index.md).

Самый большой недокументированный модуль. Ниже — то, что проверено запуском и
мешает описывать поведение как «работающее по документации» (документации нет
вообще, см. [../docs/](../docs/)).

Тестовый стенд:

```
site/components/hello.js      ← модуль с require("./hello.css")
site/components/box.js        ← компонент с {% componentWrap %}
site/components/stat.js       ← require("do-not-hydrate")
site/src/index.md             ← {% component "Hello" , name="World" %}
site.yaml: js_api: true
```

---

## K1. Props длиннее 300 символов и зависимость от `js_api`

**Приоритет:** 🟡 | **Проверено:** ✅

`components/index.js:203-217`:

```js
if (props && Object.keys(props).length > 0) {
  props_to_save = stringify2JSON(props);
  if (props_to_save.length < 300) {
    props_map.set("data-props-encoded", encodeURI(props_to_save));
  } else {
    props_id = longHash(props_to_save);
    props_map.set("data-props-id", props_id);
    saveGlobalData4JS("components/props", props_id, props);
  }
}
```

Проблема: `saveGlobalData4JS` складывает данные в память (`js_api/index.js:80`),
а файлы пишутся только из `saveJSAPIfiles`, который вызывается **только при
`config.js_api`** (`core.js:211-214`).

Проверка: компонент с `payload` в 400 символов и `js_api: false` даёт

```html
<div class="Mukha_hydration_required Big_root"
     data-component-name="Big" data-component-id="1"
     data-do-rehydrate="true"
     data-props-id="VbTjQasd1wx3RTpqVp5ihMY7syAnxgiIIpzLdfV8WoT">
  <p>len=400</p>
</div>
```

Статический рендер **правильный**, но `data-props-id` указывает на файл
`/_js/data/global/components/props/<id>.js`, которого нет — каталог `_js` не
создаётся вовсе. При включении гидратации props потеряются (компонент отрисуется
с дефолтными значениями).

Это надо явно описать: **компоненты и `js_api` — не независимые опции**, при
выключенном API компоненты работают только как статические, и то лишь если
props короткие.

Разумное поведение — предупреждение при `js_api: false` и наличие компонентов.

---

## X9. Атрибут `data-do-rehydrate` не используется

**Приоритет:** 🔵 | **Проверено:** ⚠️ по коду

`components/index.js:206` ставит `["data-do-rehydrate", true]`, но клиент
(`js_api/frontend/components-fns.js:95-107`) читает только
`data-component-name`, `data-component-id`, `data-props-encoded`,
`data-props-id`. Атрибут ни на что не влияет — статические компоненты
отличаются отсутствием **обёртки**, а не значением атрибута.

Либо убрать, либо использовать как флаг в CSS/отладке.

---

## Что ещё важно знать (не баги, а контракты)

Это не дефекты, но именно они должны попасть в документацию модуля. Полное
описание API — в будущей странице документации; здесь коротко, чтобы не
потерять.

### Подмножество CommonJS

Это не полноценные CJS-модули, а подмножество. `components-util.js:5-7` парсит
модуль через `acorn` с `sourceType: "script"`, а исполнение идёт через
`vm.runInContext` (`components/index.js:431`). Доступны `require()`,
`module.exports` и `console`; `exports`, `__filename`, `__dirname`,
`module.filename`, `require.resolve` — нет. ✅ проверено (компонент с
`__filename`/`__dirname` видит `undefined`).

ESM-синтаксис падает ещё на этапе разбора зависимостей:

```
'import' and 'export' may appear only with 'sourceType: module' (1:0)
```

Генерация обрывается (exit 1). ✅ проверено.

`require()` работает и на верхнем уровне, и внутри функций. ✅ проверено
компонентом, который вызывает `require("htm/preact")` и `require("./dep.js")`
внутри функции. Ограничение другое: `findRequires` обходит AST и собирает
только вызовы с **литеральным** аргументом, поэтому `require(someVariable)` не
попадёт в граф зависимостей.

Относительные пути (`./dep.js`, `../dep.js`, подкаталоги) работают и на
сервере, и на клиенте (`resolveModule` в `components/index.js:87-96` и
`components-fns.js:33-41`). Пути разрешаются внутри `components/`; выйти за
пределы папки нельзя.

### Песочница

В контексте есть `require`, `mrequire`, `console`, `module`. Проверка
пробным компонентом:

| глобал | доступен |
|---|---|
| `JSON` | ✅ object |
| `Promise` | ✅ function |
| `globalThis` | ✅ object |
| `window` | ❌ |
| `process` | ❌ |
| `setTimeout` | ❌ |
| `fetch` | ❌ |

Отсюда следствие: **асинхронные эффекты и таймеры в компонентах недоступны**,
`useEffect` на клиенте работает, но серверный рендер не может ничего
подождать.

### CSS

`require("./x.css")` привязывает стили к странице; вставка — через `injectCSS`
(`components/index.js:267`), который использует `util.injectHead`
(`util/html.js:170`). Ссылка вставляется перед последним `</head>`, иначе —
как данные страницы: перед `</body>`, иначе перед `</html>`, иначе в конец
документа; окончание шаблона не важно.

Проверка: шаблон `{{ html }}` без закрывающих тегов → `<link
rel="stylesheet">` появляется; на `test/site` ссылки стоят в `<head>` после
стилей шаблона. ✅ проверено (15.12.2026; перенос в head — 01.01.2027)

### Дубли имён

Два модуля, экспортирующие `Hello`: предупреждение

```
❗comps: Globally duplicated name: Hello
❗comps: This function can not be used as a component.
```

но фактически компонент работает — побеждает загруженный позже (`lookup`
перезаписывается в `src/lib/components/index.js:460-465`). Сообщение вводит в заблуждение.

---

## Исправлено

Исправленные и проверенные пункты перенесены сюда из списка багов.

### Накапливание состояния (баг W1, подробно — в watch.md)

**Приоритет:** 🟡 | **Проверено:** ✅ | **✅ ИСПРАВЛЕНО (12.12.2026)**

Полное описание — в [watch.md](watch.md#w1-состояние-накапливается-между-пересборками).

Компонентная часть: `resetComponentsState()`
(`components/index.js:284-295`) очищает `loaded`, `assets`, `lookup`,
`rehydrationCache`, `cssToInject` и `componentIDs`. Вызывается в начале
`initComponents` **до** проверки на пустой список, поэтому удаление всего
каталога `components/` тоже сбрасывает старые модули.

`data-component-id` снова начинается с `1` на каждом прогоне; вместе с ним
сбрасывается `localPageData`, так что HTML и namespace
`components.c<id>` остаются согласованными.
