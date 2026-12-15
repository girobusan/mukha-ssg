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

## Сборка: как это устроено

Для справки, чтобы не разбираться заново.

```
npm run prebuild        # JS API client + dist/search-lib.js (см. searcher.config.js)
npm run build           # webpack --mode production → dist/mukha.js, dist/latid2mukha.js, dist/search_client.js
npx webpack --mode development  # то же, но в test/ и с sourcemap
npm run dist            # чистит dist/, пересобирает и пакует в releases/mukha.<version>.dist.zip
```

`npm run build` по lifecycle npm сам вызывает `prebuild` и `postbuild`.
`postbuild` делает chmod бинарников, копирует `LICENSE.txt` в `dist/`,
копирует `dist/search-lib.js` в `site/components/search.js` — этот компонент
использует сайт документации, — и пишет `dist/README.md`: описание каждого
файла, который попадёт в архив (список берётся из `dist/`; `latid2mukha.js`
исключён — см. `scripts/dist-excluded.mjs`). `dist/search_client.js`
по-прежнему собирается для пользователей, но docs его больше не подключает.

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

---

## Исправлено

Исправленные и проверенные пункты перенесены сюда из списка багов.

### X2. Два файла `prebuild/js_api_client.js`

**Приоритет:** 🔵 | **Проверено:** ✅

**✅ Исправлено:** `prebuild.config.js` теперь всегда пишет в
`src/lib/js_api/prebuild` (строка 61); корневой `prebuild/` в рабочей копии
отсутствует.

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

### X4. Мёртвый модуль `features`

**Приоритет:** 🔵 | **Проверено:** ✅ | **✅ ИСПРАВЛЕНО (14.12.2026)**

`src/lib/features/index.js` — 19 строк, экспортировал `initFeatures` и
`runFeature`; `runFeature` содержал пустой `try`/`catch` и ничего не делал.
Нигде не импортировался (проверено grep по `src/`) — заброшенный задел под
«фичи» (аналог вставок).

**Сделано:** модуль и каталог `src/lib/features/` удалены; ссылок в `src/` не
осталось. Сборка `npm run build` проходит.

---

### X5. Релизные архивы в корне

**Приоритет:** 🔵 | **Проверено:** ✅ | **✅ ИСПРАВЛЕНО (13.12.2026)**

В корне рабочей копии лежали 12 файлов `mukha.*.dist.zip` (0.1.0b … 0.2.0),
суммарно ~5 МБ. Они **не закоммичены** — `*.zip` в `.gitignore`,
`git ls-files "*.zip"` пуст, — но засоряли корень и попадали во все
`ls`/`find`/архивы каталога.

Старый `scripts/makedist.mjs` клал архив уровнем выше `dist/`:

```js
execSync("zip -r " + "../" + filename + " " + files.join(" "), { cwd: "dist" });
```

**Сделано:** скрипт пишет архив в `releases/mukha.<version>.dist.zip`;
каталог создаётся при необходимости и целиком в `.gitignore` (`releases/`).
Существующие архивы перенесены в `releases/`. Проверено `npm run dist`:
архив создан в `releases/`, `unzip -t` без ошибок, в корне `*.zip` не
осталось.

---

### X6. Секрет в `site/hooks/.env` — **устранено**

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

### X8. `docs/` в корне — заглушка

**Приоритет:** 🔵 | **Проверено:** ✅

**✅ Исправлено:** `docs/` — собираемый артефакт (в `.gitignore`), его
публикует CI; заглушки в корне больше нет.

```
docs/index.md:
# Mukha docs
Docs are yet to be published soon :)
```

При этом настоящая документация живёт в `site/`. `docs/` — вероятно,
артефакт GitHub Pages. Стоит либо направить её на собранный сайт, либо удалить,
чтобы не путать.

---

### X10. `scripts/makedist.mjs` падал на очистке `dist/`

**Приоритет:** 🔵 | **Проверено:** ✅ | **✅ ИСПРАВЛЕНО (13.12.2026)**

Три ошибки в одной цепочке:

1. `execSync("rm dist/*")` — при пустом `dist/` глоб не раскрывается, `rm`
   получает литерал `dist/*` и падает с exit 1:
   `rm: невозможно удалить 'dist/*': Нет такого файла или каталога`.
   На Windows `rm` вообще нет.
2. Список файлов для архива собирался **до** очистки и сборки, то есть из
   старого `dist/`. На чистой копии список пуст и `zip` падает, а на грязной
   в архив попадают файлы, которых после пересборки уже нет.
3. `zip` дописывал в существующий архив: записи, которых больше нет в
   `dist/`, оставались. Поэтому в `mukha.0.2.0.dist.zip` лежал старый
   `search_lib.js` (через подчёркивание, сборка от 15.09) рядом с новым
   `search-lib.js`.

**Сделано:** `dist/` чистится через `fs.rmSync` (пустой каталог — не ошибка,
`rm` не нужен); сборка идёт второй; список файлов собирается **после**
сборки; архив пишется во временный файл и заменяет старый, а не дополняет
его. Отсутствие `zip` проверяется до сборки. Проверено двумя запусками:
пустой `dist/` → сборка → 7 файлов в архиве (включая сгенерированный
`README.md`), `unzip -t` без ошибок, `latid2mukha.js` не входит, `mukha.js`
сохраняет права `755`; при отсутствии `zip` в `PATH` скрипт выходит с
понятной ошибкой и не трогает архив.
