#!/usr/bin/env node
/**
 * Rearranges the per-post folder layout written by patreon-dl.
 *
 * Default (upstream):
 *   post/post_info/{info.txt,post-api.json,comments.txt}
 *   post/images, video, audio, image_previews, video_preview, audio_preview
 *   post/.thumbnails            (per-media preview images)
 *
 * After this patch:
 *   post/description/{info.txt,post-api.json}
 *   post/comments/comments.txt
 *   post/preview/               (image/video/audio previews + media thumbnails)
 *   post/images, video, audio, attachments, embed
 *
 * node_modules is not tracked, and the packaging hook installs a fresh copy of
 * patreon-dl into `resources`, so this patch has to be re-applied after every
 * install / package:
 *
 *   npm run layout:apply                    # patches ./node_modules
 *   npm run layout:apply -- resources       # patches resources/node_modules
 */
import fs from 'fs';
import path from 'path';

const root = path.resolve(process.argv[2] || '.');
const dist = path.join(root, 'node_modules', 'patreon-dl', 'dist');

const fsHelper = path.join(dist, 'utils', 'FSHelper.js');
const postDownloader = path.join(dist, 'downloaders', 'PostDownloader.js');

const PATCHES = [
  { file: fsHelper, from: "    INFO: 'post_info',", to: "    INFO: 'description'," },
  { file: fsHelper, from: "    AUDIO_PREVIEW: 'audio_preview',", to: "    AUDIO_PREVIEW: 'preview'," },
  { file: fsHelper, from: "    VIDEO_PREVIEW: 'video_preview',", to: "    VIDEO_PREVIEW: 'preview'," },
  { file: fsHelper, from: "    IMAGE_PREVIEWS: 'image_previews',", to: "    IMAGE_PREVIEWS: 'preview'," },
  {
    file: fsHelper,
    from: "    EMBED: 'embed',\n    THUMBNAILS: '.thumbnails'\n};\nconst INTERNAL_DATA_DIR_NAME",
    to: "    EMBED: 'embed',\n    THUMBNAILS: 'preview'\n};\nconst INTERNAL_DATA_DIR_NAME"
  },
  {
    file: postDownloader,
    from: `                this.fsHelper.createDir(postDirs.info);
                const commentsFile = path.resolve(postDirs.info, 'comments.txt');`,
    to: `                const commentsDir = path.resolve(postDirs.root, 'comments');
                this.fsHelper.createDir(commentsDir);
                const commentsFile = path.resolve(commentsDir, 'comments.txt');`
  }
];

let failed = false;
for (const patch of PATCHES) {
  const relPath = path.relative(root, patch.file);
  if (!fs.existsSync(patch.file)) {
    console.error(`MISSING ${relPath}`);
    failed = true;
    continue;
  }
  const contents = fs.readFileSync(patch.file, 'utf8');
  if (contents.includes(patch.from)) {
    fs.writeFileSync(patch.file, contents.replace(patch.from, patch.to));
    console.log(`patched ${relPath}: ${patch.to.trim()}`);
    continue;
  }
  if (contents.includes(patch.to)) {
    console.log(`ok (already applied) ${relPath}: ${patch.to.trim()}`);
    continue;
  }
  console.error(`FAILED (unexpected contents) ${relPath}: ${patch.from.trim()}`);
  failed = true;
}

process.exit(failed ? 1 : 0);
