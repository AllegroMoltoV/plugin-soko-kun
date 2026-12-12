// README から取り出す概要に、HTML の要素として解釈されうる文字列を残さない。
import { describe, expect, it } from 'vitest';
import { assetKind, cmakeReferencesLibobs, downloadChoices, inferOs, summarizeReadme } from '../../src/domain/metadata';

// 詳細ページのダウンロードボタンが、デバッグ用のシンボルやソースを指さず、OS ごとに本体を指す (85s)。
describe('downloadChoices', () => {
  const pick = (names: string[]) =>
    downloadChoices(names.map((name) => ({ name, os: inferOs(name) }))).map(({ os, asset }) => [os, asset.name]);

  it('本番の配布物の組から、Windows と Linux の本体を選び、デバッグ用とソースを選ばない', () => {
    expect(
      pick([
        'simple-white-noise-1.1.1-x86_64-linux-gnu-dbgsym.ddeb',
        'simple-white-noise-1.1.1-source.tar.xz',
        'simple-white-noise-1.1.1-x86_64-linux-gnu.deb',
        'simple-white-noise-1.1.1-windows-x64.zip',
      ]),
    ).toEqual([
      ['windows', 'simple-white-noise-1.1.1-windows-x64.zip'],
      ['linux', 'simple-white-noise-1.1.1-x86_64-linux-gnu.deb'],
    ]);
  });

  it('macOS のデバッグ用の dSYMs を選ばず、pkg を選ぶ', () => {
    expect(pick(['x-1.0.0-macos-universal-dSYMs.tar.xz', 'x-1.0.0-macos-universal.pkg'])).toEqual([
      ['macos', 'x-1.0.0-macos-universal.pkg'],
    ]);
  });

  it('同じ OS の配布物が複数あるときは名前の辞書順の先頭を選ぶ', () => {
    expect(pick(['x-1.0.0-windows-x64.zip', 'x-1.0.0-windows-x64-Installer.exe'])).toEqual([
      ['windows', 'x-1.0.0-windows-x64-Installer.exe'],
    ]);
  });

  it('名前に debug を含むプラグインの本体は除かない', () => {
    expect(pick(['obs-debug-overlay-1.0.0-windows-x64.zip'])).toEqual([
      ['windows', 'obs-debug-overlay-1.0.0-windows-x64.zip'],
    ]);
  });

  it('OS を推定できる配布物が無ければ、ソース以外の 1 つに戻す', () => {
    expect(pick(['x-1.0.0-source.tar.xz', 'x-1.0.0.zip'])).toEqual([[null, 'x-1.0.0.zip']]);
  });

  it('デバッグ用とソースしかなければ空を返す', () => {
    expect(pick(['x-1.0.0-x86_64-linux-gnu-dbgsym.ddeb', 'x-1.0.0-source.tar.xz'])).toEqual([]);
  });

  // 名前に OS の語を持つプラグインの本体を、名前の src・source でソースと判定せず、OS の推定とボタンから外さない (jqs)。
  it('名前に src を含み OS の語を持つプラグインの本体は、ソースにせず OS を推定して選ぶ', () => {
    expect(pick(['obs-src-switcher-1.0-windows.zip', 'obs-src-switcher-1.0-source.tar.xz'])).toEqual([
      ['windows', 'obs-src-switcher-1.0-windows.zip'],
    ]);
  });

  it('名前に OS の語を含むソースの一式と Windows の PDB の書庫を選ばず、本体を選ぶ', () => {
    expect(
      pick([
        'win-capture-audio-2.2.3-source-with-dependencies.tar.gz',
        'win-capture-audio-2.2.3-windows-x64-pdb.zip',
        'win-capture-audio-2.2.3-windows-x64.zip',
      ]),
    ).toEqual([['windows', 'win-capture-audio-2.2.3-windows-x64.zip']]);
  });

  // 検査値のファイルが本体より名前の辞書順で先に並んでも、ボタンが検査値のファイルを指さない (96o)。
  it('検査値のファイルを選ばず、本体を選ぶ', () => {
    expect(pick(['Beauti-Windows-0.11.2-x64.sha256', 'Beauti-Windows-0.11.2-x64.zip'])).toEqual([
      ['windows', 'Beauti-Windows-0.11.2-x64.zip'],
    ]);
  });
});

describe('assetKind', () => {
  it.each([
    ['simple-white-noise-1.1.1-source.tar.xz', 'source'],
    // 本番の掲載版 (allegromoltov/simple-pitchshift v1.1.3) のソースの一式。
    ['simple-pitchshift-1.1.3-source-with-dependencies.tar.gz', 'source'],
    // プラグインの名前に OS の語を含むソースの一式。
    ['win-capture-audio-2.2.3-source-with-dependencies.tar.gz', 'source'],
    ['obs-foo-1.0-source-macos-universal.tar.xz', 'source'],
    // 版の番号が無く OS の語を含む名前は、拡張子の直前の語でだけソースと分かる。
    ['win-capture-audio-source.tar.gz', 'source'],
    ['Beauti-Source-0.11.2.zip', 'source'],
    ['vertical-canvas-source.tar.xz', 'source'],
    ['x-src.zip', 'source'],
    ['obs-studio-plugin-command-source-0.5.1-1.fc41.src.rpm', 'source'],
    ['simple-white-noise-1.1.1-x86_64-linux-gnu-dbgsym.ddeb', 'debug'],
    ['x-1.0.0-macos-universal-dSYMs.tar.xz', 'debug'],
    ['obs-backgroundremoval-1.4.0-windows-x64-pdb.zip', 'debug'],
    ['obs-src-switcher-1.0-windows.zip', 'plugin'],
    ['source-clone-0.2.3-windows.zip', 'plugin'],
    ['osi-src-link-0.7.6-windows-x64.zip', 'plugin'],
    ['obs-command-source-0.5.1-obs28-macos-universal.pkg', 'plugin'],
    ['obs-studio-plugin-command-source-0.5.1-1.fc41.x86_64.rpm', 'plugin'],
    ['simple-white-noise-1.1.1-x86_64-linux-gnu.deb', 'plugin'],
    ['Beauti-Windows-0.11.2-x64.sha256', 'checksum'],
    ['SHA256SUMS-macos.txt', 'checksum'],
    ['checksums.txt', 'checksum'],
    // 名前の途中に md5 を含むプラグインの本体。
    ['obs-md5-tool-1.0-windows-x64.zip', 'plugin'],
  ])('%s は %s', (name, expected) => {
    expect(assetKind(name)).toBe(expected);
  });
});

describe('summarizeReadme', () => {
  it('入れ子のタグを含む段落から山かっこを残さない', () => {
    const summary = summarizeReadme('A filter plugin <scr<script>ipt>alert(1)</script> for OBS Studio.');
    expect(summary).not.toBeNull();
    expect(summary).not.toMatch(/[<>]/);
  });
});

describe('cmakeReferencesLibobs', () => {
  it('pkg-config で libobs を参照する CMakeLists.txt を受け付ける', () => {
    expect(cmakeReferencesLibobs('find_package(PkgConfig QUIET)\npkg_check_modules(LIBOBS QUIET libobs)\n')).toBe(true);
  });
});
