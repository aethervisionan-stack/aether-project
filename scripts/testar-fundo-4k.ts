import assert from "node:assert/strict";
import {
  resolveChosenMotion,
  resolveCreateBackground,
  stampStoreMedia,
} from "../lib/saas/store-media";

const gif = "https://cdn.example.com/capa-4k.gif";
const photo = "https://cdn.example.com/capa-4k.jpg";
const video = "https://cdn.example.com/oficial.mp4";
const uploaded = "https://cdn.example.com/upload.mp4";

const fromCard = resolveCreateBackground({
  formUrl: gif,
  formVideo: video,
  studio: false,
  officialVideo: video,
  demoMotion: video,
  formTheme: "custom_gif",
});
assert.equal(fromCard.background_url, gif);
assert.equal(fromCard.background_video_url, gif);
assert.equal(fromCard.background_type, "video");

const fromStudioPhoto = resolveCreateBackground({
  formUrl: photo,
  studio: true,
  officialVideo: video,
  demoMotion: video,
  formTheme: "night_photo",
  officialTheme: "official_loop",
});
assert.equal(fromStudioPhoto.background_url, photo);
assert.equal(fromStudioPhoto.background_video_url, "");
assert.equal(fromStudioPhoto.background_type, "photo");
assert.equal(fromStudioPhoto.background_theme, "night_photo");

const blobIgnored = resolveCreateBackground({
  uploadedUrl: uploaded,
  formUrl: "blob:http://localhost/temp",
  studio: true,
  officialVideo: video,
});
assert.equal(blobIgnored.background_url, uploaded);
assert.equal(blobIgnored.background_video_url, uploaded);

const studioDefault = resolveCreateBackground({
  formUrl: "blob:http://localhost/temp",
  studio: true,
  officialVideo: video,
  officialTheme: "official_loop",
});
assert.equal(studioDefault.background_url, video);

const stillClearsLoop = resolveChosenMotion({
  backgroundUrl: photo,
  videoUrl: video,
  backgroundType: "video",
});
assert.equal(stillClearsLoop, "");

const stamped = stampStoreMedia(
  {
    background_url: photo,
    background_video_url: video,
    background_type: "video",
    banner_url: photo,
  },
  { fillDefaults: true, nicho: "hamburgueria" },
);
assert.equal(stamped.background_url, photo);
assert.equal(stamped.background_video_url, "");
assert.equal(stamped.config.background_video_url, "");

const gifKept = stampStoreMedia({
  background_url: gif,
  background_video_url: video,
  background_type: "video",
});
assert.equal(gifKept.background_url, gif);
assert.equal(gifKept.background_video_url, gif);

console.log("fundo 4k: escolha da home, do estúdio e da vitrine conferida");
