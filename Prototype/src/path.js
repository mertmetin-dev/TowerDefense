// Polyline path that enemies follow, addressed by travelled distance.
export class Path {
  constructor(points) {
    this.points = points.map(([x, y]) => ({ x, y }));
    this.cumulative = [0];
    for (let i = 1; i < this.points.length; i++) {
      const a = this.points[i - 1];
      const b = this.points[i];
      this.cumulative.push(this.cumulative[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
    }
    this.length = this.cumulative[this.cumulative.length - 1];
  }

  pointAt(distance) {
    const d = Math.max(0, Math.min(distance, this.length));
    for (let i = 1; i < this.points.length; i++) {
      if (d <= this.cumulative[i]) {
        const segStart = this.cumulative[i - 1];
        const segLength = this.cumulative[i] - segStart;
        const t = segLength === 0 ? 0 : (d - segStart) / segLength;
        const a = this.points[i - 1];
        const b = this.points[i];
        return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      }
    }
    return { ...this.points[this.points.length - 1] };
  }
}
