import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = new Map();
for (let index = 2; index < process.argv.length; index += 2) {
  args.set(process.argv[index], process.argv[index + 1]);
}

const outputDirectory = resolve(args.get('--output') ?? 'dist/user-manual');
const commit = args.get('--commit') ?? process.env.GITHUB_SHA ?? 'local-development';
const run = args.get('--run') ?? process.env.GITHUB_RUN_ID ?? 'local-development';
const release = process.argv.includes('--release');
const htmlOnly = process.argv.includes('--html-only');
const manifest = JSON.parse(readFileSync('docs/story-evidence.json', 'utf8'));
const source = readFileSync('docs/USER_MANUAL.md', 'utf8');

if (release) {
  const incomplete = manifest.stories.filter((story) => story.status !== 'verified');
  if (incomplete.length > 0) {
    throw new Error(
      `Release manual blocked: unverified stories: ${incomplete.map((story) => story.id).join(', ')}`,
    );
  }
}

const missingScreenshots = manifest.stories
  .filter((story) => story.status === 'verified')
  .flatMap((story) => story.criteria)
  .flatMap((criterion) => criterion.screenshots)
  .filter((screenshot) => !existsSync(screenshot));
if (missingScreenshots.length > 0) {
  throw new Error(
    `Manual references missing verified screenshots: ${missingScreenshots.join(', ')}`,
  );
}

const version = release ? `MVP ${commit.slice(0, 7)}` : 'Development preview';
const metadata = new Map([
  ['Version', version],
  ['Git commit', `\`${commit}\``],
  ['GitHub Actions run', `\`${run}\``],
]);
const catalogueRef = /^[0-9a-f]{7,40}$/i.test(commit) ? commit : 'main';
const catalogue = `https://github.com/charifmahmoudi/Invite-someone-app/blob/${catalogueRef}/docs/FEATURES.md`;
// Pandoc supplies the document title. Use the story anchors in both formats.
const renderedSource = source
  .replace(/^# Invite MVP user manual\s*\n/, '')
  .replaceAll('](./FEATURES.md)', `](${catalogue})`)
  .replace(
    /^\|[ \t]*(Version|Git commit|GitHub Actions run)[ \t]*\|[^|\n]*\|[ \t]*$/gm,
    (_row, label) => {
      if (!metadata.has(label)) throw new Error(`Duplicate metadata row: ${label}`);
      const value = metadata.get(label);
      metadata.delete(label);
      return `| ${label} | ${value} |`;
    },
  );
if (metadata.size) throw new Error(`Missing metadata: ${[...metadata.keys()].join(', ')}`);

mkdirSync(outputDirectory, { recursive: true });
const temporarySource = resolve(outputDirectory, '.USER_MANUAL.rendered.md');
const htmlOutput = resolve(outputDirectory, 'invite-mvp-user-manual.html');
const pdfOutput = resolve(outputDirectory, 'invite-mvp-user-manual.pdf');
writeFileSync(temporarySource, renderedSource);

try {
  execFileSync('pandoc', [
    temporarySource,
    '--from=markdown+gfm_auto_identifiers',
    '--resource-path',
    [resolve('docs'), resolve('.')].join(delimiter),
    '--standalone',
    '--embed-resources',
    '--toc',
    '--toc-depth=3',
    '--metadata',
    'title=Invite MVP user manual',
    '--css',
    resolve('docs/user-manual.css'),
    '--output',
    htmlOutput,
  ]);
  const html = readFileSync(htmlOutput, 'utf8');
  for (const story of manifest.stories) {
    if (!html.includes(`id="${story.manualAnchor}"`)) {
      throw new Error(`Missing manual heading: ${story.manualAnchor}`);
    }
  }
  for (const [, target] of html.matchAll(/href="#([^"]+)"/g)) {
    if (!html.includes(`id="${target}"`)) throw new Error(`Broken manual link: #${target}`);
  }
  for (const [, src] of html.matchAll(/<img\b[^>]*\bsrc="([^"]*)"/gi)) {
    if (!src.startsWith('data:image/')) throw new Error('Manual image was not embedded.');
  }
  if (!htmlOnly) {
    const profile = mkdtempSync(resolve(tmpdir(), 'invite-manual-'));
    try {
      rmSync(pdfOutput, { force: true });
      execFileSync(process.env.CHROME_BIN || 'google-chrome', [
        '--headless',
        '--disable-background-networking',
        '--disable-extensions',
        '--no-pdf-header-footer',
        `--user-data-dir=${profile}`,
        `--print-to-pdf=${pdfOutput}`,
        pathToFileURL(htmlOutput).href,
      ], { timeout: 60_000 });
      const printed = execFileSync('pdftotext', [pdfOutput, '-'], { encoding: 'utf8' })
        .replace(/\s+/g, '');
      for (const expected of [commit, run, ...manifest.stories.map((story) => story.id)]) {
        if (!printed.includes(expected)) throw new Error(`Missing PDF content: ${expected}`);
      }
    } finally {
      rmSync(profile, { recursive: true, force: true });
    }
  }
} finally {
  rmSync(temporarySource, { force: true });
}

console.log(`Generated ${htmlOutput}`);
if (!htmlOnly) console.log(`Generated ${pdfOutput}`);
