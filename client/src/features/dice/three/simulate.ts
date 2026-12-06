/**
 * Lancer physique calculé d'avance, image par image.
 *
 * Chaque écran simule son propre lancer, puis tourne chaque dé visible d'une
 * symétrie du D10 pour que la face du dessus montre la valeur tirée par le
 * serveur. L'animation rejoue ensuite les images enregistrées, et les chocs
 * relevés pendant la simulation donnent le bruit des dés au bon moment.
 */
import {
  Body,
  type ContactEquation,
  ConvexPolyhedron,
  Material,
  Plane,
  Quaternion as CQuaternion,
  Vec3,
  World,
} from "cannon-es";
import { Quaternion, Vector3 } from "three";

import { DIE_SCALE, FACE_NORMALS, FACES, faceOf, symmetryBetween, VERTICES } from "./d10";

const STEP = 1 / 60;
const MAX_STEPS = 260;
const GRAVITY = -32;
/** Demi-largeur et demi-profondeur de la zone de lancer. */
export const ARENA = { x: 4.2, z: 2.6 };

/** Vitesse d'impact sous laquelle un contact ne s'entend pas : un dé qui glisse ou se pose. */
const SILENT_IMPACT = 1.2;
/** Vitesse d'impact du choc le plus fort. */
const LOUDEST_IMPACT = 14;

/** Choc entendu : l'image où il survient et sa force, de 0 à 1. */
export interface Impact {
  readonly frame: number;
  readonly strength: number;
}

export interface DieFrame {
  readonly position: Vector3;
  readonly quaternion: Quaternion;
}

export interface SimulatedDie {
  /** Pose du dé à chaque image. */
  readonly frames: readonly DieFrame[];
  /** Rotation à appliquer au dé visible pour montrer la valeur voulue. */
  readonly correction: Quaternion;
}

export interface SimulatedThrow {
  readonly dice: readonly SimulatedDie[];
  /** Chocs dans l'ordre, un au plus par image. */
  readonly impacts: readonly Impact[];
}

/** Relève la force des chocs de `body`, par image ; le plus fort l'emporte. */
function listenImpacts(body: Body, step: () => number, impacts: Map<number, number>): void {
  body.addEventListener("collide", (event: { contact: ContactEquation }) => {
    const speed = Math.abs(event.contact.getImpactVelocityAlongNormal());
    if (speed < SILENT_IMPACT) {
      return;
    }
    const strength = Math.min(1, speed / LOUDEST_IMPACT);
    impacts.set(step(), Math.max(strength, impacts.get(step()) ?? 0));
  });
}

function wall(world: World, material: Material, normal: Vec3, offset: Vec3): void {
  const body = new Body({ mass: 0, material, shape: new Plane() });
  body.quaternion.setFromVectors(new Vec3(0, 0, 1), normal);
  body.position.copy(offset);
  world.addBody(body);
}

function dieShape(): ConvexPolyhedron {
  return new ConvexPolyhedron({
    vertices: VERTICES.map((v) => new Vec3(v.x * DIE_SCALE, v.y * DIE_SCALE, v.z * DIE_SCALE)),
    faces: FACES.map((face) => [...face]),
  });
}

/** Face tournée vers le haut, dans le repère du dé. */
function upFace(quaternion: CQuaternion): number {
  const rotation = new Quaternion(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
  let best = 0;
  let bestHeight = -Infinity;
  FACE_NORMALS.forEach((normal, index) => {
    const height = normal.clone().applyQuaternion(rotation).y;
    if (height > bestHeight) {
      bestHeight = height;
      best = index;
    }
  });
  return best;
}

/**
 * Simule le lancer de dés qui doivent montrer `values`.
 *
 * @param random tirage entre 0 et 1, pour varier la trajectoire.
 */
export function simulateThrow(values: readonly number[], random: () => number): SimulatedThrow {
  const world = new World({ gravity: new Vec3(0, GRAVITY, 0), allowSleep: true });
  const material = new Material("die");
  world.defaultContactMaterial.friction = 0.35;
  world.defaultContactMaterial.restitution = 0.35;
  wall(world, material, new Vec3(0, 1, 0), new Vec3(0, 0, 0));
  wall(world, material, new Vec3(-1, 0, 0), new Vec3(ARENA.x, 0, 0));
  wall(world, material, new Vec3(1, 0, 0), new Vec3(-ARENA.x, 0, 0));
  wall(world, material, new Vec3(0, 0, -1), new Vec3(0, 0, ARENA.z));
  wall(world, material, new Vec3(0, 0, 1), new Vec3(0, 0, -ARENA.z));

  const shape = dieShape();
  const impacts = new Map<number, number>();
  let step = 0;
  const bodies = values.map((_, index) => {
    const body = new Body({ mass: 1, material, shape, sleepSpeedLimit: 0.2, sleepTimeLimit: 0.25 });
    // Départ en grille, côté gauche, pour que les dés ne naissent pas l'un dans l'autre.
    const row = Math.floor(index / 5);
    const column = index % 5;
    body.position.set(-ARENA.x + 0.8 + row * 1.05, 2 + random() * 1.5, -2.1 + column * 1.05);
    body.velocity.set(9 + random() * 6, -2, (random() - 0.5) * 6);
    body.angularVelocity.set((random() - 0.5) * 30, (random() - 0.5) * 30, (random() - 0.5) * 30);
    body.quaternion.setFromEuler(random() * 6.3, random() * 6.3, random() * 6.3);
    listenImpacts(body, () => step, impacts);
    world.addBody(body);
    return body;
  });

  const tracks = bodies.map((body) => ({ body, frames: [] as DieFrame[] }));
  for (; step < MAX_STEPS; step += 1) {
    world.step(STEP);
    tracks.forEach(({ body, frames }) => {
      frames.push({
        position: new Vector3(body.position.x, body.position.y, body.position.z),
        quaternion: new Quaternion(
          body.quaternion.x,
          body.quaternion.y,
          body.quaternion.z,
          body.quaternion.w,
        ),
      });
    });
    if (step > 30 && bodies.every((body) => body.sleepState === Body.SLEEPING)) {
      break;
    }
  }

  const dice = tracks.map(({ body, frames }, index) => ({
    frames,
    correction: symmetryBetween(faceOf(values[index] ?? 1), upFace(body.quaternion)),
  }));
  const heard = [...impacts].map(([frame, strength]) => ({ frame, strength }));
  return { dice, impacts: heard.sort((a, b) => a.frame - b.frame) };
}
