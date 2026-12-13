// Vite builds a single local JS entry with no dynamic imports or external media.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const read = (path) => readFileSync("dist/05/" + path, "utf8");
const html = read("index.html")
  .replace(
    /<script[^>]*src="\/?([^"]+\.js)"[^>]*><\/script>/g,
    (_, src) =>
      '<script type="module">' +
      read(src).replaceAll(/<\/script/gi, "<\\/script") +
      "</script>",
  )
  .replace(
    /<link[^>]*href="\/?([^"]+\.css)"[^>]*>/g,
    (_, src) => "<style>" + read(src) + "</style>",
  );
if (
  /<script[^>]*src=|<link[^>]*stylesheet/.test(html) ||
  !html.includes("<style>")
)
  throw Error("Unexpected external dependency in output");
mkdirSync("output/05", { recursive: true });
writeFileSync("output/05/Survey-Bounce.html", html);
