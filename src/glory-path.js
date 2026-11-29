// Coordinates are percentages of the artwork; the order follows the printed campaign tree.
export const gloryLocations = [
  { id: "treasures", name: "Tesori di Thyria", tier: 0, parents: [], desktop: [35, 9], mobile: [24, 9] },
  { id: "forest_fortress", name: "Fortezza nella foresta", tier: 0, parents: [], desktop: [68, 9], mobile: [75, 9] },
  { id: "maze", name: "Dedalo soffocante", tier: 1, parents: ["treasures"], desktop: [29, 27], mobile: [19, 25] },
  { id: "cursed_seed", name: "Semenza maledetta", tier: 1, parents: ["treasures", "forest_fortress"], desktop: [50, 26], mobile: [50, 25] },
  { id: "spring", name: "Verso la sorgente nella radura", tier: 1, parents: ["forest_fortress"], desktop: [74, 27], mobile: [81, 25] },
  { id: "tainted_vessels", name: "Ricettacoli contaminanti", tier: 2, parents: ["maze", "cursed_seed"], desktop: [31, 39], mobile: [19, 37] },
  { id: "treacherous_crossing", name: "Attraversamento insidioso", tier: 2, parents: ["cursed_seed", "spring"], desktop: [65, 40], mobile: [80, 37] },
  { id: "emergency_supplies", name: "Approvvigionamento d’emergenza", tier: 3, parents: ["tainted_vessels", "treacherous_crossing"], desktop: [32, 53], mobile: [20, 50] },
  { id: "sacrifice", name: "Chiamata al sacrificio", tier: 3, parents: ["tainted_vessels", "treacherous_crossing"], desktop: [66, 53], mobile: [80, 51] },
  { id: "life_alignment", name: "Allineamento vitale", tier: 4, parents: ["emergency_supplies"], desktop: [31, 66], mobile: [19, 65] },
  { id: "creeping_roots", name: "Radici striscianti", tier: 4, parents: ["sacrifice"], desktop: [69, 66], mobile: [80, 65] },
  { id: "purity_or_decay", name: "Purezza o putrescenza", tier: 5, parents: ["life_alignment", "creeping_roots"], desktop: [50, 84], mobile: [50, 82] },
];

export function gloryState(locations, choices) {
  const chosen = new Set(choices.map(choice => choice.location_id));
  const highest = choices.reduce((tier, choice) => Math.max(tier, locations.find(location => location.id === choice.location_id)?.tier ?? -1), -1);
  return locations.map(location => ({
    ...location,
    status: chosen.has(location.id) ? "chosen" : location.tier === highest + 1 && (location.tier === 0 || location.parents.some(parent => chosen.has(parent))) ? "available" : "locked",
  }));
}
