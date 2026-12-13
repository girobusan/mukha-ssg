# Баги: сборка, `dist/`, репозиторий

## X1. `dist/mukha.js` устарел относительно `src/`

**Приоритет:** 🔵 (но мешает проверке документации) | **Проверено:** ✅

| файл | mtime |
|---|---|
| `dist/mukha.js` | 18.09.2026 |
| `dist/search_client.js` | 15.09.2026 |
| `src/lib/components/index.js` | 26.09.2026 |
| `src/lib/templates.js` | 25.09.2026 |

`dist/` в `.gitignore`, поэтому в репозитории только локальная сборка — и она
опережает исходники на 8–11 дней.

**Функциональные расхождения** (проверено grep по собранным файлам):

| возможность | `dist/mukha.js` | свежая сборка |
|---|---|---|
| `gatherDeps` (CSS компонентов) | ❌ нет | ✅ |
| `cssToInject` | ❌ нет | ✅ |
| `<link rel="stylesheet">` из компонентов | ❌ | ✅ |
| `mukha-system.context` | ❌ нет (`sys.page`) | ✅ |
| `data-props-*` | ✅ | ✅ |

Практический вывод: если документировать компоненты по поведению
`dist/mukha.js`, документация будет **неверной**. Все примеры проверять только
на свежей сборке:

```bash
npx webpack --mode development   # → test/mukha.js
node test/mukha.js -i site -o /tmp/out -S
```

`npm run build` пишет в `dist/` (production), `npx webpack --mode development`
— в `test/` (см. `webpack.config.js:74`).

---

## X2. Два файла `prebuild/js_api_client.js`

**Приоритет:** 🔵 | **Проверено:** ✅

```
prebuild/js_api_client.js            24779 байт (02.09)
src/lib/js_api/prebuild/js_api_client.js  28043 байт (27.09)
```

Актуален второй: его импортирует `js_api/index.js:7`
(`require("./prebuild/js_api_client.js?raw")`). Корневой `prebuild/` —
остаток от старой схемы сборки (в `prebuild.config.js:60` видно
закомментированную строку `let builddir = argv.mode == "production" ? "prebuild" : ""`).

Оба каталога не попадают в git: `prebuild/` в `.gitignore:10`. То есть
корневой `prebuild/` — просто мусор в рабочей копии.

---

## X3. Мёртвый импорт `componentSingle`

**Приоритет:** 🔵 | **Проверено:** ✅

```js
// src/lib/templates.js:5
import { componentTag, componentSingle } from "./components/components-njk";
```

`components-njk.js` экспортирует только `componentTag` (строка 8). Вебпак
молча создаёт `undefined`; `componentSingle` нигде не используется. При
переходе на строгий ESM-резолв это станет ошибкой сборки.

---

## X4. Мёртвый модуль `features`

**Приоритет:** 🔵 | **Проверено:** ✅

`src/lib/features/index.js` — 19 строк, экспортирует `initFeatures` и
`runFeature`; `runFeature` содержит пустой `try`/`catch` и ничего не делает.
Нигде не импортируется (проверено grep по `src/`).

Похоже на заброшенный задел под «фичи» (аналог вставок). Стоит либо удалить,
либо оформить как план в документации для разработчиков.

---

## X5. Релизные архивы в корне

**Приоритет:** 🔵 | **Проверено:** ✅

В корне рабочей копии лежат 11 файлов `mukha.*.dist.zip` (0.1.0b … 0.1.11),
суммарно ~5 МБ. Они **не закоммичены** — `*.zip` в `.gitignore`
(`.gitignore:20`), `git ls-files "*.zip"` пуст. То есть это локальные
артефакты, которые просто не убраны с диска.

`scripts/makedist.mjs:13` кладёт архив уровнем выше `dist/`, то есть в корень:

```js
execSync("zip -r " + "../" + filename + " " + files.join(" "), { cwd: "dist" });
```

Работает, но засоряет корень. Лучше писать в `releases/` (и добавить в
`.gitignore`) — сейчас архивы мешают навигации по репозиторию и попадают во
все `ls`/`find`/архивы каталога.

---

## X6. Секрет в `site/hooks/.env` — **устранено**

**Приоритет:** 🔵 | **Проверено:** ✅

В рабочей копии лежал `site/hooks/.env` с логином и токеном Surge открытым
текстом. Файл в `.gitignore` (`.gitignore:5` — `.env`) и **никогда не
коммитился** (проверено `git log --all -- site/hooks/.env` → пусто), но
читался любым, кто получил бы доступ к машине или к архиву каталога.

Вместе с ним в репозитории был хук деплоя `site/hooks/afte_r_.sh`, который
этот `.env` подхватывал. Хук не срабатывал никогда из-за ошибки в матчинге
имён (см. [hooks.md H1](hooks.md#h1-имена-хуков-матчатся-регекспом)) — то
есть деплой на Surge и так был мёртвым.

**Сделано:** `.env`, `afte_r_.sh` и `site/assets/CNAME_`
(`https://mukha.surge.sh`) удалены; публикация переехала на GitHub Pages
через [`.github/workflows/docs.yml`](../../.github/workflows/docs.yml).
Сам токен в этой заметке больше не приводится.

**Осталось за вами:** отозвать токен в Surge, если он ещё активен, — он
успел полежать на диске в открытом виде.

---

## X7. `__tests__/util.test.mjs` — не тест

**Приоритет:** 🔵 | **Проверено:** ✅

Файл содержит копию `stripHTML` и `console.log` — это черновик, а не тест.
`package.json` содержит `"test": "console.log('No tests')"` — тестов нет
вообще.

При этом `test/` — это не тесты, а **рабочая площадка** (сайт с компонентами,
разные фикстуры, собранные бандлы). Каталог в `.gitignore`.

Не предлагаю писать тесты сейчас, но стоит зафиксировать: **у проекта нет
автотестов**, поэтому любые правки в `data_transform.js` и `postprocess.js`
проверяются вручную.

---

## X8. `docs/` в корне — заглушка

**Приоритет:** 🔵 | **Проверено:** ✅

```
docs/index.md:
# Mukha docs
Docs are yet to be published soon :)
```

При этом настоящая документация живёт в `site/`. `docs/` — вероятно,
артефакт GitHub Pages. Стоит либо направить её на собранный сайт, либо удалить,
чтобы не путать.

---

## Сборка: как это устроено

Для справки, чтобы не разбираться заново.

```
npm run prebuild        # JS API client + dist/search-lib.js (см. searcher.config.js)
npm run build           # webpack --mode production → dist/mukha.js, dist/latid2mukha.js, dist/search_client.js
npx webpack --mode development  # то же, но в test/ и с sourcemap
npm run dist            # пакует dist/ в mukha.<version>.dist.zip
```

`npm run build` по lifecycle npm сам вызывает `prebuild` и `postbuild`.
`postbuild` делает chmod бинарников, копирует `LICENSE.txt` в `dist/` и
копирует `dist/search-lib.js` в `site/components/search.js` — этот компонент
использует сайт документации. `dist/search_client.js` по-прежнему собирается
для пользователей, но docs его больше не подключает.

Три конфигурации вебпака:

- `webpack.config.js` — node-часть (`cli.js` → `mukha.js`) и browser-часть
  (`search/client.js` → `search_client.js`).
- `prebuild.config.js` — собирает клиент JS API в
  `src/lib/js_api/prebuild/js_api_client.js`, который потом **встраивается
  как строка** в серверный бандл (`require("...?raw")`).
- `searcher.config.js` — собирает `src/lib/search/client.lib.js` в
  `dist/search-lib.js`: компоненты `SearchInput`/`SearchResults` и сервис
  `createSearcher` одним CJS-модулем.

Отсюда правило: **правка `src/lib/js_api/client.js` требует `npm run prebuild`
и затем `npm run build`** — иначе клиент останется старым. Это неочевидно и
не описано нигде, кроме этого файла.
