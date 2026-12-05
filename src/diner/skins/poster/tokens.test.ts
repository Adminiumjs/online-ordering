/**
 * EVERY COLOUR PAIR A SKIN IS HELD TO, MEASURED ON POSTER'S OWN TOKENS, both
 * themes, over the kitchen's own (`../tokenSuite.ts`: the family's cases as
 * Maker Shop and Print Shop hold their skins to them, the kit's pairs, the
 * kitchen's own and the order button in the skin's accent).
 */
import { POSTER_LOOK } from "../looks.ts";
import { describeSkinTokens } from "../tokenSuite.ts";

describeSkinTokens({
  id: "poster",
  name: "Poster",
  look: POSTER_LOOK,
  faces: { display: /^"Bricolage Grotesque", "Changa"/, heading: /^"Bricolage Grotesque", "Changa"/, text: /^"DM Sans", "Changa"/ },
  generic: ["system-ui", "sans-serif"],
  faceCount: 5,
  licences: ["OFL-BricolageGrotesque.txt", "OFL-DMSans.txt", "OFL-Changa.txt"],
  arabic: "Changa",
});
