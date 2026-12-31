/* Biostorm · Verzeichnis aller räumlich geformten Sprites (Dateiname ohne .png → Beschreibung für render()).
   Neue Sektoren tragen ihre Figuren und Materialien hier ein. tools/export.mjs lässt diese Dateien in Ruhe,
   damit der allgemeine Export sie nicht mit den alten eingebauten Sprites überschreibt. */
import { FIGURES as NEST, MATS as NEST_MATS } from './nest.mjs';
import { MOBS, MOB_MATS } from './nestmobs.mjs';

const pack = (figs, mats) => Object.fromEntries(Object.entries(figs).map(([k, f]) => [k, { ...f, mats }]));

export const FIGURES = {
  ...pack(NEST, NEST_MATS),
  ...pack(MOBS, { ...NEST_MATS, ...MOB_MATS })
};
