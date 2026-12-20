// Level 8 · Portfolio and risk: how much to bet, how much you can lose. One scene per formula, in the reference repo's order.
import capm from './capm';
import famaFrench from './fama-french';
import sharpe from './sharpe';
import kelly from './kelly';
import valueAtRisk from './var';
import { defineLevel } from '../../scene';

export default defineLevel({ n: 8, name: 'Portfolio and risk', tagline: 'how much to bet, how much you can lose', scenes: [capm, famaFrench, sharpe, kelly, valueAtRisk] });
