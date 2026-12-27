/**
 * The themes the app teaches. Ids follow Lichess, except `ladderMate`, which
 * Lichess has no tag for: scripts/puzzle-selection.ts detects it.
 *
 * The order is from most to least specific. The first theme a puzzle has is the
 * one we explain after it is solved.
 */
export const THEMES = [
  {
    id: 'ladderMate',
    name: 'Stigematt',
    explanation:
      'To tunge brikker samarbeider: den ene sperrer raden ved siden av kongen, den andre setter matt på kanten.',
  },
  {
    id: 'backRankMate',
    name: 'Matt på bakerste rad',
    explanation: 'Kongen er stengt inne bak sine egne bønder, og et tårn eller en dronning setter matt langs raden.',
  },
  {
    id: 'doubleCheck',
    name: 'Dobbeltsjakk',
    explanation: 'To brikker sjakker samtidig. Da hjelper det ikke å slå eller blokkere, så kongen må flytte.',
  },
  {
    id: 'discoveredAttack',
    name: 'Avdekket angrep',
    explanation: 'En brikke flytter seg og åpner linjen for en brikke bak. Ofte kommer det to trusler på én gang.',
  },
  {
    id: 'skewer',
    name: 'Spidd',
    explanation: 'Den mest verdifulle brikken står fremst og må flytte. Da kan du slå brikken som sto bak.',
  },
  {
    id: 'fork',
    name: 'Gaffel',
    explanation: 'Én brikke angriper to eller flere mål samtidig. Motstanderen rekker bare å redde ett.',
  },
  {
    id: 'pin',
    name: 'Binding',
    explanation: 'En brikke kan ikke flytte uten at noe mer verdifullt bak den blir angrepet.',
  },
  {
    id: 'capturingDefender',
    name: 'Fjerning av forsvarer',
    explanation: 'Slå brikken som passer på noe viktig. Etterpå står målet uten forsvar.',
  },
  {
    id: 'mateIn1',
    name: 'Matt i 1',
    explanation: 'Ett trekk avslutter partiet. Se etter alle sjakker, og sjekk om kongen har et felt å flykte til.',
  },
  {
    id: 'mateIn2',
    name: 'Matt i 2',
    explanation: 'Finn trekket som tvinger motstanderen, slik at du kan sette matt i neste trekk.',
  },
  {
    id: 'mateIn3',
    name: 'Matt i 3',
    explanation: 'Regn på de tvungne trekkene først: sjakker, slag og trusler.',
  },
  {
    id: 'endgame',
    name: 'Sluttspill',
    explanation: 'Få brikker igjen på brettet. Nå er kongen en aktiv brikke, og hver bonde teller.',
  },
] as const;

export type Theme = (typeof THEMES)[number];
export type ThemeId = Theme['id'];

export function getTheme(id: ThemeId): Theme {
  return THEMES.find((theme) => theme.id === id)!;
}
