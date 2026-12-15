import fs from "fs";
import path from "path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// public/images (~9 GB, not in git) reaches S3 through `npm run upload-images`, not the build, so a build
// copies everything in public/ except it. Without this, `npm run package` on a Mac with the images would put
// a second 9 GB copy in dist/ (GitHub's deploy builds have no images, so they're unaffected).
function copyPublicWithoutImages() {
  let publicDir;
  let outDir;
  return {
    name: "copy-public-without-images",
    apply: "build",
    configResolved(config) {
      publicDir = config.publicDir;
      outDir = path.resolve(config.root, config.build.outDir);
    },
    writeBundle() {
      if (!publicDir || !fs.existsSync(publicDir)) return;
      const images = path.join(publicDir, "images");
      fs.cpSync(publicDir, outDir, { recursive: true, filter: (src) => src !== images });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), copyPublicWithoutImages()],
  build: { copyPublicDir: false },
});
