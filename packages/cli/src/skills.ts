import { access, cp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export type SvedocsSkillTier = 'core' | 'optional';

export const svedocsSkillCatalog = [
  {
    name: 'use-svedocs',
    tier: 'core',
    summary: 'Build, extend, and maintain svedocs documentation sites.'
  },
  {
    name: 'configure-svedocs',
    tier: 'core',
    summary: 'Configure and validate svedocs.config.ts and providers.'
  },
  {
    name: 'customize-svedocs-theme',
    tier: 'core',
    summary: 'Customize tokens, theme slots, Svelte components, and styles.'
  },
  {
    name: 'build-svedocs-landing',
    tier: 'core',
    summary: 'Create or refine default and localized landing experiences.'
  },
  {
    name: 'localize-svedocs',
    tier: 'core',
    summary: 'Add and maintain multilingual docs, links, search scope, and SEO.'
  },
  {
    name: 'sync-svedocs',
    tier: 'optional',
    summary: 'Keep svedocs documentation accurate and fresh alongside code changes.'
  },
  {
    name: 'write-svedocs',
    tier: 'optional',
    summary: 'Documentation authoring/collaboration rules and multilingual humanizer.'
  }
] as const;

export type SvedocsSkillDefinition = typeof svedocsSkillCatalog[number];
export type SvedocsSkillName = SvedocsSkillDefinition['name'];

export const defaultSkillsDir = '.agents/skills';

const catalogByName = new Map<string, SvedocsSkillDefinition>(
  svedocsSkillCatalog.map((skill) => [skill.name, skill])
);

export function getCoreSkillNames(): SvedocsSkillName[] {
  return svedocsSkillCatalog
    .filter((skill) => skill.tier === 'core')
    .map((skill) => skill.name);
}

export function getOptionalSkillNames(): SvedocsSkillName[] {
  return svedocsSkillCatalog
    .filter((skill) => skill.tier === 'optional')
    .map((skill) => skill.name);
}

export function getAllSkillNames(): SvedocsSkillName[] {
  return svedocsSkillCatalog.map((skill) => skill.name);
}

export function isOptionalSkill(name: SvedocsSkillName): boolean {
  return catalogByName.get(name)?.tier === 'optional';
}

export function resolveSkillSelection(inputs: string[]): SvedocsSkillName[] {
  const tokens = inputs
    .flatMap((value) => value.split(','))
    .map((token) => token.trim())
    .filter((token) => token.length > 0);
  if (tokens.length === 0) {
    throw new Error(formatSkillSelectionError('No skills were specified.'));
  }

  const selected = new Set<SvedocsSkillName>();
  for (const token of tokens) {
    if (token === 'all') {
      for (const name of getAllSkillNames()) selected.add(name);
      continue;
    }
    if (token === 'core') {
      for (const name of getCoreSkillNames()) selected.add(name);
      continue;
    }
    if (token === 'optional') {
      for (const name of getOptionalSkillNames()) selected.add(name);
      continue;
    }
    const definition = catalogByName.get(token);
    if (!definition) {
      throw new Error(formatSkillSelectionError(`Unknown skill "${token}".`));
    }
    selected.add(definition.name);
  }

  return svedocsSkillCatalog
    .map((skill) => skill.name)
    .filter((name) => selected.has(name));
}

export function resolveCreateSkillSelection(additionalInputs: string[]): {
  skills: SvedocsSkillName[];
  optionalSkills: SvedocsSkillName[];
} {
  const selected = new Set<SvedocsSkillName>(getCoreSkillNames());
  if (additionalInputs.length > 0) {
    for (const name of resolveSkillSelection(additionalInputs)) {
      selected.add(name);
    }
  }
  const skills = svedocsSkillCatalog
    .map((skill) => skill.name)
    .filter((name) => selected.has(name));
  return {
    skills,
    optionalSkills: skills.filter(isOptionalSkill)
  };
}

export function resolveSkillsTargetDir(projectRoot: string, dir?: string): string {
  const chosen = (dir ?? defaultSkillsDir).trim();
  if (!chosen) {
    throw new Error('Skills directory path cannot be empty.');
  }
  return path.resolve(projectRoot, chosen);
}

export async function resolveBundledSkillsSource(): Promise<string> {
  const candidates = [
    new URL('./skills', import.meta.url),
    new URL('../skills', import.meta.url),
    new URL('../../../skills', import.meta.url),
    new URL('../../../../skills', import.meta.url)
  ].map((url) => fileURLToPath(url));
  for (const candidate of candidates) {
    if (await pathExists(path.join(candidate, 'use-svedocs', 'SKILL.md'))) {
      return candidate;
    }
  }
  throw new Error(`Bundled Agent Skills were not found. Checked: ${candidates.join(', ')}`);
}

export interface InstallSkillsOptions {
  destinationRoot: string;
  skills: SvedocsSkillName[];
  dir?: string;
  force?: boolean;
  dryRun?: boolean;
}

export interface InstallSkillsResult {
  targetDir: string;
  installed: SvedocsSkillName[];
  updated: SvedocsSkillName[];
  skipped: SvedocsSkillName[];
}

export async function installSkills(options: InstallSkillsOptions): Promise<InstallSkillsResult> {
  const sourceRoot = await resolveBundledSkillsSource();
  const targetDir = resolveSkillsTargetDir(options.destinationRoot, options.dir);
  const installed: SvedocsSkillName[] = [];
  const updated: SvedocsSkillName[] = [];
  const skipped: SvedocsSkillName[] = [];

  for (const skill of options.skills) {
    const source = path.join(sourceRoot, skill);
    if (!await pathExists(path.join(source, 'SKILL.md'))) {
      throw new Error(`Bundled skill "${skill}" was not found at ${source}.`);
    }
    const target = path.join(targetDir, skill);
    const exists = await pathExists(target);
    if (exists && !options.force) {
      skipped.push(skill);
      continue;
    }
    if (exists) {
      updated.push(skill);
      if (!options.dryRun) {
        await rm(target, { recursive: true, force: true });
        await mkdir(targetDir, { recursive: true });
        await cp(source, target, { recursive: true });
      }
      continue;
    }
    installed.push(skill);
    if (!options.dryRun) {
      await mkdir(targetDir, { recursive: true });
      await cp(source, target, { recursive: true });
    }
  }

  return { targetDir, installed, updated, skipped };
}

export interface RemoveSkillsOptions {
  destinationRoot: string;
  skills: SvedocsSkillName[];
  dir?: string;
  dryRun?: boolean;
}

export interface RemoveSkillsResult {
  targetDir: string;
  removed: SvedocsSkillName[];
  missing: SvedocsSkillName[];
}

export async function removeSkills(options: RemoveSkillsOptions): Promise<RemoveSkillsResult> {
  const targetDir = resolveSkillsTargetDir(options.destinationRoot, options.dir);
  const removed: SvedocsSkillName[] = [];
  const missing: SvedocsSkillName[] = [];

  for (const skill of options.skills) {
    const target = path.join(targetDir, skill);
    if (!await pathExists(target)) {
      missing.push(skill);
      continue;
    }
    removed.push(skill);
    if (!options.dryRun) {
      await rm(target, { recursive: true, force: true });
    }
  }

  return { targetDir, removed, missing };
}

export type InstalledSkillStatus = SvedocsSkillDefinition & {
  installed: boolean;
};

export async function inspectInstalledSkills(
  destinationRoot: string,
  dir?: string
): Promise<{ targetDir: string; skills: InstalledSkillStatus[] }> {
  const targetDir = resolveSkillsTargetDir(destinationRoot, dir);
  const skills = await Promise.all(
    svedocsSkillCatalog.map(async (definition) => ({
      ...definition,
      installed: await pathExists(path.join(targetDir, definition.name, 'SKILL.md'))
    }))
  );
  return { targetDir, skills };
}

function formatSkillSelectionError(prefix: string): string {
  const optional = getOptionalSkillNames().join(', ');
  const all = getAllSkillNames().join(', ');
  return `${prefix} Available skills: ${all}. Presets: optional (${optional}), core, all.`;
}

async function pathExists(target: string): Promise<boolean> {
  try {
    await access(target);
    return true;
  } catch {
    return false;
  }
}
