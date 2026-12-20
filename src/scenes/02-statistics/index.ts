// Level 2 · Statistics: is it real or is it noise?. One scene per formula, in the reference repo's order.
import standardError from './standard-error';
import sharpeT from './sharpe-t';
import ols from './ols';
import correlation from './correlation';
import multipleTesting from './multiple-testing';
import { defineLevel } from '../../scene';

export default defineLevel({ n: 2, name: 'Statistics', tagline: 'is it real or is it noise?', scenes: [standardError, sharpeT, ols, correlation, multipleTesting] });
