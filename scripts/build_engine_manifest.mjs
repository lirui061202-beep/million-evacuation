import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'C:/Users/李昆睿/.gemini/antigravity/scratch/million-fall-idol';
const PACK_DIR = path.join(ROOT, 'assets', 'engine_pack');

function readPngSize(filePath) {
  const fd = fs.openSync(filePath, 'r');
  const buf = Buffer.alloc(24);
  fs.readSync(fd, buf, 0, 24, 0);
  fs.closeSync(fd);
  if (buf.toString('ascii', 1, 4) !== 'PNG') return { width: null, height: null };
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function inspectFile(absPath, extra = {}) {
  const stat = fs.statSync(absPath);
  const rel = path.relative(ROOT, absPath).replace(/\\/g, '/');
  const isPng = absPath.toLowerCase().endsWith('.png');
  const dims = isPng ? readPngSize(absPath) : { width: null, height: null };
  return {
    name: path.basename(absPath, path.extname(absPath)),
    file: rel,
    bytes: stat.size,
    ...dims,
    ...extra,
  };
}

function listPngs(dir, filterFn = () => true, metaFn = () => ({})) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.toLowerCase().endsWith('.png') && filterFn(f))
    .sort()
    .map((f) => inspectFile(path.join(dir, f), metaFn(f)));
}

const NINE_SLICE_HINTS = {
  ananta_hud_topbar: { left: 48, right: 48, top: 20, bottom: 20, role: 'Top smartphone LIVE header pill' },
  ananta_breakeven_bar: { left: 32, right: 32, top: 14, bottom: 14, role: 'Warehouse Break-Even / Profit progress bar' },
  ananta_chat_pill: { left: 100, right: 40, top: 24, bottom: 24, role: 'Bottom-left translucent livestream viewer comment pill' },
  ananta_modal_9slice: { left: 36, right: 36, top: 72, bottom: 36, role: 'Main Ananta frosted-white & graphite header dialog frame' },
  ananta_btn_deal_coral: { left: 32, right: 32, top: 96, bottom: 32, role: 'DEAL primary tactile button with flip-cover (Coral Orange)' },
  ananta_btn_nodeal_cyan: { left: 32, right: 32, top: 96, bottom: 32, role: 'NO DEAL primary tactile button with flip-cover (Sky Cyan)' },
  ananta_btn_cta_lime: { left: 64, right: 64, top: 28, bottom: 36, role: 'Action pill CTA button (Acid Lime)' },
  ananta_rogue_card: { left: 28, right: 28, top: 64, bottom: 64, role: 'Roguelike perk / relic selection card frame' },
  ananta_rail_circle_idle: { left: 0, right: 0, top: 0, bottom: 0, role: 'Right-edge floating circular rail button (Idle)' },
  ananta_rail_circle_active: { left: 0, right: 0, top: 0, bottom: 0, role: 'Right-edge floating circular rail button (Active + Coral dot)' },
};

const manifest = {
  project: '百万撤离 (Million Fall Idol)',
  artDirection: {
    name: 'Ananta (无限大) × GTA6 Smartphone Livestream Urban-Pop OS',
    referenceResolution: { width: 1080, height: 1920, aspect: '9:16' },
    palette: {
      frostedWhite: '#F8F9FA',
      matteGraphite: '#14161D',
      acidLime: '#C8FF00',
      electricCoral: '#FF4D2A',
      skyCyan: '#00D4FF',
    },
    layoutZones: {
      topLiveHud: 'y: 0%..9% (frosted LIVE pill + viewer count + cash/breakeven)',
      danmakuSky: 'y: 9%..22% (translucent horizontal flying viewer comments)',
      centerViewport: 'y: 20%..68% (unobstructed 3D/2D sunlit stage, 26 briefcases or container bay)',
      rightActionRail: 'x: 84%..98%, y: 34%..72% (floating circular tactical gadgets & relic icons)',
      bottomLeftLiveChat: 'x: 3%..64%, y: 70%..90% (translucent viewer comments + host PiP)',
      bottomRightAnchor: 'x: 68%..97%, y: 72%..95% (personal briefcase / primary tactile CTA)',
    },
  },
  generatedAt: new Date().toISOString(),
  keyscreens_ananta: listPngs(PACK_DIR, (f) => f.startsWith('ananta_keyscreen_') || f.startsWith('ananta_title_')),
  backgrounds_ananta_empty: listPngs(PACK_DIR, (f) => f.startsWith('ananta_bg_')),
  ui_sprites_ananta_os: listPngs(
    path.join(PACK_DIR, 'sprites', 'ananta_os'),
    (f) => f !== 'ananta_rail_circles.png',
    (f) => {
      const k = path.basename(f, '.png');
      return NINE_SLICE_HINTS[k] ? { nineSlice: NINE_SLICE_HINTS[k] } : {};
    }
  ),
  ui_sprites_ananta_props: listPngs(path.join(PACK_DIR, 'sprites', 'ananta_props')),
  source_sheets: listPngs(path.join(PACK_DIR, 'ui_kit'), (f) => f.startsWith('ananta_')),
  anime_icons_16: listPngs(path.join(ROOT, 'assets', 'icons')),
  act2_items_82: listPngs(path.join(ROOT, 'assets', 'items')),
  ending_cgs: listPngs(path.join(ROOT, 'assets'), (f) => f.startsWith('ending_') && !f.includes('.previous.')),
  story_comics: listPngs(path.join(ROOT, 'assets', 'comic')),
  alternate_neon_night_pack: {
    keyscreens: listPngs(PACK_DIR, (f) => f.startsWith('keyscreen_')),
    hud_sprites: listPngs(path.join(PACK_DIR, 'sprites', 'hud_neon')),
  },
};

const outPath = path.join(PACK_DIR, 'manifest.json');
fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2), 'utf8');

console.log('Wrote manifest:', outPath);
console.log({
  keyscreens_ananta: manifest.keyscreens_ananta.length,
  backgrounds_ananta_empty: manifest.backgrounds_ananta_empty.length,
  ui_sprites_ananta_os: manifest.ui_sprites_ananta_os.length,
  ui_sprites_ananta_props: manifest.ui_sprites_ananta_props.length,
  anime_icons_16: manifest.anime_icons_16.length,
  act2_items_82: manifest.act2_items_82.length,
  ending_cgs: manifest.ending_cgs.length,
  story_comics: manifest.story_comics.length,
});
