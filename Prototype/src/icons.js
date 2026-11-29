// Hand-drawn 24x24 SVG icons for traits and the HUD. They draw in currentColor.

const TRAIT_PATHS = {
  // Ionic column: capital with volutes, fluted shaft, base.
  greek: `
    <path d="M3 4h18v2.2H3z"/>
    <circle cx="5" cy="7.6" r="1.8"/><circle cx="19" cy="7.6" r="1.8"/>
    <path d="M6.5 6.6h11v1.6h-11z"/>
    <path d="M7.3 9h1.8v9H7.3zM11.1 9h1.8v9h-1.8zM14.9 9h1.8v9h-1.8z"/>
    <path d="M5.5 18.3h13v1.7h-13zM4 20.5h16V22H4z"/>`,
  // World tree: trunk, three branch pairs, roots.
  norse: `
    <path d="M11 3h2v16h-2z"/>
    <path d="M12 6.5 6.2 3.8l-.8 1.6L12 8.6l6.6-3.2-.8-1.6z"/>
    <path d="M12 10.4 4.2 7.2l-.7 1.7L12 12.6l8.5-3.7-.7-1.7z"/>
    <path d="M12 14.3 5.5 12l-.6 1.7 7.1 2.6 7.1-2.6-.6-1.7z"/>
    <path d="M11.2 18.4 6 21.3l.9 1.5 5.1-2.8 5.1 2.8.9-1.5-5.2-2.9z"/>`,
  // Ankh.
  egyptian: `
    <path fill-rule="evenodd" d="M12 1.8c-3 0-5 2.4-5 5.3 0 2.2 1.3 4.2 2.9 5.6H4.5v2.6h6.2V22h2.6v-6.7h6.2v-2.6h-5.4c1.6-1.4 2.9-3.4 2.9-5.6 0-2.9-2-5.3-5-5.3zm0 2.6c1.5 0 2.4 1.3 2.4 2.8 0 1.8-1.2 3.4-2.4 4.4-1.2-1-2.4-2.6-2.4-4.4 0-1.5.9-2.8 2.4-2.8z"/>`,
  // Crossed swords.
  war: `
    <path d="M4 2.5 3 3.5l.4 3.1 9.8 9.8 1.6-1.6L5 5 4.3 2.6z"/>
    <path d="M20 2.5l1 1-.4 3.1-9.8 9.8-1.6-1.6L19 5l.7-2.4z"/>
    <path d="M5.2 15.6l3.2 3.2-1.3 1.3-1.1-1.1-2.3 2.3-1.3-1.3 2.3-2.3-1.1-1.1zM18.8 15.6l-3.2 3.2 1.3 1.3 1.1-1.1 2.3 2.3 1.3-1.3-2.3-2.3 1.1-1.1z"/>`,
  // Lightning bolt.
  storm: `<path d="M13.6 1.5 4.5 13.4h6.2L8.9 22.5l10.6-12.8h-6.3l2.6-8.2z"/>`,
  // Skull.
  death: `
    <path fill-rule="evenodd" d="M12 2C7 2 3.5 5.5 3.5 10c0 2.6 1.1 4.6 2.9 5.9V19c0 .8.6 1.4 1.4 1.4h.9v-2h1.6v2h1.7v-2h1.6v2h1.7v-2h1.6v2h.9c.8 0 1.4-.6 1.4-1.4v-3.1c1.8-1.3 2.9-3.3 2.9-5.9C20.5 5.5 17 2 12 2zM8.6 9.4a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2zm6.8 0a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2zM12 13.6l1.3 2.4h-2.6z"/>`,
  // Half mask.
  trickery: `
    <path fill-rule="evenodd" d="M2 8.5c2.3-.9 5.3-1.4 10-1.4s7.7.5 10 1.4c0 4.6-2 8.4-5.2 8.4-2.1 0-3.4-1.6-4.8-3.6-1.4 2-2.7 3.6-4.8 3.6C4 16.9 2 13.1 2 8.5zm5.2 1.6c-1.4 0-2.4.6-2.4 1.4s1 1.5 2.4 1.5 2.5-.7 2.5-1.5-1.1-1.4-2.5-1.4zm9.6 0c-1.4 0-2.5.6-2.5 1.4s1.1 1.5 2.5 1.5 2.4-.7 2.4-1.5-1-1.4-2.4-1.4z"/>`,
};

const HUD_PATHS = {
  lives: `<path d="M12 21.2 3.6 12.9C1.3 10.6 1.4 6.8 3.9 4.7c2.2-1.8 5.4-1.5 7.4.5l.7.7.7-.7c2-2 5.2-2.3 7.4-.5 2.5 2.1 2.6 5.9.3 8.2z"/>`,
  gold: `<circle cx="12" cy="12" r="9.5"/><path fill="#0f1115" opacity=".35" d="M12 5.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zm0 2a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9z"/>`,
  level: `<path d="M12 2.5 3 7v6.3c0 4.4 3.8 7.6 9 9 5.2-1.4 9-4.6 9-9V7zm0 4.3 1.7 3.5 3.8.5-2.8 2.7.7 3.8-3.4-1.8-3.4 1.8.7-3.8-2.8-2.7 3.8-.5z"/>`,
  wave: `<path d="M5 2.5h1.8v19H5z"/><path d="M7.5 3.5c3-1.3 5.2 1.3 8.2 0l3.8-1v9.2l-3.8 1c-3 1.3-5.2-1.3-8.2 0z"/>`,
  units: `<circle cx="12" cy="6.5" r="4"/><path d="M4 21.5c0-4.6 3.6-8 8-8s8 3.4 8 8z"/>`,
  devotion: `<path d="M12 1.8c1 3.4 6.5 6.4 6.5 12.1A6.5 6.5 0 0 1 12 20.5a6.5 6.5 0 0 1-6.5-6.6c0-2.8 1.4-4.6 2.7-5.9.2 2.1 1 3.3 2.2 3.9C9.8 7.8 11 4.6 12 1.8z"/><path d="M12 13c.6 1.6 2.6 2.7 2.6 4.6a2.6 2.6 0 1 1-5.2 0c0-1.3.9-2 1.6-2.7.1.7.4 1.1.8 1.3C11.5 15 11.7 14 12 13z" fill="#0f1115" opacity=".35"/>`,
};

// Item component glyphs.
const ITEM_PATHS = {
  // Short sword: blade, crossguard, grip.
  blade: `
    <path d="M20.6 2 22 3.4 11.3 14.1l-1.4-1.4z"/>
    <path d="M6.2 11.4l6.4 6.4-1.3 1.3-6.4-6.4z"/>
    <path d="M8.4 15.6l-4.6 4.6.8.8 1.2-.4 3.6-3.6z"/>`,
  // Feather with a quill.
  feather: `
    <path d="M20.5 2.5c-6.3.2-12 4.4-13.3 11.1l3.2 3.2C17 15.4 20.7 9 20.5 2.5z"/>
    <path d="M9.6 13.2l1.2 1.2L4 21.2l-1.2-1.2z"/>`,
  // Round-bottomed flask.
  vial: `<path d="M9 2h6v2h-1v4.3l4.7 8.1A3.2 3.2 0 0 1 16 21H8a3.2 3.2 0 0 1-2.7-4.6L10 8.3V4H9z"/>`,
  // Open eye.
  eye: `<path fill-rule="evenodd" d="M12 5C6.5 5 2.7 9.2 1.5 12c1.2 2.8 5 7 10.5 7s9.3-4.2 10.5-7C21.3 9.2 17.5 5 12 5zm0 3.2a3.8 3.8 0 1 1 0 7.6 3.8 3.8 0 0 1 0-7.6z"/><circle cx="12" cy="12" r="1.7"/>`,
};

function svg(paths, size, className) {
  return `<svg class="${className}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${paths}</svg>`;
}

// Round badge in the trait colour with the icon on top.
export function traitBadge(def, size = 26, dim = false) {
  const style = `--trait-color:${def.color};width:${size}px;height:${size}px`;
  return `<span class="trait-badge${dim ? ' dim' : ''}" style="${style}" title="${def.name}">${svg(TRAIT_PATHS[def.id] || '', Math.round(size * 0.66), 'icon')}</span>`;
}

// Item badge. parts: the component defs ([def] for a component, the two it is forged from otherwise).
// Components are round; finished items are gold-framed squares split between their two colours.
export function itemBadge(def, parts, size = 30) {
  const completed = parts.length > 1;
  const background = completed ? `linear-gradient(135deg, ${parts[0].color} 0 50%, ${parts[1].color} 50% 100%)` : parts[0].color;
  const glyphs =
    completed && parts[0].id !== parts[1].id
      ? svg(ITEM_PATHS[parts[0].icon], Math.round(size * 0.46), 'icon a') + svg(ITEM_PATHS[parts[1].icon], Math.round(size * 0.46), 'icon b')
      : svg(ITEM_PATHS[parts[0].icon], Math.round(size * (completed ? 0.7 : 0.62)), 'icon');
  const style = `--item-bg:${background};width:${size}px;height:${size}px`;
  return `<span class="item-badge${completed ? ' completed' : ''}" style="${style}">${glyphs}</span>`;
}

export function hudIcon(id, size = 16) {
  return svg(HUD_PATHS[id] || '', size, `hud-icon hud-${id}`);
}
