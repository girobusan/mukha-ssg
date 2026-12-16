# Правки каркаса документации

Это правки в «механике» сайта документации: оглавление, id для умных ссылок,
битые ссылки, отсутствующие файлы. В отличие от текстов
([03-content.md](03-content.md)), здесь всё проверяемо: собрал — либо пункт
меню на месте, либо нет.

## 1. `contents.yaml`: битые пункты

[site/data/contents.yaml](../../site/data/contents.yaml) — единый список для обоих
языков. Оглавление документации генерируется в
[src/ru/docs/index.md](../../site/src/ru/docs/index.md) и
[src/en/docs/index.md](../../site/src/en/docs/index.md), которые для каждой записи
делают `list.getByPath("/<lang>/docs/" + P)` и рисуют серым, если не нашли.

### 1.1. `data_in_template.md` не существует ни в одном языке

```
contents.yaml:41    - data_in_template.md
```

Проверка:

```
ru listed: 28, have: 28, missing: data_in_template.md
en listed: 28, have: 19, missing: 11 (включая data_in_template.md)
```

Варианты:

- **A.** Создать страницу — в группе «Данные» явно не хватает страницы про
  использование данных в шаблонах (сейчас это размазано по `data_basic.md` и
  `to_table.md`).
- **B.** Удалить строку из `contents.yaml`.

Рекомендую **A**: тема нужна, и пустое место в оглавлении — хороший маркер.

### 1.2. EN: 7 страниц из оглавления — ✅ СДЕЛАНО

| # | строка `contents.yaml` | файл | есть RU |
|---|---|---|---|
| 1 | 20 | `inserts.md` | ✅ |
| 2 | 29 | `file_obj.md` | ✅ |
| 3 | 31 | `pagination.md` | ✅ |
| 4 | 32 | `to_table.md` | ✅ |
| 5 | 46 | `data_basic.md` | ✅ |
| 6 | 48 | `data_config.md` | ✅ |
| 7 | 50 | `data2js.md` | ✅ |

Плюс `data_in_template.md` (пункт 1.1).

Переводы сделаны по RU-версии. Часть страниц почти не содержит текста и
генерируется из данных (`lister.md`, `js_api.md`), но большинство —
обычный markdown. Общий для обоих языков пробел — `data_in_template.md`
(пункт 1.1).

### 1.3. EN: `to_table_flt.md` переименован — ✅ СДЕЛАНО

```
site/src/en/docs/to_table_flt.md      ← существует
contents.yaml:32    - to_table.md     ← ожидается другое имя
```

Два варианта:

- **A.** Переименовать файл `to_table_flt.md` → `to_table.md` (совпадает с RU).
- **B.** Поменять имя в `contents.yaml` только для EN — невозможно, список
  общий.

Значит, **вариант A**. Это же уберёт расхождение в именах между языками.
Заодно: `doc: to_table_flt_en` внутри файла менять не нужно — id от имени файла
не зависит.

✅ Сделано: файл переименован в `to_table.md`, содержимое переписано по
RU-версии, `doc: to_table_flt_en` сохранён.

---

## 2. Добавить группу «Компоненты»

Новая группа в `contents.yaml` — между «Шаблоны» (строка 22-32) и «Данные»
(34-43), потому что компоненты — про шаблоны и preact, но с зависимостью от
JS API.

```yaml
- title:
    ru: "Компоненты"
    en: "Components"
  pages:
    - components_intro.md
    - components_writing.md
    - components_system.md
```

Описание страниц — в [03-content.md](03-content.md#компоненты). Понадобится
создать 6 файлов (3 × 2 языка).

**Почему три, а не одна:** материал делится на три разных вопроса —
«что это и зачем» (для читателя), «как написать» (для разработчика компонента)
и «что доступно внутри» (справочник API `mukha-system`). Одна страница выйдет
на 400+ строк и будет неудобна.

---

## 3. `site_dir.md`: добавить `components/`

В [site/src/ru/docs/site_dir.md](../../site/src/ru/docs/site_dir.md) и
[en-версии](../../site/src/en/docs/site_dir.md) в mermaid-диаграмме и в тексте есть
все каталоги, кроме `components/`:

```
config/  data/  src/  assets/  hooks/
                        ↑ components/ отсутствует
```

Хотя `core.js:144-150` его читает, а в `test/site/components/` лежит набор
примеров. Добавить в обе версии:

- узел в mermaid-диаграмму,
- короткий раздел `## site/components/` со ссылкой на новую
  `components_intro.md`.

---

## 4. Умные ссылки: неиспользуемые `doc:`-id

Проверка: 11 объявленных `doc:`-id нигде не используются как `/+doc:`.

| id | файл |
|---|---|
| `cli_ru` / `cli_en` | `docs/cli.md` |
| `install_ru` / `install_en` | `docs/install.md` |
| `watch_mode_ru` / `watch_mode_en` | `docs/watch_mode.md` |
| `templating_ru` | `docs/templating.md` |
| `template_vars_ru` | `docs/template_vars.md` |
| `pagination_ru` | `docs/pagination.md` |
| `data_config_example_ru` | `docs/data_config.md` |
| `data_conf_short_ru` | `docs/data_config_short_syntax.md` |

Это не ошибка — id проставляются «на будущее», чтобы на страницу можно было
сослаться, не зная её пути. Но половина нигде не задействована, и при
переименовании файла никто не заметит, что id «протух».

**Два варианта:**

- **A.** Оставить как есть. Дёшево, но id будут расходиться.
- **B.** Использовать их там, где сейчас обычные ссылки на файлы. Например,
  из `intro.md` и `search.md` можно ссылаться на `/ +doc:cli_ru` вместо
  описания вручную.

Рекомендую **B** там, где ссылка уже есть в тексте — это проверит механизм и
уменьшит связанность с именами файлов.

**Важно:** механизм `/+`-ссылок работает (`postprocess.js`), проверено. Но
если `doc:`-id нет ни у одной страницы, ссылка не резолвится и остаётся
как есть — без предупреждения в логе. Стоит добавить в `postprocess.js`
предупреждение для неразрешённых `/+`-ссылок, чтобы такие ошибки были видны
при сборке. Сейчас единственная «битая» ссылка — учебная `/+id:1001` внутри
`links.md`, так и задумано.

---

## 5. `docs/index.md` в корне

```
docs/index.md:
# Mukha docs
Docs are yet to be published soon :)
```

Настоящая документация — в `site/`. Файл либо артефакт GitHub Pages, либо
забытая заглушка. Решить: направить на собранный сайт или удалить.

---

## 6. Проверка после правок

Собрать и убедиться, что в оглавлении нет серых пунктов:

```bash
npx webpack --mode development          # свежий бандл → test/mukha.js
node test/mukha.js -i site -o /tmp/docsbuild -S -l info

# серые пункты (не найденные страницы) рисуются с color: silver
grep -c 'color: silver' /tmp/docsbuild/ru/docs/index.html
grep -c 'color: silver' /tmp/docsbuild/en/docs/index.html
```

Ожидаемо: `0` и `0`. Пока открыт `data_in_template.md` (пункт 1.1), в обоих
языках по одному серому пункту.

Дополнительно — битые `/+`-ссылки в готовом HTML:

```bash
grep -rhoE 'href="/\+[^"]*"' /tmp/docsbuild --include=*.html
```

Ожидаемо: пусто (сейчас тоже пусто, потому что механизм резолвит, а не
оставляет — проверять стоит после добавления новых ссылок).

**Напоминание:** собирать нужно свежим бандлом, а не `dist/mukha.js` — он
устарел (см. [bugs/tooling.md](../bugs/tooling.md#x1-distmukhajs-устарел-относительно-src)).
