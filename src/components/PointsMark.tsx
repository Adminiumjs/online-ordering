/**
 * The points' own two marks: a medal, and an arrow back for a swap undone. Drawn on rules screens and by the kitchen
 * alone, so they are no part of the icons a skin may draw (`Icon.tsx`, the skin contract's list).
 */
import { Award, Undo2 } from "lucide-react";

export const PointsMark = ({ size }: { size: number }) => <Award size={size} aria-hidden="true" style={{ flex: "none" }} />;
export const UndoMark = ({ size }: { size: number }) => <Undo2 size={size} aria-hidden="true" className="jk-flip" style={{ flex: "none" }} />;
