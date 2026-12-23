/**
 * project-stack.ts — the stack of this project, as the tools reach it: its source reader and its title
 * reader (`stack.ts` says what each answers), and the hook that draws a proposed migration's diff. A project
 * written in a second language names a second stack for those files (`otherStack`): their titles and their
 * strip are asked of it, and the source is the first stack's alone.
 *
 * `comprehension.config.json` names each as a module, a path from the root. A module is loaded where it is
 * first needed, and a module that does not export what it should stops the tool, naming it.
 */
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONFIG_FILE, ROOT, config, layout } from './config';
import { openJsonSource } from './json-source';
import { commandStrip } from './json-strip';
import { commandTitles } from './json-titles';
import type { PlanDiff, ScreenControl, SourceReader, Stack, Stripped, TitleReader } from './stack';

const load = createRequire(import.meta.url);

/** The stack a module of the configuration exports, `key` being where the configuration names it. */
function loadModule(path: string, key: string, needs: 'source and titles' | 'titles'): Stack {
  const stack = (load(join(ROOT, path)) as { stack?: Partial<Stack> }).stack;
  if (!stack || typeof stack.titles?.read !== 'function' || (needs !== 'titles' && typeof stack.openSource !== 'function')) {
    throw new Error(`config: ${path} (the "${key}" of ${CONFIG_FILE}) must export \`stack\`, with ${needs === 'titles' ? '' : '\`openSource()\` and '}\`titles.read(file, text)\``);
  }
  return stack as Stack;
}

function loadStack(): Stack {
  // A stack that does not run in Node: its two commands print what the readers of this folder answer from, and
  // a third, when it names one, strips a file.
  if (!('module' in config.stack)) {
    const { sourceIndex, titles, strip } = config.stack;
    return {
      openSource: () => openJsonSource(sourceIndex, ROOT, (file) => !layout.isTest(file)),
      titles: commandTitles(titles, ROOT),
      ...(strip ? { strip: commandStrip(strip, ROOT) } : {}),
    };
  }
  return loadModule(config.stack.module, 'stack.module', 'source and titles');
}

type Readers = Pick<Stack, 'titles' | 'strip' | 'controls'>;

/** The titles and the strip of two stacks as one: `other` answers for a file `isOther` names, `own` for the
 *  rest. Each stack is asked for when a file of its own first is. */
export function readersByFile(isOther: (file: string) => boolean, own: () => Readers, other: () => Readers): { titles: TitleReader; strip: (file: string, text: string, feature: string) => Stripped | null; controls: (file: string, text: string) => ScreenControl[] | null } {
  const of = (file: string) => (isOther(file) ? other() : own());
  return {
    titles: {
      read: (file, text) => of(file).titles.read(file, text),
      // Each stack is told at once the files it will be asked for.
      prime: (files) => {
        for (const theirs of [false, true]) {
          const asked = files.filter(({ file }) => isOther(file) === theirs);
          if (asked.length > 0) (theirs ? other() : own()).titles.prime?.(asked);
        }
      },
    },
    strip: (file, text, feature) => of(file).strip?.(file, text, feature) ?? null,
    controls: (file, text) => of(file).controls?.(file, text) ?? null,
  };
}

let stack: Stack | null = null;
let other: Stack | null = null;
const otherFiles = config.otherStack ? new RegExp(config.otherStack.files) : null;
const readers = readersByFile(
  (file) => otherFiles?.test(file) ?? false,
  () => (stack ??= loadStack()),
  () => (other ??= loadModule(config.otherStack!.module, 'otherStack.module', 'titles')),
);

/** A reader of the source as it stands. */
export const openSource = (): SourceReader => (stack ??= loadStack()).openSource();

/** The test titles of a file, read by its stack: the second one's for a file of its pattern (`otherStack` of
 *  the configuration), the project's own otherwise. */
export const titles: TitleReader = readers.titles;

/** What the archive of `feature` takes off one file (`Stack.strip`); null when the file's stack gives no strip. */
export const strip = readers.strip;

/** The elements of a screen's source a plan can name (`Stack.controls`); null when the file's stack does not read it. */
export const controls = readers.controls;

/** The project's hook for a proposed migration's diff; null when the configuration names none. */
export function loadPlanDiff(): PlanDiff | null {
  if (config.planDiff === null) return null;
  const hook = load(join(ROOT, config.planDiff)) as Partial<PlanDiff>;
  if (typeof hook.draw !== 'function' || typeof hook.isUnreachable !== 'function' || typeof hook.remedy !== 'string') {
    throw new Error(`config: ${config.planDiff} (the "planDiff" of ${CONFIG_FILE}) must export \`draw(sql, page)\`, \`isUnreachable(error)\` and \`remedy\``);
  }
  return hook as PlanDiff;
}

/** What a page or a snapshot is as old as, beside what it was read from: the tools' own files, the
 *  configuration and the files beside the stack's module, as paths from the root. */
export function toolSources(): string[] {
  const code = (dir: string) => readdirSync(dir).filter((f) => /\.(?:ts|mjs)$/.test(f)).sort().map((f) => relative(ROOT, join(dir, f)));
  const modules = [...('module' in config.stack ? [config.stack.module] : []), ...(config.otherStack ? [config.otherStack.module] : [])];
  return [...code(dirname(fileURLToPath(import.meta.url))), CONFIG_FILE, ...modules.flatMap((module) => code(dirname(join(ROOT, module))))];
}
