---
title: Inserts
---

Inserts add elements to the text that plain Markdown does not have: images with
captions, video, audio, quotes, badges and attachments. The insert syntax is
processed before Markdown, so an insert can be placed between paragraphs.

There are two forms.

## Short form

Convenient for manual input:

    ```@name
    parameters or text, depending on the insert
    ```

The fence opens with exactly three backticks, immediately followed by `@` and
the insert name. The content of the block is parsed as YAML with the insert
parameters. Exceptions: `raw` inserts the content as is, and `badge` treats it as
inline Markdown.

## Long form

Intended for use in a future visual editor:

    <!--@image-->
    ```
    src: /pix/pagination.png
    caption: "Caption"
    ```
    <!--//-->

The comment `<!--@name-->` opens an insert and `<!--//-->` closes it.
The first fenced block inside the long form contains YAML parameters. Do not
specify a language for that block. The rest of the content goes to the insert if
it uses it.

## Available inserts

`image`, `quote`, `video`, `audio` and `attachment` take their data only from
parameters; `badge` and `raw` use the block content.

### image

Inserts an image into a `<figure>`. Parameters: `src` (or `url`, required),
`caption`, `alt`, `classes`, `link`. `classes` can be a string or a list;
`alt` is taken from `caption` with HTML tags stripped if not set explicitly.

    ```@image
    src: /pix/pagination.png
    caption: "Pagination widget"
    ```

### quote

Inserts a `<blockquote>`. The text comes from the `text` parameter (required),
not from the block content. A caption is rendered if `caption` is set; `cite`
replaces the text inside `<cite>`.

    ```@quote
    text: "Any sufficiently advanced technology is indistinguishable from magic."
    caption: "Arthur C. Clarke"
    ```

### video and audio

Insert a `<video>` or `<audio>` with sources. Sources are set in `src` or
`urls` (at least one is required) — as a string or a list. Boolean parameters:
`controls`, `loop`, `autoplay`, `muted`. Value parameters: `width`, `height`,
`preload`, `poster`.

    ```@video
    src:
      - movie.mp4
      - movie.avi
    controls: true
    ```

### badge

A badge with inline Markdown. In the short form the block content is treated as
text; in the long form it is Markdown. The class can only be set in the long
form, with the `className` (or `class`) parameter.

    <!--@badge-->
    **New**
    ```
    className: warning
    ```
    <!--//-->

### attachment

A block with a link to a file. Parameters: `url` (required), `title`, `className`.

    ```@attachment
    url: /files/report.pdf
    title: "Report"
    className: download
    ```

### raw

Inserts the content as is, without Markdown conversion. In the short form this
is the block content; in the long form it is the text after the parameter block.

    ```@raw
    <div class="raw">Text as is</div>
    ```
