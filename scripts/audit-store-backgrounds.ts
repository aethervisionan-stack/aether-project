/**
 * Audit storefront background photo URLs (HTTP 200 + w=2560).
 * Run: npx tsx scripts/audit-store-backgrounds.ts
 */
import {
  STORE_BACKGROUNDS,
  STORE_BACKGROUND_GROUPS,
  listStoreBackgroundPhotoUrls,
} from "../lib/store-backgrounds";

async function check(url: string): Promise<number | string> {
  try {
    let res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      headers: { "User-Agent": "MyNewStore-PhotoAudit/1.0" },
    });
    if ([400, 403, 405].includes(res.status)) {
      res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        headers: {
          "User-Agent": "MyNewStore-PhotoAudit/1.0",
          Range: "bytes=0-0",
        },
      });
    }
    return res.status;
  } catch (e) {
    return `ERR:${e instanceof Error ? e.message : String(e)}`;
  }
}

async function main() {
  console.log("groups", STORE_BACKGROUND_GROUPS.length);
  console.log("total themes", STORE_BACKGROUNDS.length);
  for (const g of STORE_BACKGROUND_GROUPS) {
    const n = STORE_BACKGROUNDS.filter((t) => t.group === g.id).length;
    console.log(`  ${g.id}: ${n}`);
  }
  const urls = listStoreBackgroundPhotoUrls();
  console.log("unique photos", urls.length);
  const bad: { status: number | string; hd: boolean; url: string }[] = [];
  for (const url of urls) {
    const status = await check(url);
    const ok = status === 200 || status === 206;
    const hd = /[?&]w=2560\b/.test(url);
    if (!ok || !hd) {
      bad.push({ status, hd, url: url.slice(0, 120) });
    }
  }
  console.log("bad", bad.length);
  for (const b of bad) console.log(JSON.stringify(b));
  if (bad.length) process.exitCode = 1;
}

void main();
