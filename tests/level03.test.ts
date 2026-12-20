// Level 3 · Linear algebra: the same reference values as quant-trading-math/tests/test_level03.py, plus numbers taken from the Python itself.
import { describe, expect, it } from 'bun:test';
import {
  conditionNumber, constantCorrelationTarget, covarianceFromVolsCorr, covarianceMatrix, eigenDecomposition, isPositiveSemidefinite, ledoitWolfCovariance,
  ledoitWolfIntensity, minVarianceWeights, pcaComponents, pcaExplainedVariance, portfolioVariance, portfolioVolatility, scaledIdentityTarget, shrinkCovariance, twoAssetVolatility,
} from '../src/qtmath/level03_linear_algebra';

const close = (got: number[] | number[][], want: number[] | number[][], digits = 9) => got.flat().forEach((v, i) => expect(v).toBeCloseTo(want.flat()[i], digits));
const R = [[0.01, -0.02, 0.005], [0.03, 0.01, -0.01], [-0.02, 0, 0.02], [0.015, 0.025, -0.005], [-0.01, -0.015, 0.01], [0.02, 0.005, 0], [0, -0.01, 0.015]]; // 7 days, 3 assets
const S3 = covarianceFromVolsCorr([0.2, 0.2, 0.3], [[1, 0.5, 0.2], [0.5, 1, -0.3], [0.2, -0.3, 1]]);

describe('3.1 covariance matrix', () => {
  it('matches qtmath.covariance_matrix', () => close(covarianceMatrix(R), [[0.000305952381, 0.000126190476, -0.000175], [0.000126190476, 0.000245238095, -0.0001], [-0.000175, -0.0001, 0.000116666667]], 11));
  it('builds the table from volatilities and correlations', () => {
    close(covarianceFromVolsCorr([0.2, 0.2], [[1, 0.5], [0.5, 1]]), [[0.04, 0.02], [0.02, 0.04]], 12);
    close(S3, [[0.04, 0.02, 0.012], [0.02, 0.04, -0.018], [0.012, -0.018, 0.09]], 12);
  });
  it('tells a possible table from an impossible one', () => {
    expect(isPositiveSemidefinite(S3)).toBe(true); expect(isPositiveSemidefinite(covarianceMatrix(R))).toBe(true);
    expect(isPositiveSemidefinite([[1, 2], [2, 1]])).toBe(false);
    const bad = covarianceFromVolsCorr([0.2, 0.2, 0.3], [[1, 0.9, -0.9], [0.9, 1, 0.9], [-0.9, 0.9, 1]]);
    expect(isPositiveSemidefinite(bad)).toBe(false); close(eigenDecomposition(bad)[0], [0.134641314458, 0.076, -0.040641314458], 10);
  });
});

describe('3.2 portfolio variance', () => {
  const s = covarianceFromVolsCorr([0.2, 0.2], [[1, 0.5], [0.5, 1]]);
  it('gives 17.3% for two 20% assets at correlation 0.5', () => {
    expect(portfolioVariance([0.5, 0.5], s)).toBeCloseTo(0.03, 12); expect(portfolioVolatility([0.5, 0.5], s)).toBeCloseTo(0.1732, 4);
    expect(twoAssetVolatility(0.5, 0.2, 0.2, 0.5)).toBeCloseTo(0.173205, 6);
  });
  it('lowers risk whenever correlation is below one', () => {
    expect(twoAssetVolatility(0.5, 0.2, 0.2, 0.99)).toBeLessThan(0.2); expect(twoAssetVolatility(0.5, 0.2, 0.2, 1)).toBeCloseTo(0.2, 12); expect(twoAssetVolatility(0.5, 0.2, 0.2, -1)).toBeCloseTo(0, 12);
  });
  it('matches the Python on uneven mixes', () => {
    expect(twoAssetVolatility(0.9, 0.1, 0.4, -0.2)).toBeCloseTo(0.09088454214, 10); expect(twoAssetVolatility(0.3, 0.25, 0.1, 0.1)).toBeCloseTo(0.10758717396, 10);
    expect(portfolioVolatility([1 / 3, 1 / 3, 1 / 3], S3)).toBeCloseTo(0.14832396974, 10);
  });
});

describe('3.3 eigenvalues and PCA', () => {
  it('matches qtmath.eigen_decomposition and rebuilds the matrix', () => {
    const [lam, Q] = eigenDecomposition(S3);
    close(lam, [0.09638584198, 0.059569409023, 0.014044748997], 10);
    close(S3.map((_, i) => S3.map((_, j) => lam.reduce((s, l, k) => s + Q[i][k] * l * Q[j][k], 0))), S3, 12);
    close(pcaExplainedVariance(S3), [0.566975541061, 0.350408288372, 0.082616170568], 10);
  });
  it('finds the market as the first component of ten stocks at correlation 0.5', () => {
    const corr = Array.from({ length: 10 }, (_, i) => Array.from({ length: 10 }, (_, j) => (i === j ? 1 : 0.5))), [shares, load] = pcaComponents(corr, 2);
    expect(shares[0]).toBeCloseTo(0.55, 10); load.forEach(row => { expect(row[0]).toBeGreaterThan(0); expect(row[0]).toBeCloseTo(load[0][0], 8); });
    expect(pcaExplainedVariance(corr).reduce((a, b) => a + b)).toBeCloseTo(1, 12);
  });
});

describe('3.4 inverse and conditioning', () => {
  it('gives the reference condition numbers', () => {
    expect(conditionNumber([[1, 0.99], [0.99, 1]])).toBeCloseTo(199, 8); expect(conditionNumber([[1, 0], [0, 1]])).toBeCloseTo(1, 12); expect(conditionNumber([[1, 1], [1, 1]])).toBe(Infinity);
    expect(conditionNumber(S3)).toBeCloseTo(6.862767145518, 8);
  });
  it('lets the weights explode when two assets are near twins', () => {
    close(minVarianceWeights([[0.04, 0], [0, 0.04]]), [0.5, 0.5], 12);
    const bad = [[0.04, 0.0419], [0.0419, 0.0441]], w = minVarianceWeights(bad);
    close(w, [7.333333333333, -6.333333333333], 6); expect(conditionNumber(bad)).toBeCloseTo(841.0035785, 4);
    close(minVarianceWeights(S3), [0.101449275362, 0.579710144928, 0.31884057971], 10);
  });
});

describe('3.5 shrinkage', () => {
  it('blends the sample with the target', () => {
    const s = [[1, 0.8], [0.8, 1]], f = [[1, 0], [0, 1]];
    close(shrinkCovariance(s, f, 0), s, 12); close(shrinkCovariance(s, f, 1), f, 12); close(shrinkCovariance(s, f, 0.5), [[1, 0.4], [0.4, 1]], 12);
  });
  it('builds both targets', () => {
    close(scaledIdentityTarget([[1, 0.2], [0.2, 4]]), [[2.5, 0], [0, 2.5]], 12); close(constantCorrelationTarget([[1, 0.2], [0.2, 1]]), [[1, 0.2], [0.2, 1]], 12);
    close(constantCorrelationTarget(S3), [[0.04, 0.005333333333, 0.008], [0.005333333333, 0.04, 0.008], [0.008, 0.008, 0.09]], 11);
  });
  it('matches the Ledoit-Wolf intensity and covariance of the Python', () => {
    expect(ledoitWolfIntensity(R)).toBeCloseTo(0.2987065363, 9);
    const [sig, d] = ledoitWolfCovariance(R);
    expect(d).toBeCloseTo(0.2987065363, 9); close(sig, [[0.000240908717, 7.5854191e-05, -0.00010519402], [7.5854191e-05, 0.000204412832, -6.0110868e-05], [-0.00010519402, -6.0110868e-05, 0.00012712743]], 11);
  });
  it('makes an ill-conditioned table easier to invert', () => {
    const s = [[0.04, 0.0419], [0.0419, 0.0441]];
    expect(conditionNumber(shrinkCovariance(s, scaledIdentityTarget(s), 0.3))).toBeLessThan(conditionNumber(s));
  });
});
