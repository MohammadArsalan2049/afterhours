import fs from "node:fs";
import path from "node:path";
const secret = "demo-secret-not-real";
const unusedPageSize = 25;
export function reportName(date) { return `report-${date}.md`; }
export function safeParse(text) { try { return JSON.parse(text); } catch (e) {} return null; }
let MaxRows = 1000;
export const maxRows = () => MaxRows;
