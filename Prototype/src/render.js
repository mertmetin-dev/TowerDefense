// Canvas drawing for the map, units, enemies and effects. Reads game state, never changes it.
const COLORS = {
  background: '#171a20',
  path: '#3b3428',
  pathEdge: '#4a4132',
  pad: '#252a33',
  padEdge: '#3d4452',
  padHighlight: '#ffd76a',
  text: '#10131a',
  mana: '#5aa9ff',
  manaReady: '#ffd76a',
  hpBack: '#3a1d24',
  hp: '#5ee08a',
  slowed: '#8fd6ff',
  stunned: '#ffe66a',
};

const UNIT_RADIUS = 21;

export function render(ctx, game, view, scale) {
  const { width, height } = game.map;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, width, height);

  drawPath(ctx, game);
  drawPads(ctx, game, view);
  drawSelectedRange(ctx, game, view);
  drawUnits(ctx, game, view);
  drawEnemies(ctx, game);
  drawEffects(ctx, game);
  drawTargeting(ctx, game, view);
}

function drawPath(ctx, game) {
  const points = game.path.points;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [color, extra] of [[COLORS.pathEdge, 6], [COLORS.path, 0]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = game.map.pathWidth + extra;
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
  }
  const end = points[points.length - 1];
  ctx.fillStyle = '#ff5c8a';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GATE', end.x, game.map.height - 8);
}

function drawPads(ctx, game, view) {
  const selectedFromBench = game.phase === 'prep' && view.selected && view.selected.zone === 'bench';
  const canAdd = game.boardCount < game.maxUnits;
  game.map.pads.forEach(([x, y], index) => {
    const occupied = Boolean(game.board[index]);
    const highlight = selectedFromBench && (occupied || canAdd);
    ctx.globalAlpha = !occupied && !canAdd && game.phase === 'prep' ? 0.45 : 1;
    ctx.fillStyle = COLORS.pad;
    ctx.strokeStyle = highlight ? COLORS.padHighlight : COLORS.padEdge;
    ctx.lineWidth = highlight ? 3 : 2;
    ctx.beginPath();
    ctx.arc(x, y, game.map.padRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
}

function drawSelectedRange(ctx, game, view) {
  if (!view.selected || view.selected.zone !== 'board') return;
  const unit = game.getAt(view.selected);
  if (!unit) return;
  const pos = game.padPos(view.selected.index);
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, game.unitStats(unit).range, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawUnits(ctx, game, view) {
  game.board.forEach((unit, index) => {
    if (!unit) return;
    const def = game.unitDefs[unit.id];
    const { x, y } = game.padPos(index);
    const selected = view.selected && view.selected.zone === 'board' && view.selected.index === index;

    if (unit.hasteUntil > game.waveTime && game.phase === 'wave') {
      ctx.fillStyle = 'rgba(92, 201, 138, 0.25)';
      ctx.beginPath();
      ctx.arc(x, y, UNIT_RADIUS + 7, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = game.traitDefs[def.pantheon].color;
    ctx.strokeStyle = selected ? '#ffffff' : game.traitDefs[def.domain].color;
    ctx.lineWidth = selected ? 4 : 3.5;
    ctx.beginPath();
    ctx.arc(x, y, UNIT_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.name.slice(0, 4).toUpperCase(), x, y);

    ctx.fillStyle = '#ffd76a';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('★'.repeat(unit.star), x, y - UNIT_RADIUS - 7);
    ctx.textBaseline = 'alphabetic';

    if (game.phase === 'wave') {
      const ratio = unit.mana / def.mana;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.fillRect(x - 18, y + UNIT_RADIUS + 4, 36, 4);
      ctx.fillStyle = COLORS.mana;
      ctx.fillRect(x - 18, y + UNIT_RADIUS + 4, 36 * Math.min(1, ratio), 4);
    }
  });
}

function drawEnemies(ctx, game) {
  for (const enemy of game.enemies) {
    if (!enemy.alive) continue;
    const { x, y } = game.enemyPos(enemy);
    const r = enemy.def.radius;
    ctx.fillStyle = enemy.def.color;
    ctx.beginPath();
    if (enemy.def.armor > 0 && !enemy.def.boss) ctx.rect(x - r, y - r, r * 2, r * 2);
    else ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const stunned = enemy.stunUntil > game.waveTime;
    const slowed = enemy.slowUntil > game.waveTime;
    if (stunned || slowed || enemy.def.boss) {
      ctx.strokeStyle = stunned ? COLORS.stunned : slowed ? COLORS.slowed : '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    if (enemy.hp < enemy.maxHp) {
      const w = Math.max(16, r * 2.2);
      ctx.fillStyle = COLORS.hpBack;
      ctx.fillRect(x - w / 2, y - r - 7, w, 3);
      ctx.fillStyle = COLORS.hp;
      ctx.fillRect(x - w / 2, y - r - 7, w * (enemy.hp / enemy.maxHp), 3);
    }
  }
}

function drawEffects(ctx, game) {
  for (const effect of game.effects) {
    const alpha = Math.max(0, effect.ttl / effect.max);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = effect.color;
    if (effect.type === 'line') {
      ctx.lineWidth = effect.width;
      ctx.beginPath();
      ctx.moveTo(effect.x1, effect.y1);
      ctx.lineTo(effect.x2, effect.y2);
      ctx.stroke();
    } else if (effect.type === 'ring') {
      const grow = effect.fill ? 1 : 1 + (1 - alpha) * 0.6;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, effect.r * grow, 0, Math.PI * 2);
      if (effect.fill) {
        ctx.fillStyle = effect.color;
        ctx.globalAlpha = alpha * 0.25;
        ctx.fill();
        ctx.globalAlpha = alpha;
      }
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function drawTargeting(ctx, game, view) {
  if (!view.targeting || !view.pointer || !game.power) return;
  ctx.strokeStyle = COLORS.manaReady;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(view.pointer.x, view.pointer.y, game.power.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}
