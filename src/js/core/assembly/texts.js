import { msg } from '../common/msg.js';

// Заголовки й пояснення кроків — лише ключі (тексти — assembly.* у словниках).

export const STEPS = {
  unpack: [msg('assembly.unpack.title'), msg('assembly.unpack.check'), msg('assembly.unpack.sort')],
  bolts: [msg('assembly.bolts.title'), msg('assembly.bolts.screw')],
  dowels: [msg('assembly.dowels.title'), msg('assembly.dowels.insert')],
  runnersSide: [msg('assembly.runners.title'), msg('assembly.runners.level'), msg('assembly.runners.split')],
  runnersUnder: [msg('assembly.runners.title'), msg('assembly.runners.level')],
  rodHolders: [msg('assembly.rodHolders.title'), msg('assembly.rodHolders.screw')],
  legs: [msg('assembly.legs.title'), msg('assembly.legs.screw')],
  clips: [msg('assembly.clips.title'), msg('assembly.clips.screw')],
  inner: [msg('assembly.inner.title'), msg('assembly.inner.join'), msg('assembly.carcass.cam')],
  spanning: [msg('assembly.spanning.title'), msg('assembly.spanning.join'), msg('assembly.carcass.cam')],
  dividers: [msg('assembly.dividers.title'), msg('assembly.dividers.join'), msg('assembly.carcass.cam')],
  firstSide: [msg('assembly.firstSide.title'), msg('assembly.firstSide.join'), msg('assembly.carcass.cam')],
  firstSideSolo: [msg('assembly.firstSide.title'), msg('assembly.firstSide.solo'), msg('assembly.carcass.cam')],
  secondSide: [msg('assembly.secondSide.title'), msg('assembly.secondSide.join'), msg('assembly.carcass.cam')],
  lid: [msg('assembly.lid.title'), msg('assembly.lid.join'), msg('assembly.carcass.cam')],
  rest: [msg('assembly.rest.title'), msg('assembly.carcass.cam')],
  back: [
    msg('assembly.back.title'),
    msg('assembly.back.diagonals'),
    msg('assembly.back.corners'),
    msg('assembly.back.lines'),
  ],
  square: [msg('assembly.square.title'), msg('assembly.back.diagonals')],
  stand: [
    msg('assembly.stand.title'),
    msg('assembly.stand.lift'),
    msg('assembly.stand.level'),
    msg('assembly.stand.wall'),
  ],
  connect: [msg('assembly.connect.title'), msg('assembly.connect.join')],
  hang: [msg('assembly.hang.title'), msg('assembly.hang.wall')],
  plinth: [msg('assembly.plinth.title'), msg('assembly.plinth.clip')],
  worktop: [msg('assembly.worktop.title'), msg('assembly.worktop.fix')],
  appliances: [msg('assembly.appliances.title'), msg('assembly.appliances.manual')],
  drawerSideBox: [
    msg('assembly.drawerBox.title'),
    msg('assembly.drawerBox.frame'),
    msg('assembly.drawerBox.hardboard'),
  ],
  drawerUnderBox: [msg('assembly.drawerBox.title'), msg('assembly.drawerBox.under'), msg('assembly.drawerBox.locks')],
  drawerSideInsert: [msg('assembly.drawerInsert.title'), msg('assembly.drawerInsert.side')],
  drawerUnderInsert: [msg('assembly.drawerInsert.title'), msg('assembly.drawerInsert.under')],
  drawerFronts: [
    msg('assembly.drawerFronts.title'),
    msg('assembly.drawerFronts.gap'),
    msg('assembly.drawerFronts.screw'),
  ],
  rods: [msg('assembly.rods.title'), msg('assembly.rods.put')],
  pulloutRods: [msg('assembly.pulloutRods.title'), msg('assembly.pulloutRods.screw')],
  shelves: [msg('assembly.shelves.title'), msg('assembly.shelves.put')],
  doors: [msg('assembly.doors.title'), msg('assembly.doors.hinges'), msg('assembly.doors.adjust')],
  other: [msg('assembly.other.title'), msg('assembly.other.mount')],
  check: [msg('assembly.check.title'), msg('assembly.check.move'), msg('assembly.check.tight')],
};

// Замість STEPS, коли цокольних планок дві — спереду й ззаду (виріб без задньої стінки)
export const TWO_PLINTH_STEPS = {
  clips: [msg('assembly.clips.title'), msg('assembly.clips.screwBoth')],
  plinth: [msg('assembly.plinth.titleBoth'), msg('assembly.plinth.clipBoth')],
};

// Замість STEPS, коли двері без ручок (push-to-open)
export const PUSH_STEPS = {
  doors: [msg('assembly.doors.title'), msg('assembly.doors.hingesPush'), msg('assembly.doors.adjust')],
};

// Замість STEPS, коли виріб — два корпуси на міжсекційних стяжках (core/common/split.js)
export const SPLIT_STEPS = {
  dividers: [msg('assembly.dividers.titleSplit'), msg('assembly.dividers.joinSplit'), msg('assembly.carcass.cam')],
  connect: [msg('assembly.connect.titleSplit'), msg('assembly.connect.align'), msg('assembly.connect.screw')],
};
