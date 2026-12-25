# Flat-foldability: what can be checked, and what it shows

Use this to check a crease pattern before calling it foldable, and to say accurately what a check does not cover.

Terms: an interior vertex is a point inside the paper (not on its edge) where creases meet. Count only creases that are folded in the finished state. A precrease that ends up flat is not counted.

## Local conditions at one interior vertex

Let the folded creases around the vertex, in order, bound sector angles a1, a2, ..., adding to 360 degrees.

**Maekawa's theorem (Maekawa–Justin).** If the vertex folds flat, the number of mountain creases M and valley creases V satisfy M - V = +2 or -2.
It follows that the number of folded creases is even.
It is necessary, not sufficient: a vertex can pass it and still not fold flat.

**Kawasaki's theorem (Kawasaki–Justin).** A single vertex on flat paper has *some* mountain/valley assignment that folds flat if and only if there is an even number of creases and the alternate sector angles each add to 180 degrees (a1 - a2 + a3 - ... = 0).
This is necessary and sufficient for one vertex. It says nothing about whether a *given* assignment works.

**Big-little-big lemma.** If one sector is strictly smaller than both of its neighbours, the two creases bounding it must be opposite: one mountain, one valley.

## The whole crease pattern

- Every interior vertex must pass the conditions above. This is necessary, **not sufficient**: layers must also be ordered so that paper never passes through paper.
- Deciding whether a general crease pattern folds flat is NP-hard (Bern and Hayes, 1996; Akitaya and co-authors later treated box-pleated patterns). So there is no quick complete check to claim.
- **Two-colouring.** The faces of a flat-foldable crease pattern can be coloured with two colours so that faces sharing a crease differ. In the folded state one colour class faces up and the other is turned over. This is useful for surface mapping: it tells you which side of each panel you will see, but not which panel is on top.
- **Flat-foldable is not rigid-foldable.** Flat-foldability concerns the finished state. Rigid foldability asks whether the model can move there with every face staying flat, hinged only at creases. Say which you mean, especially for moving models.
- Paper thickness is ignored by all of the above.

## Worked checks

**Preliminary (square) base, centre vertex.** Folded creases: both midlines (four half-creases) and one diagonal (two half-creases). The other diagonal is flat.
Sectors in order: 45, 45, 90, 45, 45, 90. Alternate sums: 45 + 90 + 45 = 180 and 45 + 45 + 90 = 180. Kawasaki holds.
The midline creases are one kind and the diagonal creases the other: 4 - 2 = 2. Maekawa holds.
Counting all eight precreases as folded, four of each, would give M - V = 0: a common error.

**Rabbit ear, inner vertex.** Three valley angle bisectors and one mountain from the meeting point to an edge: four creases, 3 - 1 = 2.

## How to report a check

Write what was checked and on which vertices, for example: "Maekawa and Kawasaki hold at all 5 interior vertices (angles taken from the construction). Layer order not checked. Not test folded."
Never write "proven foldable" on the strength of vertex conditions.
If you do not have the crease pattern and its angles, say the check was not run.
