/**
 * Validate GitHub Wiki markdown files for broken links, anchors, fences, and sidebar coverage.
 *
 * Checks that required navigation files exist, verifies that all fenced code and
 * Mermaid blocks are balanced, validates internal page links and GFM heading
 * anchors across the wiki directory, and ensures every content page is reachable
 * from `_Sidebar.md`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REQUIRED_FILES = ['Home.md', '_Sidebar.md', '_Footer.md'];

/**
 * Convert a Markdown heading into its GitHub Flavored Markdown anchor slug.
 *
 * @param {string} heading - Raw Markdown heading text without leading `#` markers.
 * @returns {string} Lowercase GFM anchor slug matching GitHub heading ID rules.
 */
export function gfmSlug(heading) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_\s-]/gu, '')
    .replace(/ /g, '-');
}

/**
 * Extract all GFM heading slugs from a Markdown document, ignoring fenced blocks.
 *
 * @param {string} text - Full Markdown document text.
 * @returns {Set<string>} Set of GFM heading anchor slugs defined in the document.
 */
export function collectHeadings(text) {
  const anchors = new Set();
  const counts = new Map();
  let inCodeBlock = false;

  for (const line of text.split(/\r?\n/)) {
    if (line.trimStart().startsWith('```')) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) {
      continue;
    }
    const match = /^(#{1,6})\s+(.+)$/.exec(line);
    if (match) {
      const baseSlug = gfmSlug(match[2]);
      const seen = counts.get(baseSlug) ?? 0;
      counts.set(baseSlug, seen + 1);
      anchors.add(seen === 0 ? baseSlug : `${baseSlug}-${seen}`);
    }
  }

  return anchors;
}

/**
 * Validate all Markdown files in a GitHub Wiki source directory.
 *
 * @param {string} wikiDir - Path to the directory containing Wiki `.md` files.
 * @returns {string[]} List of human-readable validation error messages (empty if valid).
 */
export function validateWikiDir(wikiDir) {
  if (!fs.existsSync(wikiDir) || !fs.statSync(wikiDir).isDirectory()) {
    return [`Wiki directory does not exist: ${wikiDir}`];
  }

  const mdFiles = fs
    .readdirSync(wikiDir)
    .filter((file) => file.endsWith('.md'))
    .sort();
  const pages = new Set(mdFiles.map((file) => path.basename(file, '.md')));
  const errors = [];

  for (const requiredFile of REQUIRED_FILES) {
    if (!mdFiles.includes(requiredFile)) {
      errors.push(`Missing required wiki file: ${requiredFile}`);
    }
  }

  /** @type {Map<string, Set<string>>} */
  const anchorsByPage = new Map();
  /** @type {Map<string, string>} */
  const contentsByFile = new Map();

  for (const fname of mdFiles) {
    const page = path.basename(fname, '.md');
    const text = fs.readFileSync(path.join(wikiDir, fname), 'utf8');
    contentsByFile.set(fname, text);
    anchorsByPage.set(page, collectHeadings(text));
  }

  const sidebarTargets = new Set();

  for (const [fname, text] of contentsByFile.entries()) {
    const page = path.basename(fname, '.md');
    const fences = text.match(/^```/gm) ?? [];
    if (fences.length % 2 !== 0) {
      errors.push(
        `${fname}: Unbalanced code/Mermaid fences (${fences.length})`,
      );
    }

    // Strip fenced code blocks before scanning markdown links
    const textNoCode = text.replace(/^```[\s\S]*?^```/gm, '');
    const linkPattern = /\[([^\]]+)\]\(([^)]+)\)/g;

    for (const match of textNoCode.matchAll(linkPattern)) {
      const target = match[2].trim();
      if (
        target.startsWith('http://') ||
        target.startsWith('https://') ||
        target.startsWith('mailto:')
      ) {
        continue;
      }

      if (target.startsWith('#')) {
        const anchor = target.slice(1);
        if (!anchorsByPage.get(page)?.has(anchor)) {
          errors.push(`${fname}: Missing local anchor '#${anchor}'`);
        }
        continue;
      }

      const hashIndex = target.indexOf('#');
      const targetPage = hashIndex === -1 ? target : target.slice(0, hashIndex);
      const anchor = hashIndex === -1 ? null : target.slice(hashIndex + 1);

      if (!pages.has(targetPage)) {
        errors.push(`${fname}: Broken internal wiki link '(${target})'`);
      } else {
        if (fname === '_Sidebar.md') {
          sidebarTargets.add(targetPage);
        }
        if (anchor && !anchorsByPage.get(targetPage)?.has(anchor)) {
          errors.push(
            `${fname}: Missing anchor '#${anchor}' in target page '${targetPage}'`,
          );
        }
      }
    }
  }

  if (contentsByFile.has('_Sidebar.md')) {
    for (const page of pages) {
      if (page.startsWith('_')) {
        continue;
      }
      if (!sidebarTargets.has(page)) {
        errors.push(
          `_Sidebar.md: Orphan wiki page '${page}.md' is not linked from the sidebar`,
        );
      }
    }
  }

  return errors;
}

/**
 * Parse `--wiki-dir` CLI option while ignoring extra positional arguments (e.g. from lint-staged).
 *
 * @param {string[]} argv - CLI argument vector excluding node executable and script path.
 * @returns {string} Resolved wiki directory path.
 */
function parseWikiDirArg(argv) {
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--wiki-dir' && argv[i + 1]) {
      return argv[i + 1];
    }
    if (arg.startsWith('--wiki-dir=')) {
      return arg.slice('--wiki-dir='.length);
    }
  }

  if (fs.existsSync('docs/wiki') && fs.statSync('docs/wiki').isDirectory()) {
    return 'docs/wiki';
  }

  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  return path.join(scriptDir, 'wiki');
}

function main() {
  const wikiDir = parseWikiDirArg(process.argv.slice(2));
  const errors = validateWikiDir(wikiDir);

  if (errors.length > 0) {
    console.error('Wiki validation failed:');
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  const mdCount = fs
    .readdirSync(wikiDir)
    .filter((file) => file.endsWith('.md')).length;
  console.log(
    `Wiki validation passed: ${mdCount} markdown files in '${wikiDir}' verified (links, GFM anchors, code fences, and sidebar coverage).`,
  );
}

const isMainModule =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  main();
}
