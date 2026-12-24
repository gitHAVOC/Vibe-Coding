// Bundle the production build into one local, shareable HTML preview.
import { readFileSync, writeFileSync } from "node:fs";
const read = (p) => readFileSync("dist/" + p, "utf8");
const uri = (p, mime) =>
  "data:" + mime + ";base64," + readFileSync("dist/" + p).toString("base64");
let html = read("index.html");
const js = read(html.match(/src="\/(assets\/[^"]+\.js)"/)[1]);
const css = read(html.match(/href="\/(assets\/[^"]+\.css)"/)[1]).replace(
  /url\(\/([^()]+\.woff2)\)/g,
  (_, name) => "url(" + uri(name, "font/woff2") + ")",
);
html = html
  .replace(/<script[^>]*><\/script>/, "")
  .replace(/<link rel="stylesheet"[^>]*>/, () => "<style>" + css + "</style>")
  .replace(
    "</body>",
    () =>
      "<script>" + js.replaceAll("</script", "<\\/script") + "</script></body>",
  );
for (const file of ["logo.svg", "together.png"])
  html = html.replaceAll(
    "/" + file,
    uri(file, file.endsWith(".png") ? "image/png" : "image/svg+xml"),
  );
writeFileSync("dist/VibeMatch.html", html);
