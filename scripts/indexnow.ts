/**
 * Avisa o Bing (e Yandex, Seznam, Naver) via IndexNow que as páginas do sitemap mudaram.
 * Rode depois de cada deploy com páginas novas ou alteradas: npm run indexnow
 * A chave é pública por design: o arquivo public/<chave>.txt prova que o site é nosso.
 */
const SITE = "https://hedoseo.com.br";
const KEY = "f1e903011d5d99625f17ddbe57e80d66";

async function main() {
  const xml = await (await fetch(`${SITE}/sitemap.xml`)).text();
  const urlList = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  if (urlList.length === 0) throw new Error("Sitemap sem URLs");
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList }),
  });
  console.log(`IndexNow: ${res.status} ${res.statusText} (${urlList.length} URLs)`);
  if (res.status >= 400) process.exit(1);
}

main();
