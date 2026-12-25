/** The four animals, by seat: their name, and the colour of their scarf, pen and card. */
export const ANIMALS = [
  { id: 'ga', name: 'Gà', color: '#d8412c' },
  { id: 'vit', name: 'Vịt', color: '#f0a51c' },
  { id: 'heo', name: 'Heo', color: '#e0689a' },
  { id: 'trau', name: 'Trâu', color: '#3a72c4' },
] as const;

export const animalOf = (seat: number) =>
  ANIMALS[seat % ANIMALS.length] as (typeof ANIMALS)[number];
