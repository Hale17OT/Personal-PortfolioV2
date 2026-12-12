import * as THREE from 'three';
import { LAIR_FLOOR_Y } from '../data/lairCatalog';
import { brass, ebony, Joinery, oak } from './lairJoinery';
import { dressTelevision } from './lairLibrary';

// All dimensions are local to the corrected CRT wrapper. The central 900 mm
// of the 460 mm-high deck is reserved for the Panasonic until the cutover.
export function buildCrtCabinet(cabinet: Joinery) {
  const floor = LAIR_FLOOR_Y;
  for (const x of [-0.982, 0.982]) {
    for (const z of [-0.267, 0.267]) {
      cabinet.turned(x, floor, z, [[0.036, 0], [0.033, 0.024], [0.054, 0.055], [0.043, 0.076], [0.058, 0.102]], 'oak', oak);
      cabinet.ring(x, floor + 0.021, z, 0.034, 0.005, brass, true);
    }
  }
  cabinet.plank(0, 0.282, 0, 2.22, 0.292, 0.718, ebony, 0.015);
  cabinet.plank(0, 0.155, 0, 2.248, 0.044, 0.752, oak, 0.009);
  cabinet.plank(0, 0.436, 0, 2.29, 0.048, 0.79, oak, 0.01);
  cabinet.trim(0, 0.417, 0.397, 2.26, 0.006, 0.004);
  for (const x of [-0.813, -0.271, 0.271, 0.813]) {
    const drawer = cabinet.at(x, 0.294, 0.358);
    drawer.plank(0, 0, 0, 0.522, 0.217, 0.031, oak, 0.007);
    drawer.plank(0, 0, 0.016, 0.472, 0.17, 0.018, ebony, 0.006);
    drawer.plank(0, 0, 0.022, 0.441, 0.138, 0.019, 0xd79d72, 0.008);
    for (const side of [-1, 1]) {
      drawer.trim(side * 0.185, 0, 0.032, 0.031, 0.031, 0.006, brass, Math.PI / 4);
    }
    drawer.rod([0, 0.036, 0.03], [0, 0.036, 0.061], 0.012);
    drawer.ring(0, 0, 0.061, 0.036, 0.007);
  }
  // Recessed panelling stops below the projecting stone sill.
  cabinet.plank(0, 0.908, -0.42, 2.24, 0.857, 0.052, ebony);
  for (let i = -7; i <= 7; i++) {
    cabinet.plank(i * 0.148, 0.907, -0.389, 0.144, 0.856, 0.014, 0xb3744e, 0.004);
  }
  dressTelevision(cabinet);
}
