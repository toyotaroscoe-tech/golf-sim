import * as THREE from 'three';

export function createCameraRig(camera) {
  let mode = 'auto';
  const focusPos = new THREE.Vector3(0, 0, 0);
  const targetPos = new THREE.Vector3(0, 0, -200);
  let aimYaw = 0;

  const desiredPos = new THREE.Vector3(0, 2.2, 5.5);
  const desiredLook = new THREE.Vector3(0, 1.2, -30);

  function setCameraMode(nextMode) {
    mode = nextMode || 'auto';
  }

  function setFocus(liePos, pinPos, yaw = 0) {
    if (liePos) {
      focusPos.set(liePos.x || 0, liePos.y || 0, liePos.z || 0);
    }
    if (pinPos) {
      targetPos.set(pinPos.x || 0, pinPos.y || 0, pinPos.z || -200);
    }
    aimYaw = yaw || 0;
  }

  function getForwardDir() {
    return new THREE.Vector3(-Math.sin(aimYaw), 0, -Math.cos(aimYaw)).normalize();
  }

  function updateIdle(ballPos, dt = 0.016) {
    const pos = ballPos ? new THREE.Vector3(ballPos.x, ballPos.y, ballPos.z) : focusPos;
    const fwd = getForwardDir();

    if (mode === 'top') {
      const mid = pos.clone().lerp(targetPos, 0.5);
      const dist = Math.max(40, pos.distanceTo(targetPos) * 0.95);
      desiredPos.set(mid.x, dist, mid.z + 0.01);
      desiredLook.copy(mid);
    } else if (mode === 'landing') {
      desiredPos.copy(targetPos).addScaledVector(fwd, -16).add(new THREE.Vector3(0, 7, 0));
      desiredLook.copy(targetPos);
    } else {
      desiredPos.copy(pos).addScaledVector(fwd, -5.2).add(new THREE.Vector3(0, 2.1, 0));
      desiredLook.copy(pos).addScaledVector(fwd, 35).add(new THREE.Vector3(0, 1.4, 0));
    }

    const alpha = 1 - Math.exp(-8 * Math.min(dt, 0.1));
    camera.position.lerp(desiredPos, alpha);
    camera.lookAt(desiredLook);
  }

  function updateFlight(ballPos, vel, phase = 'flight', dt = 0.016) {
    const pos = new THREE.Vector3(ballPos.x, ballPos.y, ballPos.z);
    const fwd = getForwardDir();

    if (mode === 'tee') {
      desiredPos.copy(focusPos).addScaledVector(fwd, -5.2).add(new THREE.Vector3(0, 2.1, 0));
      desiredLook.copy(pos).add(new THREE.Vector3(0, 0.6, 0));
    } else if (mode === 'top') {
      const mid = focusPos.clone().lerp(pos, 0.5);
      const dist = Math.max(45, focusPos.distanceTo(pos) * 1.1);
      desiredPos.set(mid.x, dist, mid.z + 0.01);
      desiredLook.copy(mid);
    } else if (mode === 'landing') {
      desiredPos.copy(pos).addScaledVector(fwd, -12).add(new THREE.Vector3(0, 6.5, 0));
      desiredLook.copy(pos);
    } else if (mode === 'follow' || (mode === 'auto' && phase !== 'roll')) {
      desiredPos.copy(pos).addScaledVector(fwd, -7.5).add(new THREE.Vector3(0, 2.8, 0));
      desiredLook.copy(pos).addScaledVector(fwd, 18).add(new THREE.Vector3(0, 0.8, 0));
    } else {
      desiredPos.copy(pos).addScaledVector(fwd, -9.0).add(new THREE.Vector3(0, 4.2, 0));
      desiredLook.copy(pos).addScaledVector(fwd, 10);
    }

    const alpha = 1 - Math.exp(-10 * Math.min(dt, 0.1));
    camera.position.lerp(desiredPos, alpha);
    camera.lookAt(desiredLook);
  }

  function update(ballPos, vel, dt) {
    updateFlight(ballPos, vel, 'flight', dt);
  }

  return {
    setCameraMode,
    setFocus,
    updateIdle,
    updateFlight,
    update
  };
}
