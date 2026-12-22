import path from 'node:path';
import { Command } from 'commander';
import { fail, ok, type CliResult } from '../result.js';
import {
  defaultSkillsDir,
  getOptionalSkillNames,
  inspectInstalledSkills,
  installSkills,
  removeSkills,
  resolveSkillSelection,
  type InstalledSkillStatus
} from '../skills.js';

export function renderSkillsHelp(): string {
  return [
    'svedocs skills',
    '',
    'Usage:',
    '  svedocs skills [list] [--dir <path>] [--core] [--optional] [--installed]',
    '  svedocs skills add <skills...> [--dir <path>] [--force] [--dry-run]',
    '  svedocs skills remove <skills...> [--dir <path>] [--dry-run]',
    '',
    'Presets:',
    `  optional              Optional skills (${getOptionalSkillNames().join(', ')})`,
    '  core                  Default svedocs framework skills',
    '  all                   All core and optional svedocs skills',
    '',
    'Options:',
    `  --dir <path>          Target skills directory (default: ${defaultSkillsDir})`,
    '  --force               Overwrite skills that are already installed (add)',
    '  --dry-run             Preview changes without modifying files (add/remove)',
    '  --core                Show only core skills (list)',
    '  --optional            Show only optional skills (list)',
    '  --installed           Show only installed skills (list)',
    '',
    'Examples:',
    '  svedocs skills list',
    '  svedocs skills add sync-svedocs write-svedocs',
    '  svedocs skills add optional',
    '  svedocs skills add all --force',
    '  svedocs skills add write-svedocs --dir .claude/skills',
    '  svedocs skills remove sync-svedocs'
  ].join('\n');
}

export async function runSkillsCommand(args: string[]): Promise<CliResult> {
  if (args.includes('--help') || args.includes('-h') || args[0] === 'help') {
    return ok('help', args, renderSkillsHelp());
  }

  const first = args[0];
  if (!first || first.startsWith('-')) {
    return runListCommand(args);
  }
  if (first === 'list') {
    return runListCommand(args.slice(1));
  }
  if (first === 'add') {
    return runAddCommand(args.slice(1));
  }
  if (first === 'remove' || first === 'rm') {
    return runRemoveCommand(args.slice(1));
  }
  return fail('skills', args, `Unknown skills action "${first}". Use list, add, or remove.\n\n${renderSkillsHelp()}`);
}

async function runListCommand(args: string[]): Promise<CliResult> {
  const program = new Command('svedocs skills list')
    .option('--dir <path>', 'target skills directory', defaultSkillsDir)
    .option('--core', 'show only core skills', false)
    .option('--optional', 'show only optional skills', false)
    .option('--installed', 'show only installed skills', false)
    .exitOverride();
  try {
    program.parse(args, { from: 'user' });
  } catch (error) {
    return fail('skills', args, formatErrorMessage(error));
  }
  if (program.args.length > 0) {
    return fail('skills', args, `Unexpected argument "${program.args[0]}".\n\n${renderSkillsHelp()}`);
  }

  const options = program.opts<{ dir: string; core?: boolean; optional?: boolean; installed?: boolean }>();
  let inspection: { targetDir: string; skills: InstalledSkillStatus[] };
  try {
    inspection = await inspectInstalledSkills(process.cwd(), options.dir);
  } catch (error) {
    return fail('skills', args, formatErrorMessage(error));
  }

  let filtered = inspection.skills;
  if (options.core && !options.optional) {
    filtered = filtered.filter((skill) => skill.tier === 'core');
  } else if (options.optional && !options.core) {
    filtered = filtered.filter((skill) => skill.tier === 'optional');
  }
  if (options.installed) {
    filtered = filtered.filter((skill) => skill.installed);
  }

  const displayDir = formatTargetDir(process.cwd(), inspection.targetDir);
  const lines = [`svedocs skills (${displayDir}):`];
  if (filtered.length === 0) {
    lines.push('  No matching skills found.');
  } else {
    const core = filtered.filter((skill) => skill.tier === 'core');
    const optional = filtered.filter((skill) => skill.tier === 'optional');
    if (core.length > 0) {
      lines.push('', 'Core skills (installed by default in create-svedocs):');
      for (const skill of core) lines.push(formatSkillLine(skill));
    }
    if (optional.length > 0) {
      lines.push('', 'Optional skills (opt-in via CLI):');
      for (const skill of optional) lines.push(formatSkillLine(skill));
    }
  }

  const missingOptional = inspection.skills.filter((skill) => skill.tier === 'optional' && !skill.installed);
  if (!options.core && !options.installed && missingOptional.length > 0) {
    lines.push('', `Install optional skills: svedocs skills add ${missingOptional.map((skill) => skill.name).join(' ')}`);
  }
  return ok('skills', args, lines.join('\n'));
}

async function runAddCommand(args: string[]): Promise<CliResult> {
  const program = new Command('svedocs skills add')
    .argument('[skills...]', 'skill names or presets (optional, core, all)')
    .option('--dir <path>', 'target skills directory', defaultSkillsDir)
    .option('--force', 'overwrite skills that already exist', false)
    .option('--dry-run', 'preview changes without writing files', false)
    .exitOverride();
  try {
    program.parse(args, { from: 'user' });
  } catch (error) {
    return fail('skills', args, formatErrorMessage(error));
  }

  const options = program.opts<{ dir: string; force?: boolean; dryRun?: boolean }>();
  let selected;
  try {
    selected = resolveSkillSelection(program.args);
  } catch (error) {
    return fail('skills', args, formatErrorMessage(error));
  }

  let result;
  try {
    result = await installSkills({
      destinationRoot: process.cwd(),
      skills: selected,
      dir: options.dir,
      force: Boolean(options.force),
      dryRun: Boolean(options.dryRun)
    });
  } catch (error) {
    return fail('skills', args, formatErrorMessage(error));
  }

  const displayDir = formatTargetDir(process.cwd(), result.targetDir);
  const prefix = options.dryRun ? 'svedocs skills add dry-run' : 'svedocs skills add';
  const lines = [`${prefix} (${displayDir}):`];
  if (result.installed.length > 0) {
    lines.push(`  ${options.dryRun ? 'Would install' : 'Installed'}: ${result.installed.join(', ')}`);
  }
  if (result.updated.length > 0) {
    lines.push(`  ${options.dryRun ? 'Would overwrite' : 'Updated'}: ${result.updated.join(', ')}`);
  }
  if (result.skipped.length > 0) {
    lines.push(`  Skipped (already installed): ${result.skipped.join(', ')}`);
    lines.push('  Re-run with --force to overwrite existing skills.');
  }
  if (options.dryRun) {
    lines.push('No files were changed.');
  }
  return ok('skills', args, lines.join('\n'));
}

async function runRemoveCommand(args: string[]): Promise<CliResult> {
  const program = new Command('svedocs skills remove')
    .argument('[skills...]', 'skill names or presets (optional, core, all)')
    .option('--dir <path>', 'target skills directory', defaultSkillsDir)
    .option('--dry-run', 'preview changes without removing files', false)
    .exitOverride();
  try {
    program.parse(args, { from: 'user' });
  } catch (error) {
    return fail('skills', args, formatErrorMessage(error));
  }

  const options = program.opts<{ dir: string; dryRun?: boolean }>();
  let selected;
  try {
    selected = resolveSkillSelection(program.args);
  } catch (error) {
    return fail('skills', args, formatErrorMessage(error));
  }

  let result;
  try {
    result = await removeSkills({
      destinationRoot: process.cwd(),
      skills: selected,
      dir: options.dir,
      dryRun: Boolean(options.dryRun)
    });
  } catch (error) {
    return fail('skills', args, formatErrorMessage(error));
  }

  const displayDir = formatTargetDir(process.cwd(), result.targetDir);
  const prefix = options.dryRun ? 'svedocs skills remove dry-run' : 'svedocs skills remove';
  const lines = [`${prefix} (${displayDir}):`];
  if (result.removed.length > 0) {
    lines.push(`  ${options.dryRun ? 'Would remove' : 'Removed'}: ${result.removed.join(', ')}`);
  }
  if (result.missing.length > 0) {
    lines.push(`  Not installed: ${result.missing.join(', ')}`);
  }
  if (options.dryRun) {
    lines.push('No files were changed.');
  }
  return ok('skills', args, lines.join('\n'));
}

function formatSkillLine(skill: InstalledSkillStatus): string {
  const badge = skill.installed ? '[installed]' : '[available]';
  return `  ${badge} ${skill.name.padEnd(24)} ${skill.summary}`;
}

function formatTargetDir(cwd: string, targetDir: string): string {
  const relative = path.relative(cwd, targetDir);
  if (!relative) return '.';
  return relative.startsWith('..') ? targetDir : relative;
}

function formatErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
