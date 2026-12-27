import { TRACK, lapPlace, sample, wrapAngle } from './track.js';

// Drives a car round the main road. Used behind the title screen and for testing the course.
export function drive(car, { drifts = false, pace = 1 } = {}) {
  const v = Math.max(8, car.speed);
  const s = lapPlace(car.at);
  const aim = sample(TRACK.main, s + 7 + v * 0.42);
  const want = Math.atan2(aim.x - car.x, aim.z - car.z);
  const heading = car.drift ? Math.atan2(car.vx, car.vz) : car.yaw;
  const off = -wrapAngle(want - heading); // positive: turn right
  let limit = 99;
  for (let d = 4; d < 110; d += 5) {
    const bend = Math.abs(sample(TRACK.main, s + d).bend);
    const corner = Math.sqrt((car.spec.turn * 0.86 * pace) / Math.max(0.002, bend));
    limit = Math.min(limit, Math.sqrt(corner * corner + 2 * 26 * Math.max(0, d - 8)));
  }
  const bend = sample(TRACK.main, s + v * 0.3).bend;
  car.controls.steer = Math.max(-1, Math.min(1, off * 5));
  car.controls.gas = v < limit * (drifts ? 1.08 : 1) ? 1 : 0;
  car.controls.brake = v > limit * (drifts ? 1.14 : 1.05) ? 1 : 0;
  car.controls.drift = drifts && (car.drift ? Math.abs(bend) > 0.008 : Math.abs(bend) > 0.016 && Math.abs(off) > 0.12 && v > 17);
}
