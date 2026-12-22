import { access, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { runCreateSvedocsCli, runSvedocsCli } from '../src/index';
import { getAllSkillNames, getCoreSkillNames, getOptionalSkillNames } from '../src/skills';

process.env.SVEDOCS_TEMPLATE_SOURCE = 'bundled';

describe('svedocs skills CLI and optional skills', () => {
  it('documents skills in help output', async () => {
    const rootHelp = await runSvedocsCli(['--help']);
    const skillsHelp = await runSvedocsCli(['skills', '--help']);
    const createHelp = await runCreateSvedocsCli(['--help']);

    expect(rootHelp.ok).toBe(true);
    expect(rootHelp.message).toContain('skills');
    expect(skillsHelp.ok).toBe(true);
    expect(skillsHelp.message).toContain('svedocs skills add');
    expect(skillsHelp.message).toContain('sync-svedocs');
    expect(skillsHelp.message).toContain('write-svedocs');
    expect(createHelp.ok).toBe(true);
    expect(createHelp.message).toContain('--skills <names>');
  });

  it('installs only core skills by default in create-svedocs and supports opting into optional skills', async () => {
    const tmp = await mkdtemp(path.join(tmpdir(), 'svedocs-create-skills-'));
    try {
      const runtime = {
        readPackageManagerVersion: async () => '11.1.2'
      };

      const defaultApp = await withCwd(tmp, () => runCreateSvedocsCli(['default-app', '--template', 'minimal'], runtime));
      expect(defaultApp.ok).toBe(true);
      expect(defaultApp.message).toContain('Optional skills available: sync-svedocs, write-svedocs');
      expect((await readdir(path.join(tmp, 'default-app', '.agents', 'skills'))).sort())
        .toEqual([...getCoreSkillNames()].sort());

      const syncOnly = await withCwd(tmp, () => runCreateSvedocsCli([
        'sync-app', '--template', 'minimal', '--skills', 'sync-svedocs'
      ], runtime));
      expect(syncOnly.ok).toBe(true);
      expect(syncOnly.message).toContain('Optional skills installed: sync-svedocs.');
      expect((await readdir(path.join(tmp, 'sync-app', '.agents', 'skills'))).sort())
        .toEqual([...getCoreSkillNames(), 'sync-svedocs'].sort());

      const csvOptional = await withCwd(tmp, () => runCreateSvedocsCli([
        'csv-app', '--template', 'minimal', '--skills', 'sync-svedocs,write-svedocs'
      ], runtime));
      expect(csvOptional.ok).toBe(true);
      expect(csvOptional.message).toContain('Optional skills installed: sync-svedocs, write-svedocs.');
      expect((await readdir(path.join(tmp, 'csv-app', '.agents', 'skills'))).sort())
        .toEqual([...getAllSkillNames()].sort());

      const presetOptional = await withCwd(tmp, () => runCreateSvedocsCli([
        'preset-app', '--template', 'minimal', '--skills', 'optional'
      ], runtime));
      expect(presetOptional.ok).toBe(true);
      expect((await readdir(path.join(tmp, 'preset-app', '.agents', 'skills'))).sort())
        .toEqual([...getAllSkillNames()].sort());

      const repeatable = await withCwd(tmp, () => runCreateSvedocsCli([
        'repeat-app', '--template', 'minimal', '--skills', 'sync-svedocs', '--skills', 'write-svedocs'
      ], runtime));
      expect(repeatable.ok).toBe(true);
      expect((await readdir(path.join(tmp, 'repeat-app', '.agents', 'skills'))).sort())
        .toEqual([...getAllSkillNames()].sort());

      const invalid = await withCwd(tmp, () => runCreateSvedocsCli([
        'invalid-app', '--template', 'minimal', '--skills', 'unknown-skill'
      ], runtime));
      expect(invalid.ok).toBe(false);
      expect(invalid.message).toContain('Unknown skill "unknown-skill"');
      await expect(access(path.join(tmp, 'invalid-app'))).rejects.toMatchObject({ code: 'ENOENT' });
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });

  it('lists, adds, updates with --force, dry-runs, and removes skills via svedocs skills', async () => {
    const tmp = await mkdtemp(path.join(tmpdir(), 'svedocs-skills-cmd-'));
    try {
      const initialList = await withCwd(tmp, () => runSvedocsCli(['skills']));
      expect(initialList.ok).toBe(true);
      expect(initialList.message).toContain('[available] sync-svedocs');
      expect(initialList.message).toContain('[available] write-svedocs');

      const dryAdd = await withCwd(tmp, () => runSvedocsCli(['skills', 'add', 'optional', '--dry-run']));
      expect(dryAdd.ok).toBe(true);
      expect(dryAdd.message).toContain('Would install: sync-svedocs, write-svedocs');
      expect(dryAdd.message).toContain('No files were changed.');
      await expect(access(path.join(tmp, '.agents', 'skills'))).rejects.toMatchObject({ code: 'ENOENT' });

      const added = await withCwd(tmp, () => runSvedocsCli(['skills', 'add', 'optional']));
      expect(added.ok).toBe(true);
      expect(added.message).toContain('Installed: sync-svedocs, write-svedocs');
      expect((await readdir(path.join(tmp, '.agents', 'skills'))).sort()).toEqual([...getOptionalSkillNames()].sort());
      expect(await readFile(path.join(tmp, '.agents', 'skills', 'write-svedocs', 'references', 'humanizer-zh.md'), 'utf8'))
        .toContain('Humanizer');

      const installedOnly = await withCwd(tmp, () => runSvedocsCli(['skills', 'list', '--installed', '--optional']));
      expect(installedOnly.ok).toBe(true);
      expect(installedOnly.message).toContain('[installed] sync-svedocs');
      expect(installedOnly.message).toContain('[installed] write-svedocs');
      expect(installedOnly.message).not.toContain('use-svedocs');

      const customMarkerPath = path.join(tmp, '.agents', 'skills', 'sync-svedocs', 'custom.txt');
      await writeFile(customMarkerPath, 'keep-me\n', 'utf8');

      const skipped = await withCwd(tmp, () => runSvedocsCli(['skills', 'add', 'sync-svedocs']));
      expect(skipped.ok).toBe(true);
      expect(skipped.message).toContain('Skipped (already installed): sync-svedocs');
      expect(await readFile(customMarkerPath, 'utf8')).toBe('keep-me\n');

      const forced = await withCwd(tmp, () => runSvedocsCli(['skills', 'add', 'sync-svedocs', '--force']));
      expect(forced.ok).toBe(true);
      expect(forced.message).toContain('Updated: sync-svedocs');
      await expect(access(customMarkerPath)).rejects.toMatchObject({ code: 'ENOENT' });

      const customDirAdd = await withCwd(tmp, () => runSvedocsCli([
        'skills', 'add', 'write-svedocs', '--dir', '.claude/skills'
      ]));
      expect(customDirAdd.ok).toBe(true);
      expect(customDirAdd.message).toContain('.claude/skills');
      expect(await readFile(path.join(tmp, '.claude', 'skills', 'write-svedocs', 'SKILL.md'), 'utf8'))
        .toContain('name: write-svedocs');

      const dryRemove = await withCwd(tmp, () => runSvedocsCli(['skills', 'remove', 'sync-svedocs', '--dry-run']));
      expect(dryRemove.ok).toBe(true);
      expect(dryRemove.message).toContain('Would remove: sync-svedocs');
      await expect(access(path.join(tmp, '.agents', 'skills', 'sync-svedocs', 'SKILL.md'))).resolves.toBeUndefined();

      const removed = await withCwd(tmp, () => runSvedocsCli(['skills', 'rm', 'sync-svedocs', 'use-svedocs']));
      expect(removed.ok).toBe(true);
      expect(removed.message).toContain('Removed: sync-svedocs');
      expect(removed.message).toContain('Not installed: use-svedocs');
      expect((await readdir(path.join(tmp, '.agents', 'skills'))).sort()).toEqual(['write-svedocs']);
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });

  it('rejects invalid svedocs skills invocations', async () => {
    const missingNames = await runSvedocsCli(['skills', 'add']);
    const unknownAction = await runSvedocsCli(['skills', 'install', 'sync-svedocs']);
    const unknownName = await runSvedocsCli(['skills', 'add', 'not-a-skill']);
    const emptyDir = await runSvedocsCli(['skills', 'list', '--dir', '   ']);

    expect(missingNames.ok).toBe(false);
    expect(missingNames.message).toContain('No skills were specified');
    expect(unknownAction.ok).toBe(false);
    expect(unknownAction.message).toContain('Unknown skills action "install"');
    expect(unknownName.ok).toBe(false);
    expect(unknownName.message).toContain('Unknown skill "not-a-skill"');
    expect(emptyDir.ok).toBe(false);
    expect(emptyDir.message).toContain('cannot be empty');
  });

  it('validates metadata and reference links for every bundled skill', async () => {
    const skillsRoot = path.join(repoRoot(), 'skills');
    const diskSkills = (await readdir(skillsRoot)).sort();
    expect(diskSkills).toEqual([...getAllSkillNames()].sort());

    for (const name of getAllSkillNames()) {
      const skillDir = path.join(skillsRoot, name);
      const skillMd = await readFile(path.join(skillDir, 'SKILL.md'), 'utf8');
      const openaiYaml = await readFile(path.join(skillDir, 'agents', 'openai.yaml'), 'utf8');

      expect(skillMd).toMatch(new RegExp(`^---\\nname: ${name}\\ndescription: .+\\n---`, 'm'));
      expect(openaiYaml).toContain('display_name:');
      expect(openaiYaml).toContain('short_description:');
      expect(openaiYaml).toContain(`$${name}`);

      const referenceMatches = [...skillMd.matchAll(/\]\((references\/[^)#]+)\)/g)];
      expect(referenceMatches.length).toBeGreaterThan(0);
      for (const match of referenceMatches) {
        await expect(access(path.join(skillDir, match[1]!))).resolves.toBeUndefined();
      }
    }

    const writeRefs = (await readdir(path.join(skillsRoot, 'write-svedocs', 'references'))).sort();
    expect(writeRefs).toEqual([
      'authoring-collaboration.md',
      'humanizer-core.md',
      'humanizer-en.md',
      'humanizer-ja.md',
      'humanizer-ko.md',
      'humanizer-zh.md'
    ]);
  });
});

function repoRoot(): string {
  return new URL('../../..', import.meta.url).pathname;
}

async function withCwd<T>(cwd: string, callback: () => Promise<T>): Promise<T> {
  const previous = process.cwd();
  process.chdir(cwd);
  try {
    return await callback();
  } finally {
    process.chdir(previous);
  }
}
