/** Pours the player's route through the building as latte art. */
export function drawLatte(canvas, path, seed, time) {
	const g = canvas.getContext('2d');
	const W = canvas.width;
	const c = W / 2;
	g.fillStyle = '#c91d1b';
	g.fillRect(0, 0, W, W);
	const disc = (r, fill) => { g.beginPath(); g.arc(c, c, r, 0, 7); g.fillStyle = fill; g.fill(); };
	g.save();
	g.shadowColor = '#0008';
	g.shadowBlur = 40;
	g.shadowOffsetY = 22;
	disc(W * 0.43, '#f6e7cf');
	g.restore();
	disc(W * 0.395, '#e4cfae');
	const crema = g.createRadialGradient(c - W * 0.05, c - W * 0.06, W * 0.05, c, c, W * 0.38);
	crema.addColorStop(0, '#b06a2c');
	crema.addColorStop(0.7, '#8a4a1c');
	crema.addColorStop(1, '#4f250c');
	disc(W * 0.375, crema);
	g.save();
	g.beginPath();
	g.arc(c, c, W * 0.37, 0, 7);
	g.clip();
	if (path.length > 1) {
		let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
		for (const [x, z] of path) {
			x0 = Math.min(x0, x); x1 = Math.max(x1, x);
			z0 = Math.min(z0, z); z1 = Math.max(z1, z);
		}
		const s = (W * 0.52) / Math.max(x1 - x0, z1 - z0, 4);
		const pts = path.map(([x, z]) => [c + (x - (x0 + x1) / 2) * s, c + (z - (z0 + z1) / 2) * s]);
		g.lineCap = g.lineJoin = 'round';
		for (const [w, style, blur] of [[30, '#d9a56a66', 14], [17, '#f3dcb8', 5], [9, '#fffaf0', 1]]) {
			g.lineWidth = (w * W) / 720;
			g.strokeStyle = g.shadowColor = style;
			g.shadowBlur = blur;
			g.beginPath();
			g.moveTo(...pts[0]);
			for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
			g.lineTo(...pts.at(-1));
			g.stroke();
		}
	}
	g.restore();
	g.fillStyle = '#f6e7cf';
	g.font = `600 ${W * 0.036}px "Barlow Condensed", sans-serif`;
	g.textAlign = 'left';
	g.fillText(`Hunt ${seed}`, W * 0.035, W * 0.965);
	g.textAlign = 'right';
	g.fillText(time, W * 0.965, W * 0.965);
}
