// @ts-check
/** Display names shared by the run console and the plan, defined once. */

/** @type {Record<string, string>} */
export const EVENT_NAMES = { wedding: 'wedding', birthday: 'birthday', corporate_offsite: 'offsite', conference: 'conference', college_fest: 'college fest', other: 'event' };

/** @type {Record<string, string>} */
export const PACKAGE_NAMES = { schedule: 'Schedule', budget: 'Budget', checklist: 'Checklist' };

/** @type {Record<string, string>} */
export const AGENT_NAMES = { mastermind: 'Mastermind', workhorse: 'Workhorse', devils_advocate: "Devil's Advocate" };

/** @param {string} type @returns {string} lower-case event name */
export const eventName = (type) => EVENT_NAMES[type] ?? 'event';

/** @param {string[]} packages @returns {string} e.g. "Budget and Checklist" */
export const packageNames = (packages) => packages.map((p) => PACKAGE_NAMES[p] ?? p).join(' and ');
