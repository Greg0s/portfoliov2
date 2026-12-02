/**
 * Blender (office spec §6, « Les logiciels », Grégoire's ask of 2 December 2026), open on the Little Prince's model: the Layout
 * workspace, its viewport rendered, the outliner with the scene's objects, the object's properties and the timeline.
 * Its interface stays in English, as most of Blender's users keep it. A click on an object of the outliner selects it.
 */
import './blender.css';
import { escape, frame } from './frame';
import type { MountApp } from './types';

const OBJECTS = ['Camera', 'Fox', 'Light', 'Planet', 'Prince', 'Rose', 'Scarf', 'Stars'];
const SELECTED = 'Prince';
const TRANSFORMS: Record<string, [string, string, string][]> = {
  default: [
    ['0 m', '0 m', '1.82 m'],
    ['0°', '0°', '-24°'],
    ['1.000', '1.000', '1.000'],
  ],
};

export const mount: MountApp = (context) => {
  const { element, body } = frame({
    name: 'blender',
    rect: [0, 0, 1280, 752],
    theme: 'dark',
    bar: 28,
    className: 'bl',
  });
  let selected = SELECTED;
  const workspaces = [
    'Layout',
    'Modeling',
    'Sculpting',
    'UV Editing',
    'Texture Paint',
    'Shading',
    'Animation',
    'Rendering',
  ];

  const outliner = (): string =>
    OBJECTS.map(
      (name) =>
        `<div class="bl-object${name === selected ? ' on' : ''}" data-bl-object="${name}"><i>${name === 'Camera' ? '▣' : name === 'Light' ? '☀' : '▽'}</i>${escape(name)}<span>👁 ▣</span></div>`,
    ).join('');
  const transform = (): string => {
    const rows = TRANSFORMS[selected] ?? TRANSFORMS.default ?? [];
    return ['Location', 'Rotation', 'Scale']
      .map(
        (label, row) => `
        <div class="bl-field-label">${label}</div>
        ${['X', 'Y', 'Z'].map((axis, index) => `<div class="bl-field"><span>${axis}</span>${rows[row]?.[index] ?? ''}</div>`).join('')}`,
      )
      .join('');
  };

  body.innerHTML = `
    <div class="bl-top">
      <span class="bl-logo" style="${context.icon(5, 16)}"></span>
      <span>File</span><span>Edit</span><span>Render</span><span>Window</span><span>Help</span>
      <span class="bl-workspaces">${workspaces.map((name, index) => `<span class="${index === 0 ? 'on' : ''}">${name}</span>`).join('')}</span>
      <span class="bl-scene">▣ Scene&nbsp;&nbsp;&nbsp;▤ ViewLayer</span>
    </div>
    <div class="bl-main">
      <div class="bl-left">
        <div class="bl-viewport-head">
          <span class="bl-mode">▣ Object Mode ⌄</span><span>View</span><span>Select</span><span>Add</span><span>Object</span>
          <span class="bl-grow"></span><span class="bl-shading">◯ ◐ ● <b>◉</b></span>
        </div>
        <div class="bl-viewport">
          <div class="bl-tools"><i class="on">➤</i><i>✥</i><i>⟲</i><i>⤢</i><i>✎</i><i>📏</i></div>
          <img src="${context.asset('images/screen/blender-viewport.webp')}" alt="" decoding="async" />
          <div class="bl-overlay">User Perspective<br />(1) Collection | ${escape(SELECTED)}</div>
          <div class="bl-gizmo"><i class="x">X</i><i class="y">Y</i><i class="z">Z</i></div>
        </div>
        <div class="bl-timeline">
          <div class="bl-timeline-head">Playback ⌄&nbsp;&nbsp; Keying ⌄&nbsp;&nbsp; View&nbsp;&nbsp; Marker<span class="bl-grow"></span>⏮ ◀ ▶ ⏭<span class="bl-grow"></span>Start 1&nbsp;&nbsp; End 250</div>
          <div class="bl-ruler">${Array.from({ length: 11 }, (_, index) => `<span>${String(index * 20)}</span>`).join('')}<i class="bl-playhead">1</i></div>
        </div>
      </div>
      <div class="bl-right">
        <div class="bl-outliner">
          <div class="bl-editor-head">☰&nbsp;&nbsp;⌕<span class="bl-grow"></span>⏚</div>
          <div class="bl-object root"><i>▣</i>Scene Collection</div>
          <div class="bl-object coll"><i>▤</i>Collection</div>
          <div data-bl-outliner>${outliner()}</div>
        </div>
        <div class="bl-properties">
          <div class="bl-tabs"><i>🔧</i><i>📷</i><i>🖼</i><i>🌍</i><i class="on">▣</i><i>🔧</i><i>⚛</i><i>●</i></div>
          <div class="bl-props">
            <div class="bl-prop-name">▽ <b data-bl-name>${escape(selected)}</b></div>
            <div class="bl-panel">⌄ Transform</div>
            <div class="bl-fields" data-bl-fields>${transform()}</div>
            <div class="bl-panel">› Delta Transform</div>
            <div class="bl-panel">› Relations</div>
            <div class="bl-panel">› Collections</div>
            <div class="bl-panel">› Visibility</div>
          </div>
        </div>
      </div>
    </div>
    <div class="bl-status">⊙ Select&nbsp;&nbsp;&nbsp; ✥ Pan View&nbsp;&nbsp;&nbsp; ☰ Context Menu<span class="bl-grow"></span>petit-prince.blend&nbsp;&nbsp;|&nbsp;&nbsp;4.2.3</div>`;

  body.addEventListener('click', (event) => {
    const name =
      event.target instanceof Element ? event.target.closest<HTMLElement>('[data-bl-object]')?.dataset.blObject : '';
    if (!name) return;
    selected = name;
    const list = body.querySelector('[data-bl-outliner]');
    if (list) list.innerHTML = outliner();
    const label = body.querySelector('[data-bl-name]');
    if (label) label.textContent = name;
  });

  return { element };
};
