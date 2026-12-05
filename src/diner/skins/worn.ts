/** The built-in skin the order page wears, for the slots' drawings and the phone menu (`./index.ts` sets it). */
import { createContext, useContext } from "react";

import type { SkinId } from "./looks.ts";

export const WornSkin = createContext<SkinId>("kitchen");

export const useWorn = (): SkinId => useContext(WornSkin);
