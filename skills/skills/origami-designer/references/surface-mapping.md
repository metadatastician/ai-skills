# Surface mapping

Printable origami decoration is an inverse mapping problem.

## Rule

Final visible feature -> final folded panel -> unfolded square region -> printed artwork.

If the path is unknown, do not pre-print the feature. Add it after folding.

## Failure examples

- Dog bones printed randomly on the square do not make a dog.
- Bus wheels printed in the middle of a hidden flap do not make a bus.
- A yellow triangle cannot fold into a brown circle unless the brown circle exists on a revealed surface or the result is an approximation.
- Themed background patterns are decorative paper, not fold instructions.

## Practical strategy

1. Decide the final viewing side.
2. Mark visible final panels.
3. Trace those panels back to the square.
4. Place only essential features there.
5. Keep fold marks legible.
6. Use post-fold drawing for eyes, wheels, windows, embroidery, or faces when the mapping is uncertain.

## Which side shows

In a flat-folded model, two-colour the faces of the crease pattern (see `flat-foldability.md`): the two classes show opposite sides of the sheet. Printed art must be on the correct side and in the orientation it has after reflection.

## Worked example: one fold of a dog face

Unit square, corners (0,0), (1,0), (1,1), (0,1), held as a diamond with (1,1) at the top and (0,0) at the bottom. Start with the face you want to see on the underside. Fold the top corner to the bottom corner: the crease is the line x + y = 1.
A point (x, y) above that line lands at (1 - y, 1 - x), showing its underside.
So to make an eye appear at a point (p, q) below the crease, print it on the underside at (1 - q, 1 - p) in the same coordinates, mirrored as you look at that side.
This covers one fold only. Re-trace after every later fold that covers or turns the panel, and test fold before sharing.

## Disclosure labels

- Shape-led: recognisable from folds alone.
- Surface-led: recognisable mainly from drawn/printed features.
- Hybrid: folds create the silhouette; drawn/printed features disambiguate.
