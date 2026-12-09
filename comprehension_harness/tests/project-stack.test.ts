/**
 * project-stack — the titles and the strip of a project written in two languages (`../project-stack.ts`):
 * a second stack answers for the files of its pattern, the project's own for the rest.
 *
 * What is worth fencing: that each file is read by its own stack, that a render still costs each stack one
 * question, and that a stack no file names is never loaded.
 */
import { describe, expect, it } from 'vitest';
import { readersByFile } from '../project-stack';
import type { Stack } from '../stack';

/** A stack that says its name in what it reads and takes off, and keeps what it was primed with. */
function named(name: string, strips = true) {
  const primed: string[][] = [];
  let loads = 0;
  const stack: Pick<Stack, 'titles' | 'strip'> = {
    titles: {
      read: (file) => ({ tests: [{ title: `${name} read ${file}`, line: 1, column: 1, planned: false }], stands: [], journeyCases: [] }),
      prime: (files) => { primed.push(files.map((f) => f.file)); },
    },
    ...(strips ? { strip: (_file: string, text: string) => ({ text: `${text} stripped by ${name}`, taken: [] }) } : {}),
  };
  return { primed, loads: () => loads, load: () => { loads += 1; return stack; } };
}

const isScript = (file: string) => file.endsWith('.js');

describe('readersByFile', () => {
  it('asks the second stack for a file of its pattern, and the project\'s own for any other', () => {
    const python = named('python');
    const scripts = named('scripts');
    const { titles, strip } = readersByFile(isScript, python.load, scripts.load);
    expect(titles.read('tests/test_panel.py', '').tests[0].title).toBe('python read tests/test_panel.py');
    expect(titles.read('js_tests/panel.test.js', '').tests[0].title).toBe('scripts read js_tests/panel.test.js');
    expect(strip('js_tests/panel.test.js', 'x', 'demo')?.text).toBe('x stripped by scripts');
    expect(strip('tests/test_panel.py', 'x', 'demo')?.text).toBe('x stripped by python');
  });

  it('tells each stack at once the files it will be asked for, and loads none no file names', () => {
    const python = named('python');
    const scripts = named('scripts');
    const { titles } = readersByFile(isScript, python.load, scripts.load);
    titles.prime!([{ file: 'tests/test_panel.py', text: '' }, { file: 'tests/test_row.py', text: '' }]);
    expect(python.primed).toEqual([['tests/test_panel.py', 'tests/test_row.py']]);
    expect(scripts.loads()).toBe(0);
    titles.prime!([{ file: 'js_tests/panel.test.js', text: '' }, { file: 'tests/test_panel.py', text: '' }]);
    expect(scripts.primed).toEqual([['js_tests/panel.test.js']]);
    expect(python.primed[1]).toEqual(['tests/test_panel.py']);
  });

  it('gives no strip for a file whose stack gives none', () => {
    const { strip } = readersByFile(isScript, named('python', false).load, named('scripts').load);
    expect(strip('tests/test_panel.py', 'x', 'demo')).toBeNull();
    expect(strip('static/panel.js', 'x', 'demo')?.text).toBe('x stripped by scripts');
  });
});
