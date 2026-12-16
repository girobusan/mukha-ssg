---
title: Фильтр to_table
doc: to_table_flt_ru
---

Кроме [стандартных фильтров Nunjucks](https://mozilla.github.io/nunjucks/templating.html#builtin-filters), в Мухе доступен фильтр,
выводящий табличный набор данных в виде таблицы. В самом простом
варианте он используется так:

{% raw %}

```
{{ data.datasets.myTable | to_table }}
```

{% endraw %}

Фильтр принимает дополнительные параметры — список колонок, которые
надо вывести, и список заголовков (заголовки — с версии 0.1.8b, пример ниже). Например, можно вывести из [этой таблички](/+name:movies_table_ru) только часть столбцов,
чтобы уместить её на странице:

{% raw %}

```
{{ data.datasets.examples.movies | to_table(["name_ru","director_ru"]) }}
```

{% endraw %}

Получится так:

<small>{{ data.datasets.examples.movies | to_table(["name_ru","director_ru"]) }}</small>

А можно «переименовать» колонки:

{% raw %}

```
{{ data.datasets.examples.movies | to_table(["name_ru","director_ru"] , ["Название" , "Режиссер"]) }}
```

{% endraw %}

<small>{{ data.datasets.examples.movies | to_table(["name_ru","director_ru"] , ["Название" , "Режиссер"]) }}</small>
