// Blender World → Three.js conversion
// Office: scale=0.4, rotation=+45°Y, position=[-0.15, 0, -16.4]
// Formula: x = k*(bx-by)+Px, z = -k*(bx+by)+Pz  where k=0.4/sqrt(2)=0.2828

const k = 0.4 / Math.sqrt(2);
const Px = -0.15, Pz = -16.4;

function conv(bx, by, bz, label) {
  const x = (k * (bx - by) + Px).toFixed(3);
  const z = (-k * (bx + by) + Pz).toFixed(3);
  const y = (0.4 * bz).toFixed(3);
  console.log(`${label}: [${x}, 0, ${z}]  (y_floor=${y})`);
}

console.log("=== NORMAL CHAIRS (office desks) ===");
conv(-5.6182, -13.2902, 1.91264, "Chair1");
conv(-5.50081, -4.64472, 1.90678, "Chair2");
conv(-19.2311, -5.24281, 3.79269, "Chair3");
conv(-29.9661, -3.27144, 3.79803, "Chair4");
conv(-31.3546, -20.1626, 3.83362, "Chair5");
conv(-24.3149, -31.177, 1.91264, "Chair6");
conv(-47.5746, -20.5033, 2.69177, "Chair7");
conv(-35.86, -21.5043, 1.90678, "Chair8");

console.log("\n=== MEETING ROOM ===");
conv(-45.4528, -55.252, 1.59374, "CEO_chair");
conv(-41.0682, -55.3138, 1.6766, "Meet1");
conv(-37.1619, -53.6724, 1.6766, "Meet2");
conv(-34.646, -48.9368, 1.81331, "Meet3");
conv(-37.9712, -43.7246, 1.81331, "Meet4");
conv(-42.7341, -42.8117, 1.81331, "Meet5");
conv(-47.0973, -42.6843, 1.81331, "Meet6");
conv(-51.003, -44.2642, 1.81331, "Meet7");
conv(-50.1589, -53.9691, 1.81331, "Meet8");

console.log("\n=== SPECIAL ===");
conv(-52.0375, -15.53, 4.02914, "Printer");
conv(-21.773, -52.4028, 2.6115, "CEO_couch");
