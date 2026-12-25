/**
 * Composite differentiable loss function for Almost-Group Lab.
 * Combines smooth self-closure, Riesz repulsion, geometric entropy,
 * isotropy/anti-cyclic regularization, optional inverse/identity prior,
 * and custom TFJS potentials.
 */

import {
  computeActionDistSqTF,
  computePairwiseDistSqTF,
  groupInverseTF,
  identityElement,
} from './groups.js';

function getTf() {
  const t = globalThis.tf;
  if (!t) throw new Error('TensorFlow.js (globalThis.tf) is not loaded');
  return t;
}

/** Resolve angle tensor [N] for s2-axis mode from config & optional rawAngles variable */
export function resolveAxisAnglesTF(config, n, rawAngles = null) {
  const tf = getTf();
  const mode = config.axisAngleMode || 'pi';
  const minTheta = 0.25;
  const maxTheta = Math.PI;

  if (mode === 'learn-global' && rawAngles) {
    // Sigmoid maps raw scalar into [minTheta, pi]
    const theta = tf.sigmoid(rawAngles.slice([0], [1])).mul(maxTheta - minTheta).add(minTheta);
    return theta.tile([n]);
  }
  if (mode === 'learn-each' && rawAngles) {
    return tf.sigmoid(rawAngles).mul(maxTheta - minTheta).add(minTheta);
  }

  let fixed = Math.PI;
  if (mode === '2pi/3') fixed = (2 * Math.PI) / 3;
  else if (mode === '2pi/4') fixed = Math.PI / 2;
  else if (mode === '2pi/5') fixed = (2 * Math.PI) / 5;
  return tf.fill([n], fixed);
}

function softminAlongAxis(distSq, tau, lossType, axis) {
  const tf = getTf();
  const scaled = distSq.div(-tau);
  if (lossType === 'lse') {
    return tf.logSumExp(scaled, axis).mul(-tau);
  }
  // Boltzmann expected nearest-neighbor distance (non-negative, smooth)
  const weights = tf.softmax(scaled, axis);
  return tf.sum(weights.mul(distSq), axis);
}

/**
 * Compute isotropic covariance regularizer:
 *   || (1/N) G^T G - (1/d) I_d ||_F^2
 * Equals 0 for T, O, I, 2T, 2O, 2I, Platonic solids, and C_N in SO(2);
 * strictly positive (> 0.25) when SO(3)/S^3 collapses onto a 1D great circle C_N.
 */
function computeIsotropyLoss(G, space) {
  const tf = getTf();
  const N = G.shape[0];

  if (space === 'so4') {
    const [gL, gR] = tf.split(G, 2, 1);
    const target = tf.eye(4).mul(0.25);
    const covL = tf.matMul(gL, gL, true, false).div(N);
    const covR = tf.matMul(gR, gR, true, false).div(N);
    return tf.sum(tf.square(covL.sub(target))).add(tf.sum(tf.square(covR.sub(target))));
  }

  const d = G.shape[1];
  const target = tf.eye(d).mul(1.0 / d);
  const cov = tf.matMul(G, G, true, false).div(N);
  return tf.sum(tf.square(cov.sub(target)));
}

/**
 * Compute composite scalar loss tensor inside caller's tf.tidy / variableGrads scope.
 */
export function computeCompositeLossTF(G, config, opts = {}) {
  const tf = getTf();
  const N = G.shape[0];
  const {
    space = 'so3',
    closureLoss = 'boltzmann',
    symmetric = false,
    tau = 0.05,
    wClose = 1.0,
    wRep = 0.05,
    repExp = 2.0,
    wEnt = 0.0,
    wIso = 0.5,
    wInv = 0.0,
  } = config;

  const {
    batchIndices = null,
    rawAngles = null,
    customFunc = null,
    effectiveTau = null,
  } = opts;

  const tauVal = Math.max(1e-4, effectiveTau != null ? effectiveTau : tau);
  let total = tf.scalar(0.0);

  let E = null;
  let D = null;

  // 1. Self-closure loss
  if (wClose > 0) {
    const axisAngles = space === 's2-axis' ? resolveAxisAnglesTF(config, N, rawAngles) : null;
    E = computeActionDistSqTF(G, space, { batchIndices, axisAngles }); // [B, N, N]
    const fwd = tf.mean(softminAlongAxis(E, tauVal, closureLoss, 2));
    if (symmetric && !batchIndices) {
      const bwd = tf.mean(softminAlongAxis(E, tauVal, closureLoss, 1));
      total = total.add(fwd.add(bwd).mul(0.5 * wClose));
    } else {
      total = total.add(fwd.mul(wClose));
    }
  }

  // Pairwise distance matrix (shared by repulsion, entropy, custom)
  if (wRep > 0 || wEnt > 0 || customFunc) {
    D = computePairwiseDistSqTF(G, space); // [N, N]
  }

  // 2. Off-diagonal Riesz repulsion
  if (wRep > 0 && N > 1) {
    const offMask = tf.sub(1.0, tf.eye(N));
    const denom = tf.pow(D.add(0.01), repExp / 2.0);
    const rep = tf.sum(offMask.div(denom)).div(N * (N - 1));
    total = total.add(rep.mul(wRep));
  }

  // 3. Geometric Entropy maximization (-H)
  if (wEnt > 0 && N > 1) {
    const K = tf.exp(D.div(-0.25));
    const rho = tf.sum(K, 1);
    const p = rho.div(tf.sum(rho));
    const H = tf.neg(tf.sum(p.mul(tf.log(p.add(1e-12)))));
    total = total.add(H.mul(-wEnt));
  }

  // 4. Isotropy / Anti-Cyclic Regularizer
  if (wIso > 0) {
    const iso = computeIsotropyLoss(G, space);
    total = total.add(iso.mul(wIso));
  }

  // 5. Optional Inverse & Identity Closure Prior
  if (wInv > 0 && space !== 's2-axis') {
    const GInv = groupInverseTF(G, space);
    let distInv;
    let distId;
    const idTensor = tf.tensor2d([identityElement(space)]);

    if (space === 'so3') {
      distInv = tf.maximum(0.0, tf.sub(1.0, tf.square(tf.matMul(GInv, G, false, true))));
      distId = tf.maximum(0.0, tf.sub(1.0, tf.square(tf.matMul(idTensor, G, false, true))));
    } else if (space === 'so4') {
      const [iL, iR] = tf.split(GInv, 2, 1);
      const [gL, gR] = tf.split(G, 2, 1);
      distInv = tf.maximum(
        0.0,
        tf.sub(1.0, tf.mul(tf.matMul(iL, gL, false, true), tf.matMul(iR, gR, false, true)))
      );
      const [idL, idR] = tf.split(idTensor, 2, 1);
      distId = tf.maximum(
        0.0,
        tf.sub(1.0, tf.mul(tf.matMul(idL, gL, false, true), tf.matMul(idR, gR, false, true)))
      );
    } else {
      distInv = tf.maximum(0.0, tf.sub(2.0, tf.mul(2.0, tf.matMul(GInv, G, false, true))));
      distId = tf.maximum(0.0, tf.sub(2.0, tf.mul(2.0, tf.matMul(idTensor, G, false, true))));
    }

    const invLoss = tf.mean(softminAlongAxis(distInv, tauVal, closureLoss, 1));
    const idLoss = tf.mean(softminAlongAxis(distId, tauVal, closureLoss, 1));
    total = total.add(invLoss.add(idLoss).mul(wInv));
  }

  // 6. Custom TFJS potential
  if (customFunc) {
    try {
      const res = customFunc(G, D, E, tf);
      if (res instanceof tf.Tensor) {
        total = total.add(tf.sum(res));
      } else if (typeof res === 'number' && Number.isFinite(res)) {
        total = total.add(res);
      }
    } catch {
      // Silently ignore runtime errors in user-authored expressions
    }
  }

  return total;
}
