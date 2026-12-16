---
title: File object
doc: file_obj_en
tags: objects
---

The object is used inside the generator. It contains the following fields:

{% set ft=data.datasets.api.file %}

<ul>
  {% for fl in ft %}
<li><code>{{ fl.field }}</code> — {{ fl.note_en }}</li> 
  {% endfor %}
</ul>
