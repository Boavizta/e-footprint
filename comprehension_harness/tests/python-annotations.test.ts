/** Python annotation binding through the real title reader and the plan's deletion check. */
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { commandTitles } from '../json-titles';
import { scanPlannedComments, testChanges } from '../plan';

const TAG = `@${'planned'}`;
const root = fileURLToPath(new URL('../../', import.meta.url));
const titles = commandTitles(['python3', '-m', 'comprehension_harness.python.titles'], root);
const file = 'tests/test_example.py';
const removal = `# ${TAG}.remove demo#baseline Replaced by the sequential baseline case.`;

describe('Python planned annotation binding', () => {
  it.each([
    `${removal}\n\n@params\ndef test_round_trip():\n    pass\n`,
    `@params\n${removal}\n\ndef test_round_trip():\n    pass\n`,
    `@params\n${removal}\n\n@other(\n    "value",\n)\ndef test_round_trip():\n    pass\n`,
  ])('recognizes a planned deletion across blank lines and decorators: %s', (before) => {
    expect(scanPlannedComments(file, before, titles)[0].on).toBe('test "test_round_trip"');
    expect(testChanges('demo', file, before, '', titles)).toMatchObject({
      planned: [{ title: 'test_round_trip', removes: true, text: 'Replaced by the sequential baseline case.' }],
      deleted: [],
      untagged: [],
    });
  });

  it('does not bind a comment across an intervening statement or from a function body', () => {
    const before = `${removal}\n\nsetup()\n\ndef test_round_trip():\n    ${removal}\n    assert True\n`;
    expect(scanPlannedComments(file, before, titles).map((site) => site.on)).toEqual([null, null]);
    expect(testChanges('demo', file, before, '', titles)).toMatchObject({
      planned: [],
      deleted: ['test_round_trip'],
    });
  });

  it('recognizes a written case by its approved title and journey', () => {
    const journeyFile = 'tests/e2e/journeys/test_examples.py';
    const before = `@journey("Choose an example")
class TestChoose:
    @planned_case("demo", "picker", "opens the picker")
    def test_opens_picker(self):
        pass

    @planned_case("demo", "picker", "keeps the active model")
    def test_keeps_active(self):
        pass

    @planned_case("other", "picker", "keeps Close visible")
    def test_keeps_close(self):
        pass
`;
    const after = `@journey("Choose an example")
class TestChoose:
    @titled("opens the picker")
    def test_opens_picker(self):
        assert True

    @titled("keeps Close visible")
    def test_keeps_close(self):
        assert True

@journey("Edit a model")
class TestEdit:
    @titled("keeps the active model")
    def test_keeps_active(self):
        assert True
`;
    expect(testChanges('demo', journeyFile, before, after, titles)).toMatchObject({
      came: ['opens the picker', 'keeps Close visible', 'keeps the active model'],
      untagged: ['keeps Close visible', 'keeps the active model'],
      deleted: [],
    });
  });
});
