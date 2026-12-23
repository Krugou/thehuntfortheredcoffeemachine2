/**
 * Rooms read from the real floor plans (the "krs" drawings in the original repository).
 * The 3D floors were traced from the same drawings, so a point on a drawing maps straight to metres.
 * Shapes are in overlay pixels: [cx, cy, halfWidth, halfHeight, turned 45 degrees?] or a list of corners.
 */
const SCALE = 0.0903;
const CENTRE_Z = {2: -10.4, 5: -8.65, 6: -10.4, 7: -10.4};
export const toMetres = (floor, [px, py]) => ({x: (px - 737) * SCALE, z: (py - 513) * SCALE + CENTRE_Z[floor]});

const EAST = {
	northWest: [705, 262, 42, 85],
	northTop: [797, 82, 46, 50],
	north: [[752, 140], [797, 132], [845, 92], [958, 205], [900, 265], [806, 175], [752, 200]],
	power: [806, 197, 19, 15, true],
	servers: [835, 228, 19, 20, true],
	wcA: [872, 285, 20, 20, true],
	wcB: [838, 320, 20, 20, true],
	mop: [805, 355, 14, 20],
	officeA: [905, 305, 18, 20, true],
	officeB: [877, 332, 18, 20, true],
	officeC: [848, 362, 20, 20, true],
	officeD: [818, 397, 22, 18, true],
	northEast: [[960, 207], [1110, 353], [1032, 427], [955, 350], [900, 268]],
	east: [[955, 350], [1032, 427], [930, 528], [845, 440]],
	eastLow: [[845, 443], [930, 528], [848, 612], [789, 560], [789, 495]],
	middle: [811, 655, 34, 56],
	lobby: [690, 510, 26, 80],
	pantry: [693, 648, 28, 48],
	storeWest: [684, 720, 17, 17],
	longWest: [696, 854, 30, 110],
	westA: [696, 998, 30, 28],
	westB: [696, 1060, 30, 28],
	southA: [[845, 708], [928, 790], [800, 918], [755, 878], [755, 793]],
	southB: [[918, 802], [1003, 890], [885, 1006], [803, 922]],
	southC: [[1008, 882], [1108, 965], [1003, 1066], [918, 985]],
	southD: [[938, 1012], [1003, 1068], [845, 1226], [797, 1180], [836, 1112], [868, 1090]],
	smallA: [781, 962, 18, 20, true],
	smallB: [808, 990, 18, 20, true],
	smallC: [838, 1020, 18, 20, true],
	smallD: [868, 1050, 18, 20, true],
	wcC: [775, 1075, 18, 16],
	wcD: [825, 1075, 20, 16],
	storeSouth: [790, 1138, 24, 20],
	mopSouth: [806, 1212, 20, 14],
	hallSouth: [745, 1160, 26, 66],
};

// [number, name, shape, kind]. Names are translated from the Finnish labels.
const PLANS = {
	2: [
		['C201', 'Main hall', [480, 420, 110, 60]],
		['C202', 'Corridor', [240, 457, 34, 14]],
		['C220', 'Spiral stairs', [252, 376, 20, 20]],
		['C224', 'Toilets', [248, 411, 18, 7], 'wc'],
		['C225', 'Toilets', [248, 430, 18, 7], 'wc'],
		['C212', 'Cleaning', [313, 497, 16, 16, true], 'mop'],
		['C204', 'Service point', [401, 556, 22, 22, true], 'power'],
		['C200', 'Reception', [500, 548, 26, 20, true], 'cameras'],
		['D216', 'Lift lobby', [690, 490, 28, 60]],
		['E202', 'Corridor', [696, 640, 30, 76]],
	],
	5: [
		['C501', 'Lift lobby', [660, 520, 55, 70]],
		['D558', 'Media lab', [787, 150, 36, 42], 'cameras'],
		['D511', 'Electrical', [794, 254, 16, 14, true], 'power'],
		['D510', 'Server room', [817, 278, 16, 17, true], 'servers'],
		['D557', 'Digital studio', [[920, 260], [1045, 380], [972, 455], [912, 385], [872, 310]]],
		['D550', 'Classroom', [[905, 385], [968, 460], [828, 598], [780, 550], [780, 498]]],
		['D503', 'Recording room', [805, 408, 20, 18, true], 'mop'],
		['D514', 'Break room', [700, 640, 24, 24], 'pantry'],
		['E521', 'Staff break room', [701, 686, 22, 12], 'store'],
		['E590', 'Meeting room', [798, 636, 26, 46]],
	],
	6: [
		['D659', 'Classroom', EAST.northWest], ['D658', 'Smart IoT lab', EAST.north, 'iot'], ['D611', 'Electrical', EAST.power, 'power'],
		['D610', 'Server room', EAST.servers, 'servers'], ['D608', 'Toilets', EAST.wcA, 'wc'], ['D607', 'Toilets', EAST.wcB, 'wc'], ['D606', 'Cleaning', EAST.mop, 'mop'],
		['D656', 'Storage', EAST.officeA, 'store'], ['D654', 'Staff office', EAST.officeC], ['D653', 'Staff office', EAST.officeD],
		['D657', 'Classroom', EAST.northEast], ['D652', 'Classroom', EAST.east], ['D651', 'Staff office', EAST.eastLow],
		['E690', 'Meeting room', EAST.middle], ['D616', 'Lift lobby', EAST.lobby], ['D614', 'Break room', EAST.pantry, 'pantry'], ['E621', 'Storage', EAST.storeWest, 'store'],
		['E670', 'Classroom', EAST.longWest], ['E673', 'Staff office', EAST.westB], ['E662', 'Smart IoT lab', EAST.southA, 'iot'], ['E661', 'Classroom', EAST.southB],
		['E659', 'Classroom', EAST.southC], ['E652', 'Rest room', EAST.southD, 'rest'], ['E656', 'Staff office', EAST.smallA], ['E655', 'Staff office', EAST.smallB],
		['E654', 'Staff office', EAST.smallC], ['E653', 'Storage', EAST.smallD, 'store'], ['E607', 'Toilets', EAST.wcC, 'wc'], ['E608', 'Toilets', EAST.wcD, 'wc'],
		['E605', 'Storage', EAST.storeSouth, 'store'], ['E609', 'Cleaning', EAST.mopSouth, 'mop'], ['E602', 'Corridor', EAST.hallSouth],
	],
	7: [
		['D759', 'Classroom', EAST.northWest], ['D790', 'Storage', EAST.northTop, 'store'], ['D758', 'Classroom', EAST.north], ['D711', 'Electrical', EAST.power, 'power'],
		['D710', 'Server room', EAST.servers, 'servers'], ['D708', 'Toilets', EAST.wcA, 'wc'], ['D707', 'Toilets', EAST.wcB, 'wc'], ['D706', 'Cleaning', EAST.mop, 'mop'],
		['D756', 'Staff office', EAST.officeA], ['D755', 'Staff office', EAST.officeB], ['D754', 'Staff office', EAST.officeC], ['D753', 'Staff office', EAST.officeD],
		['D757', 'Classroom', EAST.northEast], ['D751', 'Classroom', EAST.east], ['D750', 'Classroom', EAST.eastLow], ['E790', 'Meeting room', EAST.middle],
		['D716', 'Lift lobby', EAST.lobby], ['D714', 'Break room', EAST.pantry, 'pantry'], ['E721', 'Storage', EAST.storeWest, 'store'],
		['E770', 'VR/AR lab', EAST.longWest, 'vr'], ['E772', 'Meeting room', EAST.westA], ['E773', 'Meeting room', EAST.westB], ['E762', 'Classroom', EAST.southA],
		['E761', 'Classroom', EAST.southB], ['E759', 'Classroom', EAST.southC], ['E751', 'Classroom', EAST.southD], ['E755', 'Staff office', EAST.smallA],
		['E754', 'Staff office', EAST.smallB], ['E753', 'Staff office', EAST.smallC], ['E752', 'Staff office', EAST.smallD], ['E707', 'Toilets', EAST.wcC, 'wc'],
		['E708', 'Toilets', EAST.wcD, 'wc'], ['E705', 'Storage', EAST.storeSouth, 'store'], ['E709', 'Cleaning', EAST.mopSouth, 'mop'], ['E702', 'Corridor', EAST.hallSouth],
	],
};

/** Stairwell D on every plan ("PORRAS D"). On floor 2 its wall is closed in 3D, so the door is on the lobby side. */
const STAIRS = {2: [712, 436], 5: [712, 412], 6: [728, 400], 7: [728, 400]};

function corners(shape) {
	if (Array.isArray(shape[0])) return shape;
	const [cx, cy, w, h, turned] = shape;
	return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => (turned ? [cx + (x - y) * Math.SQRT1_2, cy + (x + y) * Math.SQRT1_2] : [cx + x, cy + y]));
}

function inside(poly, x, z) {
	let hit = false;
	for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
		const a = poly[i];
		const b = poly[j];
		if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) hit = !hit;
	}
	return hit;
}

/** Rooms of a floor in metres, each with a walkable spot. Rooms the player cannot enter are left out. */
export function roomsOf(floor, nav) {
	return PLANS[floor].map(([no, name, shape, kind = 'plain']) => {
		const poly = corners(shape).map(p => toMetres(floor, p));
		const mid = poly.reduce((a, p) => ({x: a.x + p.x / poly.length, z: a.z + p.z / poly.length}), {x: 0, z: 0});
		let spot = null;
		let best = Infinity;
		for (const i of nav.cells) {
			const p = nav.point(i);
			const d = Math.hypot(p.x - mid.x, p.z - mid.z);
			if (d < best && inside(poly, p.x, p.z)) { best = d; spot = p; }
		}
		return {no, name, kind, poly, mid, spot, has: (x, z) => inside(poly, x, z)};
	}).filter(r => r.spot);
}

export function stairsOf(floor, nav) {
	const p = toMetres(floor, STAIRS[floor]);
	return nav.point(nav.snap(p.x, p.z));
}

export {PLANS};
