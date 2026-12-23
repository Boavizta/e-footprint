import { describe, expect, it } from 'vitest';
import { compare } from '../capture-diff';

/** A page as the journey helper captures it: a line break before each tag's closing bracket. */
const page = (body: string) => `<html\n><head\n></head\n>\n<body\n>${body.replace(/>/g, '\n>')}</body\n></html\n>`;
const change = (today: string, mockup: string) => compare(page(today), page(mockup), { pointed: true });
const gone = (today: string, mockup: string) => change(today, mockup).gone.map((g) => g.full);

const row = (title: string, after = '') => `<li><span class="title">${title}</span>${after}</li>`;
const rename = '<button class="rename">Rename</button>';

describe('what is gone from a mockup', () => {
  it('names an element the mockup has nothing for, and points at its place', () => {
    const { b, gone: found } = change(`<ul>${row('Water', rename)}</ul>`, `<ul>${row('Water')}</ul>`);
    expect(found.map((g) => g.full)).toEqual(['button “Rename”']);
    expect(b).toContain('<li data-jg-end="[[&quot;gone: button “Rename”&quot;,&quot;gone: button “Rename”&quot;]]"');
  });

  it('points before the element that now stands there', () => {
    expect(change('<h1>To do</h1><p>Hello</p><ul></ul>', '<h1>To do</h1><ul></ul>').b).toMatch(/<ul data-jg-before="[^"]*text “Hello”/);
  });

  it('counts the same element gone from several places once', () => {
    const { b } = change(`<ul>${row('Water', rename)}${row('Train', rename)}</ul>`, `<ul>${row('Water')}${row('Train')}</ul>`);
    expect(b.match(/gone: 2 × button/g)).toHaveLength(1);
    expect(b.match(/data-jg-end/g)).toHaveLength(2);
  });

  it('names a whole row, not what it holds', () => {
    expect(gone(`<ul>${row('Water', rename)}${row('Train', rename)}</ul>`, `<ul>${row('Water', rename)}</ul>`)).toEqual(['row “Train Rename”']);
  });

  it('leaves out an element reworded or restyled', () => {
    expect(gone(`<div>${rename}</div>`, '<div><button class="rename">Edit</button></div>')).toEqual([]);
    expect(gone(`<div>${rename}</div>`, '<div><button class="rename big">Rename</button></div>')).toEqual([]);
  });

  it('leaves out an element with no class whose words alone change', () => {
    expect(gone('<div><button type="button">Rename</button></div>', '<div><button type="button">Edit</button></div>')).toEqual([]);
  });

  it('tells an element another of its tag took the place of', () => {
    expect(gone(`<div>${rename}</div>`, '<div><button class="star">★</button></div>')).toEqual(['button “Rename”']);
    expect(gone('<div><button>Rename</button></div>', '<div><button aria-label="Star">★</button></div>')).toEqual(['button “Rename”']);
  });

  it('leaves out an element that was hidden, and one added', () => {
    expect(gone('<div><p hidden>Nothing</p></div>', '<div></div>')).toEqual([]);
    expect(gone('<div></div>', '<div><p>New</p></div>')).toEqual([]);
  });

  it('cuts a long name in the label and keeps it whole beside', () => {
    const [found] = change(`<div><p>${'word '.repeat(20)}</p></div>`, '<div></div>').gone;
    expect(found.short.length).toBeLessThan(50);
    expect(found.full).toContain('word '.repeat(19).trim());
  });

  it('stamps nothing when the two captures are only compared', () => {
    expect(compare(page(`<div>${rename}</div>`), page('<div></div>')).b).not.toContain('data-jg');
  });
});
