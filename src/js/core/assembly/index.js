import { msg } from '../common/msg.js';
import { backScrewCount } from '../common/carcass.js';
import { settingsOf } from '../settings.js';
import { RUNNER_SPECS } from '../common/runners.js';
import { projectReport } from '../export.js';
import { assemblyFrames } from './frames.js';
import { carcassUnits, carcassOrder } from './units.js';
import { stepList } from './step-list.js';
import { STEPS, TWO_PLINTH_STEPS, PUSH_STEPS, SPLIT_STEPS } from './texts.js';
import { isPush } from '../common/opening.js';

// Покрокова інструкція збирання проєкту (docs/assembly-guide.md). Чиста функція: ключі, числа й індекси рядків
// специфікації та боксів геометрії.

const BACKS = ['part.back', 'part.drawerZoneBack'];
const DOOR_FRONTS = ['part.door', 'part.dishwasherFront', 'part.fridgeFront', 'part.freezerFront'];
const DRAWER_PARTS = ['part.drawerSide', 'part.drawerWall', 'part.drawerWallFront', 'part.drawerBottom'];
const APPLIANCES = ['part.sink', 'part.dishwasher', 'part.fridge', 'part.oven', 'part.microwave'];
// Вище чи ширше — збирають удвох, мм
const PEOPLE_H = 1500;
const PEOPLE_W = 1000;
const WALL_UNIT_Y = 500;

/**
 * @param {import('../types.js').Project} s
 * @param {ReturnType<typeof projectReport>} [R]
 */
export function projectAssembly(s, R = projectReport(s)) {
  const { G, rowOf, joints } = assemblyFrames(s, R);
  const { boxes } = G;
  const under = RUNNER_SPECS[settingsOf(s).drawers.runner].under;
  const S = stepList(G, R.P, rowOf);
  const all = key => S.items(key).reduce((n, i) => n + i.q, 0);
  // гвинти ручок шухляд довші (крізь фасад і стінку корпусу) — окремий рядок
  const handleScrews = long =>
    S.items('part.handleScrew').filter(i => (R.P.items[i.row].size?.key === 'itemSize.handleScrewLong') === long);
  const units = carcassUnits(boxes, joints);
  // дві цокольні планки: спереду задню закриває передня, тож кроки з планками малюються знизу
  const twoPlinths = R.L.carcass?.plinthQ > 1;
  const plinthView = list => (twoPlinths && list.some(i => boxes[i].key === 'part.plinth') ? { view: 'below' } : {});

  S.add('unpack', { items: [], panels: [] });
  S.add('bolts', { need: all('part.minifix'), items: S.items('part.minifix') });
  S.add('dowels', { need: all('part.dowel'), items: S.items('part.dowel') });
  S.add(under ? 'runnersUnder' : 'runnersSide', {
    need: all('part.runner'),
    items: S.items('part.runner', 'part.runnerScrew'),
  });
  S.add('rodHolders', { need: all('part.rodHolder'), items: S.items('part.rodHolder', 'part.rodScrew') });
  const legItems = S.items('part.leg', 'part.legScrew', 'part.sideFoot');
  const feet = S.find(b => ['part.bottom', 'part.side'].includes(b.key));
  const legRods = S.rodsOf('part.leg', 'part.sideFoot');
  S.add('legs', { need: legItems.length, items: legItems, show: feet, rods: legRods, view: 'below' });
  S.add('clips', { need: all('part.plinthClip'), items: S.items('part.plinthClip', 'part.clipScrew') });

  // корпуси: однакові (ті самі рядки деталей на кожному кроці) показуються один раз із кількістю
  const built = units.map(unit => {
    const order = carcassOrder(boxes, joints, unit);
    const backs = unit.filter(i => BACKS.includes(boxes[i].key));
    const sign = list => list.map(i => rowOf.get(i)).sort();
    return { order, backs, sign: JSON.stringify([order.map(o => [o.id, sign(o.add)]), sign(backs)]) };
  });
  const kinds = [...new Set(built.map(u => u.sign))].map(sign => built.filter(u => u.sign === sign));
  kinds.forEach((same, n) => {
    const module = kinds.length > 1 || same.length > 1 ? { n: n + 1, count: same.length } : null;
    const shown = [];
    same[0].order.forEach(({ id, add }, k) => {
      const added = same.flatMap(u => u.order[k].add);
      const made = new Set([...shown, ...add]);
      const now = joints.filter(j => made.has(j.J) && made.has(j.B) && (add.includes(j.J) || add.includes(j.B)));
      const sum = f => now.reduce((v, j) => v + j[f], 0) * same.length;
      const items = [...S.share('part.minifix', sum('cams')), ...S.share('part.confirmat', sum('confirmats'))];
      shown.push(...add);
      S.add(id, { module, panels: S.panels(added), items, show: [...shown], highlight: add, ...plinthView(add) });
    });
    const backs = same.flatMap(u => u.backs);
    if (backs.length) {
      // у двох корпусів поділеного виробу — свої шурупи кожному, інакше всі разом в останньому кроці
      const own = i => backScrewCount({ W: boxes[i].w + 4, H: R.L.bounds.H });
      const split = backs.filter(i => boxes[i].key === 'part.back').reduce((v, i) => v + own(i), 0);
      const last = n === kinds.length - 1 ? S.items('part.backScrew') : [];
      const screws = R.L.seam ? S.share('part.backScrew', split) : last;
      const show = [...shown, ...same[0].backs];
      const panels = S.panels(backs);
      S.add('back', { module, panels, items: screws, show, highlight: same[0].backs, view: 'rear' });
    } else S.add('square', { module });
  });

  const hanging = all('part.hanger');
  S.add('stand', {});
  // два корпуси поділеного виробу: на малюнку без зовнішніх боковин і задньої стінки, щоб було видно стик
  const connectors = S.items('part.connector');
  S.add('connect', {
    need: units.length > 1,
    ...(connectors.length
      ? {
          items: connectors,
          show: S.find(b => b.move === undefined && b.key !== 'part.side' && !BACKS.includes(b.key)),
          highlight: S.find(b => b.key === 'part.joinSide'),
          rods: S.rodsOf('part.connector'),
        }
      : {}),
  });
  S.add('hang', { need: hanging, items: S.items('part.hanger') });

  const joined = new Set(units.flat());
  const still = (...keys) => S.find((b, i) => keys.includes(b.key) && b.move === undefined && !joined.has(i));
  // на малюнку — весь виріб без рухомих частин, деталі кроку підсвічені
  const whole = S.find(b => b.move === undefined);
  const stage = (id, list, extra = {}) =>
    S.add(id, {
      need: list.length || extra.items?.length || 0,
      panels: S.panels(list),
      show: list.length ? whole : [],
      highlight: list,
      ...extra,
    });
  const plinths = still('part.plinth');
  stage('plinth', plinths, plinthView(plinths));
  stage('worktop', still('part.worktop'));
  stage('appliances', still(...APPLIANCES), { items: S.items(...APPLIANCES) });

  const drawerParts = S.find(b => DRAWER_PARTS.includes(b.key));
  const fronts = S.find(b => b.key === 'part.drawerFront');
  // один зразок для малюнка: перша рухома група з боковиною шухляди
  const sample = drawerParts.find(i => boxes[i].key === 'part.drawerSide');
  const inSample = list => list.filter(i => sample !== undefined && boxes[i].move === boxes[sample].move);
  stage(under ? 'drawerUnderBox' : 'drawerSideBox', drawerParts, {
    show: inSample(drawerParts),
    highlight: [],
    items: S.items('part.drawerConfirmat', 'part.drawerBottomScrew'),
  });
  if (drawerParts.length)
    S.add(under ? 'drawerUnderInsert' : 'drawerSideInsert', { show: whole, highlight: inSample(drawerParts) });
  // ручки шухляд — ті, що рухаються разом із фасадом шухляди (шухляди без ручок їх не мають)
  const moving = new Set(fronts.map(i => boxes[i].move));
  const handles = boxes.flatMap((b, i) => (b.key === 'part.handle' && moving.has(b.move) ? [i] : []));
  const drawerHandles = handles.length;
  const front = inSample([...fronts, ...handles]);
  stage('drawerFronts', fronts, {
    show: [...inSample(drawerParts), ...front],
    highlight: front,
    items: [
      ...S.items('part.drawerFrontScrew'),
      ...(drawerHandles ? S.share('part.handle', drawerHandles) : []),
      ...handleScrews(true),
    ],
  });

  // штанги — фурнітура: на малюнку їх бокси й циліндри виділені всередині корпусу без задньої стінки
  const inside = S.find(b => b.move === undefined && !BACKS.includes(b.key));
  ['part.rod', 'part.pulloutRod'].forEach(key => {
    const hardware = boxes.flatMap((b, i) => (b.key === key && b.move === undefined ? [i] : []));
    const step = { items: S.items(key), show: inside, highlight: hardware, rods: S.rodsOf(key), view: 'level' };
    S.add(key === 'part.rod' ? 'rods' : 'pulloutRods', { need: all(key), ...step });
  });
  stage('shelves', still('part.removableShelf'), { items: S.items('part.shelfSupport') });
  // розпашні двері в моделі відчиняються, але на кроках стоять зачиненими; на інших малюнках їх немає,
  // щоб не закривали нутрощі
  const swings = b => Boolean(G.moves?.[b.move]?.swing);
  const doors = S.find((b, i) => DOOR_FRONTS.includes(b.key) && (b.move === undefined || swings(b)) && !joined.has(i));
  const swung = S.find(b => swings(b));
  const doorHandles = all('part.handle') - drawerHandles;
  stage('doors', doors, {
    ...(swung.length ? { show: [...whole, ...swung] } : {}),
    items: [
      ...S.items('part.hinge', 'part.hingePlate', 'part.hingeScrew', 'part.pushLatch'),
      ...(doorHandles > 0 ? S.share('part.handle', doorHandles) : []),
      ...handleScrews(false),
    ],
  });
  S.addLeftovers();
  S.add('check', {});

  const { W, H, D } = R.L.bounds;
  const has = (...keys) => keys.some(k => all(k) > 0);
  const tools = [
    msg('assembly.tool.screwdriver'),
    has('part.confirmat', 'part.drawerConfirmat') && msg('assembly.tool.hex'),
    has('part.dowel') && msg('assembly.tool.mallet'),
    msg('assembly.tool.tape'),
    msg('assembly.tool.pencil'),
    msg('assembly.tool.level'),
    msg('assembly.tool.knife'),
  ].filter(Boolean);

  // діагональ корпусу в профіль: стільки треба по висоті, щоб підняти його з лежачого положення
  const diagonal = unit => {
    const top = Math.max(...unit.map(i => boxes[i].y + boxes[i].h));
    const bottom = Math.min(...unit.map(i => boxes[i].y));
    const depth = Math.max(
      ...unit.filter(i => boxes[i].key === 'part.side').map(i => Math.max(boxes[i].w, boxes[i].d)),
      0,
    );
    // високо над підлогою — навісний корпус, ніжки під ним не враховуються
    return Math.hypot(bottom > WALL_UNIT_Y ? top - bottom : top, depth);
  };
  const noDoors = 'doors' in s && s.doors !== 'none' && !S.find(b => b.key === 'part.door').length;

  // задня стінка є, а шурупів під неї специфікація не дає (кухня, див. TODO.md)
  const noScrews = R.P.panels.some(p => p.key === 'part.back') && !R.P.items.some(i => i.key === 'part.backScrew');
  const warnings = [...(noDoors ? [msg('assembly.noDoors')] : []), ...(noScrews ? [msg('assembly.noBackScrews')] : [])];

  const texts = {
    ...STEPS,
    ...(twoPlinths ? TWO_PLINTH_STEPS : {}),
    ...(isPush(s) ? PUSH_STEPS : {}),
    ...(connectors.length ? SPLIT_STEPS : {}),
  };

  return {
    size: { W, H, D },
    people: H > PEOPLE_H || W > PEOPLE_W ? 2 : 1,
    lift: Math.ceil(Math.max(0, ...units.map(diagonal))),
    tools,
    warnings,
    steps: S.steps.map(({ id, ...step }) => {
      const [title, ...notes] = texts[id];
      return { id, title, notes, ...step };
    }),
  };
}
