//
//
// CJS -like library
// for the search client components
//
const lunr = require("lunr");
const stemmer = require("lunr-languages/lunr.stemmer.support");
const multi = require("lunr-languages/lunr.multi");
const { html } = require("htm/preact");
const { useState, useEffect, useRef } = require("preact/hooks");
//
function retrieveSearchData() {
  const MAPI = window.Mukha;
  return Promise.all([
    MAPI.getData("index", "search"),
    MAPI.getData("titles", "search"),
    MAPI.getData("setup", "search"),
  ]);
}
//
async function createSearcher() {
  const MAPI = window.Mukha;
  if (!MAPI) {
    throw new Error("Mukha JS API is not loaded");
  }
  window.lunr = lunr;

  const [index, titles_table, setup] = await retrieveSearchData();
  const searchSetup = setup || {};
  const titles = (titles_table || []).reduce((a, e) => {
    a[e.path] = e;
    return a;
  }, {});
  //
  const prepResult = (rawResult) => {
    const title = titles[rawResult.ref] || {};
    return {
      title: title.title || rawResult.ref,
      link: MAPI.relPath(MAPI.permalink, rawResult.ref),
      excerpt: title.excerpt || null,
    };
  };
  //
  if (searchSetup.stemmer) stemmer(lunr);

  if (searchSetup.langs) {
    await Promise.all(
      searchSetup.langs.map((l) =>
        l !== "en"
          ? MAPI.attachScript(MAPI.relTo(`/_js/lib/lunr/lang/lunr.${l}.js`))
          : Promise.resolve(true),
      ),
    );
  }
  if (searchSetup.multi) {
    multi(lunr);
    lunr.multiLanguage(...searchSetup.langs);
  }
  const searcher = lunr.Index.load(index);
  return (term) => (searcher.search(term) || []).map(prepResult);
}
//
const defaultSearchMessages = {
  loading: "Searching…",
  empty: "Nothing found.",
  error: "Search error",
};
const initialSearchState = {
  query: "",
  results: [],
  loading: false,
  error: null,
};
let searchState = initialSearchState;
const searchListeners = new Set();
//
function setSearchState(patch) {
  searchState = Object.assign({}, searchState, patch);
  searchListeners.forEach((listener) => {
    try {
      listener(searchState);
    } catch (e) {
      console.error(e);
    }
  });
}
//
function subscribeSearch(listener) {
  searchListeners.add(listener);
  return () => searchListeners.delete(listener);
}
//
let searcherPromise = null;
let searchSequence = 0;
//
function getSearcher() {
  if (!searcherPromise) {
    searcherPromise = createSearcher().catch((e) => {
      searcherPromise = null;
      throw e;
    });
  }
  return searcherPromise;
}
//
async function runSearch(query) {
  const q = (query || "").trim();
  const seq = ++searchSequence;
  if (!q) {
    setSearchState({ query: "", results: [], loading: false, error: null });
    return;
  }
  setSearchState({ query: q, loading: true, error: null });
  try {
    const search = await getSearcher();
    const results = search(q) || [];
    if (seq === searchSequence) {
      setSearchState({ results, loading: false });
    }
  } catch (e) {
    if (seq === searchSequence) {
      setSearchState({
        results: [],
        loading: false,
        error: e && e.message ? e.message : String(e),
      });
    }
  }
}
//
function useSearchState() {
  const [snapshot, setSnapshot] = useState(searchState);
  useEffect(() => {
    setSnapshot(searchState);
    return subscribeSearch(setSnapshot);
  }, []);
  return snapshot;
}
//
function SearchInput({ placeholder = "Search", class: className = "" }) {
  const [value, setValue] = useState(searchState.query);
  const timer = useRef(null);
  //
  useEffect(() => subscribeSearch((state) => setValue(state.query)), []);
  useEffect(() => () => clearTimeout(timer.current), []);
  //
  const onInput = (e) => {
    const next = e.currentTarget.value;
    setValue(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => runSearch(next), 200);
  };
  //
  return html`<input
    type="search"
    class="mukha-search-input ${className}"
    placeholder=${placeholder}
    value=${value}
    onInput=${onInput}
    autocomplete="off"
  />`;
}
//
function SearchResults({
  limit = 10,
  class: className = "",
  messages: messageOverrides = {},
}) {
  const state = useSearchState();
  const messages = Object.assign(
    {},
    defaultSearchMessages,
    messageOverrides || {},
  );
  if (state.error) {
    const errorText = messages.error
      ? `${messages.error}: ${state.error}`
      : state.error;
    return html`<div class="mukha-search-results ${className}">
      <p class="mukha-search-error">${errorText}</p>
    </div>`;
  }
  if (!state.query) {
    return html`<div class="mukha-search-results ${className}"></div>`;
  }
  if (state.loading && state.results.length === 0) {
    return html`<div class="mukha-search-results ${className}">
      ${messages.loading}
    </div>`;
  }
  if (state.results.length === 0) {
    return html`<div class="mukha-search-results ${className}">
      ${messages.empty}
    </div>`;
  }
  return html`<div class="mukha-search-results ${className}">
    <ul>
      ${state.results.slice(0, limit).map(
        (r) => html`<li class="mukha-search-result" key=${r.link}>
          <a href=${r.link}>${r.title}</a>
          ${r.excerpt
            ? html`<div
                class="mukha-search-excerpt"
                dangerouslySetInnerHTML=${{ __html: r.excerpt }}
              ></div>`
            : null}
        </li>`,
      )}
    </ul>
  </div>`;
}
//
module.exports = { createSearcher, SearchInput, SearchResults };
