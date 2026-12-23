/**
 * Rooms read from the real floor plans (the "krs" drawings in the original repository).
 * The 3D floors were traced from the same drawings, so a point on a drawing maps straight to metres.
 * Shapes are in overlay pixels: [cx, cy, halfWidth, halfHeight, turned 45 degrees?] or a list of corners.
 */
const SCALE = 0.0903;
const CENTRE_Z = -10.4;
export const toMetres = ([px, py]) => ({x: (px - 737) * SCALE, z: (py - 513) * SCALE + CENTRE_Z});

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
		['C201', 'Main hall', [[290, 350], [626, 350], [626, 428], [660, 428], [660, 610], [580, 530], [497, 612], [404, 518], [380, 535], [318, 474], [280, 474], [280, 350]]],
		['C200', 'Entrance', [493, 324, 42, 20]],
		['C290', 'Staff office', [164, 393, 66, 45]],
		['C202', 'Corridor', [166, 462, 112, 20]],
		['C220', 'Spiral stairs', [255, 373, 21, 25]],
		['C224', 'Toilets', [254, 410, 21, 9], 'wc'],
		['C225', 'Toilets', [254, 430, 21, 9], 'wc'],
		['C212', 'Cleaning', [319, 498, 15, 14, true], 'mop'],
		['C250', 'Storage', [[54, 487], [100, 487], [56, 530]], 'store'],
		['C251', 'Meeting room', [[102, 488], [187, 573], [143, 615], [58, 531]]],
		['C253', 'Helpdesk office', [[189, 574], [231, 616], [186, 660], [145, 617]]],
		['C255', 'Staff office', [[233, 618], [275, 660], [230, 703], [188, 662]]],
		['C256', 'Exam office', [[277, 661], [304, 689], [304, 717], [273, 748], [232, 705]]],
		['C257', 'Exam room', [[306, 704], [333, 704], [333, 719], [364, 750], [319, 796], [275, 750]]],
		['C259', 'Staff office', [[335, 690], [361, 661], [406, 704], [366, 748], [335, 717]]],
		['C260', 'Staff office', [[363, 660], [391, 632], [436, 676], [408, 703]]],
		['C261', 'Staff office', [[393, 630], [419, 603], [465, 647], [438, 674]]],
		['C262', 'Meeting room', [[434, 556], [495, 616], [467, 645], [406, 585]]],
		['C263', 'Storage', [[404, 524], [432, 554], [404, 583], [375, 554]], 'store'],
		['C204', 'Service point', [[366, 560], [400, 590], [416, 602], [334, 684], [306, 684], [258, 636], [320, 575]], 'cameras'],
		['C206', 'Electrical', [[180, 478], [194, 493], [170, 517], [155, 502]], 'power'],
		['C207', 'Server room', [[196, 495], [230, 529], [207, 552], [172, 519]], 'servers'],
		['C210', 'Toilets', [[299, 499], [319, 520], [286, 557], [262, 535]], 'wc'],
		['C209', 'Toilets', [[260, 537], [283, 560], [247, 595], [224, 571]], 'wc'],
		['C214', 'Archive', [[341, 503], [364, 525], [316, 573], [293, 551]], 'store'],
		['C213', 'Storage', [[290, 553], [314, 576], [280, 610], [257, 588]], 'store'],
		['D216', 'Lift lobby', [690, 490, 28, 62]],
		['D201', 'Stairs D', [736, 394, 18, 28], 'stairs'],
		['D290', 'Exhibition hall', [[668, 180], [774, 180], [774, 320], [668, 320]]],
		['D291', 'Exhibition hall', [797, 90, 44, 64]],
		['D211', 'Electrical', EAST.power, 'power'],
		['D210', 'Server room', EAST.servers, 'servers'],
		['D256', 'Workshop studio', [[868, 118], [972, 221], [930, 264], [826, 160]]],
		['D208', 'Toilets', EAST.wcA, 'wc'],
		['D207', 'Toilets', EAST.wcB, 'wc'],
		['D206', 'Cleaning', EAST.mop, 'mop'],
		['D255', 'Staff office', [[908, 282], [938, 311], [916, 331], [887, 303]]],
		['D254', 'Staff office', [[884, 305], [913, 334], [890, 359], [861, 330]]],
		['D253', 'Staff office', [[858, 332], [887, 361], [846, 403], [816, 376]]],
		['D252', 'Staff office', [[791, 378], [812, 378], [844, 406], [825, 423], [791, 423]]],
		['D251', 'Meeting room', [[1048, 295], [1105, 353], [1062, 397], [1004, 339]]],
		['D250', 'Open classroom', [[960, 270], [1000, 330], [1050, 400], [870, 580], [800, 565], [765, 540], [765, 440], [850, 420], [945, 320]]],
		['E290', 'Garden meeting room', [[742, 628], [844, 628], [844, 698], [778, 702], [778, 676], [742, 676]]],
		['E227', 'Corridor', [757, 700, 17, 18]],
		['E226', 'Storage', [[777, 708], [834, 708], [799, 743], [777, 720]], 'store'],
		['E265', 'Staff break room', [[846, 706], [872, 729], [828, 773], [803, 747]], 'pantry'],
		['E204', 'Library', [[876, 732], [1104, 964], [962, 1108], [900, 1046], [905, 960], [870, 900], [804, 888], [804, 790], [828, 780]]],
		['E225', 'Meeting room', [[802, 900], [842, 899], [886, 938], [894, 977], [868, 1026], [802, 962]]],
		['E223', 'Showers', [[713, 730], [738, 730], [776, 768], [756, 788], [713, 788]], 'wc'],
		['E222', 'Changing room', [[713, 792], [758, 792], [780, 771], [798, 789], [798, 869], [735, 869], [735, 852], [713, 852]]],
		['E220', 'Changing room', [[735, 873], [798, 873], [798, 945], [713, 945], [713, 893], [735, 893]]],
		['E221', 'Showers', [[713, 949], [796, 949], [796, 1000], [755, 960], [753, 1016], [713, 988]], 'wc'],
		['E228', 'Storage', [[812, 1018], [831, 998], [864, 1031], [845, 1049]], 'store'],
		['E206', 'Toilets', [772, 1070, 15, 16], 'wc'],
		['E207', 'Toilets', [815, 1066, 22, 12], 'wc'],
		['E208', 'Toilets', [815, 1096, 20, 14], 'wc'],
		['E205', 'Copy room', [[766, 1116], [811, 1116], [820, 1124], [778, 1166], [766, 1154]], 'iot'],
		['E252', 'Student counsellor office', [[916, 1070], [958, 1112], [931, 1139], [888, 1096]]],
		['E251', 'Psychologist office', [[884, 1099], [928, 1142], [902, 1166], [861, 1125]]],
		['E250', 'Library staff office', [[857, 1127], [900, 1169], [845, 1227], [801, 1183]]],
		['E209', 'Cleaning', [[797, 1186], [838, 1228], [780, 1228], [780, 1205]], 'mop'],
		['E202', 'Corridor', [[667, 620], [709, 620], [709, 1086], [667, 1086]]],
		['E203', 'Corridor', [[734, 1092], [762, 1092], [762, 1158], [776, 1172], [776, 1228], [734, 1228]]],
		['E201', 'Stairs E', [692, 1147, 22, 11], 'stairs'],
	],
	5: [
		['C590', 'Staff office', [164, 393, 66, 45]],
		['C592', 'Digital studio', [363, 393, 128, 45]],
		['C588', 'Storage', [518, 372, 20, 22], 'store'],
		['C586', 'Control room', [518, 421, 20, 22], 'cameras'],
		['C591', 'METKA student lounge', [586, 387, 43, 38], 'rest'],
		['C502', 'Corridor', [[54, 445], [493, 445], [540, 449], [625, 432], [625, 474], [54, 474]]],
		['C523', 'Storage', [[54, 488], [98, 488], [56, 528]], 'store'],
		['C550', 'Staff office', [[103, 489], [130, 516], [85, 560], [58, 531]]],
		['C551', 'Meeting room', [[133, 518], [187, 573], [143, 615], [88, 563]]],
		['C508', 'Electrical', [[180, 478], [194, 493], [170, 517], [155, 502]], 'power'],
		['C507', 'Server room', [[196, 495], [225, 526], [202, 549], [172, 519]], 'servers'],
		['C510', 'Toilets', [[296, 499], [319, 522], [286, 556], [262, 533]], 'wc'],
		['C509', 'Toilets', [[260, 535], [284, 558], [246, 595], [223, 571]], 'wc'],
		['C512', 'Cleaning', [[316, 478], [338, 478], [338, 502], [320, 519], [298, 497]], 'mop'],
		['C524', 'Open meeting room', [[342, 478], [366, 478], [391, 503], [362, 529], [342, 503]]],
		['C525', 'Staff office', [[340, 506], [359, 531], [329, 566], [303, 541]]],
		['C526', 'Staff office', [[299, 543], [327, 569], [300, 595], [275, 570]]],
		['C557', 'Digital studio', [[247, 599], [272, 573], [317, 617], [405, 705], [319, 796], [145, 619], [190, 576], [205, 592], [221, 575]]],
		['C585', 'Digital studio', [[456, 480], [526, 480], [578, 533], [409, 703], [321, 616]]],
		['C501', 'Lift lobby', [[632, 430], [716, 430], [716, 640], [667, 640], [667, 616], [584, 532], [632, 480]]],
		['D501', 'Stairs D', [736, 394, 18, 28], 'stairs'],
		['D514', 'Break room', [695, 670, 30, 26], 'pantry'],
		['E521', 'Staff break room', [692, 719, 26, 18], 'pantry'],
		['D559', 'Classroom', [707, 264, 41, 86]],
		['D502', 'Corridor', [765, 290, 12, 64]],
		['D590', 'Media storage', [[753, 25], [843, 25], [843, 90], [798, 133], [753, 133]], 'store'],
		['D558', 'Media lab', [[753, 139], [799, 139], [848, 94], [959, 205], [899, 266], [806, 174], [777, 200], [777, 218], [753, 218]], 'iot'],
		['D511', 'Electrical', EAST.power, 'power'],
		['D510', 'Server room', EAST.servers, 'servers'],
		['D508', 'Toilets', EAST.wcA, 'wc'],
		['D507', 'Toilets', EAST.wcB, 'wc'],
		['D506', 'Cleaning', EAST.mop, 'mop'],
		['D505', 'Control room', [[908, 282], [935, 310], [912, 334], [886, 305]]],
		['D504', 'Staff office', [[881, 307], [909, 337], [883, 361], [857, 335]]],
		['D503', 'Recording room', [[853, 338], [879, 365], [814, 428], [791, 403], [791, 378], [814, 378]], 'cameras'],
		['D557', 'Digital studio', [[961, 209], [1105, 353], [1018, 440], [932, 354], [957, 328], [901, 270]]],
		['D550', 'Classroom', [[930, 357], [1015, 442], [846, 615], [791, 561], [791, 496]]],
		['E590', 'Meeting room', EAST.middle],
		['E513', 'Storage', [[778, 724], [819, 724], [799, 743]], 'store'],
		['E570', 'Classroom', [697, 863, 31, 120]],
		['E572', 'Meeting room', [697, 1017, 31, 28]],
		['E573', 'Staff office', [697, 1069, 31, 19]],
		['E562', 'Classroom', [[846, 703], [931, 789], [786, 933], [763, 910], [763, 787], [800, 748]]],
		['E561', 'Classroom', [[934, 792], [1017, 876], [873, 1020], [789, 936]]],
		['E559', 'Classroom', [[1020, 878], [1105, 964], [990, 1081], [928, 1018], [884, 1060], [872, 1047], [885, 1032], [876, 1024]]],
		['E551', 'Classroom', [[927, 1024], [987, 1085], [845, 1227], [800, 1183], [838, 1114], [838, 1093], [857, 1093], [872, 1078], [858, 1062], [868, 1050], [884, 1066]]],
		['E507', 'Toilets', [777, 1072, 20, 17], 'wc'],
		['E508', 'Toilets', [828, 1073, 26, 17], 'wc'],
		['E505', 'Storage', [[766, 1116], [832, 1116], [778, 1167], [766, 1154]], 'store'],
		['E509', 'Cleaning', [[797, 1188], [838, 1228], [780, 1228], [780, 1205]], 'mop'],
		['E502', 'Corridor', [[733, 744], [759, 790], [759, 912], [753, 1090], [762, 1092], [762, 1158], [776, 1172], [776, 1228], [733, 1228]]],
		['E501', 'Stairs E', [692, 1147, 22, 11], 'stairs'],
	],
	6: [
		['IV', 'Ventilation room', [[180, 440], [497, 440], [497, 487], [452, 530], [230, 530], [180, 480]], 'vent'],
		['ROOF', 'Above floor 5', [[622, 346], [95, 346], [95, 440], [52, 440], [52, 530], [319, 798], [497, 616], [580, 533], [660, 613], [660, 428], [622, 428]], 'roof', [330, 640]],
		['D601', 'Stairs D', [736, 394, 18, 28], 'stairs'], ['E601', 'Stairs E', [692, 1147, 22, 11], 'stairs'],
		['D659', 'Classroom', EAST.northWest], ['D658', 'Smart IoT lab', EAST.north, 'iot'], ['D611', 'Electrical', EAST.power, 'power'],
		['D610', 'Server room', EAST.servers, 'servers'], ['D608', 'Toilets', EAST.wcA, 'wc'], ['D607', 'Toilets', EAST.wcB, 'wc'], ['D606', 'Cleaning', EAST.mop, 'mop'],
		['D656', 'Storage', EAST.officeA, 'store'], ['D654', 'Staff office', EAST.officeC], ['D653', 'Staff office', EAST.officeD],
		['D657', 'Classroom', EAST.northEast], ['D652', 'Classroom', EAST.east], ['D651', 'Staff office', [[854, 519], [901, 562], [876, 587], [831, 543]]], ['D650', 'Staff office', [[827, 546], [873, 590], [846, 612], [802, 572]]],
		['E690', 'Meeting room', EAST.middle], ['D616', 'Lift lobby', EAST.lobby], ['D614', 'Break room', EAST.pantry, 'pantry'], ['E621', 'Storage', EAST.storeWest, 'store'],
		['E670', 'Classroom', EAST.longWest], ['E673', 'Staff office', EAST.westB], ['E662', 'Smart IoT lab', EAST.southA, 'iot'], ['E661', 'Classroom', EAST.southB],
		['E659', 'Classroom', EAST.southC], ['E650', 'Classroom', [[938, 1012], [1003, 1068], [932, 1139], [886, 1095], [872, 1080]]], ['E652', 'Rest room', [[884, 1100], [928, 1142], [889, 1183], [846, 1140]], 'rest'], ['E651', 'Meeting room', [[842, 1143], [886, 1187], [845, 1226], [803, 1183]]], ['E656', 'Staff office', EAST.smallA], ['E655', 'Staff office', EAST.smallB],
		['E654', 'Staff office', EAST.smallC], ['E653', 'Storage', EAST.smallD, 'store'], ['E607', 'Toilets', EAST.wcC, 'wc'], ['E608', 'Toilets', EAST.wcD, 'wc'],
		['E605', 'Storage', EAST.storeSouth, 'store'], ['E609', 'Cleaning', EAST.mopSouth, 'mop'], ['E602', 'Corridor', EAST.hallSouth],
	],
	7: [
		['D701', 'Stairs D', [736, 394, 18, 28], 'stairs'], ['E701', 'Stairs E', [692, 1147, 22, 11], 'stairs'],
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
	return PLANS[floor].map(([no, name, shape, kind = 'plain', label]) => {
		const poly = corners(shape).map(p => toMetres(p));
		const mid = label ? toMetres(label) : poly.reduce((a, p) => ({x: a.x + p.x / poly.length, z: a.z + p.z / poly.length}), {x: 0, z: 0});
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

/** Where each stairwell is entered, on the walkable grid. */
export function stairsOf(wells, nav) {
	return wells.map(({id, spot, out}) => {
		const p = toMetres(spot);
		return {id, yaw: out, ...nav.point(nav.snap(p.x, p.z))};
	});
}

export {PLANS};
