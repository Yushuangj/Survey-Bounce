// Vite builds a single local JS entry with no dynamic imports or external media.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const read = (path) => readFileSync("dist/052/" + path, "utf8");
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
mkdirSync("output/052", { recursive: true });
const credits = ["node_modules/phaser/LICENSE.md", "src/game/systems/sounds/CREDITS.md"]
  .map(file=>readFileSync(file,"utf8")).join("\n").replaceAll("--","—");
const offline = html + "\n<!--\n" + credits + "\n-->\n";
writeFileSync("output/052/Survey-Bounce.html", offline);
const webgl = offline.replace("<html ", '<html data-renderer="gl" ');
if (webgl === offline) throw Error("Missing HTML root");
writeFileSync("output/052/Survey-Bounce-WebGL.html", webgl);
