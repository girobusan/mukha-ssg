# Сводная таблица багов

Все баги проверены запуском, кроме помеченных ⚠️ (вывод из чтения кода).
Подробности — в файлах по модулям. Нумерация сквозная внутри модуля, поэтому
номера идут не подряд: часть пунктов — не баги, а зафиксированные результаты
проверки (см. раздел «Проверено, не баг» в конце).

## ✅ Статус

Отметка ✅ в таблицах ниже означает, что баг **исправлен и проверен
запуском** в текущей ветке. Итого исправлено 24 пункта: D1–D5, D9, D13, F1, L1, L2, T1, T2, T8,
S1, P1, H1, C1, C2, C3, C4, J2, X4, X5, X10.

Дополнительно найден и исправлен **D13**: пустой `data.config.yaml` (или файл
из одних комментариев) ронял сборку — `yaml.load` возвращал `undefined`, а
код вызывал `confcontent.forEach`. Обнаружено при проверке D1.

Подробности по каждому — в файле модуля, раздел с тем же номером.

---

## 🔴 Ломает пользовательский сценарий

| # | Модуль | Баг | Файл |
|---|---|---|---|
| D1 ✅ | data | `aggregate` читает `input_col`, документация учит `col` → в агрегат приходит `undefined`, колонка заполняется нулями | [data.md](data.md#d1-aggregate-игнорирует-поле-col) |
| D2 ✅ | data | типа `average` нет (нужен `avg`), а `avg` сломан опечаткой `nums.legth` → всегда `null` | [data.md](data.md#d2-average--avg-и-опечатка-legth) |
| D3 ✅ | data | задача `number` — no-op: `r.replace()` без присваивания; вдобавок не возвращает таблицу | [data.md](data.md#d3-задача-number--no-op) |
| D4 ✅ | data | задача `unpivot` выбрасывает результат: возвращает новый массив, который никуда не записывается | [data.md](data.md#d4-unpivot-выбрасывает-результат) |
| D5 ✅ | data | пустая таблица (`csv` с одной строкой заголовков) роняет всю генерацию с exit 1 | [data.md](data.md#d5-пустая-таблица-роняет-генерацию) |
| F1 ✅ | feeds | `feed_length` не работает: `preprocess.js` проверяет только `rss_length` | [feeds.md](feeds.md#f1-feed_length-не-работает) |
| L1 ✅ | lister | `getByMeta`/`getAllByMeta`/`excludeByMeta` вызывают `.trim()` у значения → числовое метаданное роняет сборку | [lister.md](lister.md#l1-trim-у-нестроковых-метаданных) |
| L2 ✅ | lister | `getAllFiles` фильтрует по `startsWith(base)` → `/blog` захватывает `/blogging` | [lister.md](lister.md#l2-getallfiles-захватывает-соседние-каталоги) |
| T1 ✅ | templates | `_saveData` в контексте шаблона зовёт несуществующую `saveLocalData4JS` → `ReferenceError`, контент страницы исчезает | [templates.md](templates.md#t1-_savedata-падает-с-referenceerror) |
| T2 ✅ | templates | несуществующий компонент роняет рендер всего контента страницы, а не только компонента | [templates.md](templates.md#t2-отсутствующий-компонент-убивает-страницу) |
| S1 ✅ | search | `MAPI.relpath` — в API есть только `relPath` → ссылки в результатах поиска ломаются | [search.md](search.md#s1-relpath-вместо-relpath) |
| C1 ✅ | cli | `-n/--new` падал в собранном бандле: `readline-sync` искал `read.sh` рядом с бандлом | [cli.md](cli.md#c1--n-падал-в-собранном-бандле---исправлено) |

## 🟡 Работает, но не так, как ожидается / не как в документации

| # | Модуль | Баг | Файл |
|---|---|---|---|
| D6 | data | длины хешей: умолчание 22 символа (md5), `long: true` → 43 (sha-256); документированный `short` игнорируется | [data.md](data.md#d6-длины-хешей-и-флаг-short) |
| D7 ✅ | data | `idfy` не вызывал `tester`, таскал мёртвый `dictHandler`; `type` не был описан в русской доке | [data.md](data.md#d7-idfy-игнорировал-часть-параметров) |
| D8 | data | непоследовательный контракт мутаторов: часть возвращает новый массив, часть мутирует на месте, `number` не возвращает ничего | [data.md](data.md#d8-непоследовательный-контракт-мутаторов) |
| D9 ✅ | data | `.yml` не поддерживается, только `.yaml` | [data.md](data.md#d9-yml-не-поддерживается) |
| D10 ✅ | data | `set_ds` — директива, но попадала в `transform_tasks` и проходила через `runTransformTasks` как задача | [data.md](data.md#d10-наследование-dataset-и-set_ds) |
| D11 ✅ | data | флаг `rendered` нигде не ставился в `true` — защита от двойного рендера не работала | [data.md](data.md#d11-флаг-rendered-мёртв) |
| D12 | data | `save2js` регистрирует датасет под именем с точками; при записи точки превращаются в слэши — правило надо документировать | [data.md](data.md#d12-save2js-и-namespace) |
| D13 ✅ | data | пустой `data.config.yaml` ронял сборку: `yaml.load` → `undefined`, код звал `.forEach` | [data.md](data.md#d13-пустой-dataconfig-роняет-сборку) |
| P1 ✅ | preprocess | `parseDate`: `filter(Boolean)` выбрасывает нули, fallback-ветка разбирает дату неверно | [data.md](data.md#p1-parsedate-и-filterboolean) |
| C2 ✅ | cli | в документации CLI `-с` набрано **кириллицей**; `parseArgs` её не понимает | [cli.md](cli.md#c2-кириллическая-с-в-документации) |
| C3 ✅ | cli | порт молча подменялся на 4242, а занятый порт ронял процесс; умолчание не описано | [cli.md](cli.md#c3-порт-молчаливая-подмена-и-падение-на-занятом---исправлено) |
| C4 ✅ | cli | флаги `-C`, `-b`, `-L` не были задокументированы (и `-S` отсутствовал в `cli.yaml`) | [cli.md](cli.md#c4-недокументированные-флаги---исправлено-документация) |
| F2 | feeds | два имени одной сущности: `rss_length` (работает) и `feed_length` (описано, не работает) — надо решить, какое оставить | [feeds.md](feeds.md#f2-feed_length-vs-rss_length--какое-имя-оставить) |
| F3 | feeds | если оба ключа не заданы, `slice(0, undefined)` берёт **все** страницы в фид | [feeds.md](feeds.md#f3-rss_lengthfeed_length--или-а-не-по-умолчанию) |
| H1 ✅ | hooks | имена хуков матчатся регекспом `before.?w*`: `before-x.sh` и `afterwards.js` сработают, а лежащий в репо `afte_r_.sh` — никогда | [hooks.md](hooks.md#h1-имена-хуков-матчатся-регекспом) |
| H2 ✅ | hooks | на stdin `before` получал литерал `"Before hooks"`, `after` — путь выходной директории; теперь описано в документации | [hooks.md](hooks.md#h2-точное-содержимое-stdin) |
| H3 ✅ | hooks | `before` — один раз при старте; `after` в watch — только при выходе с `-o`, при пересборках не запускается | [hooks.md](hooks.md#h3-хуки-в-watch-режиме) |
| H4 | hooks | `execSync` со склеенной командой: пробел в имени файла хука ломает запуск | [hooks.md](hooks.md#h4-хуки-и-кириллицапробелы-в-путях) |
| J1 | js-api | в `window.Mukha` есть `relPath`/`absPath`/`relTo`/`retrieveLib`/`registerData`, которых нет в документации | [js-api.md](js-api.md#j1-состав-windowmukha) |
| J2 ✅ | js-api | `getLocalData` возвращает объект синхронно, а не Promise, как было написано в документации; второй параметр — namespace, а не путь | [js-api.md](js-api.md#j2-getlocaldata-синхронный) |
| J3 | js-api | `getData` асинхронный, при отсутствии данных отвергается **через 10 секунд**; namespace по умолчанию `datasets` | [js-api.md](js-api.md#j3-getdata-и-namespace-по-умолчанию) |
| J4 | js-api | данные больше 64 KiB только логируются и всё равно встраиваются в страницу | [js-api.md](js-api.md#j4-большие-инжекты--только-предупреждение) |
| J5 | js-api | `_rmc` — устаревший алиас `_pocb`, шумит в консоль | [js-api.md](js-api.md#j5-_rmc--устаревший-алиас) |
| K1 | components | props длиннее 300 символов сохраняются только при `js_api: true`; без него компонент рендерится, но не гидратируется | [components.md](components.md#k1-props-длиннее-300-символов-и-зависимость-от-js_api) |
| L3 | lister | `getAllFiles("/")` возвращает **все** файлы сайта, не только корневые; условие кеша мертво (`toLowerCase` без вызова) | [lister.md](lister.md#l3-getallfiles-возвращает-все-файлы) |
| L4 | lister | `tags()` фильтрует по неявному полю `tag`, которое ставит только `makeTags` | [lister.md](lister.md#l4-tags-фильтрует-по-несуществующему-полю) |
| L5 | lister | кеш `getByMeta`/`getAllByMeta` хранит `null` как «не найдено», но `null` falsy → кеш не работает, перебор каждый раз | [lister.md](lister.md#l5-getbymetagetallbymeta-кешируют-null-под-ключом-val) |
| S2 ✅ | search | `search_client.js` существует в двух различающихся сборках (`dist/` и `site/assets/`); теперь копируется в postbuild | [search.md](search.md#s2-search_clientjs--две-разные-сборки) |
| S3 | search | в бандл встроены только `ru` и `zh`; остальные 28 языков — вручную | [search.md](search.md#s3-языковые-файлы-три-встроенных-остальные--вручную) |
| S4 | search | `search_lang: ["en"]` и пустой массив ведут себя как отсутствие опции | [search.md](search.md#s4-search_lang-en-и-пустой-массив-ведут-себя-одинаково) |
| S5 | search | индекс исключает `virtual`, но включает физические страницы тегов | [search.md](search.md#s5-индекс-включает-virtual-страницы-нет--но-включает-теги) |
| S6 ✅ | search | `search_client.js` падал с `TypeError: ... "getData", o is undefined`: `MAPI` запоминался до выполнения API с `defer` | [search.md](search.md#s6-клиент-поиска-падал-до-загрузки-js-api) |
| T4 | templates | двойной `splitToPages`: в первом проходе — предупреждение, во втором — молча `() => {}` | [templates.md](templates.md#t4-splittopages-вызывается-дважды--только-предупреждение) |
| T5 | templates | «Orphaned html» срабатывает для всех страниц, сгенерированных из данных с `html:` | [templates.md](templates.md#t5-html-у-страниц-из-данных-и-orphaned-html) |
| T6 | templates | CSS компонентов и `mukha_page_data` вставляются только если шаблон кончается `</body></html>` | [templates.md](templates.md#t6-htmlhtml-инжекты-зависят-от-конца-документа) |
| T7 | templates | `postprocess` идёт до `injectPageData` — ссылки в JSON-данных не преобразуются | [templates.md](templates.md#t7-порядок-постобработки-и-умные-ссылки-внутри-компонентов) |
| T8 ✅ | templates | `util.unique` не поддерживал вложенные ключи (`"meta.year"`), в отличие от `groupBy` | [templates.md](templates.md#t8-utilunique-не-поддерживал-вложенные-ключи---исправлено) |
| W1 ✅ | watch + components | между пересборками не сбрасывались состояние модулей и кэш собранных файлов; теперь сброс на каждый прогон (в компонентах — [подробнее](components.md#накапливание-состояния-баг-w1-подробно--в-watchmd)) | [watch.md](watch.md#w1-состояние-накапливается-между-пересборками) |
| W2 ✅ | watch | `-o` + `-w`: `write()` не дожидался записи, а `inProcess === false` был сравнением; теперь пишет по SIGINT/SIGTERM, `SIGKILL` = потеря всего | [watch.md](watch.md#w2--o---w-запись-только-при-выходе) |
| W3 | watch | сервер слушает только loopback, снаружи недоступен (не описано) | [watch.md](watch.md#w3-сервер-слушает-127001) |

## 🔵 Косметика / внутренняя чистота

| # | Модуль | Что | Файл |
|---|---|---|---|
| X1 | tooling | `dist/mukha.js` устарел относительно `src/` — компоненты в нём ведут себя иначе | [tooling.md](tooling.md#x1-distmukhajs-устарел-относительно-src) |
| X2 | tooling | два файла `prebuild/js_api_client.js`, корневой устарел | [tooling.md](tooling.md#x2-два-файла-prebuildjs_api_clientjs) |
| X3 | tooling | `componentSingle` импортируется в `templates.js:5`, но не экспортируется из `components-njk.js` | [tooling.md](tooling.md#x3-мёртвый-импорт-componentsingle) |
| X4 ✅ | tooling | ~~`src/lib/features/index.js` — мёртвый модуль~~ — **исправлено**: модуль удалён | [tooling.md](tooling.md#x4-мёртвый-модуль-features) |
| X5 ✅ | tooling | ~~релизные `*.zip` лежали в корне~~ — **исправлено**: архив пишется в `releases/`, каталог в `.gitignore` | [tooling.md](tooling.md#x5-релизные-архивы-в-корне) |
| X6 | tooling | ~~`site/hooks/.env` содержит реальный Surge-токен~~ — **устранено**: артефакты Surge удалены, публикация на GitHub Pages | [tooling.md](tooling.md#x6-секрет-в-sitehooksenv--устранено) |
| X7 | tooling | `__tests__/util.test.mjs` — черновик, а не тест; автотестов у проекта нет | [tooling.md](tooling.md#x7-__tests__utiltestmjs--не-тест) |
| X8 | tooling | `docs/` в корне — заглушка «Docs are yet to be published soon» | [tooling.md](tooling.md#x8-docs-в-корне--заглушка) |
| X9 | components | `data-do-rehydrate="true"` ставится, но клиентом не читается | [components.md](components.md#x9-атрибут-data-do-rehydrate-не-используется) |

## Проверено, не баг

Результаты проверки, которые важно не перепроверять заново:

| # | Модуль | Что проверено | Файл |
|---|---|---|---|
| C6 | cli | склейка коротких флагов (`-wc`, `-wco static`) — **работает** | [cli.md](cli.md#c6-склейка-коротких-флагов--проверена-работает) |
| T3 | templates | `parseDate` fallback — дубль P1, см. [data.md](data.md#p1-parsedate-и-filterboolean) | [templates.md](templates.md#t3-parsedate--fallback-ломает-даты) |

Плюс в конце каждого файла есть раздел «Проверено и работает» с таблицей
механизмов, которые можно описывать в документации как рабочие.

## Что чинить в первую очередь

По соотношению «дешевизна / эффект»:

1. **D3, D4, F1** — однострочные фиксы, возвращают работу целым задачам.
2. **D1, D2** — `t.input_col || t.col` и `nums.length`; ломают самый
   документированный сценарий обработки данных.
3. **L1** — убрать `.trim()` или приводить к строке; иначе числовые `id` в
   метаданных (естественный выбор!) роняют сборку.
4. **S1** — `relpath` → `relPath` в двух файлах; поиск сейчас нерабочий.
5. **T2** — изолировать ошибку компонента, чтобы страница выживала.
6. **D5** — не падать на пустой таблице.

**C2, F2, H1, H2, J1, D6, D9** — это скорее расхождения
документации с кодом, чем баги: дешевле исправить документацию.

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
- `feed_length` не работает — нужен `rss_length`. ✅ проверено
- `.yml` не поддерживается, только `.yaml`. ✅ проверено
- `tsv` и `dsv` поддерживаются, хотя не документированы. ✅ проверено
