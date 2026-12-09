/**
 * Audit niche storefront background MP4 URLs (HTTP 200 + video/mp4).
 * Run: npx tsx scripts/audit-store-background-videos.ts
 */
import {
  STORE_BACKGROUNDS,
  listStoreBackgroundVideoUrls,
} from "../lib/store-backgrounds";

async function check(
  url: string,
): Promise<{ status: number | string; contentType: string }> {
  try {
    let res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      headers: { "User-Agent": "MyNewStore-VideoAudit/1.0" },
    });
    if ([400, 403, 405].includes(res.status)) {
      res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        headers: {
          "User-Agent": "MyNewStore-VideoAudit/1.0",
          Range: "bytes=0-0",
        },
      });
    }
    return {
      status: res.status,
      contentType: String(res.headers.get("content-type") || ""),
    };
  } catch (e) {
    return {
      status: `ERR:${e instanceof Error ? e.message : String(e)}`,
      contentType: "",
    };
  }
}

async function main() {
  const videos = STORE_BACKGROUNDS.filter((t) => t.kind === "video");
  const urls = listStoreBackgroundVideoUrls();
  console.log("video themes", videos.length);
  console.log("unique mp4 urls", urls.length);

  const bad: {
    status: number | string;
    contentType: string;
    url: string;
  }[] = [];

  for (const url of urls) {
    const { status, contentType } = await check(url);
    const okStatus = status === 200 || status === 206;
    const okType = /video\/mp4/i.test(contentType);
    if (!okStatus || !okType) {
      bad.push({ status, contentType, url });
    } else {
      console.log("OK", url);
    }
  }

  console.log("bad", bad.length);
  for (const b of bad) console.log(JSON.stringify(b));
  if (bad.length) process.exitCode = 1;
}

void main();
