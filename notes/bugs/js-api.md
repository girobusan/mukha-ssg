# Баги: `src/lib/js_api/*`

## J1. Состав `window.Mukha`

**Приоритет:** 🟡 | **Проверено:** ⚠️ по коду + чтение собранного клиента

Документация
([js_api.md](../../site/src/ru/docs/js_api.md)) генерирует список методов из
`site/data/api/jsapi.yaml`, где перечислено 6 сущностей. Фактически в
`src/lib/js_api/client.js:96-120` объект содержит:

| поле | в документации | примечание |
|---|---|---|
| `permalink` | ✅ | |
| `registerData` | ❌ | внутренняя, но публично доступна |
| `relPath(from, to?)` | ❌ | **главная** функция относительных ссылок |
| `absPath(from, to?)` | ❌ | обратная к `relPath` |
| `relTo(to)` | ✅ | |
| `attachScript(url)` | ✅ (`attachScript`) | |
| `getLocalData(name, ns?)` | ✅ | см. J2 |
| `getData(name, ns?)` | ✅ | |
| `retrieveLib(path)` | ❌ | загрузка модулей компонентов |
| `_rmc` | ❌ | устаревший алиас, шлёт `console.warn` |
| `_pocb` | ❌ | регистрация «пакетов» |
| `require` | ❌ | `webRequire` |

`relPath` отсутствует в документации, но именно его использует всякий код,
которому нужна ссылка. В тестовом компоненте `test/site/components/local_data_test/LocalData.js`
он используется:

```js
window._M.relPath(t.permalink)
```

**Отдельно:** `Mukha.relpath` (строчными) **не существует** — см. [search.md](search.md#s1-relpath-вместо-relpath).
Создаётся впечатление, что где-то в промежутке функция была переименована, и
кто-то не обновил вызовы.

---

## J2. `getLocalData` синхронный

**Приоритет:** 🟡 | **Проверено:** ✅

Документация ([data2js.md](../../site/src/ru/docs/data2js.md)):

```js
window.Mukha.getLocalData("myData")
.then(d=>...ваш код...)
```

Фактически (`client.js:106-114`) функция возвращает **значение напрямую**, а не
Promise:

```js
getLocalData: function (name, ns) {
  return getPageData(name, ns);      // → readObj(...) или null
}
```

Проверка: в `components-fns.js:209` вызов используется как синхронный:

```js
sys.data.getLocal = (name, ns) => window._M.getLocalData(name, dp);
```

→ `.then()` на результате даст `TypeError: ....then is not a function`.

Кроме того, имя аргумента в документации — `dataset`, в коде — `name`. Мелочь,
но при описании важно.

**Третий нюанс:** данные доступны только если страница содержит
`<script id="mukha_page_data">`, то есть `saveData`/данные компонента
действительно сохранялись. Иначе `pageData === null` и функция вернёт `null`.

---

## J3. `getData` и namespace по умолчанию

**Приоритет:** 🔵 | **Проверено:** ✅

```js
// src/lib/js_api/client.js:110-113
getData: function (name, ns) {
  let nspace = ns ? ns : "datasets";
  return getData(name, nspace);
}
```

Работает, но:

- `getData` возвращает **Promise** (в отличие от `getLocalData`) — асимметрия,
  которую надо явно описать;
- если данные не были сохранены через `save2js`, обещание отвергнется по
  таймауту (10 секунд, `createPromisingLoader(myLocation, 10000)`), а не сразу.

Второй пункт стоит задокументировать: «ошибка загрузки проявится через 10
секунд».

---

## J4. Большие инжекты — только предупреждение

**Приоритет:** 🔵 | **Проверено:** ⚠️ по коду

```js
// src/lib/js_api/index.js:117-124
const dataSize = Math.round(new Blob([datastr]).size / 102.4) / 10;
if (dataSize > 64) {
  log.warn("Big inject:", +dataSize, "KiB", "in", url);
```

Данные больше 64 KiB всё равно встраиваются в страницу как `<script
type="application/json">`. Для страницы, сгенерированной из большой таблицы
(`{{ saveData("all", datasets.big) }}`), HTML может вырасти до мегабайт.

Лучше либо предупредить пользователя в документации («не сохраняйте большие
таблицы на странице, используйте `save2js`»), либо реализовать вынос в отдельный
файл (механизм для этого уже есть — `packLocalData`, закомментирован в
`index.js:147-153`).

---

## J5. `_rmc` — устаревший алиас

**Приоритет:** 🔵 | **Проверено:** ⚠️ по коду

```js
_rmc: (...args) => {
  console.warn("_rmc must be changed to _pocb since september!");
  _pocb(...args);
}
```

Работает, шумит в консоль. При документировании внутреннего API компонентов
упоминать не нужно, но знать, что при виде `_rmc` в старом коде — это оно.

---

## Что проверено и работает

| механизм | статус |
|---|---|
| `{{ jsapi }}` в шаблоне → тег `<script data-location=...>` | ✅ |
| Загрузка глобальных датасетов (`getData`) | ✅ |
| Компактизация таблиц при сохранении | ✅ |
| Инжект `mukha_page_data` в страницу | ✅ |
| Относительные пути при любой вложенности сайта | ✅ |
