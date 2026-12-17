const path = require("path");
const fs = require("fs");

// The template is a normal site directory. Webpack turns every file in it
// into a string, so the generator can stay a single executable file.
const siteTplContext = require.context(
  "../../site_tpl",
  true,
  /^\.\/(?!static\/|node_modules\/|\.git\/|package-lock\.json$)/,
);

function siteTemplateFiles() {
  return siteTplContext.keys().map((key) => ({
    path: key.replace(/^\.\//, ""),
    content: siteTplContext(key),
  }));
}

export function makeSiteAt(sitedirname = "mysite") {
  if (fs.existsSync(sitedirname)) {
    const err = new Error(`Directory already exists: ${sitedirname}`);
    err.code = "EEXIST";
    throw err;
  }

  fs.mkdirSync(sitedirname, { recursive: true });
  siteTemplateFiles().forEach((file) => {
    const dest = path.join(sitedirname, ...file.path.split("/"));
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, file.content);
  });

  console.log();
  console.log(`Site created in ${sitedirname}.`);
  console.log();
  console.log("Read README.md (people) or AGENTS.md (LLM agents) for next steps.");
  console.log();
  console.log("To preview:");
  console.log(`  cd ${sitedirname}
  mukha-ssg -w`);
}
