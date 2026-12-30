import type { Child, FC } from 'hono/jsx';
import type { ImageView, PluginView, SuspendedReleaseView } from '../domain/catalog';
import { type Category, downloadChoices } from '../domain/metadata';
import type { ScanResult } from '../domain/status';
import type { Block, PageContent } from './content';
import type { Dict, Lang } from './i18n';
import { ContactButton, SearchButtons, withLang } from './layout';

const formatDate = (iso: string | null | undefined, lang: Lang) =>
  iso ? new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(new Date(iso)) : '-';
const formatDateTime = (iso: string | null | undefined, lang: Lang) =>
  iso
    ? `${new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(
        new Date(iso),
      )} UTC`
    : '-';
const formatSize = (bytes: number, lang: Lang) =>
  new Intl.NumberFormat(lang, { style: 'unit', unit: 'megabyte', maximumFractionDigits: 1 }).format(bytes / 1_000_000);

export const CategoryTag: FC<{ category: Category; t: Dict; lang: Lang }> = ({ category, t, lang }) => (
  <a class={`tag ${category}`} href={withLang(`/?category=${category}`, lang)}>
    {t.categories[category]}
  </a>
);

export const StatusBadge: FC<{ view: PluginView; t: Dict }> = ({ view, t }) => (
  <span class={`status ${view.status}`}>{t.status[view.status]}</span>
);

// 概要は画面の言語の機械翻訳を表示し、自動翻訳である旨と原文へのリンクを添える。翻訳も外部データとしてエスケープする。
export function summaryFor(view: PluginView, lang: Lang, showOriginal: boolean) {
  if (!view.summary) return null;
  const translated = view.summaryLang !== lang ? view.translations[lang] : undefined;
  if (!translated || showOriginal) return { text: view.summary, translated: false, available: Boolean(translated) };
  return { text: translated, translated: true, available: true };
}

export const Summary: FC<{ view: PluginView; t: Dict; lang: Lang; showOriginal: boolean; path?: string }> = ({
  view,
  t,
  lang,
  showOriginal,
  path,
}) => {
  const summary = summaryFor(view, lang, showOriginal);
  if (!summary) return null;
  return (
    <>
      <p class="summary" lang={summary.translated ? lang : 'und'}>
        {summary.text}
      </p>
      {path ? (
        summary.translated ? (
          <p class="untrusted-note">
            {t.machineTranslated} <a href={withLang(`${path}?orig=1`, lang)}>{t.showOriginal}</a>
          </p>
        ) : summary.available ? (
          <p class="untrusted-note">
            {t.summaryOriginal} <a href={withLang(path, lang)}>{t.showTranslation}</a>
          </p>
        ) : (
          <p class="untrusted-note">{t.summaryOriginal}</p>
        )
      ) : summary.translated ? (
        <p class="untrusted-note">{t.machineTranslatedShort}</p>
      ) : null}
    </>
  );
};

// 固定ページの本文の URL をリンクにする。本文はこのプラットフォームが書いた文に限る。
// <owner> のような置き換え用の語を含む例の URL はリンクにしない。
const URL_TOKEN = /https?:\/\/[^\s「」"()]+/g;
const TRAILING = /[.,、。:;!?」』）)]+$/;
export const Linkified: FC<{ text: string }> = ({ text }) => {
  const parts: Array<string | { href: string }> = [];
  let last = 0;
  for (const match of text.matchAll(URL_TOKEN)) {
    const start = match.index ?? 0;
    const token = match[0];
    const url = token.replace(TRAILING, '');
    if (url.includes('<') || url.includes('>')) continue;
    parts.push(text.slice(last, start), { href: url });
    last = start + url.length;
  }
  parts.push(text.slice(last));
  return (
    <>
      {parts.map((part) =>
        typeof part === 'string' ? (
          part
        ) : (
          <a href={part.href} rel="noopener noreferrer">
            {part.href}
          </a>
        ),
      )}
    </>
  );
};

// 申告がない項目を、作者が明示した「なし」と区別する。
const PricingTags: FC<{ view: PluginView; t: Dict }> = ({ view, t }) => (
  <>
    <li>
      <span class="pill">
        {view.declarations?.paidFeatures === false && view.declarations.paidServices?.length === 0
          ? t.tagFreeOfCharge
          : t.tagFree}
      </span>
    </li>
    {view.declarations?.paidFeatures == null || view.declarations.paidServices == null ? (
      <li>
        <span class="pill">{t.tagPricingUnknown}</span>
      </li>
    ) : null}
    {view.declarations?.restrictedAssets == null ? (
      <li>
        <span class="pill">{t.tagAssetsUnknown}</span>
      </li>
    ) : view.declarations.restrictedAssets ? (
      <li>
        <span class="pill">{t.tagRestricted}</span>
      </li>
    ) : view.licenseOpen ? (
      <li>
        <span class="pill">{t.tagCommercial}</span>
      </li>
    ) : null}
    {view.declarations?.paidFeatures === true ? (
      <li>
        <span class="pill">{t.tagPaidFeatures}</span>
      </li>
    ) : null}
    {(view.declarations?.paidServices?.length ?? 0) > 0 ? (
      <li>
        <span class="pill">{t.tagPaidServices}</span>
      </li>
    ) : null}
  </>
);

// 料金と利用の条件。倉庫くんが確かめた事実と、作者の申告を、見出しで分けて出す (ADR 0018)。
// 申告の値と支援のリンクは作者が書くため、表示はエスケープし、リンクは宣言ファイルの判定で許可した宛先だけにする。
const Pricing: FC<{ view: PluginView; t: Dict }> = ({ view, t }) => {
  const declared = view.declarations;
  const flag = (value: boolean | null | undefined) =>
    value === null || value === undefined ? t.notDeclared : value ? t.declaredYes : t.declaredNo;
  const services = declared?.paidServices;
  return (
    <section class="pricing">
      <h2 class="bar">{t.pricingHeading}</h2>
      <h3>{t.pricingChecked}</h3>
      <table class="info">
        <tbody>
          <tr>
            <th scope="row">{t.acquisition}</th>
            <td>{t.acquisitionFree}</td>
          </tr>
          <tr>
            <th scope="row">{t.license}</th>
            <td>
              <a href={`https://spdx.org/licenses/${encodeURIComponent(view.license)}.html`} rel="noopener noreferrer">
                <span translate="no">{view.license}</span>
              </a>
              {view.licenseOpen ? ` (${t.licenseOpen})` : null}
            </td>
          </tr>
          {/* 商用利用は、確かめたコードのライセンスと、作者の申告の同梱素材とを分けて書く。どちらかだけでは商用利用の可否を言い切れないため。 */}
          <tr>
            <th scope="row">{t.commercialUse}</th>
            <td>
              {view.licenseOpen ? <p>{t.commercialCode}</p> : null}
              <p class="declared-text">
                {declared?.restrictedAssets === true
                  ? t.commercialAssetsRestricted
                  : declared?.restrictedAssets === false
                    ? t.commercialAssetsNone
                    : t.commercialAssetsUndeclared}
                {(services?.length ?? 0) > 0 ? ` ${t.commercialServices}` : null}
              </p>
            </td>
          </tr>
        </tbody>
      </table>
      <h3>{t.pricingDeclared}</h3>
      {declared?.paidFeatures == null || services == null || declared?.restrictedAssets == null ? (
        <p>{t.unknownTerms}</p>
      ) : null}
      <table class="info declared">
        <tbody>
          <tr>
            <th scope="row">{t.paidFeatures}</th>
            <td>{flag(declared?.paidFeatures)}</td>
          </tr>
          <tr>
            <th scope="row">{t.paidServices}</th>
            <td>
              {services === null || services === undefined ? (
                t.notDeclared
              ) : services.length === 0 ? (
                t.declaredNo
              ) : (
                <span lang="und">{services.join(', ')}</span>
              )}
            </td>
          </tr>
          <tr>
            <th scope="row">{t.restrictedAssets}</th>
            <td>
              {flag(declared?.restrictedAssets)}
              {declared?.restrictedAssets ? ` ${t.restrictedNote}` : null}
            </td>
          </tr>
          <tr>
            <th scope="row">{t.supportLink}</th>
            <td>
              {declared?.supportUrl ? (
                <a href={declared.supportUrl} rel="noopener noreferrer nofollow ugc">
                  <span translate="no">{declared.supportUrl}</span>
                </a>
              ) : (
                t.notDeclared
              )}
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  );
};

export const PluginCards: FC<{ items: PluginView[]; t: Dict; lang: Lang }> = ({ items, t, lang }) =>
  items.length === 0 ? (
    <p>{t.noResults}</p>
  ) : (
    <ol class="cards">
      {items.map((view) => (
        <li>
          <div class="card-head">
            {view.images.logo ? (
              <img
                class="logo"
                src={`/plugins/${view.id}/logo?v=${view.images.logo.sha}`}
                width={view.images.logo.width}
                height={view.images.logo.height}
                alt=""
                loading="lazy"
              />
            ) : null}
            <a href={withLang(`/plugins/${view.id}`, lang)} translate="no">
              {view.name}
            </a>
            <span class="ver">{view.listedRelease?.tag}</span>
          </div>
          <ul class="tags">
            <li>
              <CategoryTag category={view.category} t={t} lang={lang} />
            </li>
            {view.os.map((os) => (
              <li>
                <span class="pill">{t.os[os]}</span>
              </li>
            ))}
            <PricingTags view={view} t={t} />
          </ul>
          <Summary view={view} t={t} lang={lang} showOriginal={false} />
          <p class="meta">
            <span translate="no">{view.owner}</span> | {t.updated} {formatDate(view.listedRelease?.publishedAt, lang)}
            {view.downloads
              ? ` | ${t.downloadsShort} ${new Intl.NumberFormat(lang).format(view.downloads.total)}`
              : null}
          </p>
        </li>
      ))}
    </ol>
  );

export const SearchForm: FC<{
  t: Dict;
  lang: Lang;
  keyword?: string;
  os?: string;
  category?: string;
  categories: readonly Category[];
}> = ({ t, lang, keyword, os, category, categories }) => (
  <search>
    <form class="search" method="get" action="/">
      <input type="hidden" name="lang" value={lang} />
      <div class="row">
        <input
          type="search"
          name="q"
          value={keyword ?? ''}
          placeholder={t.searchPlaceholder}
          aria-label={t.searchPlaceholder}
          maxlength={100}
        />
        <SearchButtons t={t} />
      </div>
      <div class="row">
        <label>
          {t.osLabel}{' '}
          <select name="os">
            <option value="">{t.osAll}</option>
            {(['windows', 'macos', 'linux'] as const).map((value) => (
              <option value={value} selected={os === value}>
                {t.os[value]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t.categoryLabel}{' '}
          <select name="category">
            <option value="">{t.categoryAll}</option>
            {categories.map((value) => (
              <option value={value} selected={category === value}>
                {t.categories[value]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p class="ai-search-hint">{t.aiSearchHint}</p>
    </form>
  </search>
);

// 右の列の区画。幅の狭い画面用では、見出しを押すと開く部品にして、閉じた状態で表示する。
const SideSection: FC<{ title: string; collapsible: boolean; children?: Child }> = ({
  title,
  collapsible,
  children,
}) =>
  collapsible ? (
    <details class="side-box">
      <summary>{title}</summary>
      <div class="side-body">{children}</div>
    </details>
  ) : (
    <section class="side-box">
      <h2>{title}</h2>
      {children}
    </section>
  );

export const SideCommon: FC<{
  t: Dict;
  lang: Lang;
  listed: number;
  lastSyncedAt: string | null;
  latest: PluginView[];
  weekly: PluginView[];
  collapsible: boolean;
}> = ({ t, lang, listed, lastSyncedAt, latest, weekly, collapsible }) => (
  <>
    {latest.length > 0 ? (
      <SideSection title={t.sideLatestTitle} collapsible={collapsible}>
        <ul class="latest">
          {latest.map((view) => (
            <li>
              <a href={withLang(`/plugins/${view.id}`, lang)} translate="no">
                {view.name}
              </a>
              <span class="meta">
                {t.categories[view.category]} | {formatDate(view.createdAt, lang)}
              </span>
            </li>
          ))}
        </ul>
      </SideSection>
    ) : null}
    {weekly.length > 0 ? (
      <SideSection title={t.sideWeeklyTitle} collapsible={collapsible}>
        <ol class="weekly">
          {weekly.map((view) => (
            <li>
              <a href={withLang(`/plugins/${view.id}`, lang)} translate="no">
                {view.name}
              </a>
              <span class="meta">{new Intl.NumberFormat(lang).format(view.downloads?.weekly ?? 0)}</span>
            </li>
          ))}
        </ol>
        <p class="note">{t.downloadsNote}</p>
      </SideSection>
    ) : null}
    <SideSection title={t.sideAgentTitle} collapsible={collapsible}>
      <p>{t.sideAgentBody}</p>
      <p class="example">{t.sideAgentExample}</p>
      <p>
        <a href={withLang('/about#mcp', lang)}>{t.sideAgentLink}</a>
      </p>
      <p>{t.sideAgentBuild}</p>
      <p>
        <a href="/llms.txt">{t.sideAgentLlms}</a>
      </p>
    </SideSection>
    <SideSection title={t.sideListingTitle} collapsible={collapsible}>
      <ul>
        {t.sideListingItems.map((item) => (
          <li>{item}</li>
        ))}
      </ul>
      <p>
        <a href={withLang('/policy', lang)}>{t.sidePolicy}</a> | <a href={withLang('/report', lang)}>{t.sideReport}</a>
      </p>
    </SideSection>
    <SideSection title={t.sideSubmitTitle} collapsible={collapsible}>
      <p>{t.sideSubmitBody}</p>
      <p>
        <a href={withLang('/submit', lang)}>{t.sideSubmitLink}</a>
      </p>
    </SideSection>
    <SideSection title={t.sideStatsTitle} collapsible={collapsible}>
      <p>
        {t.sideStatsListed(listed)}
        <br />
        {t.sideStatsSynced} {formatDateTime(lastSyncedAt, lang)}
      </p>
    </SideSection>
  </>
);

export const SideRelated: FC<{
  t: Dict;
  lang: Lang;
  sameAuthor: PluginView[];
  sameCategory: PluginView[];
  collapsible: boolean;
}> = ({ t, lang, sameAuthor, sameCategory, collapsible }) => (
  <>
    {sameAuthor.length > 0 ? (
      <SideSection title={t.sameAuthor} collapsible={collapsible}>
        <ul>
          {sameAuthor.map((view) => (
            <li>
              <a href={withLang(`/plugins/${view.id}`, lang)} translate="no">
                {view.name}
              </a>
            </li>
          ))}
        </ul>
      </SideSection>
    ) : null}
    {sameCategory.length > 0 ? (
      <SideSection title={t.sameCategory} collapsible={collapsible}>
        <ul>
          {sameCategory.map((view) => (
            <li>
              <a href={withLang(`/plugins/${view.id}`, lang)} translate="no">
                {view.name}
              </a>
            </li>
          ))}
        </ul>
      </SideSection>
    ) : null}
  </>
);

const checkLabel = (t: Dict, result: ScanResult | undefined) => {
  if (!result) return t.check.pending;
  if (result === 'not_found') return t.malwarebazaarNotFound;
  return t.check[result];
};

// 説明の画像は表示用の WebP で出し、詳細ページを軽くする。GIF は閉じた details の中に置き、開いたときだけ読み込ませる。
// 閉じた details の中の img は loading="lazy" のときだけ読み込まれないため、GIF には必ず付ける。
const Shot: FC<{ view: PluginView; image: ImageView; t: Dict }> = ({ view, image, t }) => {
  const alt = t.imageAlt.replace('{name}', view.name);
  const original = `/plugins/${view.id}/image?v=${image.sha}`;
  const preview = image.preview ? (
    <img
      src={`/plugins/${view.id}/preview?v=${image.sha}`}
      width={image.preview.width}
      height={image.preview.height}
      alt={alt}
    />
  ) : null;
  if (image.type !== 'image/gif') {
    return <p class="shot">{preview ?? <img src={original} width={image.width} height={image.height} alt={alt} />}</p>;
  }
  return (
    <details class="shot anim">
      <summary>
        {preview ?? (
          // CSP が style 属性を許さないため、縦横比は SVG の viewBox で保つ。
          <svg
            class="placeholder"
            viewBox={`0 0 ${image.width} ${image.height}`}
            width={image.width}
            height={image.height}
            role="img"
            aria-label={alt}
          />
        )}
        <span class="play">▶ {t.playAnimation}</span>
      </summary>
      <img src={original} width={image.width} height={image.height} alt={alt} loading="lazy" />
    </details>
  );
};

// 止めた版の警告。すでにダウンロードした人に、版と配布物と掲載の期間を知らせる。
export const SuspendedReleases: FC<{ releases: SuspendedReleaseView[]; t: Dict; lang: Lang }> = ({
  releases,
  t,
  lang,
}) =>
  releases.length === 0 ? null : (
    <section class="callout suspended-releases">
      <h2>{t.suspendedReleasesTitle}</h2>
      <ul>
        {releases.map((release) => (
          <SuspendedReleaseItem release={release} t={t} lang={lang} />
        ))}
      </ul>
    </section>
  );

const SuspendedReleaseItem: FC<{ release: SuspendedReleaseView; t: Dict; lang: Lang }> = ({ release, t, lang }) => (
  <li>
    <b translate="no">{t.suspendedReleaseLabel(release.tag)}</b>: {t.suspendedReasons[release.reason]}
    {release.note ? (
      <p>
        <span lang="und">{release.note}</span>
      </p>
    ) : null}
    {release.listedFrom ? (
      <p>
        {t.listedPeriod(
          formatDateTime(release.listedFrom, lang),
          release.listedUntil ? formatDateTime(release.listedUntil, lang) : null,
        )}
      </p>
    ) : null}
    <ul>
      {release.assets.map((asset) => (
        <li>
          <span translate="no">{asset.name}</span>
          <div class="hash">SHA-256: {asset.digest.replace(/^sha256:/, '')}</div>
        </li>
      ))}
    </ul>
  </li>
);

// 告知ページ。止めた版を、止めた日時の新しい順に並べる。
export const NoticesPage: FC<{
  items: Array<{ view: PluginView; release: SuspendedReleaseView }>;
  t: Dict;
  lang: Lang;
}> = ({ items, t, lang }) => (
  <>
    <h1>{t.noticesTitle}</h1>
    <p>{t.noticesIntro}</p>
    {items.length === 0 ? (
      <p>{t.noticesEmpty}</p>
    ) : (
      <ul class="notices">
        {items.map(({ view, release }) => (
          <li>
            <a href={withLang(`/plugins/${view.id}`, lang)} translate="no">
              {view.name}
            </a>
            <ul>
              <SuspendedReleaseItem release={release} t={t} lang={lang} />
            </ul>
          </li>
        ))}
      </ul>
    )}
  </>
);

export const PluginDetail: FC<{ view: PluginView; t: Dict; lang: Lang; showOriginal: boolean }> = ({
  view,
  t,
  lang,
  showOriginal,
}) => {
  const head = (
    <>
      <p class="breadcrumb">
        <a href={withLang('/', lang)}>{t.library}</a> &gt;{' '}
        <a href={withLang(`/?category=${view.category}`, lang)}>{t.categories[view.category]}</a>
      </p>
      <div class="title">
        {view.status === 'listed' && view.images.logo ? (
          <img
            class="logo"
            src={`/plugins/${view.id}/logo?v=${view.images.logo.sha}`}
            width={view.images.logo.width}
            height={view.images.logo.height}
            alt=""
          />
        ) : null}
        <h1 translate="no">{view.name}</h1>
      </div>
      <ul class="tags">
        <li>
          <CategoryTag category={view.category} t={t} lang={lang} />
        </li>
        {view.status !== 'listed' ? (
          <li>
            <StatusBadge view={view} t={t} />
          </li>
        ) : (
          <PricingTags view={view} t={t} />
        )}
      </ul>
    </>
  );

  if (view.status !== 'listed' || !view.listedRelease) {
    // 検査待ちのプラグインは詳細ページを 404 にするため、ここに来るのは停止と掲載終了だけ。
    const message = view.status === 'removed' ? t.removedDetail : t.suspendedDetail;
    return (
      <>
        {head}
        <p class="callout">
          <span class="label">{t.cautionLabel}</span>
          {message}
        </p>
        {view.status === 'suspended' && view.suspendedReason ? (
          <p>
            {t.reasonLabel}: <span lang="und">{view.suspendedReason}</span>
          </p>
        ) : null}
        <SuspendedReleases releases={view.suspendedReleases} t={t} lang={lang} />
        <p>
          <a href={withLang('/report', lang)}>{t.reportPlugin}</a>
        </p>
      </>
    );
  }

  const release = view.listedRelease;
  // GitHub の API が返す配布先にも、掲載リポジトリ以外には参照元を送らない。
  const releaseRel = (href: string) => {
    const url = URL.parse(href);
    return url?.origin === 'https://github.com' &&
      url.pathname.toLowerCase().startsWith(`${new URL(view.githubUrl).pathname.toLowerCase()}/releases/`)
      ? 'noopener'
      : 'noopener noreferrer';
  };
  const choices = downloadChoices(release.assets);
  return (
    <>
      {head}
      <Summary view={view} t={t} lang={lang} showOriginal={showOriginal} path={`/plugins/${view.id}`} />
      {/* 止めた版の警告は、利用者がダウンロードボタンを押す前に読めるよう、ボタンより上に置く (docs/design/ui.md)。 */}
      <SuspendedReleases releases={view.suspendedReleases} t={t} lang={lang} />
      {view.images.image ? <Shot view={view} image={view.images.image} t={t} /> : null}
      <div class="download">
        {/* OS ごとのボタン。デバッグ用とソースは「配布物と検査」にだけ出す。選べる配布物が無ければリリースのページへ (docs/design/ui.md)。 */}
        {choices.length > 0 ? (
          choices.map(({ os, asset }) => (
            <div class="download-item">
              <a class="button" href={asset.downloadUrl} rel={releaseRel(asset.downloadUrl)}>
                {os ? t.downloadFor(t.os[os]) : t.download}
              </a>
              <p>
                {release.tag} / <span translate="no">{asset.name}</span> / {formatSize(asset.size, lang)}
              </p>
            </div>
          ))
        ) : (
          <div class="download-item">
            <a class="button" href={release.htmlUrl} rel={releaseRel(release.htmlUrl)}>
              {t.download}
            </a>
          </div>
        )}
        {/* README が無いリポジトリでは #readme が無視されてトップが開くため、README の有無で分けない (docs/design/ui.md)。 */}
        <a class="button secondary" href={`${view.githubUrl}#readme`} rel="noopener">
          {t.readmeButton}
        </a>
        <p>{t.downloadNote}</p>
      </div>

      <Pricing view={view} t={t} />

      <h2 class="bar">{t.version}</h2>
      <table class="info">
        <tbody>
          <tr>
            <th scope="row">{t.author}</th>
            <td translate="no">{view.owner}</td>
          </tr>
          <tr>
            <th scope="row">{t.supportedOs}</th>
            <td>{view.os.length > 0 ? view.os.map((os) => t.os[os]).join(', ') : t.unknown}</td>
          </tr>
          <tr>
            <th scope="row">{t.builtWithObs}</th>
            <td>{view.listedRelease?.obsBuildVersion ?? t.unknown}</td>
          </tr>
          <tr>
            <th scope="row">{t.version}</th>
            <td>
              {release.tag} ({formatDate(release.publishedAt, lang)})
            </td>
          </tr>
          <tr>
            <th scope="row">{t.commit}</th>
            <td class="hash">{release.commitSha.slice(0, 12)}</td>
          </tr>
          <tr>
            <th scope="row">{t.source}</th>
            <td>
              <a href={view.githubUrl} rel="noopener">
                {t.repository}
              </a>
            </td>
          </tr>
          <tr>
            <th scope="row">{t.releases}</th>
            <td>
              <a href={view.releasesUrl} rel="noopener">
                {t.releaseList}
              </a>
            </td>
          </tr>
          {view.downloads ? (
            <tr>
              <th scope="row">{t.downloadsLabel}</th>
              <td>
                {new Intl.NumberFormat(lang).format(view.downloads.total)}{' '}
                <span class="note">{t.downloadsAsOf.replace('{date}', formatDate(view.downloads.day, lang))}</span>
                <br />
                <span class="note">{t.downloadsNote}</span>
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>

      <h2 class="bar">{t.filesAndChecks}</h2>
      <ul class="files">
        {release.assets.map((asset) => (
          <li>
            <div class="name">
              <a href={asset.downloadUrl} rel={releaseRel(asset.downloadUrl)} translate="no">
                {asset.name}
              </a>{' '}
              <span class="meta">{formatSize(asset.size, lang)}</span>
            </div>
            <div class="hash">SHA-256: {asset.digest.replace(/^sha256:/, '')}</div>
            <ul class="checks">
              <li>
                MalwareBazaar: {checkLabel(t, asset.scans.malwarebazaar?.result)},{' '}
                {formatDateTime(asset.scans.malwarebazaar?.scannedAt, lang)}
              </li>
            </ul>
          </li>
        ))}
      </ul>
      <p>{t.noDetectionNotSafe}</p>

      <h2 class="bar">{t.cautions}</h2>
      <ul>
        {t.cautionItems.map((item) => (
          <li>{item}</li>
        ))}
      </ul>
      <p>
        <a href={withLang('/report', lang)}>{t.reportPlugin}</a>
      </p>
    </>
  );
};

const BlockView: FC<{ block: Block; origin: string; t: Dict; lang: Lang }> = ({ block, origin, t, lang }) => {
  const fill = (text: string) => text.replaceAll('{{ORIGIN}}', origin);
  if (typeof block === 'string') {
    return (
      <p>
        <Linkified text={fill(block)} />
      </p>
    );
  }
  if ('contact' in block) return <ContactButton t={t} lang={lang} />;
  if ('code' in block) {
    return (
      <pre class="code">
        <code>{fill(block.code)}</code>
      </pre>
    );
  }
  return (
    <ul class="blocks">
      {block.list.map((item) => (
        <li>
          <Linkified text={fill(item)} />
        </li>
      ))}
    </ul>
  );
};

export const StaticPage: FC<{
  content: PageContent;
  t: Dict;
  lang: Lang;
  path: string;
  anchorMcp: boolean;
  origin: string;
  authoritative: Lang;
  // 作者向けの最重要の文を、ページの先頭の枠に出す (/submit と /policy)。
  authorImportant?: boolean;
}> = ({ content, t, lang, path, anchorMcp, origin, authoritative, authorImportant }) => (
  <>
    <h1>{content.title}</h1>
    {lang !== authoritative ? (
      <p class="translation-note">
        {authoritative === 'ja' ? t.translationNoteJa : t.translationNote}{' '}
        <a href={withLang(path, authoritative)}>{authoritative === 'ja' ? t.japaneseVersion : t.englishVersion}</a>
      </p>
    ) : null}
    {authorImportant ? (
      <div class="author-important" role="note">
        <p class="label">{t.authorImportantLabel}</p>
        <p>{t.authorImportant}</p>
      </div>
    ) : null}
    {content.sections.map((section, index) => (
      <section id={section.id ?? (anchorMcp && index === 1 ? 'mcp' : undefined)}>
        <h2 class="bar">{section.heading}</h2>
        {section.paragraphs.map((block) => (
          <BlockView block={block} origin={origin} t={t} lang={lang} />
        ))}
        {anchorMcp && index === 1 && (
          <p>
            <a href="https://glama.ai/mcp/connectors/io.github.AllegroMoltoV/plugin-soko-kun">Glama</a>
          </p>
        )}
      </section>
    ))}
  </>
);
