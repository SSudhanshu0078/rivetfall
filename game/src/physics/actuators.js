// What drives a build: wheel motors, thrusters, lit fuses and the player's grab hand. Each
// actuator adds forces to nodes once a frame, before the world steps. `controls` is the shared
// throttle the keyboard sets: drive in [-1, 1] and thrust on or off.

import { explode } from './explosions.js';

/** The throttle shared by every actuator of one run. */
export function createControls() {
  return { drive: 0, thrust: false, vent: false, piston: false, autoDrive: 0, grab: null };
}

/** Wheel motors: torque spread over the rim as tangential forces, eased off near top speed. */
export function motorActuator(wheels, controls) {
  return {
    kind: 'motors',
    apply() {
      const drive = controls.autoDrive !== 0 ? controls.autoDrive : controls.drive;
      for (const wheel of wheels) {
        if (!wheel.motor || !wheel.hub.alive) continue;
        const rims = wheel.rims.filter((r) => r.alive);
        if (rims.length < 3) continue;
        let spin = 0;
        for (const r of rims) {
          const rx = r.x - wheel.hub.x;
          const ry = r.y - wheel.hub.y;
          const rl = Math.hypot(rx, ry) || 1;
          spin += ((r.vx - wheel.hub.vx) * -ry + (r.vy - wheel.hub.vy) * rx) / (rl * rl);
        }
        spin /= rims.length;
        wheel.spin = spin;
        if (drive === 0) {
          // Brake: oppose the spin a little so a parked vehicle stays put.
          applyTorque(wheel, rims, -spin * wheel.torque * 0.02);
          continue;
        }
        const wanted = drive * wheel.maxSpin;
        const room = 1 - Math.min(1, Math.max(0, spin / wanted));
        applyTorque(wheel, rims, drive * wheel.torque * (0.15 + 0.85 * room));
      }
    },
  };
}

/** Clockwise torque on a wheel (screen y points down), spread evenly over its rim nodes. */
function applyTorque(wheel, rims, torque) {
  const per = torque / (rims.length * wheel.radius);
  for (const r of rims) {
    const rx = r.x - wheel.hub.x;
    const ry = r.y - wheel.hub.y;
    const rl = Math.hypot(rx, ry) || 1;
    r.fx += (-ry / rl) * per;
    r.fy += (rx / rl) * per;
  }
}

/** Thrusters push their two nodes along the housing, nozzle (a) to nose (b), while thrust is on. */
export function thrusterActuator(thrusters, controls) {
  return {
    kind: 'thrusters',
    apply() {
      for (const link of thrusters) {
        link.firing = controls.thrust && !link.broken && link.fuel > 0;
        if (!link.firing) continue;
        link.fuel -= 1 / 60;
        const dx = link.b.x - link.a.x;
        const dy = link.b.y - link.a.y;
        const l = Math.hypot(dx, dy) || 1;
        const f = link.thrust / 2;
        link.a.fx += (dx / l) * f;
        link.a.fy += (dy / l) * f;
        link.b.fx += (dx / l) * f;
        link.b.fy += (dy / l) * f;
      }
    },
  };
}

/** Balloons lift at full strength, or at half while the player vents them (S or the down arrow). */
export function balloonActuator(balloons, controls) {
  return {
    kind: 'balloons',
    apply() {
      for (const balloon of balloons) {
        balloon.venting = controls.vent;
        balloon.node.lift = balloon.lift * (controls.vent ? 0.5 : 1);
      }
    },
  };
}

/**
 * Hydraulic pistons: while the pistons are out (H), each one's rest length runs toward its
 * stroke, and back to its built length when they come in. The ram speeds up and slows down
 * like a real one (a length that jumped would hit the load like a hammer and snap the frame);
 * the solver moves the rest length a little each sub-step and pushes whatever is bolted to
 * either end, so a ram can flip a catapult arm, lift a drawbridge or kick a block.
 */
export function pistonActuator(pistons, controls) {
  return {
    kind: 'pistons',
    apply(world, dt) {
      for (const link of pistons) {
        if (link.broken) continue;
        const top = link.base * link.material.speed;
        const accel = top / 0.25;
        link.restMin = link.base;
        link.restMax = link.base * link.material.stroke;
        const target = controls.piston ? link.restMax : link.restMin;
        const left = target - link.rest;
        // The fastest speed that can still stop at the end of the stroke.
        const reach = Math.min(top, Math.sqrt(2 * accel * Math.abs(left)));
        const wanted = Math.abs(left) < 0.05 ? 0 : Math.sign(left) * reach;
        const rate = link.restRate ?? 0;
        link.restRate = rate + Math.max(-accel * dt, Math.min(accel * dt, wanted - rate));
        link.moving = link.restRate !== 0;
      }
    },
  };
}

/** Lit fuses: bombs count down and blow; TNT waits for a trigger, then blows a moment later. */
export function fuseActuator(charges) {
  return {
    kind: 'fuses',
    apply(world, dt) {
      for (const charge of charges) {
        if (charge.spent) continue;
        const alive = charge.nodes.some((n) => n.alive);
        if (!alive) {
          charge.spent = true;
          continue;
        }
        if (charge.fuse === null) continue;
        charge.fuse -= dt;
        if (charge.fuse <= 0) {
          charge.spent = true;
          const c = centreOf(charge.nodes);
          for (const n of charge.nodes) n.alive = false;
          for (const n of charge.nodes) for (const link of n.links) link.broken = true;
          explode(world, c.x, c.y, charge.radius, charge.power, charges);
        }
      }
    },
  };
}

/** The player's grab hand: a damped spring from the cursor to the node it holds. */
export function grabActuator(controls) {
  return {
    kind: 'grab',
    apply() {
      const grab = controls.grab;
      if (!grab || !grab.node.alive) return;
      const n = grab.node;
      const k = 60 * Math.min(n.mass, 40);
      let fx = (grab.x - n.x) * k - n.vx * Math.min(n.mass, 40) * 6;
      let fy = (grab.y - n.y) * k - n.vy * Math.min(n.mass, 40) * 6;
      const cap = 4000 * Math.min(n.mass, 40);
      const f = Math.hypot(fx, fy);
      if (f > cap) {
        fx *= cap / f;
        fy *= cap / f;
      }
      n.fx += fx;
      n.fy += fy;
    },
  };
}

/** The centre of a set of nodes, alive or not. */
export function centreOf(nodes) {
  let x = 0;
  let y = 0;
  for (const n of nodes) {
    x += n.x;
    y += n.y;
  }
  return { x: x / nodes.length, y: y / nodes.length };
}
