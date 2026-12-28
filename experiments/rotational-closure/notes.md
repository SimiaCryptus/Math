It depends on whether you mean **finite rotational symmetry groups** or continuous groups of rotations.

Given your Almost-Group Lab, I suspect you mean finite subgroups of SO(3)SO(3) and SO(4)SO(4).

## **3D rotations: Five families**

Every finite subgroup of SO(3)SO(3), up to conjugacy, belongs to one of five families:

| Family | Order | Number |
| ----- | ----- | ----- |
| Cyclic CnC\_n | nn | Infinite family |
| Dihedral DnD\_n | 2n2n | Infinite family |
| Tetrahedral TT | 12 | 1 |
| Octahedral OO | 24 | 1 |
| Icosahedral II | 60 | 1 |

So there are **infinitely many finite 3D rotation groups**, but only five families, three of which are exceptional.

## **4D rotations: Much richer**

Finite subgroups of SO(4)SO(4) are also infinite in number, but their classification is substantially more complicated.

The key difference is:

SO(4)≅(SU(2)×SU(2))/Z2SO(4)\\cong (SU(2)\\times SU(2))/\\mathbb Z\_2

A 4D rotation can be represented using a pair of unit quaternions, acting on a quaternion qq:

q↦aqb−1q\\mapsto aqb^{-1}

Finite subgroups can therefore be constructed from pairs of finite subgroups of SU(2)SU(2), subject to compatibility conditions.

The building blocks include:

* Cyclic groups  
* Binary dihedral groups  
* Binary tetrahedral groups (24 elements)  
* Binary octahedral groups (48 elements)  
* Binary icosahedral groups (120 elements)

Unlike 3D, the combinations of these building blocks produce numerous additional families.

There is no comparably simple five-family classification.

## **An important distinction**

If you're interested in **regular polytopes**, rather than arbitrary finite rotation groups, the answer is different:

| Dimension | Regular convex polytopes |
| ----- | ----- |
| 3D | 5 Platonic solids |
| 4D | 6 regular convex polychora |

But these are counts of geometric objects, not distinct rotation groups.

### **The interesting implication for your experiment**

In 3D, the exceptional finite rotation groups have orders **12, 24, and 60**.

In 4D, the quaternionic construction provides a much richer collection of finite rotation groups.

**One question:** Are you interested in counting *all finite rotational groups*, or specifically the *isolated exceptional groups* that aren't members of parameterized infinite families?

The second interpretation seems particularly relevant to your rotational-closure experiment.

Yes. And I think that's a much better experiment than simply running more random initializations.

**Instead of asking whether the optimizer discovers a known group, measure how far you can perturb a known group before the optimizer stops recovering it.**

That turns the problem into an empirical study of the attraction basin's geometry.

## **1\. Start with exact solutions**

For 12 elements, use:

* C12C\_{12}: cyclic rotations.  
* D6D\_6: dihedral rotations.  
* TT: tetrahedral rotations.

All three are exact subgroups of SO(3)SO(3), so their closure defect should be zero.

They provide three structurally different starting points with the same cardinality.

## **2\. Define a quantitative perturbation**

Represent each rotation as a unit quaternion.

Given an exact group G={g1,…,gN}G=\\{g\_1,\\ldots,g\_N\\}, construct:

gi′=exp⁡(ϵXi)gig\_i'= \\exp(\\epsilon X\_i)g\_i

where XiX\_i is a randomly chosen unit direction in the Lie algebra so(3)\\mathfrak{so}(3).

Here, ϵ\\epsilon controls the angular perturbation.

This gives us a controlled distance from a known solution.

Importantly, perturb each element independently. Applying the same rotation to every element would introduce correlated motion rather than probing arbitrary directions around the solution.

## **3\. Measure recovery probability**

For each perturbation magnitude:

1. Generate 100 independently perturbed configurations.  
2. Run the optimizer from each configuration.  
3. Measure the final closure defect.  
4. Determine whether it recovered the original group.  
5. Record the fraction of successful recoveries.

Repeat across increasing perturbation magnitudes.

We obtain:

Precover(ϵ)P\_{\\mathrm{recover}}(\\epsilon)

for each group.

The interesting quantity is the perturbation magnitude at which recovery probability falls to 50%.

Call it:

ϵ50\\epsilon\_{50}

This gives a practical measure of basin robustness.

## **4\. But basin width alone isn't enough**

Here's where your hypothesis gets especially interesting.

An attraction basin might be **highly anisotropic**.

Imagine a narrow valley in a high-dimensional configuration space.

Perturbations along the valley recover easily, while tiny perturbations perpendicular to it escape.

A single scalar ϵ50\\epsilon\_{50} would conceal that geometry.

We should therefore examine directional perturbations.

For a configuration of NN rotations, the local configuration space has dimension:

3N3N

For 12 rotations, that's 36 dimensions.

Three dimensions correspond to global conjugation, which preserves group structure. These should be factored out when measuring the basin around a group up to orientation.

That leaves 33 local dimensions for generic configurations.

We could estimate directional recovery thresholds:

ϵc(v)=sup⁡{ϵ:optimization from G+ϵv recovers G}\\epsilon\_c(v) \= \\sup\\{\\epsilon:\\text{optimization from }G+\\epsilon v \\text{ recovers }G\\}

Strictly speaking, the supremum need not describe a single connected recovery interval, so we'd also record the first observed failure.

This would reveal whether the basin is approximately spherical, elongated, or extremely thin in particular directions.

## **5\. Distinguish three possible outcomes**

| Observation | Interpretation |
| ----- | ----- |
| Recovery succeeds over broad perturbations | Large attraction basin |
| Recovery succeeds only for tiny perturbations | Narrow attraction basin |
| Recovery succeeds along some directions but fails along others | Strongly anisotropic basin |

There's also a fourth possibility worth watching:

**The optimizer leaves the original group's basin and converges to a different exact group.**

That's not a failure of closure optimization. It's evidence that attraction basins compete.

We should classify the final algebraic structure, not merely its closure error.

---

## **6\. The experiment I'd actually prioritize**

Rather than immediately sampling thousands of random perturbations, I'd perform a directional boundary search.

For each known group:

1. Generate a random unit perturbation direction in configuration space.  
2. Increase perturbation magnitude until recovery fails.  
3. Use binary search to estimate the boundary.  
4. Repeat for 100 directions.  
5. Plot the distribution of recovery thresholds.

Then compare C12C\_{12}, D6D\_6, and TT.

This would give you a distribution of basin widths, not just a single success rate.

### **One important control**

Before interpreting the results, verify that the exact groups are stationary under your **full optimization objective**, not merely that their closure defects vanish.

Otherwise, an exact cyclic group might immediately move because the optimizer rewards coverage or separation.

That would mean we're measuring objective incompatibility rather than basin geometry.

---

### **My prediction**

I wouldn't be surprised if the cyclic and dihedral groups have extremely anisotropic basins, with large regions of configuration space flowing toward more spatially distributed structures.

But that's a hypothesis, not something established by the current measurements.

**The really interesting result would be finding that cyclic and dihedral groups are perfectly valid minima but have attraction basins occupying almost negligible volume in the surrounding configuration space.**

That would explain why random initialization rarely discovers them, without requiring any explicit bias against those groups.

Ah, yes. That's a substantially more interesting question.

We're not merely studying **attraction basins**. We're studying the **structural stability of finite rotational groups under changes in cardinality**.

And adding or deleting elements is fundamentally different from perturbing their positions.

## **1\. Three distinct forms of stability**

For a known group GG of order NN, consider three experiments:

| Perturbation | Initial configuration | Question |
| ----- | ----- | ----- |
| Geometric | NN displaced elements | Does the original structure survive deformation? |
| Addition | N+1N+1 or N+2N+2 elements | Does the group absorb, reject, or reorganize around the additions? |
| Deletion | N−1N-1 elements | Does the remaining structure recover, or reorganize into something else? |

The important thing is that **we shouldn't define success as returning to the original group**.

For cardinality-changing experiments, that may be impossible.

Instead, we want to observe the resulting structures and their stability.

## **2\. Addition can reveal structural transitions**

Consider starting with the tetrahedral rotation group TT, containing 12 elements.

Add one arbitrary rotation.

Now we have 13 elements.

There is no finite subgroup of SO(3)SO(3) of order 13 that contains TT, so the system cannot retain the entire tetrahedral group and achieve exact closure at that cardinality.

The optimizer must do something else.

Possibilities include:

* Preserve the tetrahedral structure with one frustrated element.  
* Redistribute all 13 rotations into a different configuration.  
* Converge toward a cyclic group C13C\_{13}.  
* Settle into a stable approximate group with nonzero closure defect.

**Which outcome occurs tells us something about the resilience of the original algebraic structure.**

And adding two elements may produce an entirely different response.

## **3\. Deletion probes structural redundancy**

Delete one element from TT.

The remaining 11 rotations no longer form the tetrahedral group.

But what happens during relaxation?

Does the optimizer:

1. Preserve most of the tetrahedral geometry?  
2. Redistribute the elements into C11C\_{11}?  
3. Produce a persistent defective tetrahedral arrangement?  
4. Find another approximate structure?

More interestingly, deletion position matters.

For a nonuniform approximate configuration, some elements might be structurally critical while others are nearly redundant.

For an exact finite group, deleting the identity versus a nonidentity element could also produce different optimization trajectories, even though the original group is highly symmetric.

That gives us a way to investigate **element-level structural importance**.

## **4\. The stability landscape**

I would characterize each starting group by a response function:

R(G,k,ϵ,ω)R(G,k,\\epsilon,\\omega)

where:

* GG: original group  
* kk: cardinality change, such as−1,+1,+2-1,+1,+2  
* ϵ\\epsilon: geometric perturbation magnitude  
* ω\\omega: perturbation realization, including which elements were removed or where new ones were placed

The response isn't just a scalar.

We should record:

* Final closure defect  
* Distance from the original geometric configuration  
* Number of original elements whose neighborhoods remain recognizable  
* Resulting algebraic structure, if identifiable  
* Convergence time  
* Whether the system settles or continues rearranging

This gives us a **structural response profile** for each group.

## **5\. A particularly revealing experiment: defect propagation**

I think the most informative measurement might be **how a local structural defect propagates through the configuration**.

Suppose we delete one element.

Initially, only multiplication relationships involving that element are directly disrupted. But during optimization, the remaining elements can move, changing other relationships.

We can track:

D(t)=∑id(gi(t),gi(0))2D(t)=\\sum\_i d\\big(g\_i(t),g\_i(0)\\big)^2

after aligning the configurations to remove irrelevant global orientation.

We should also track displacement separately for elements initially near and far from the defect.

This lets us distinguish:

* **Localized damage:** Most of the original structure remains intact.  
* **Collective relaxation:** Many elements move slightly to accommodate the defect.  
* **Structural collapse:** The configuration reorganizes into a different arrangement.  
* **Structural transition:** The system approaches another recognizable group or approximate group.

The distinction between localized and collective responses is especially interesting.

## **6\. There is a deeper algebraic constraint**

Group theory gives us some useful predictions.

For example, the tetrahedral group TT is a subgroup of both the octahedral group OO and the icosahedral group II. [\[math.ucdavis.edu\]](https://www.math.ucdavis.edu/~mulase/texfiles/text149ab/149Text/week9.tex)

That suggests a fascinating comparison:

* Add one element to TT.  
* Add two elements to TT.  
* Add twelve elements to TT, completing an octahedral group.

The last experiment supplies an exact higher-order destination, whereas the first two do not permit an exact group containing all the original elements at the new cardinality.

Does the optimizer preserve the tetrahedral core when the added elements are compatible with a larger group?

Or does it reorganize everything anyway?

That would reveal whether the dynamics recognize **subgroup structure** or merely minimize a numerical closure objective.

## **7\. The crucial experimental design decision**

I would keep two things separate:

**Intrinsic structural stability:** How much does the optimal configuration change when its cardinality changes?

**Dynamical stability:** Given a particular optimizer, does the system actually reach that new configuration, and through what trajectory?

Otherwise, a poor optimizer could make a mathematically stable structure appear unstable.

We should also distinguish a configuration that stops changing from one that has reached a genuine local minimum.

---

## **What I'd build into the lab**

A **Stability Experiment** mode:

1. Select a known exact group.  
2. Choose `Perturb`, `Add 1`, `Add 2`, or `Delete 1`.  
3. Select the insertion location or deleted element.  
4. Run relaxation.  
5. Visualize the trajectories of every surviving element.  
6. Plot closure defect and structural displacement over time.  
7. Classify the final configuration.

Repeat the experiment over many insertion positions, deletion choices, and random seeds.

**The result would be a stability map of finite rotational structures.**

And here's the question I find most compelling:

*Are exact groups robust organizing centers of the optimization landscape, or are they fragile configurations that disintegrate under even a single change in cardinality?*

Those outcomes would tell us something quite different about the geometry of approximate algebraic closure.

We might even discover that the most dynamically stable configurations are **not exact groups at all**.

