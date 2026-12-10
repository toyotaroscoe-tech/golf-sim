import { surfaceAt, terrainAt, slopeAt, getHole, SURFACES } from './course.js';

export const YD = 0.9144;
export const FT = 0.3048;
export const MPH = 0.44704;
export const G = 9.80665;
export const BALL_MASS = 0.04593;
export const BALL_RADIUS = 0.021335;
export const BALL_AREA = Math.PI * BALL_RADIUS * BALL_RADIUS;

export const DEFAULT_ENV = {
  windSpeed: 0,
  windDir: 0,
  tempF: 70,
  altitudeFt: 0,
  greenSpeed: 10
};

function airDensity(tempF = 70, altitudeFt = 0) {
  const tempK = (tempF - 32) * (5 / 9) + 273.15;
  const altM = altitudeFt * FT;
  const pressure = 101325 * Math.pow(1 - 2.25577e-5 * altM, 5.25588);
  return pressure / (287.058 * tempK);
}

export function simulateShot(shot, env = DEFAULT_ENV, options = {}) {
  let hole = options.hole || null;
  if (!hole && (options.mode === 'course' || options.holeIndex)) {
    hole = getHole(options.holeIndex || 1, options.courseId || 'magnolia-national');
  }

  const startPos = options.origin || options.startPos || (hole ? { x: hole.tee.x, z: hole.tee.z } : { x: 0, z: 0 });
  const aimRad = ((options.aimDeg || 0) * Math.PI) / 180;

  const speed = Math.max(1, Number(shot.ballSpeed || 120)) * MPH;
  const vla = (Number(shot.launchAngle || 12) * Math.PI) / 180;
  const hla = (Number(shot.azimuth || 0) * Math.PI) / 180 + aimRad;

  const isPutt = vla <= (4.5 * Math.PI) / 180 && speed < 35 * MPH;

  let vx = speed * Math.cos(vla) * Math.sin(hla);
  let vy = speed * Math.sin(vla);
  let vz = -speed * Math.cos(vla) * Math.cos(hla);

  let x = startPos.x;
  let z = startPos.z;
  let y = terrainAt(x, z, hole) + BALL_RADIUS;

  let backspin = Number(shot.backspin ?? (isPutt ? 300 : 2600));
  let sidespin = Number(shot.sidespin ?? 0);

  const rho = airDensity(env.tempF ?? 70, env.altitudeFt ?? 0);
  const windMps = (env.windSpeed ?? 0) * MPH;
  const windRad = ((env.windDir ?? 0) * Math.PI) / 180;
  const wx = windMps * Math.sin(windRad);
  const wz = -windMps * Math.cos(windRad);

  const dt = 0.01;
  const maxTime = 24;
  let t = 0;
  let phase = isPutt ? 'roll' : 'flight';
  let apexY = y;
  let carryPos = null;
  let descentAngle = 0;
  let holed = false;
  let hitPin = false;

  const samples = [{ x, y, z, t: 0, phase }];

  const cupPos = hole ? hole.pin : null;
  const cupRadius = 0.054;
  const stimpFactor = (env.greenSpeed || 10) / 10;

  while (t < maxTime) {
    t += dt;
    const groundY = terrainAt(x, z, hole);
    const surfName = surfaceAt(x, z, hole);
    const surf = SURFACES[surfName] || SURFACES.fairway;
    const restitution = surf.restitution ?? surf.bounce ?? 0.35;
    const rollResistance = surf.rollResistance ?? surf.rollDrag ?? 0.62;

    if (phase === 'flight') {
      const rvx = vx - wx;
      const rvy = vy;
      const rvz = vz - wz;
      const vRel = Math.hypot(rvx, rvy, rvz);

      if (vRel > 0.05) {
        const omega = (Math.hypot(backspin, sidespin) * 2 * Math.PI) / 60;
        const spinRatio = (omega * BALL_RADIUS) / vRel;
        const cd = 0.21 + 0.26 * Math.min(spinRatio, 0.55);
        const cl = Math.min(0.32, 0.05 + 0.55 * spinRatio);

        const dragMag = (0.5 * rho * vRel * vRel * BALL_AREA * cd) / BALL_MASS;
        const axDrag = -dragMag * (rvx / vRel);
        const ayDrag = -dragMag * (rvy / vRel);
        const azDrag = -dragMag * (rvz / vRel);

        const hSpeed = Math.hypot(rvx, rvz) || 1;
        const rightX = -rvz / hSpeed;
        const rightZ = rvx / hSpeed;

        const backRad = (backspin * 2 * Math.PI) / 60;
        const sideRad = (sidespin * 2 * Math.PI) / 60;
        const totalOmega = Math.hypot(backRad, sideRad) || 1;
        const magnusMag = (0.5 * rho * vRel * vRel * BALL_AREA * cl) / BALL_MASS;

        const liftShare = backRad / totalOmega;
        const sideShare = sideRad / totalOmega;

        const axMag = magnusMag * sideShare * rightX;
        const ayMag = magnusMag * liftShare;
        const azMag = magnusMag * sideShare * rightZ;

        vx += (axDrag + axMag) * dt;
        vy += (ayDrag + ayMag - G) * dt;
        vz += (azDrag + azMag) * dt;
      } else {
        vy -= G * dt;
      }

      backspin *= Math.pow(0.96, dt);
      sidespin *= Math.pow(0.96, dt);

      x += vx * dt;
      y += vy * dt;
      z += vz * dt;

      if (y > apexY) apexY = y;

      if (cupPos && y <= groundY + 2.13) {
        const distPin = Math.hypot(x - cupPos.x, z - cupPos.z);
        if (distPin < 0.065 && !hitPin) {
          hitPin = true;
          vx *= -0.35;
          vz *= -0.35;
        }
      }

      if (y <= groundY + BALL_RADIUS && vy < 0) {
        if (!carryPos) {
          carryPos = { x, y: groundY, z };
          descentAngle = (Math.atan2(-vy, Math.hypot(vx, vz)) * 180) / Math.PI;
        }
        y = groundY + BALL_RADIUS;

        if (surfName === 'water' || surfName === 'bunker') {
          vx *= 0.08;
          vz *= 0.08;
          vy = 0;
          phase = 'stopped';
          samples.push({ x, y, z, t, phase });
          break;
        }

        const slope = slopeAt(x, z, hole);
        const hSpd = Math.hypot(vx, vz);
        const spinCheck = Math.max(0, (backspin - 2500) / 8000);
        const bounceRest = restitution * Math.max(0.25, 1 - spinCheck * 0.45);

        vy = -vy * bounceRest;
        vx = vx * (1 - surf.friction * 0.45) - slope.x * 1.4;
        vz = vz * (1 - surf.friction * 0.45) - slope.z * 1.4;
        backspin *= 0.45;

        if (vy < 0.65 || hSpd < 1.2) {
          vy = 0;
          phase = 'roll';
        }
      }
    } else if (phase === 'roll') {
      y = groundY + BALL_RADIUS;
      const slope = slopeAt(x, z, hole);

      if (surfName === 'water' || surfName === 'bunker') {
        vx *= 0.1;
        vz *= 0.1;
        phase = 'stopped';
        samples.push({ x, y, z, t, phase });
        break;
      }

      const rollRes = rollResistance * (surfName === 'green' ? 1 / stimpFactor : 1);
      const hSpd = Math.hypot(vx, vz);

      if (hSpd > 0.02) {
        const decel = rollRes * G;
        const newSpd = Math.max(0, hSpd - decel * dt);
        const ratio = newSpd / hSpd;
        vx = vx * ratio - slope.x * G * 0.65 * dt;
        vz = vz * ratio - slope.z * G * 0.65 * dt;
      } else {
        vx -= slope.x * G * 0.5 * dt;
        vz -= slope.z * G * 0.5 * dt;
      }

      x += vx * dt;
      z += vz * dt;

      if (cupPos) {
        const distCup = Math.hypot(x - cupPos.x, z - cupPos.z);
        const curSpd = Math.hypot(vx, vz);
        if (distCup <= cupRadius) {
          if (curSpd <= 2.35) {
            x = cupPos.x;
            z = cupPos.z;
            y = terrainAt(x, z, hole) - 0.04;
            holed = true;
            phase = 'stopped';
            samples.push({ x, y, z, t, phase });
            break;
          } else {
            vx *= 0.72;
            vz *= 0.72;
          }
        }
      }

      if (Math.hypot(vx, vz) < 0.06 && Math.hypot(slope.x, slope.z) < 0.03) {
        phase = 'stopped';
        samples.push({ x, y, z, t, phase });
        break;
      }
    }

    samples.push({ x, y, z, t, phase });
  }

  const end = samples[samples.length - 1];
  const carryPt = carryPos || end;
  const finishLie = holed ? 'holed' : surfaceAt(end.x, end.z, hole);

  const dxCarry = carryPt.x - startPos.x;
  const dzCarry = -(carryPt.z - startPos.z);
  const dxTotal = end.x - startPos.x;
  const dzTotal = -(end.z - startPos.z);

  const forwardCarry = dxCarry * Math.sin(aimRad) + dzCarry * Math.cos(aimRad);
  const forwardTotal = dxTotal * Math.sin(aimRad) + dzTotal * Math.cos(aimRad);
  const offlineM = dxTotal * Math.cos(aimRad) - dzTotal * Math.sin(aimRad);

  const toPinM = cupPos ? Math.hypot(end.x - cupPos.x, end.z - cupPos.z) : 0;

  return {
    samples,
    landing: { x: carryPt.x, y: carryPt.y, z: carryPt.z },
    endPos: { x: end.x, y: end.y, z: end.z },
    summary: {
      carry: Math.max(0, forwardCarry / YD),
      total: Math.max(0, forwardTotal / YD),
      offline: offlineM / YD,
      apex: Math.max(0, (apexY - terrainAt(startPos.x, startPos.z, hole)) / FT),
      descent: descentAngle,
      finishLie,
      holed,
      hitPin,
      toPinYds: toPinM / YD,
      toPinFt: toPinM / FT
    }
  };
}
