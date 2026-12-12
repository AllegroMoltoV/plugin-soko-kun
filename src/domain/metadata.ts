// GitHub の情報から、表示と検索に使う値を推定する。対応 OS は推定できなければ null、カテゴリは other にする。
export const CATEGORIES = [
  'audio-filter',
  'video-filter',
  'source',
  'transition',
  'dock-ui',
  'output',
  'other',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const OS_VALUES = ['windows', 'macos', 'linux'] as const;
export type Os = (typeof OS_VALUES)[number];

// 名前に含まれる語と拡張子から OS を推定する。ソースの一式かどうかは見ない。
function osFromName(name: string): Os | null {
  if (/windows|win64|win32|(^|[^a-z])win([^a-z]|$)|\.exe$|\.msi$/.test(name)) return 'windows';
  if (/macos|darwin|(^|[^a-z])mac([^a-z]|$)|\.pkg$|\.dmg$/.test(name)) return 'macos';
  if (/linux|ubuntu|debian|fedora|\.deb$|\.rpm$|\.appimage$|\.flatpak$/.test(name)) return 'linux';
  return null;
}

const SOURCE_WORD = /(^|[^a-z])(source|src)([^a-z]|$)/;
const VERSION = /(^|[^a-z0-9])v?\d+(\.\d+)+/;

// ソースの一式。OS を推定せず、ダウンロードボタンにもしない。OBS のプラグインのテンプレートは *-source.tar.xz を出す。
// プラグインの名前に source や src を含む本体 (obs-src-switcher-1.0-windows.zip、source-clone-0.2.3-windows.zip など) を
// ソースにしないよう、名前の中の位置と、OS を示す語や拡張子の有無で判定する。
export function isSourceAsset(assetName: string): boolean {
  const name = assetName.toLowerCase();
  // 拡張子の直前の語が source か src (*-source.tar.xz、*.src.rpm)。
  if (/(^|[^a-z])(source|src)(\.[a-z0-9]+)*$/.test(name)) return true;
  // 版の番号より後ろに source か src の語がある (win-capture-audio-2.2.3-source-with-dependencies.tar.gz)。
  const version = VERSION.exec(name);
  if (version && SOURCE_WORD.test(name.slice(version.index + version[0].length))) return true;
  // source か src の語があり、OS を示す語も拡張子も無い (Beauti-Source-0.11.2.zip)。
  return SOURCE_WORD.test(name) && osFromName(name) === null;
}

// デバッグ用のシンボルの配布物。OBS のプラグインのテンプレートは *-dbgsym.ddeb と macOS の *-dSYMs.tar.xz を出す。
// Windows の PDB は、*.pdb のほかに *-pdb.zip のような書庫でも配られる。
// 名前に debug を含むプラグインの本体を除かないよう、-debug のような語の境界では判定しない。
export function isDebugAsset(assetName: string): boolean {
  const name = assetName.toLowerCase();
  return (
    /dbgsym|debuginfo|debugsource|dsym/.test(name) ||
    /\.(ddeb|pdb)$/.test(name) ||
    /(^|[^a-z])pdbs?([^a-z]|$)/.test(name)
  );
}

export type AssetKind = 'plugin' | 'checksum' | 'debug' | 'source';

// 検査値と署名のファイル。名前の途中に md5 や sha を含むプラグインの本体を除かないよう、末尾の拡張子と名前全体の形でだけ判定する。
const CHECKSUM = /\.(sha256|sha512|md5|sig|asc|minisig)$|^sha256sums|^checksums\.txt$/;

// 配布物の種類を名前から推定する。検査値と署名のファイル、デバッグ用のシンボル、ソースの一式は、利用者が入れるプラグインの
// 本体ではない。plugin はそれ以外のすべて。
export function assetKind(assetName: string): AssetKind {
  if (CHECKSUM.test(assetName.toLowerCase())) return 'checksum';
  if (isDebugAsset(assetName)) return 'debug';
  if (isSourceAsset(assetName)) return 'source';
  return 'plugin';
}

export function inferOs(assetName: string): Os | null {
  const name = assetName.toLowerCase();
  if (isSourceAsset(name)) return null;
  return osFromName(name);
}

export type DownloadChoice<T> = { os: Os | null; asset: T };

// 詳細ページのダウンロードボタンにする配布物を選ぶ。検査値と署名のファイル、デバッグ用、ソースは除き、OS ごとに 1 つを Windows・macOS・Linux の順で返す。
// 同じ OS の配布物が複数あるときは名前の辞書順の先頭にする。配布物を読むクエリは並び順を決めていないため、ここで決める。
// OS を推定できる配布物が無ければ、残りの辞書順の先頭を os: null の 1 つで返す。残りも無ければ空を返す。
export function downloadChoices<T extends { name: string; os: Os | null }>(assets: T[]): DownloadChoice<T>[] {
  const candidates = assets
    .filter((asset) => assetKind(asset.name) === 'plugin')
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const byOs = OS_VALUES.flatMap((os) => {
    const asset = candidates.find((candidate) => candidate.os === os);
    return asset ? [{ os, asset }] : [];
  });
  if (byOs.length > 0) return byOs;
  const first = candidates[0];
  return first ? [{ os: null, asset: first }] : [];
}

// 先に並べた区分ほど優先する。監視や計測のように専用の画面を足すものはドック・パネルを先に判定する。
const CATEGORY_KEYWORDS: Array<[Category, RegExp]> = [
  ['transition', /transition/],
  ['dock-ui', /dock|panel|(^|[^a-z])ui([^a-z]|$)|monitor|meter|hotkey|overlay editor/],
  ['audio-filter', /audio|pitch|loudness|sound|voice|vocal|mic|compressor|limiter|reverb|equali[sz]er|noise|volume/],
  ['video-filter', /shadow|blur|shader|chroma|mask|color|colour|lut|sharpen|crop|video filter|effect/],
  ['output', /stream|output|record|rtmp|srt|ndi|multistream|encoder/],
  ['source', /source|capture|browser|camera|text|timer|clock/],
];

export function inferCategory(...texts: Array<string | null | undefined>): Category {
  const haystack = texts.filter(Boolean).join(' ').toLowerCase().replace(/[-_]/g, ' ');
  for (const [category, pattern] of CATEGORY_KEYWORDS) {
    if (pattern.test(haystack)) return category;
  }
  return 'other';
}

const SUMMARY_MAX = 300;

// HTML のタグを除く。入れ子のタグ (<scr<script>ipt>) は 1 回の置換で <script が残るため、変化がなくなるまで繰り返す。
function stripTags(text: string): string {
  let current = text;
  let previous: string;
  do {
    previous = current;
    current = current.replace(/<[^>]*>/g, '');
  } while (current !== previous);
  return current;
}

// README の最初の段落を、マークアップを除いた平文で取り出す。外部データとして扱い、表示時にエスケープする。
export function summarizeReadme(readme: string): string | null {
  const blocks = readme.replace(/\r\n/g, '\n').split(/\n\s*\n/);
  for (const block of blocks) {
    const text = block.trim();
    if (!text) continue;
    if (/^(#|<|!\[|\[!\[|```|\||>|-{3,}|={3,})/.test(text)) continue;
    const plain = stripTags(text.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1'))
      // 閉じていないタグの断片 (<script のように > の無いもの) も残さない。
      .replace(/[<>]/g, '')
      .replace(/[`*_~]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (plain.length < 10) continue;
    return plain.length > SUMMARY_MAX ? `${plain.slice(0, SUMMARY_MAX - 1)}…` : plain;
  }
  return null;
}

// libobs を参照する CMake の書き方。find_package、pkg-config のモジュールの指定、リンク先の指定を受け付ける。
export function cmakeReferencesLibobs(cmake: string): boolean {
  const text = cmake.replace(/#.*$/gm, '');
  return (
    /find_package\s*\(\s*libobs\b/i.test(text) ||
    /pkg_(check_modules|search_module)\s*\([^)]*\blibobs\b/i.test(text) ||
    /target_link_libraries\s*\([^)]*\b(OBS::libobs|libobs)\b/i.test(text)
  );
}

export function hasNativeSource(languages: Record<string, number>): boolean {
  return (languages.C ?? 0) > 0 || (languages['C++'] ?? 0) > 0;
}
