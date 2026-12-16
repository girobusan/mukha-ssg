---
title: Переменные шаблона
doc: template_vars_ru
tags: шаблоны
---

При рендере каждой страницы в шаблон передаётся набор переменных. Здесь —
полный список. Всё, что описано ниже, доступно в любом шаблоне темы и в
контенте страницы.

## page

Текущая [страница](/+doc:page_obj_ru). Самый используемый объект: из него
берут заголовок, метаданные, путь и списки.

{% raw %}
```jinja
<h1>{{ page.meta.title }}</h1>
<time>{{ page.meta.date }}</time>
{% if page.meta.excerpt %}<p>{{ page.meta.excerpt }}</p>{% endif %}
```
{% endraw %}

Поля: `meta`, `file`, `permalink`, `content`, `html`, `index`, `virtual`,
`list`, а у многостраничных — `page_count`, `page_number`, `page_links`,
`list_page`. Подробности — в [объекте page](/+doc:page_obj_ru).

## meta

Сокращение для `page.meta`. Удобно, когда метаданные нужны часто:

{% raw %}
```jinja
<title>{{ meta.title }} — {{ config.title }}</title>
```
{% endraw %}

## config

Содержимое [конфигурационного файла сайта](/+doc:config_file_ru)
`site/config/site.yaml`, как есть. Через него получают название сайта, девиз,
адрес, настройки лент:

{% raw %}
```jinja
<title>{{ meta.title }} :: {{ config.title }}</title>
{% if config.motto %}<footer>{{ config.motto }}</footer>{% endif %}
```
{% endraw %}

## path

Путь текущей страницы на сайте, то же, что `page.file.path`
(`/docs/intro.html`). Удобен для сравнений:

{% raw %}
```jinja
{% if path == "/index.html" %}…{% endif %}
{% if path.startsWith("/ru/") %}…{% endif %}
```
{% endraw %}

## page vs file

Обе переменные указывают на одну и ту же страницу. **`page` — правильное
имя**, `file` оставлено для совместимости со старыми темами и может
исчезнуть. В новом шаблоне используйте `page`.

## list

Объект со **всеми** страницами сайта и методами поиска по ним — см.
[объект lister](/+doc:lister_ru). Обычно через него строят меню и списки:

{% raw %}
```jinja
{# все файлы в подразделе #}
{% for item in list.getNearFiles(page.file.path) %}
  <a href="{{ item.file.path }}">{{ item.meta.title }}</a>
{% endfor %}

{# навигация по разделам первого уровня #}
{% for item in list.getNearDirs("/index.html") %}
  <a href="{{ item.file.path }}">{{ item.meta.title }}</a>
{% endfor %}
```
{% endraw %}

## datasets

Глобальные данные из [директории `data`](/ru/docs/data_basic.html). Имя датасета —
имя файла без расширения, подкаталоги становятся вложенными объектами:

{% raw %}
```jinja
{{ datasets.examples.movies | to_table }}
{{ datasets.my_table.length }}
```
{% endraw %}

## data

Объект с полем `datasets` (то же, что выше) и служебными методами
генератора. Для вывода данных обычно достаточно `datasets`; `data.datasets`
— эквивалентная запись, которую можно встретить в старых примерах.

## splitToPages(array, byNumber)

Разбивает список на страницы. Второй параметр — сколько элементов на одной
странице; если не указан, берётся `list_length` из конфига. Создаёт
виртуальные страницы и заполняет `page_count`, `page_number`, `page_links`
и `list_page`.

{% raw %}
```jinja
{{ splitToPages(datasets.examples.movies, 10) }}

{% for item in page.list_page %}
  <a href="{{ item.file.path }}">{{ item.meta.title }}</a>
{% endfor %}
```
{% endraw %}

Вызывайте её **не больше одного раза на страницу** — подробнее в разделе
[«Страницы и пагинация»](/+doc:pagination_ru).

## html

Готовый HTML текущей страницы: markdown уже преобразован, теги шаблонизатора
в контенте выполнены. Именно `html` выводится в шаблоне:

{% raw %}
```jinja
<article>{{ html }}</article>
```
{% endraw %}

## saveData(name, data)

Сохраняет данные, чтобы их мог прочитать клиентский скрипт через
[Java Script API](/+doc:jsapi_ru). Доступны только на текущей странице.

{% raw %}
```jinja
{{ saveData("chart", page.source_data) }}
```
{% endraw %}

Прочитаются они вызовом `Mukha.getLocalData("chart")`. Подробнее —
[«Сохранение данных для клиентских скриптов»](/ru/docs/data2js.html).

## jsapi

Тег подключения Java Script API. Ставится в `<head>`, если в конфиге
включено `js_api: true`:

{% raw %}
```jinja
<head>{{ jsapi }}</head>
```
{% endraw %}

При выключенном API подставляется HTML-комментарий.

## util — сервисные функции

### util.niceDate(date)

Дата в формате `2025.03.07 15:42`:

{% raw %}
```jinja
{{ util.niceDate(page.meta.date) }}
```
{% endraw %}

### util.dateFormat(date, format, opts?)

Форматирование даты библиотекой [date-fns](https://date-fns.org/docs/format).
Токены **не** те же, что у `strftime`: год — `yyyy`, месяц — `MM`, день —
`dd`, часы — `HH`, минуты — `mm`.

{% raw %}
```jinja
{{ util.dateFormat(page.meta.date, "yyyy-MM-dd") }}
{{ util.dateFormat(page.meta.date, "d MMMM yyyy") }}
```
{% endraw %}

Третий параметр — объект опций `date-fns` (например, `{ locale: … }`).

### util.makeTable(data)

Выводит таблицу из набора данных. То же, что фильтр `to_table`, но
вызывается как функция:

{% raw %}
```jinja
{{ util.makeTable(datasets.examples.movies) }}
```
{% endraw %}

### util.groupBy(array, keyPath)

Группирует набор по значению поля. Ключ может быть вложенным
(`"meta.year"`). Возвращает массив массивов:

{% raw %}
```jinja
{% for group in util.groupBy(list.getAllFiles("/blog/index.html"), "meta.year") %}
  <h2>{{ group[0].meta.year }}</h2>
  {% for item in group %}
    <a href="{{ item.file.path }}">{{ item.meta.title }}</a>
  {% endfor %}
{% endfor %}
```
{% endraw %}

Если передать Lister, он разворачивается автоматически.

### util.unique(array, key)

Возвращает список уникальных значений поля. Ключ, как и в `groupBy`, может
быть вложенным (`"meta.year"`):

{% raw %}
```jinja
{% for year in util.unique(list.getAllFiles("/blog/index.html"), "meta.year") %}
  <span>{{ year }}</span>
{% endfor %}
```
{% endraw %}

### util.paginate(edges?, center?)

Виджет пагинации для текущей страницы. Возвращает **пустой список**, если
страница не многостраничная. Параметры — сколько ссылок показывать по краям
и вокруг текущей страницы.

Каждый элемент результата:

| поле | что |
|---|---|
| `link` | ссылка (у пропуска — `null`) |
| `label` | номер страницы или многоточие |
| `type` | `link`, `current` или `ellipsis` |

{% raw %}
```jinja
{% for p in util.paginate() %}
  <a href="{{ p.link }}">{{ p.label }}</a>
{% endfor %}
```
{% endraw %}

Подробнее — [«Страницы и пагинация»](/+doc:pagination_ru).

### util.debug(...) и util.debugObj(object)

Пишут в лог генерации. `debugObj` печатает объект в виде JSON — удобно,
когда неясно, что лежит в переменной:

{% raw %}
```jinja
{{ util.debugObj(page.meta) }}
```
{% endraw %}

В готовый HTML ничего не попадает, сообщение видно только в консоли (нужен
уровень `debug`: `-l debug`).

## Фильтры

Кроме стандартных фильтров Nunjucks в Мухе доступны четыре своих.

### to_table

Превращает набор данных в HTML-таблицу. Необязательные параметры — список
колонок и список заголовков:

{% raw %}
```jinja
{{ datasets.examples.movies | to_table }}
{{ datasets.examples.movies | to_table(["name_ru", "director_ru"]) }}
{{ datasets.examples.movies | to_table(["name_ru", "director_ru"], ["Название", "Режиссёр"]) }}
```
{% endraw %}

Подробнее — [«Фильтр to_table»](/+doc:to_table_flt_ru).

### shorten(length, end?)

Обрезает текст до указанной длины, не разрывая слов. Полезна для выдержек в
карточках и списках:

{% raw %}
```jinja
{{ item.meta.excerpt | shorten(120) }}
```
{% endraw %}

Если текст был в `<p>…</p>`, обёртка сохраняется. По умолчанию длина — 64
символа, окончание — `&hellip;`.

### un_para

Убирает внешний абзац `<p>…</p>`, оставляя содержимое:

{% raw %}
```jinja
{{ item.meta.excerpt | un_para }}
```
{% endraw %}

### add_para

Оборачивает строку в `<p>…</p>`:

{% raw %}
```jinja
{{ item.meta.excerpt | add_para }}
```
{% endraw %}

## Что чему соответствует

| задача | чем пользоваться |
|---|---|
| заголовок и метаданные | `page.meta`, `meta` |
| путь текущей страницы | `path`, `page.file.path` |
| меню и списки | `list` |
| таблица из данных | `to_table` или `util.makeTable` |
| короткая выдержка | `shorten` |
| дата | `util.niceDate`, `util.dateFormat` |
| пагинация | `splitToPages` + `util.paginate` |
| данные для клиентского JS | `saveData` |
| контент страницы | `html` |
