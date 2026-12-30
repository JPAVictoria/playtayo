import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { INFO } from './src/games/info.js';

const SITE = 'https://playtayo.vercel.app';
const HOME = {
  path: '/',
  title: 'PlayTayo | Pick a game, play tayo!',
  blurb: 'Five free games in your browser: climb, duel, race, survive, or be six for a day.',
  image: '/share/home.jpg',
};

const escape = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function withPreview(html, { path, title, blurb, image }) {
  const tags = [
    ['name', 'description', blurb],
    ['property', 'og:type', 'website'],
    ['property', 'og:site_name', 'PlayTayo'],
    ['property', 'og:title', title],
    ['property', 'og:description', blurb],
    ['property', 'og:url', SITE + path],
    ['property', 'og:image', SITE + image],
    ['property', 'og:image:type', 'image/jpeg'],
    ['property', 'og:image:width', '1200'],
    ['property', 'og:image:height', '630'],
    ['property', 'og:image:alt', title],
    ['name', 'twitter:card', 'summary_large_image'],
  ].map(([kind, key, value]) => `    <meta ${kind}="${key}" content="${escape(value)}" />`);
  return html.replace(/ *<title>.*<\/title>/, () => `    <title>${escape(title)}</title>\n${tags.join('\n')}`);
}

// Chat apps don't run JavaScript, so every game gets its own HTML page with its own preview tags.
function sharePreviews() {
  return {
    name: 'share-previews',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const page = bundle['index.html'];
      const plain = page.source;
      page.source = withPreview(plain, HOME);
      for (const { path, name, blurb } of INFO) {
        this.emitFile({
          type: 'asset',
          fileName: `${path.slice(1)}/index.html`,
          source: withPreview(plain, { path, title: `${name} | PlayTayo`, blurb, image: `/share${path}.jpg` }),
        });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), sharePreviews()],
});
