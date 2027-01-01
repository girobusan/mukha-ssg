/**
 * Tags whose content is parsed as text (or as raw text) by the HTML parser.
 * A closing `</body>` or `</html>` inside one of them is not a document tag.
 */
const RAW_TEXT_ELEMENTS = new Set([
  "script",
  "style",
  "textarea",
  "title",
  "xmp",
  "iframe",
  "noembed",
  "noframes",
  "noscript",
  "plaintext",
]);

/**
 * Find the last real `</head>`, `</body>` and `</html>` positions in an HTML
 * document.
 *
 * This is not a full HTML parser: it only skips the constructs that can hide
 * a closing tag — comments, declarations, quoted attribute values and
 * raw-text elements. Tags inside an open `<template>` are not document tags
 * either, so it tracks template depth as well.
 *
 * @param {string} html
 * @returns {{headPos: number, bodyPos: number, htmlPos: number}}
 */
function findClosingTags(html) {
  const length = html.length;
  let i = 0;
  let headPos = -1;
  let bodyPos = -1;
  let htmlPos = -1;
  let templateDepth = 0;

  while (i < length) {
    const lt = html.indexOf("<", i);
    if (lt === -1) break;

    // Comment.
    if (html.startsWith("<!--", lt)) {
      const end = html.indexOf("-->", lt + 4);
      i = end === -1 ? length : end + 3;
      continue;
    }

    // CDATA section (foreign content).
    if (html.startsWith("<![CDATA[", lt)) {
      const end = html.indexOf("]]>", lt + 9);
      i = end === -1 ? length : end + 3;
      continue;
    }

    // Doctype, bogus comment or processing instruction.
    if (html[lt + 1] === "!" || html[lt + 1] === "?") {
      const end = html.indexOf(">", lt + 2);
      i = end === -1 ? length : end + 1;
      continue;
    }

    // End tag.
    if (html[lt + 1] === "/") {
      let j = lt + 2;
      while (j < length && !/[\s/>]/.test(html[j])) j++;
      const name = html.slice(lt + 2, j).toLowerCase();
      const gt = html.indexOf(">", j);
      if (gt === -1) break;

      if (name === "template") {
        if (templateDepth > 0) templateDepth--;
      } else if (templateDepth === 0) {
        if (name === "head") headPos = lt;
        else if (name === "body") bodyPos = lt;
        else if (name === "html") htmlPos = lt;
      }

      i = gt + 1;
      continue;
    }

    // Start tag.
    let j = lt + 1;
    if (!/[A-Za-z]/.test(html[j] || "")) {
      i = lt + 1;
      continue;
    }
    while (j < length && !/[\s/>]/.test(html[j])) j++;
    const name = html.slice(lt + 1, j).toLowerCase();

    // Skip the rest of the tag, respecting quoted attribute values.
    let k = j;
    let tagEnd = -1;
    while (k < length) {
      const ch = html[k];
      if (ch === '"' || ch === "'") {
        k++;
        while (k < length && html[k] !== ch) k++;
        if (k < length) k++;
        continue;
      }
      if (ch === ">") {
        tagEnd = k + 1;
        break;
      }
      k++;
    }
    if (tagEnd === -1) break;
    i = tagEnd;

    if (name === "template") {
      templateDepth++;
    } else if (RAW_TEXT_ELEMENTS.has(name)) {
      if (name === "plaintext") break;

      const re = new RegExp(`</${name}(?=[\\t\\n\\f\\r />])`, "gi");
      re.lastIndex = i;
      const match = re.exec(html);
      if (!match) break;
      // Let the main loop process the found closing tag normally.
      i = match.index;
    }
  }

  return { headPos, bodyPos, htmlPos };
}

/**
 * Insert a snippet into an HTML document.
 *
 * The snippet is put before the last closing `</body>` if there is one,
 * otherwise before the last closing `</html>` if there is one, otherwise it
 * is appended to the document. This works for valid HTML that omits the
 * optional end tags, and for documents with comments or whitespace after
 * `</html>`.
 *
 * The snippet is inserted verbatim: no newlines or other separators are
 * added, so callers decide the surrounding formatting.
 *
 * @param {string} html - document to insert into
 * @param {string} code - markup to insert
 * @returns {string}
 */
export function inject(html, code) {
  if (!code) return html;

  const { bodyPos, htmlPos } = findClosingTags(html);

  let pos = -1;
  if (bodyPos !== -1 && (htmlPos === -1 || bodyPos < htmlPos)) pos = bodyPos;
  else if (htmlPos !== -1) pos = htmlPos;

  if (pos === -1) return html + code;
  return html.slice(0, pos) + code + html.slice(pos);
}

/**
 * Insert a snippet before the last closing `</head>`.
 *
 * Stylesheets that arrive late (after the body has been parsed) do not block
 * the first paint, so the page flashes unstyled. Putting a stylesheet into the
 * head keeps the browser from painting before it is loaded. When there is no
 * `</head>`, the snippet falls back to the position used by {@link inject}.
 *
 * @param {string} html - document to insert into
 * @param {string} code - markup to insert
 * @returns {string}
 */
export function injectHead(html, code) {
  if (!code) return html;

  const { headPos } = findClosingTags(html);
  if (headPos === -1) return inject(html, code);
  return html.slice(0, headPos) + code + html.slice(headPos);
}
