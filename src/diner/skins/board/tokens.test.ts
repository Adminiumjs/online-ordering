/**
 * EVERY COLOUR PAIR A SKIN IS HELD TO, MEASURED ON MENU BOARD'S OWN TOKENS,
 * both themes, over the kitchen's own (`../tokenSuite.ts`: the family's
 * cases, the kit's pairs, the kitchen's own and the order button in the
 * skin's accent). Menu Board is Online Ordering's own; its values are the
 * comp's, which measured 0 pairs under AA.
 */
import { BOARD_LOOK } from "../looks.ts";
import { describeSkinTokens } from "../tokenSuite.ts";

describeSkinTokens({
  id: "board",
  name: "Menu Board",
  look: BOARD_LOOK,
  faces: { display: /^"Oswald", "Cairo"/, heading: /^"Oswald", "Cairo"/, text: /^"Work Sans", "Cairo"/ },
  // Impact: the comp's fallback for the capitals, a face every desktop has.
  generic: ["Impact", "system-ui", "sans-serif"],
  faceCount: 5,
  licences: ["OFL-Oswald.txt", "OFL-WorkSans.txt", "OFL-Cairo.txt"],
  arabic: "Cairo",
});
